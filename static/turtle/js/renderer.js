/**
 * TurtleRenderer - Canvas renderer for turtle drawing operations.
 *
 * Phase 0 spike API (singleton, exposed as window.TurtleRenderer):
 *   init(canvas), clear(world, bgcolor), push(ops), instant(ops),
 *   stop(), setSpeed(n)
 */
window.TurtleRenderer = (() => {
    let canvas = null;
    let ctx = null;
    let opsQueue = [];
    let rafId = null;
    let speed = 4; // 0 = instant, 1..10 = rate

    // Logical backing store is fixed at 1000x1000 for the spike.
    const CW = 1000;
    const CH = 1000;

    let world = { xMin: -500, xMax: 500, yMin: -500, yMax: 500 };
    let scale = 1;
    let originX = 0; // pixel x of world.xMin after letterbox centring
    let originY = 0; // pixel y of world.yMin (top edge)

    function init(c) {
        canvas = c;
        canvas.width = CW;
        canvas.height = CH;
        ctx = canvas.getContext('2d');
    }

    function P(x, y) {
        return {
            x: originX + (x - world.xMin) * scale,
            y: CH - originY - (y - world.yMin) * scale,
        };
    }

    function clear(newWorld, bgcolor) {
        stop();
        if (newWorld) world = newWorld;
        const worldWidth = world.xMax - world.xMin;
        const worldHeight = world.yMax - world.yMin;
        const pad = 0.04 * Math.min(CW, CH);
        scale = Math.min((CW - 2 * pad) / worldWidth, (CH - 2 * pad) / worldHeight);
        const drawW = worldWidth * scale;
        const drawH = worldHeight * scale;
        originX = (CW - drawW) / 2;
        originY = (CH - drawH) / 2;
        opsQueue = [];
        if (ctx) {
            ctx.fillStyle = bgcolor || '#ffffff';
            ctx.fillRect(0, 0, CW, CH);
        }
    }

    function drawPolygon(op) {
        const points = op.points || [];
        if (points.length < 2 || !ctx) return;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        const first = P(points[0][0], points[0][1]);
        ctx.moveTo(first.x, first.y);
        for (let i = 1; i < points.length; i++) {
            const p = P(points[i][0], points[i][1]);
            ctx.lineTo(p.x, p.y);
        }
        if (op.closed) ctx.closePath();
        if (op.fill) {
            ctx.fillStyle = op.fill;
            ctx.fill();
        }
        ctx.strokeStyle = op.color || 'black';
        ctx.lineWidth = Math.max(1, (op.width || 1) * scale);
        ctx.stroke();
    }

    function drawDot(op) {
        if (!ctx) return;
        const p = P(op.x, op.y);
        ctx.beginPath();
        ctx.arc(p.x, p.y, (op.size / 2) * scale, 0, Math.PI * 2);
        ctx.fillStyle = op.color || 'black';
        ctx.fill();
    }

    function applyOp(op) {
        if (!op) return;
        switch (op.op) {
            case 'poly':
                drawPolygon(op);
                break;
            case 'dot':
                drawDot(op);
                break;
            case 'bgcolor':
                if (ctx) {
                    ctx.fillStyle = op.color;
                    ctx.fillRect(0, 0, CW, CH);
                }
                break;
            case 'title':
                // ignored in the spike
                break;
            default:
                break;
        }
    }

    function instant(ops) {
        const list = Array.isArray(ops) ? ops : [ops];
        for (const op of list) applyOp(op);
    }

    function setSpeed(n) {
        const value = Number(n);
        speed = Number.isFinite(value) ? value : 0;
    }

    function drainQueue() {
        if (!opsQueue.length) {
            rafId = null;
            return;
        }
        if (speed === 0) {
            // Instant: drain everything now.
            const batch = opsQueue;
            opsQueue = [];
            instant(batch);
            rafId = null;
            return;
        }
        // Animated: draw a few ops per frame, rate grows with speed.
        const perFrame = Math.max(1, Math.round(speed * speed));
        const batch = opsQueue.splice(0, perFrame);
        instant(batch);
        rafId = requestAnimationFrame(drainQueue);
    }

    function push(ops) {
        if (!ops || !ops.length) return;
        if (speed === 0) {
            instant(ops);
            return;
        }
        opsQueue.push(...ops);
        if (rafId === null) {
            // Start the drain loop on the next frame.
            rafId = requestAnimationFrame(drainQueue);
        }
    }

    function stop() {
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        opsQueue = [];
    }

    return { init, clear, push, instant, stop, setSpeed, P };
})();