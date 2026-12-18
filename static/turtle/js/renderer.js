/**
 * TurtleRenderer - Canvas renderer with animated playback, instant mode, and DPR resize.
 *
 * Exposes global window.TurtleRenderer with TurtleRenderer.create(canvas).
 */
(() => {
    'use strict';

    const RATE = [0, 1, 2, 3, 5, 8, 13, 20, 32, 50, 80];
    const TICK_DELAY = [0, 70, 55, 40, 28, 20, 14, 8, 4, 0, 0];
    const MAX_DRAWN_OPS = 3000;
    const MAX_PENDING_OPS = 6000;
    const DROP_PENDING_COUNT = 1000;

    function create(canvas) {
        if (!canvas) {
            throw new Error('TurtleRenderer.create(canvas) requires a canvas element');
        }
        const ctx = canvas.getContext('2d');

        let world = { xMin: -500, xMax: 500, yMin: -500, yMax: 500 };
        let resetBg = '#ffffff';
        let currentBg = '#ffffff';
        let currentTitle = '';
        let cursor = null;

        let viewW = 600;
        let viewH = 600;
        let dpr = 1;
        let scale = 1;
        let ox = 0;
        let oy = 0;

        let speed = 4;
        let pending = [];
        let drawnOps = [];
        let rafId = null;
        let timerId = null;
        let drainWaiters = [];

        function computeTransform() {
            const worldW = Math.max(1e-6, world.xMax - world.xMin);
            const worldH = Math.max(1e-6, world.yMax - world.yMin);
            const pad = Math.max(8, 0.04 * Math.min(viewW, viewH));
            const availW = Math.max(1, viewW - 2 * pad);
            const availH = Math.max(1, viewH - 2 * pad);
            scale = Math.min(availW / worldW, availH / worldH);
            ox = (viewW - worldW * scale) / 2;
            oy = (viewH - worldH * scale) / 2;
        }

        function toScreen(x, y) {
            return {
                x: ox + (x - world.xMin) * scale,
                y: viewH - oy - (y - world.yMin) * scale,
            };
        }

        function fillBackground(color) {
            if (!ctx) return;
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, viewW, viewH);
        }

        function drawPoly(op) {
            const pts = op.points || [];
            if (pts.length < 2 || !ctx) return;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.beginPath();
            const first = toScreen(pts[0][0], pts[0][1]);
            ctx.moveTo(first.x, first.y);
            for (let i = 1; i < pts.length; i++) {
                const p = toScreen(pts[i][0], pts[i][1]);
                ctx.lineTo(p.x, p.y);
            }
            if (op.closed) ctx.closePath();
            if (op.fill) {
                ctx.fillStyle = op.fill;
                ctx.fill();
            }
            if (op.stroke !== false) {
                ctx.strokeStyle = op.color || '#000000';
                ctx.lineWidth = Math.max(1, (op.width || 1) * scale);
                ctx.stroke();
            }
        }

        function drawDot(op) {
            if (!ctx) return;
            const p = toScreen(op.x, op.y);
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(0, (op.size / 2) * scale), 0, Math.PI * 2);
            ctx.fillStyle = op.color || '#000000';
            ctx.fill();
        }

        function drawText(op) {
            if (!ctx) return;
            const p = toScreen(op.x, op.y);
            const size = Number(op.size) || 8;
            ctx.font = `${size}px sans-serif`;
            ctx.fillStyle = op.color || '#000000';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(String(op.text != null ? op.text : ''), p.x, p.y);
        }

        function drawCursor() {
            if (!ctx || !cursor || !cursor.visible) return;
            const p = toScreen(cursor.x, cursor.y);
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(-Number(cursor.heading || 0) * Math.PI / 180);
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            // The nib points east at heading zero, matching Python Turtle.
            ctx.beginPath();
            ctx.moveTo(23, 0);
            ctx.lineTo(13, -6.5);
            ctx.lineTo(-14, -6.5);
            ctx.lineTo(-18, 0);
            ctx.lineTo(-14, 6.5);
            ctx.lineTo(13, 6.5);
            ctx.closePath();
            ctx.fillStyle = '#ef233c';
            ctx.strokeStyle = '#111827';
            ctx.lineWidth = 3;
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(23, 0);
            ctx.lineTo(13, -6.5);
            ctx.lineTo(13, 6.5);
            ctx.closePath();
            ctx.fillStyle = '#fbbf24';
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-7, -5.5);
            ctx.lineTo(8, -5.5);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
        }

        function applyOp(op, record) {
            if (!op) return;
            if (record && op.op !== 'cursor' && op.op !== 'pause') {
                if (drawnOps.length >= MAX_DRAWN_OPS) {
                    drawnOps.shift();
                }
                drawnOps.push(op);
            }
            switch (op.op) {
                case 'poly':
                case 'polySegment':
                    drawPoly(op);
                    cursor = {
                        x: Number(op.penX),
                        y: Number(op.penY),
                        heading: Number(op.penHeading) || 0,
                        visible: op.penVisible !== false,
                    };
                    if (record) redraw();
                    break;
                case 'polyFill':
                    drawPoly(op);
                    break;
                case 'dot':
                    drawDot(op);
                    break;
                case 'text':
                    drawText(op);
                    break;
                case 'bgcolor':
                    currentBg = op.color || '#ffffff';
                    fillBackground(currentBg);
                    break;
                case 'title':
                    currentTitle = op.text != null ? String(op.text) : '';
                    break;
                case 'cursor':
                    cursor = { x: Number(op.x) || 0, y: Number(op.y) || 0, heading: Number(op.heading) || 0, visible: op.visible !== false };
                    if (record) redraw();
                    else drawCursor();
                    break;
                case 'pause':
                    if (cursor) cursor.visible = false;
                    if (record) redraw();
                    break;
                case 'reset':
                    if (op.world) world = op.world;
                    resetBg = op.bgcolor || '#ffffff';
                    currentBg = resetBg;
                    if (op.title != null) currentTitle = String(op.title);
                    computeTransform();
                    fillBackground(currentBg);
                    break;
                default:
                    break;
            }
        }

        function redraw() {
            // Replaying recorded drawing operations updates the cursor as a
            // side effect. Keep the live cursor state so pen moves and hide()
            // aren't reverted to the position from an earlier line segment.
            const liveCursor = cursor ? { ...cursor } : null;
            currentBg = resetBg;
            fillBackground(resetBg);
            for (let i = 0; i < drawnOps.length; i++) {
                applyOp(drawnOps[i], false);
            }
            cursor = liveCursor;
            drawCursor();
        }

        function fit() {
            const rect = typeof canvas.getBoundingClientRect === 'function'
                ? canvas.getBoundingClientRect()
                : { width: canvas.width || 600, height: canvas.height || 600 };
            const w = rect.width > 0 ? rect.width : (canvas.clientWidth || canvas.width || 600);
            const h = rect.height > 0 ? rect.height : (canvas.clientHeight || canvas.height || 600);
            const nextDpr = Math.min(2, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
            const bw = Math.max(1, Math.round(w * nextDpr));
            const bh = Math.max(1, Math.round(h * nextDpr));
            viewW = w;
            viewH = h;
            dpr = nextDpr;
            if (canvas.width !== bw) canvas.width = bw;
            if (canvas.height !== bh) canvas.height = bh;
            if (ctx) {
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            }
            computeTransform();
            redraw();
        }

        function notifyDrained() {
            const waiters = drainWaiters.splice(0);
            for (let i = 0; i < waiters.length; i++) {
                waiters[i]();
            }
            if (typeof api.onDrain === 'function') {
                api.onDrain();
            }
        }

        function cancelRaf() {
            if (rafId !== null) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
            if (timerId !== null) {
                clearTimeout(timerId);
                timerId = null;
            }
        }

        function scheduleTick(delay = TICK_DELAY[speed]) {
            if (delay > 0) {
                timerId = setTimeout(tick, delay);
            } else {
                rafId = requestAnimationFrame(tick);
            }
        }

        function drainImmediate() {
            cancelRaf();
            if (!pending.length) {
                notifyDrained();
                return;
            }
            const batch = pending.splice(0);
            for (let i = 0; i < batch.length; i++) {
                applyOp(batch[i], true);
            }
            notifyDrained();
        }

        function tick() {
            rafId = null;
            timerId = null;
            if (!pending.length) {
                notifyDrained();
                return;
            }
            if (speed === 0) {
                drainImmediate();
                return;
            }
            const count = RATE[speed] || 5;
            let pause = 0;
            for (let i = 0; i < count && pending.length; i++) {
                const op = pending.shift();
                applyOp(op, true);
                if (op.op === 'polySegment') {
                    pause = Math.max(16, TICK_DELAY[speed] || 16);
                    break;
                }
                if (op.op === 'cursor' && op.visible !== false) {
                    pause = Math.max(16, TICK_DELAY[speed] || 16);
                    break;
                }
            }
            if (pending.length > 0) {
                scheduleTick(pause || undefined);
            } else {
                notifyDrained();
            }
        }

        function reset(newWorld, bgcolor) {
            cancelRaf();
            pending = [];
            drawnOps = [];
            if (newWorld) {
                world = {
                    xMin: Number(newWorld.xMin),
                    xMax: Number(newWorld.xMax),
                    yMin: Number(newWorld.yMin),
                    yMax: Number(newWorld.yMax),
                };
            }
            resetBg = bgcolor || '#ffffff';
            currentBg = resetBg;
            currentTitle = '';
            cursor = { x: 0, y: 0, heading: 0, visible: true };
            fit();
            const waiters = drainWaiters.splice(0);
            for (let i = 0; i < waiters.length; i++) {
                waiters[i]();
            }
        }

        function setBgcolor(color) {
            applyOp({ op: 'bgcolor', color: color || '#ffffff' }, true);
        }

        function setTitle(text) {
            currentTitle = text != null ? String(text) : '';
            return currentTitle;
        }

        function push(ops) {
            if (!ops || !ops.length) return;
            for (let i = 0; i < ops.length; i++) {
                const op = ops[i];
                if (op && op.op === 'poly' && Array.isArray(op.points) && op.points.length > 1) {
                    const points = op.points;
                    const segmentCount = points.length - 1 + (op.closed ? 1 : 0);
                    for (let j = 0; j < segmentCount; j++) {
                        const from = points[j % points.length];
                        const to = points[(j + 1) % points.length];
                        const segmentHeading = Math.atan2(to[1] - from[1], to[0] - from[0]) * 180 / Math.PI;
                        pending.push({
                            op: 'polySegment', points: [from, to], color: op.color, width: op.width, closed: false,
                            penX: to[0], penY: to[1],
                            penHeading: op.circleRadius != null ? segmentHeading : (op.heading == null ? segmentHeading : op.heading),
                            penVisible: op.visible,
                        });
                    }
                    if (op.fill) pending.push({ ...op, op: 'polyFill', stroke: false });
                } else {
                    pending.push(op);
                }
            }
            if (pending.length > MAX_PENDING_OPS) {
                pending.splice(0, DROP_PENDING_COUNT);
            }
            if (speed === 0) {
                drainImmediate();
            } else if (rafId === null && timerId === null) {
                scheduleTick();
            }
        }

        function pushInstant(ops) {
            cancelRaf();
            if (pending.length > 0) {
                const queued = pending.splice(0);
                for (let i = 0; i < queued.length; i++) {
                    applyOp(queued[i], true);
                }
            }
            if (ops && ops.length) {
                for (let i = 0; i < ops.length; i++) {
                    applyOp(ops[i], true);
                }
            }
            notifyDrained();
        }

        function setSpeed(n) {
            const parsed = Number(n);
            if (!Number.isFinite(parsed)) return;
            speed = Math.max(0, Math.min(10, Math.round(parsed)));
            if (speed === 0 && (pending.length > 0 || rafId !== null || timerId !== null)) {
                drainImmediate();
            }
        }

        function stop() {
            cancelRaf();
            pending = [];
            const waiters = drainWaiters.splice(0);
            for (let i = 0; i < waiters.length; i++) {
                waiters[i]();
            }
        }

        function clear() {
            fillBackground(currentBg);
        }

        function isDraining() {
            return pending.length > 0 || rafId !== null || timerId !== null;
        }

        function whenDrained(timeoutMs = 5000) {
            if (!isDraining()) {
                return Promise.resolve();
            }
            return new Promise((resolve) => {
                let done = false;
                let timer = null;
                const finish = () => {
                    if (done) return;
                    done = true;
                    if (timer !== null) clearTimeout(timer);
                    const idx = drainWaiters.indexOf(finish);
                    if (idx !== -1) drainWaiters.splice(idx, 1);
                    resolve();
                };
                drainWaiters.push(finish);
                if (timeoutMs > 0) {
                    timer = setTimeout(finish, timeoutMs);
                }
            });
        }

        let ro = null;
        let resizeListener = null;
        if (typeof ResizeObserver !== 'undefined') {
            ro = new ResizeObserver(() => {
                fit();
            });
            ro.observe(canvas);
        } else if (typeof window !== 'undefined' && window.addEventListener) {
            resizeListener = () => fit();
            window.addEventListener('resize', resizeListener);
        }

        function destroy() {
            stop();
            if (ro) {
                ro.disconnect();
                ro = null;
            }
            if (resizeListener && typeof window !== 'undefined') {
                window.removeEventListener('resize', resizeListener);
                resizeListener = null;
            }
        }

        fit();

        const api = {
            reset,
            setBgcolor,
            setTitle,
            getTitle: () => currentTitle,
            push,
            pushInstant,
            setSpeed,
            stop,
            clear,
            fit,
            isDraining,
            whenDrained,
            destroy,
            onDrain: null,
        };
        return api;
    }

    globalThis.TurtleRenderer = { create };
})();
