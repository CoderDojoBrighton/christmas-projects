/**
 * TurtleChecks - helper functions used by the tutorial check files.
 *
 * Check files call these helpers by their bare global names once studio.js
 * runs Object.assign(window, window.TurtleChecks):
 *   ran, hasOp, ops, drewCircle, usedColor, usedFill, countDots, drewPoly,
 *   usedCode, printed, boundingBox, stopped, countCircles, countPolys,
 *   countFilled, colour
 */
(() => {
    'use strict';

    // Keep the named colours in sync with _TS_COLORS in static/turtle/py/turtle.py.
    const COLORS = {
        green: '#00ff00',
        purple: '#a020f0',
        brown: '#a52a2a',
        pink: '#ffc0cb',
        orange: '#ffa500',
        skyblue: '#87ceeb',
        chocolate: '#d2691e',
        white: '#ffffff',
        black: '#000000',
        red: '#ff0000',
        yellow: '#ffff00',
        blue: '#0000ff',
        // Other common CSS/Tk names so future tutorials can use them too.
        gray: '#808080',
        grey: '#808080',
        lime: '#00ff00',
        cyan: '#00ffff',
        aqua: '#00ffff',
        magenta: '#ff00ff',
        fuchsia: '#ff00ff',
        maroon: '#800000',
        navy: '#000080',
        olive: '#808000',
        silver: '#c0c0c0',
        teal: '#008080',
        gold: '#ffd700',
        violet: '#ee82ee',
        turquoise: '#40e0d0',
        salmon: '#fa8072',
        coral: '#ff7f50',
        crimson: '#dc143c',
        indigo: '#4b0082',
        khaki: '#f0e68c',
        lavender: '#e6e6fa',
        tan: '#d2b48c',
        beige: '#f5f5dc',
        ivory: '#fffff0',
        plum: '#dda0dd',
        orchid: '#da70d6',
        sienna: '#a0522d',
        tomato: '#ff6347',
    };

    function colour(value) {
        let c = String(value == null ? '' : value).trim().toLowerCase();
        if (!c) return '';
        if (Object.prototype.hasOwnProperty.call(COLORS, c)) return COLORS[c];
        if (/^#[\da-f]{3}$/.test(c)) {
            c = '#' + c.slice(1).split('').map((ch) => ch + ch).join('');
        }
        if (/^#[\da-f]{6}$/.test(c)) return c;
        // Tk/CSS sometimes allow rgb(...) tuples already converted by turtle.py;
        // anything else compares as its lower-cased self.
        return c;
    }

    const ops = (e, kind) => (e && Array.isArray(e.turtleOps) ? e.turtleOps : [])
        .filter((op) => op && (kind == null || op.op === kind));
    const polys = (e) => ops(e, 'poly');

    function ran(e) {
        if (!e || e.error) return false;
        // A stopped/timeout run is a successful run for step checks.
        return !!(e.ok || e.stopped || e.timeout);
    }

    function hasOp(e, kind) {
        return ops(e, kind).length > 0;
    }

    function drewCircle(e, radius) {
        const want = Number(radius);
        if (!Number.isFinite(want)) return false;
        return polys(e).some((p) => {
            const r = Number(p.circleRadius);
            return Number.isFinite(r) && Math.abs(r - want) <= 1 && (p.points || []).length >= 12;
        });
    }

    function usedColor(e, color) {
        const want = colour(color);
        if (!want) return false;
        return ops(e).some((op) => [op.color, op.fill].some((v) => v != null && colour(v) === want));
    }

    function usedFill(e, color) {
        const want = colour(color);
        if (!want) return false;
        return ops(e).some((op) => op.fill != null && colour(op.fill) === want);
    }

    function countDots(e, color) {
        const want = color == null ? null : colour(color);
        return ops(e, 'dot').filter((op) => want == null || colour(op.color) === want).length;
    }

    function drewPoly(e, minPoints = 3) {
        const min = Number(minPoints);
        return polys(e).some((p) => Boolean(p.closed) && (p.points || []).length >= (Number.isFinite(min) ? min : 3));
    }

    function usedCode(e, regex) {
        if (!e || !regex) return false;
        const re = regex instanceof RegExp ? regex : new RegExp(String(regex));
        re.lastIndex = 0;
        return re.test(String(e.code || ''));
    }

    function printed(e, regex) {
        if (!e || !regex) return false;
        const re = regex instanceof RegExp ? regex : new RegExp(String(regex));
        re.lastIndex = 0;
        return re.test(String(e.stdout || ''));
    }

    function boundingBox(e) {
        const xs = [];
        const ys = [];
        for (const op of ops(e)) {
            if (op.op === 'poly') {
                for (const pt of op.points || []) {
                    const x = Number(pt[0]);
                    const y = Number(pt[1]);
                    if (Number.isFinite(x) && Number.isFinite(y)) {
                        xs.push(x);
                        ys.push(y);
                    }
                }
            } else if (op.op === 'dot') {
                const x = Number(op.x);
                const y = Number(op.y);
                const r = Number(op.size || 0) / 2;
                if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(r)) {
                    xs.push(x - r, x + r);
                    ys.push(y - r, y + r);
                }
            }
        }
        if (!xs.length) return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
        return {
            minX: Math.min(...xs),
            maxX: Math.max(...xs),
            minY: Math.min(...ys),
            maxY: Math.max(...ys),
        };
    }

    function stopped(e) {
        return !!(e && (e.stopped || e.timeout));
    }

    function countCircles(e, radius) {
        const want = radius == null ? null : Number(radius);
        return polys(e).filter((p) => {
            const r = Number(p.circleRadius);
            if (!Number.isFinite(r) || (p.points || []).length < 12) return false;
            return want == null || Math.abs(r - want) <= 1;
        }).length;
    }

    function countPolys(e) {
        return polys(e).filter((p) => Boolean(p.closed) && p.fill != null && p.fill !== '').length;
    }

    function countFilled(e, color) {
        const want = color == null ? null : colour(color);
        return polys(e).filter((p) => Boolean(p.closed) && p.fill != null && p.fill !== ''
            && (want == null || colour(p.fill) === want)).length;
    }

    globalThis.TurtleChecks = {
        colours: COLORS,
        colour,
        ops,
        ran,
        hasOp,
        drewCircle,
        usedColor,
        usedFill,
        countDots,
        drewPoly,
        usedCode,
        printed,
        boundingBox,
        stopped,
        countCircles,
        countPolys,
        countFilled,
    };
})();
