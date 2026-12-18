/**
 * TurtleRunner - Web Worker lifecycle and run-state machine.
 *
 * Exposes global window.TurtleRunner with TurtleRunner.create(options).
 * No DOM dependencies.
 */
(() => {
    'use strict';

    const RUN_TIMEOUT_MS = 65000;
    const DRAIN_TIMEOUT_MS = 5000;
    const WORKER_ERROR_MSG = 'The Python runner could not start. Check your internet connection and reload.';

    function create(options = {}) {
        const turtlePy = options.turtlePy || '';
        const awaitDrain = typeof options.awaitDrain === 'function' ? options.awaitDrain : null;
        const onState = typeof options.onState === 'function' ? options.onState : () => {};
        const onTurtle = typeof options.onTurtle === 'function' ? options.onTurtle : () => {};
        const onOut = typeof options.onOut === 'function' ? options.onOut : () => {};
        const onDone = typeof options.onDone === 'function' ? options.onDone : () => {};
        const onFatal = typeof options.onFatal === 'function' ? options.onFatal : () => {};
        const timeoutMs = Number.isFinite(Number(options.timeoutMs))
            ? Number(options.timeoutMs)
            : RUN_TIMEOUT_MS;

        let state = 'idle'; // 'idle' | 'running' | 'stopped' | 'finished'
        let stopReason = null;
        let runSeq = 0;
        let worker = null;
        let timeoutId = null;
        let runOps = [];

        function setState(next) {
            if (state === next) return;
            state = next;
            onState(state);
        }

        function clearTimer() {
            if (timeoutId !== null) {
                clearTimeout(timeoutId);
                timeoutId = null;
            }
        }

        function killWorker() {
            if (worker) {
                try {
                    worker.terminate();
                } catch {
                    // ignore
                }
                worker = null;
            }
        }

        function waitForDrain() {
            if (!awaitDrain) return Promise.resolve();
            return Promise.race([
                Promise.resolve().then(() => awaitDrain()),
                new Promise((resolve) => setTimeout(resolve, DRAIN_TIMEOUT_MS)),
            ]).catch(() => {});
        }

        function stop() {
            if (state !== 'running') return;
            runSeq += 1;
            clearTimer();
            killWorker();
            stopReason = null;
            setState('stopped');
        }

        function resetState() {
            if (state === 'finished' || state === 'stopped') {
                stopReason = null;
                setState('idle');
            }
        }

        function run({ code = '', limits = {} } = {}) {
            if (state === 'running') {
                stop();
            }

            runSeq += 1;
            const mySeq = runSeq;
            const normalizedLimits = {
                maxOps: Number(limits.maxOps != null ? limits.maxOps : 3000),
                maxMs: Number(limits.maxMs != null ? limits.maxMs : 60000),
            };

            clearTimer();
            killWorker();
            runOps = [];
            stopReason = null;
            setState('running');

            let w;
            try {
                w = globalThis.TurtleWorker.create();
            } catch {
                setState('idle');
                onFatal(WORKER_ERROR_MSG);
                return;
            }
            worker = w;

            let ready = false;
            let pendingRun = { t: 'run', id: mySeq, code, limits: normalizedLimits };

            timeoutId = setTimeout(() => {
                if (mySeq !== runSeq || state !== 'running') return;
                runSeq += 1;
                clearTimer();
                killWorker();
                stopReason = 'timeout';
                setState('finished');
                onDone({
                    ok: true,
                    timeout: true,
                    stopReason: 'timeout',
                    stopped: 'timeout',
                    turtleStopped: 'timeout',
                    error: null,
                    stdout: '',
                    turtleOps: runOps.slice(),
                });
            }, timeoutMs);

            w.onerror = () => {
                if (w !== worker || mySeq !== runSeq) return;
                runSeq += 1;
                clearTimer();
                killWorker();
                stopReason = null;
                setState('idle');
                onFatal(WORKER_ERROR_MSG);
            };

            w.onmessage = async ({ data: m }) => {
                if (!m || w !== worker || mySeq !== runSeq) return;

                switch (m.t) {
                    case 'ready':
                        ready = true;
                        if (pendingRun) {
                            const msg = pendingRun;
                            pendingRun = null;
                            w.postMessage(msg);
                        }
                        break;

                    case 'started':
                        break;

                    case 'turtle':
                        if (m.id !== mySeq) return;
                        if (Array.isArray(m.ops) && m.ops.length) {
                            runOps.push(...m.ops);
                            onTurtle(m.id, m.ops);
                        }
                        break;

                    case 'out':
                        onOut(m.s || '', Boolean(m.err));
                        break;

                    case 'done': {
                        if (m.id !== mySeq) return;
                        clearTimer();
                        killWorker();

                        const raw = m.result || {};
                        const reason = raw.stopped || raw.turtleStopped || null;
                        const finalOk = reason ? true : Boolean(raw.ok);
                        const finalError = reason
                            ? null
                            : raw.error
                                ? {
                                    type: raw.error.type,
                                    msg: raw.error.msg,
                                    line: raw.error.line != null ? Number(raw.error.line) : null,
                                }
                                : null;

                        await waitForDrain();
                        if (mySeq !== runSeq) return;

                        stopReason = reason;
                        setState('finished');
                        onDone({
                            ok: finalOk,
                            error: finalError,
                            stdout: raw.stdout || '',
                            turtleOps: Array.isArray(raw.turtleOps) ? raw.turtleOps : runOps.slice(),
                            stopped: reason,
                            turtleStopped: reason,
                            stopReason: reason,
                        });
                        break;
                    }

                    case 'fatal':
                        if (m.id != null && m.id !== mySeq) return;
                        runSeq += 1;
                        clearTimer();
                        killWorker();
                        stopReason = null;
                        setState('finished');
                        onFatal(m.msg || WORKER_ERROR_MSG);
                        break;

                    default:
                        break;
                }
            };

            w.postMessage({ t: 'init', turtlePy });
            void ready;
        }

        function isRunning() {
            return state === 'running';
        }

        return {
            run,
            stop,
            resetState,
            isRunning,
            getState: () => state,
            get stopReason() {
                return stopReason;
            },
        };
    }

    globalThis.TurtleRunner = {
        create,
        RUN_TIMEOUT_MS,
    };
})();
