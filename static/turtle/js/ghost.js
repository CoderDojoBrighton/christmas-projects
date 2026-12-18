(() => {
  'use strict';
  function create({ editor, container } = {}) {
    let step = null, starter = '', typed = false;
    function normalize(s) { return String(s || '').replace(/[ \t]+$/gm, '').replace(/\n+$/, ''); }
    function update(nextStep, nextStarter = '') { step = nextStep; starter = nextStarter || ''; typed = false; render(); }
    function render() {
      if (!container) return;
      container.replaceChildren(); if (!step || !step.ghost || normalize(editor.getValue()) === normalize(step.code)) return;
      const title = document.createElement('strong'); title.textContent = 'New code for this step (ghost code)'; container.append(title);
      const pre = document.createElement('pre'); pre.className = 'ts-ghost'; pre.setAttribute('aria-hidden', 'true');
      let current = editor.getValue().split('\n'); const base = starter.split('\n');
      while (base.length && !base[base.length - 1].trim()) base.pop();
      let shared = 0; while (shared < base.length && current[shared] === base[shared]) shared++;
      let attempt = current.slice(shared); while (attempt.length && (!attempt[attempt.length-1].trim() || /^\s*turtle\.done\(\)\s*(#.*)?$/.test(attempt[attempt.length-1]))) attempt.pop();
      const expected = String(step.ghost).replace(/^\n+|\n+$/g, '').split('\n'); let matched = 0;
      while (matched < attempt.length && matched < expected.length && attempt[matched] === expected[matched]) matched++;
      pre.textContent = expected.slice(matched).join('\n'); if (pre.textContent) container.append(pre);
      if (matched < attempt.length) { const note = document.createElement('p'); note.className = 'ts-ghost-note'; note.textContent = /[A-Z]/.test(attempt[matched] || '') && !/[a-z]/.test(attempt[matched] || '') ? 'Python is case-sensitive. Check the capital letters.' : 'Check the spelling and indentation of this line, then try again.'; container.append(note); }
    }
    return { update, render, typeForMe() { if (!step) return; if (step.mode === 'replace') editor.replaceAll(step.ghost || step.code || ''); else editor.insertAboveDone(step.ghost || ''); typed = true; render(); }, wasTyped: () => typed };
  }
  globalThis.TurtleGhost = { create };
})();
