import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { REPO_ROOT } from './helpers.mjs';

globalThis.window = globalThis;
for (const file of ['checks.js', 'explain.js', 'ghost.js']) {
  vm.runInThisContext(fs.readFileSync(`${REPO_ROOT}/static/turtle/js/${file}`, 'utf8'), { filename: file });
}
const C = globalThis.TurtleChecks;
assert.equal(C.ran({ ok: true }), true);
assert.equal(C.ran({ ok: true, stopped: 'op-limit' }), true);
assert.equal(C.ran({ ok: false, error: {} }), false);
const circle = { turtleOps: [{ op: 'poly', circleRadius: 150, points: Array.from({ length: 20 }, () => [0, 0]) }] };
assert.equal(C.drewCircle(circle, 150), true);
assert.equal(C.drewCircle(circle, 120), false);
assert.equal(C.usedColor({ turtleOps: [{ op: 'dot', color: '#00ff00' }] }, 'green'), true);
assert.equal(C.usedFill({ turtleOps: [{ op: 'dot', color: 'red' }] }, 'red'), false);
const sample = { turtleOps: [{ op: 'dot', x: 10, y: 20, size: 8 }, { op: 'poly', closed: true, points: [[0, 0], [2, 2], [4, 0]] }], stopped: 'op-limit' };
assert.equal(C.countDots(sample), 1);
assert.deepEqual(C.boundingBox(sample), { minX: 0, maxX: 14, minY: 0, maxY: 24 });
assert.equal(C.drewPoly(sample), true);
assert.equal(C.stopped(sample), true);
const shim = fs.readFileSync(`${REPO_ROOT}/static/turtle/py/turtle.py`, 'utf8');
for (const [name, hex] of Object.entries({ green: '#00ff00', red: '#ff0000', blue: '#0000ff', chocolate: '#d2691e' })) {
  assert.equal(C.colour(name), hex);
  assert.match(shim, new RegExp(`['\"]${name}['\"]\\s*:\\s*['\"]${hex}['\"]`), `shim colour alias ${name}`);
}
for (const project of ['snowman', 'tree']) {
  const data = fs.readFileSync(`${REPO_ROOT}/data/turtle/${project}.yaml`, 'utf8');
  const steps = [...data.matchAll(/^\s*- id: (.+)$/gm)].map(m => m[1]);
  const code = fs.readFileSync(`${REPO_ROOT}/static/turtle/js/tutorials/${project}-checks.js`, 'utf8');
  for (const id of steps) assert.ok(code.includes(`${id}:`), `${project}: missing check for ${id}`);
  const cumulative = project === 'snowman' ? 'code/snowman.py' : 'code/christmas-tree.py';
  assert.deepEqual(globalThis.TurtleExplain.missing(fs.readFileSync(`${REPO_ROOT}/${cumulative}`, 'utf8')), []);
}
assert.equal(typeof globalThis.TurtleGhost.create, 'function');
console.log('PASS helper contracts');
