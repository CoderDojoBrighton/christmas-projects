import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { parseYaml } from './yaml.mjs';
import { REPO_ROOT } from './helpers.mjs';

const root=REPO_ROOT;
globalThis.window=globalThis;
const editorSource=fs.readFileSync(path.join(root,'static/turtle/js/editor.js'),'utf8');
const studioSource=fs.readFileSync(path.join(root,'static/turtle/js/studio.js'),'utf8');
const ghostSource=fs.readFileSync(path.join(root,'static/turtle/js/ghost.js'),'utf8');
assert.match(editorSource,/addLineWidget\(line, spacer/,'editor should include the full ghost block in its scrollable height');
assert.match(editorSource,/currentExpected\.startsWith\(current\)/,'editor should show the active ghost suffix only while typed code matches its prefix');
assert.match(editorSource,/const later = expected\.slice\(currentIndex \+ 1\)/,'editor should keep later step lines visible when the active line does not match');
assert.match(editorSource,/code\.slice\(leadingNewlines\)/,'editor should recover ghost matching from saved leading blank lines');
assert.match(editorSource,/className = 'ts-editor-ghost'/,'full ghost text should use its dedicated styling');
assert.match(editorSource,/activeLine\.textContent = lines\.shift\(\)/,'editor should render the active suffix once at the cursor');
assert.match(ghostSource,/editor\.setGhost\(wanted, starter\)/,'the full step ghost and starter should be passed to the editor');
assert.doesNotMatch(studioSource,/setShadow|Faint shadow text/,'studio should not use the old single-line shadow behavior');
await import('../../static/turtle/js/explain.js');
for (const file of ['snowman','tree']) {
  const data=parseYaml(fs.readFileSync(path.join(root,`data/turtle/${file}.yaml`),'utf8'));
  assert.equal(data.id,file,`${file}: id must match filename`);
  const canonical=file==='tree'?'christmas-tree.py':'snowman.py';
  assert.equal(data.filename,canonical,`${file}: filename must match project`);
  assert.ok(typeof data.prelude==='string'&&data.prelude.trim(),`${file}: missing prelude`);
  assert.ok(!data.steps.some(s=>s.id==='setup'),`${file}: setup step must be removed`);
  for (const step of data.steps) {
    assert.ok(step.code.startsWith(data.prelude),`${file}/${step.id}: code must start with the prelude`);
    assert.ok(!step.ghost.includes('import turtle'),`${file}/${step.id}: ghost code must not include the prelude`);
  }
  assert.ok(data.id&&data.title&&data.filename,`${file}: missing metadata`);
  assert.ok(data.world.xMin<data.world.xMax&&data.world.yMin<data.world.yMax,`${file}: invalid world`);
  assert.ok(Array.isArray(data.steps)&&data.steps.length,`${file}: no steps`);
  for (let i=0;i<data.steps.length;i++) {
    assert.equal(typeof data.steps[i].shadow==='string'&&data.steps[i].shadow.trim()!=='' ,i<3,`${file}/${data.steps[i].id}: shadow hints should be present only for the first three steps`);
  }
  const ids=new Set();
  for (let i=0;i<data.steps.length;i++) {
    const step=data.steps[i];
    for (const key of ['id','title','code','ghost','learn']) assert.ok(typeof step[key]==='string'&&step[key].trim(),`${file}/${step.id}: missing ${key}`);
    assert.ok(Array.isArray(step.concepts),`${file}/${step.id}: concepts must be a list`);
    assert.equal(typeof step.explainOpen,'boolean',`${file}/${step.id}: explainOpen must be boolean`);
    const knownConcepts=new Set(['angle','arguments','call','colour','comment','condition','done','dot','fill','function','import','list','loop','method','number','pen','position','range','screen','speed','variable','while']);
    for(const concept of step.concepts)assert.ok(knownConcepts.has(concept),`${file}/${step.id}: unknown concept ${concept}`);
    assert.ok(Array.isArray(step.hints)&&step.hints.length>=1&&step.hints.length<=3,`${file}/${step.id}: expected 1–3 hints`);
    assert.ok(!ids.has(step.id),`${file}: duplicate step ${step.id}`);ids.add(step.id);
    assert.ok(step.mode==='append'||step.mode===undefined,`${file}/${step.id}: not append-only`);
    const ghostLines=step.ghost.trimEnd().split('\n');
    assert.ok(step.code.split('\n').some((_,n,all)=>all.slice(n,n+ghostLines.length).join('\n')===ghostLines.join('\n')),`${file}/${step.id}: ghost is not contiguous in code`);
    if(i){const previous=data.steps[i-1].code.replace(/\n*(?:# Keep the window open when done drawing\n)?turtle\.done\(\)\s*$/,'').trimEnd();assert.ok(step.code.trimStart().startsWith(previous),`${file}/${step.id}: code is not cumulative`);}
    for(const code of [step.code,step.ghost]) {
      assert.ok(code.split('\n').every(line=>!/[ \t]+$/.test(line)),`${file}/${step.id}: trailing whitespace in code`);
      const missing=globalThis.TurtleExplain.missing(code);
      assert.deepEqual(missing,[],`${file}/${step.id}: unexplained lines: ${JSON.stringify(missing)}`);
    }
    if(step.image)assert.ok(fs.existsSync(path.join(root,'static',step.image)),`${file}/${step.id}: missing image ${step.image}`);
  }
  assert.match(data.steps.at(-1).code.trimEnd(),/turtle\.done\(\)$/ ,`${file}: final tutorial code should finish with turtle.done()`);
  const checkFile=file==='tree'?'tree-checks.js':'snowman-checks.js';
  vm.runInThisContext(fs.readFileSync(path.join(root,'static/turtle/js/tutorials',checkFile),'utf8'),{filename:checkFile});
  const keys=Object.keys(globalThis.TURTLE_CHECKS[file]||{}).sort(),stepIds=data.steps.map(s=>s.id).sort();
  assert.deepEqual(keys,stepIds,`${file}: check ids differ (checks: ${keys}; steps: ${stepIds})`);
  console.log(`PASS data ${file}: ${data.steps.length} steps`);
}
