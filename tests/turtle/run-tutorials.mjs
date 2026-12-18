import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadTurtle, REPO_ROOT } from './helpers.mjs';

const { py, run } = await loadTurtle();

function readProjectCode(relPath) {
    return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

// 1. Snowman
{
    const code = readProjectCode('code/snowman.py');
    const res = await run(code, { maxOps: 3000, maxMs: 60000 });
    assert.equal(res.ok, true);
    assert.equal(res.stopped, null);
    assert.equal(res.error, null);

    const bgOps = res.ops.filter((op) => op.op === 'bgcolor');
    assert.equal(bgOps.length, 1);
    assert.equal(bgOps[0].color, '#87ceeb');

    const titleOps = res.ops.filter((op) => op.op === 'title');
    assert.ok(titleOps.some((op) => op.text === 'Snowman!'));

    const polys = res.ops.filter((op) => op.op === 'poly');
    assert.ok(polys.some((op) => op.fill === '#ffffff' && op.circleRadius === 150));
    assert.ok(polys.some((op) => op.circleRadius === 100));
    assert.ok(polys.some((op) => op.circleRadius === 70));

    let minY = Infinity;
    let maxY = -Infinity;
    for (const op of polys) {
        for (const [, y] of op.points) {
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
        }
    }
    assert.ok(minY <= -393 && minY >= -397, `expected base bottom near -395, got ${minY}`);
    assert.ok(maxY >= 220, `expected hat top >= 220, got ${maxY}`);

    const dots = res.ops.filter((op) => op.op === 'dot');
    assert.equal(dots.length, 0);

    const buttonOrEyePolys = polys.filter((op) => op.fill === '#000000' && op.circleRadius === 8);
    assert.ok(buttonOrEyePolys.length >= 5);

    assert.ok(polys.some((op) => op.fill === '#ffa500'));
    assert.ok(polys.some((op) => op.fill === '#ff0000'));
    assert.ok(polys.some((op) => op.color === '#d2691e'));
    assert.ok(res.ops.length >= 30 && res.ops.length <= 3000, `unexpected snowman ops: ${res.ops.length}`);

    console.log(`PASS snowman: ${res.ops.length} ops, minY=${minY.toFixed(1)}, maxY=${maxY.toFixed(1)}`);
}

// 2. Tree
{
    const code = readProjectCode('code/christmas-tree.py');
    const res = await run(code, { maxOps: 3000, maxMs: 60000 });
    assert.equal(res.ok, true);
    assert.equal(res.error, null);
    assert.equal(res.stopped, 'op-limit');

    const polys = res.ops.filter((op) => op.op === 'poly');
    const greenFills = polys.filter((op) => op.fill === '#00ff00');
    assert.ok(greenFills.length >= 3);
    assert.ok(polys.some((op) => op.fill === '#a52a2a'));
    assert.ok(polys.some((op) => op.fill === '#ffff00'));

    const dots = res.ops.filter((op) => op.op === 'dot');
    assert.ok(dots.length >= 100, `expected >= 100 dots, got ${dots.length}`);
    const baublePalette = new Set(['#0000ff', '#a020f0', '#ff0000', '#ffff00', '#ffc0cb', '#ffa500']);
    const seenPalette = new Set(dots.map((d) => d.color).filter((c) => baublePalette.has(c)));
    assert.ok(seenPalette.size >= 2);
    assert.ok(res.ops.length >= 200 && res.ops.length <= 3100, `unexpected tree ops: ${res.ops.length}`);

    console.log(`PASS tree: ${res.ops.length} ops (${dots.length} dots), stopped=${res.stopped}`);
}

// 3. Errors
{
    const divZero = await run('import turtle\n1/0\n');
    assert.equal(divZero.ok, false);
    assert.equal(divZero.error?.type, 'ZeroDivisionError');
    assert.equal(divZero.error?.line, 2);

    const undef = await run('import turtle\nt.forward(10)\n');
    assert.equal(undef.ok, false);
    assert.equal(undef.error?.type, 'NameError');
    assert.equal(undef.error?.line, 2);

    const badImport = await run('import turle\n');
    assert.equal(badImport.ok, false);
    assert.equal(badImport.error?.type, 'ModuleNotFoundError');
    assert.equal(badImport.error?.line, 1);

    const inputErr = await run('input("name?")\n');
    assert.equal(inputErr.ok, false);
    assert.equal(inputErr.error?.type, 'RuntimeError');
    assert.match(inputErr.error?.msg || '', /browser/i);

    console.log('PASS errors: ZeroDivisionError, NameError, ModuleNotFoundError, input()');
}

// 4. Shim unit checks
{
    const circleRes = await run(`
import turtle
t = turtle.Turtle()
t.left(37)
start_pos = t.position()
start_h = t.heading()
t.circle(50)
end_pos = t.position()
end_h = t.heading()
print(f"{abs(end_pos[0]-start_pos[0]):.12f},{abs(end_pos[1]-start_pos[1]):.12f},{abs(end_h-start_h):.12f}")
`);
    assert.equal(circleRes.ok, true);
    const [dx, dy, dh] = circleRes.stdout.trim().split(',').map(Number);
    assert.ok(dx < 1e-6 && dy < 1e-6 && dh < 1e-6);

    const moveRes = await run(`
import turtle
t = turtle.Turtle()
t.forward(100)
p1 = t.position()
t.home()
t.left(90)
t.forward(100)
p2 = t.position()
print(f"{p1[0]:.6f},{p1[1]:.6f},{p2[0]:.6f},{p2[1]:.6f}")
`);
    assert.equal(moveRes.ok, true);
    const [x1, y1, x2, y2] = moveRes.stdout.trim().split(',').map(Number);
    assert.ok(Math.abs(x1 - 100) < 1e-6 && Math.abs(y1) < 1e-6);
    assert.ok(Math.abs(x2) < 1e-6 && Math.abs(y2 - 100) < 1e-6);

    const setposUp = await run(`
import turtle
t = turtle.Turtle()
t.up()
t.setposition(10, 20)
`);
    assert.equal(setposUp.ok, true);
    assert.equal(setposUp.ops.filter((op) => op.op === 'poly').length, 0);

    const setposDown = await run(`
import turtle
t = turtle.Turtle()
t.setposition(10, 20)
`);
    assert.equal(setposDown.ok, true);
    const setposPolys = setposDown.ops.filter((op) => op.op === 'poly');
    assert.equal(setposPolys.length, 1);
    assert.deepEqual(setposPolys[0].points, [[0, 0], [10, 20]]);

    const colorFillRes = await run(`
import turtle
t = turtle.Turtle()
t.color('red')
t.pencolor('blue')
t.begin_fill()
t.fd(50)
t.lt(90)
t.fd(50)
t.end_fill()
`);
    assert.equal(colorFillRes.ok, true);
    const fillPolys = colorFillRes.ops.filter((op) => op.op === 'poly');
    assert.equal(fillPolys.length, 1);
    assert.equal(fillPolys[0].closed, true);
    assert.equal(fillPolys[0].color, '#0000ff');
    assert.equal(fillPolys[0].fill, '#ff0000');

    const doneRes = await run('import turtle\nturtle.done()\n');
    assert.equal(doneRes.ok, true);

    const edgeRes = await run(`
import turtle
t = turtle.Turtle()
try:
    t.setposition(1)
    raise AssertionError('expected TypeError for setposition(1)')
except TypeError:
    pass
try:
    t.circle()
    raise AssertionError('expected TypeError for circle()')
except TypeError:
    pass
t.speed(7)
assert t.speed() == 7
t.color(255, 0, 128)
assert t.pencolor() == '#ff0080'
t.write('hi')
`);
    assert.equal(edgeRes.ok, true);
    assert.equal(edgeRes.ops.length, 1);
    assert.equal(edgeRes.ops[0].op, 'text');
    assert.equal(edgeRes.ops[0].text, 'hi');

    // _ts_reset() clears ops and state across runs in the same Python process
    const snowmanCode = readProjectCode('code/snowman.py');
    const run1 = await run(snowmanCode, { maxOps: 3000, maxMs: 60000 });
    const run2 = await run(snowmanCode, { maxOps: 3000, maxMs: 60000 });
    assert.equal(run2.ops.length, run1.ops.length);
    assert.equal(run2.ops.filter((op) => op.op === 'bgcolor').length, 1);
    assert.deepEqual(run2.ops, run1.ops);

    // Time limit triggers on non-emitting loop (speed() checks _ts_check())
    const timeLimitRes = await run(`
import turtle
t = turtle.Turtle()
while True:
    t.speed(1)
`, { maxOps: 3000, maxMs: 50 });
    assert.equal(timeLimitRes.ok, true);
    assert.equal(timeLimitRes.error, null);
    assert.equal(timeLimitRes.stopped, 'instant-limit');

    // Direct py.runPython smoke test for module-level default turtle + _ts_reset
    py.runPython(`
import turtle
turtle._ts_reset()
turtle.forward(50)
assert abs(turtle.xcor() - 50.0) < 1e-6
turtle._ts_reset()
assert abs(turtle.xcor()) < 1e-6
`);

    console.log('PASS shim unit checks');
}

// 5. Tutorial consistency (Phase 3)
{
    const yamlDir = path.join(REPO_ROOT, 'data/turtle');
    const yamlFiles = fs.existsSync(yamlDir)
        ? fs.readdirSync(yamlDir).filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'))
        : [];
    if (yamlFiles.length === 0) {
        console.log('SKIP: no data/turtle files yet');
    } else {
        console.log(`Found ${yamlFiles.length} data/turtle YAML file(s)`);
    }
}
