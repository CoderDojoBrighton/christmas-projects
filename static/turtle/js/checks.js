(() => {
  'use strict';
  const COLORS = { black:'#000000', white:'#ffffff', red:'#ff0000', green:'#00ff00', lime:'#00ff00', blue:'#0000ff', yellow:'#ffff00', orange:'#ffa500', brown:'#a52a2a', chocolate:'#d2691e', gray:'#808080', grey:'#808080', purple:'#800080', pink:'#ffc0cb', cyan:'#00ffff', magenta:'#ff00ff', gold:'#ffd700' };
  function colour(value) { let c = String(value == null ? '' : value).trim().toLowerCase(); if (COLORS[c]) return COLORS[c]; if (/^#[\da-f]{3}$/i.test(c)) c = '#' + [...c.slice(1)].map(x => x+x).join(''); return c; }
  const ops = (e, kind) => (e && Array.isArray(e.turtleOps) ? e.turtleOps : []).filter(op => op && (!kind || op.op === kind));
  const polys = e => ops(e, 'poly');
  const ran = e => !!(e && e.ok && !e.error);
  const hasOp = (e, kind) => ops(e, kind).length > 0;
  const drewCircle = (e, radius) => polys(e).some(p => Math.abs(Number(p.circleRadius) - radius) <= 1 && (p.points || []).length >= 12);
  const usedColor = (e, c) => ops(e).some(op => [op.color, op.fill].some(v => v != null && colour(v) === colour(c)));
  const usedFill = (e, c) => ops(e).some(op => op.fill != null && colour(op.fill) === colour(c));
  const countDots = (e, c) => ops(e, 'dot').filter(op => c == null || colour(op.color) === colour(c)).length;
  const drewPoly = (e, n = 3) => polys(e).some(p => p.closed && (p.points || []).length >= n);
  const usedCode = (e, re) => { if (!e || !(re instanceof RegExp)) return false; re.lastIndex = 0; return re.test(e.code || ''); };
  const printed = (e, re) => { if (!e || !(re instanceof RegExp)) return false; re.lastIndex = 0; return re.test(e.stdout || ''); };
  function boundingBox(e) { const xs = [], ys = []; for (const op of ops(e)) { if (op.op === 'poly') for (const pt of op.points || []) { xs.push(+pt[0]); ys.push(+pt[1]); } else if (op.op === 'dot') { const r = (+op.size || 0)/2; xs.push(+op.x-r,+op.x+r); ys.push(+op.y-r,+op.y+r); } } return xs.length ? { minX:Math.min(...xs), maxX:Math.max(...xs), minY:Math.min(...ys), maxY:Math.max(...ys) } : { minX:0,maxX:0,minY:0,maxY:0 }; }
  const stopped = e => !!(e && (e.stopped || e.timeout));
  const countCircles = (e, radius) => polys(e).filter(p => Math.abs(Number(p.circleRadius) - radius) <= 1 && (p.points || []).length >= 12).length;
  const countPolys = e => polys(e).filter(p => p.closed && p.fill).length;
  const countFilled = (e, c) => polys(e).filter(p => p.closed && p.fill && (c == null || colour(p.fill) === colour(c))).length;
  globalThis.TurtleChecks = { colour, ops, ran, hasOp, drewCircle, usedColor, usedFill, countDots, drewPoly, usedCode, printed, boundingBox, stopped, countCircles, countPolys, countFilled };
})();
