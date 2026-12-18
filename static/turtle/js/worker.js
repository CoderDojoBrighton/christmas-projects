/**
 * TurtleWorker - Pyodide Web Worker builder and Python prelude.
 *
 * Adapted from python-detective's py-worker.js Blob-worker pattern.
 * Runs student Python inside a dedicated Web Worker with no DOM dependencies.
 */
(() => {
    'use strict';

    const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';

    const PY_PRELUDE = String.raw`
import builtins, io, json, sys, traceback

def _ts_input(prompt=''):
    raise RuntimeError('input() is not available in the browser editor.')
builtins.input = _ts_input

def _ts_describe(e):
    line = None
    if isinstance(e, SyntaxError) and e.filename == 'drawing.py':
        line = e.lineno
    mine = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == 'drawing.py']
    if mine:
        line = mine[-1].lineno
    msg = ''.join(traceback.format_exception(e)).rstrip().splitlines()[-1]
    return {'type': type(e).__name__, 'msg': msg, 'line': line}

def _ts_set_limits(max_ops, max_ms):
    import turtle
    turtle._ts_max_ops = int(max_ops)
    turtle._ts_limit_ms = int(max_ms)

def _ts_exec(src):
    import turtle
    turtle._ts_reset()
    real = sys.stdout
    buf = io.StringIO()
    sys.stdout = buf
    error = None
    stopped = None
    try:
        sys.stdout = buf
        exec(compile(src, 'drawing.py', 'exec'), {'__name__': '__main__', '__builtins__': builtins})
    except BaseException as e:
        if type(e).__name__ == 'TurtleStopped':
            stopped = str(e) or 'op-limit'
        else:
            error = _ts_describe(e)
    finally:
        sys.stdout = real
        try:
            turtle._ts_finish()
        except BaseException:
            pass
    out = buf.getvalue()
    return json.dumps({'ok': error is None and stopped is None, 'stopped': stopped, 'error': error, 'stdout': out})
`;

    function tsInit(pyodide, turtlePy) {
        pyodide.FS.writeFile('/home/pyodide/turtle.py', turtlePy);
        pyodide.runPython(
            "import sys; sys.path.insert(0, '/home/pyodide'); " +
            'import importlib; importlib.invalidate_caches(); import turtle'
        );
        pyodide.runPython(PY_PRELUDE);
    }

    function tsRun(pyodide, code, limits) {
        const maxOps = Number(limits && limits.maxOps != null ? limits.maxOps : 3000);
        const maxMs = Number(limits && limits.maxMs != null ? limits.maxMs : 60000);
        pyodide.globals.get('_ts_set_limits')(maxOps, maxMs);
        const raw = JSON.parse(pyodide.globals.get('_ts_exec')(code));
        let stopped = raw.stopped;
        if (stopped === 'time-limit') {
            stopped = maxMs <= 3000 ? 'instant-limit' : 'safety-limit';
        }
        return {
            ok: stopped !== null ? true : Boolean(raw.ok),
            error: stopped !== null ? null : raw.error,
            stdout: raw.stdout || '',
            stopped,
            turtleStopped: stopped,
        };
    }

    function tsWorkerMain() {
        let pyodide = null;
        let initPromise = null;
        let currentRunId = 0;
        let currentMaxOps = 3000;
        let runOps = [];

        globalThis._ts_post = (s) => {
            let parsed;
            try {
                parsed = JSON.parse(s);
            } catch {
                return;
            }
            const ops = parsed && Array.isArray(parsed.ops) ? parsed.ops : [];
            if (!ops.length) return;
            const cap = currentMaxOps + 50;
            if (runOps.length < cap) {
                const room = cap - runOps.length;
                runOps.push(...(ops.length <= room ? ops : ops.slice(0, room)));
            }
            self.postMessage({ t: 'turtle', id: currentRunId, ops });
        };

        self.onmessage = async ({ data: m }) => {
            if (!m) return;
            if (m.t === 'init') {
                initPromise = (async () => {
                    importScripts(PYODIDE_URL + 'pyodide.js');
                    pyodide = await loadPyodide({ indexURL: PYODIDE_URL });
                    tsInit(pyodide, m.turtlePy);
                    self.postMessage({ t: 'ready', version: pyodide.version });
                })();
                initPromise.catch((err) => {
                    self.postMessage({ t: 'fatal', msg: String(err && err.message ? err.message : err) });
                });
                return;
            }

            if (m.t === 'run') {
                try {
                    if (!initPromise) {
                        throw new Error('Worker received run before init');
                    }
                    await initPromise;
                    currentRunId = m.id;
                    currentMaxOps = Number(m.limits && m.limits.maxOps != null ? m.limits.maxOps : 3000);
                    runOps = [];
                    self.postMessage({ t: 'started', id: m.id });
                    const rawResult = tsRun(pyodide, m.code, m.limits);
                    if (rawResult.stdout) {
                        self.postMessage({ t: 'out', s: rawResult.stdout });
                    }
                    self.postMessage({
                        t: 'done',
                        id: m.id,
                        result: {
                            ok: rawResult.ok,
                            error: rawResult.error,
                            stdout: rawResult.stdout,
                            turtleOps: runOps.slice(),
                            stopped: rawResult.stopped,
                            turtleStopped: rawResult.turtleStopped,
                        },
                    });
                } catch (err) {
                    self.postMessage({ t: 'fatal', id: m.id, msg: String(err && err.message ? err.message : err) });
                }
            }
        };
    }

    function create() {
        const src = [
            `const PYODIDE_URL = ${JSON.stringify(PYODIDE_URL)};`,
            `const PY_PRELUDE = ${JSON.stringify(PY_PRELUDE)};`,
            String(tsInit),
            String(tsRun),
            `(${tsWorkerMain})();`,
        ].join('\n');
        return new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    }

    globalThis.TurtleWorker = {
        create,
        PYODIDE_URL,
        PY_PRELUDE,
    };
})();
