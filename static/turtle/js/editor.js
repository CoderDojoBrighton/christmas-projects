(() => {
  'use strict';
  function create({ container, value = '', onChange = () => {}, onRun = () => {}, onStop = () => {}, lineNumbers = true } = {}) {
    if (!container) throw new Error('TurtleEditor requires a container');
    if (!globalThis.CodeMirror) throw new Error('CodeMirror did not load');
    const cm = CodeMirror(container, { value, mode: 'python', lineNumbers, lineWrapping: true, indentUnit: 4, tabSize: 4, indentWithTabs: false, electricChars: true,
      extraKeys: { 'Ctrl-Enter': onRun, 'Cmd-Enter': onRun, Esc: onStop } });
    cm.on('change', (_cm, change) => { if (change.origin !== 'setValue') onChange(cm.getValue(), change); });
    return {
      getValue: () => cm.getValue(),
      setValue(code, { keepCursor = false } = {}) { const cursor = keepCursor ? cm.getCursor() : null; cm.setValue(String(code || '')); if (cursor) cm.setCursor(cursor); },
      focus: () => cm.focus(), refresh: () => cm.refresh(), clearMarkers() { cm.eachLine(line => { const h = cm.getLineHandle(line); if (h && h._tsClasses) h._tsClasses.forEach(c => cm.removeLineClass(h, 'background', c)); if (h) h._tsClasses = []; }); },
      markLine(lineNo, cls) { if (lineNo < 1 || lineNo > cm.lineCount()) return; const h = cm.getLineHandle(lineNo - 1); cm.addLineClass(h, 'background', cls); h._tsClasses = h._tsClasses || []; h._tsClasses.push(cls); },
      insertAboveDone(code) { const lines = cm.getValue().split('\n'); let i = -1; for (let n = lines.length - 1; n >= 0; n--) if (lines[n].trim()) { if (/^\s*turtle\.done\(\)\s*(#.*)?$/.test(lines[n])) i = n; break; }
        const block = String(code || '').replace(/^\n+|\n+$/g, ''); if (i < 0) { const start = cm.lastLine(); cm.replaceRange(`${cm.getValue().trimEnd() ? '\n\n' : ''}${block}`, { line: start, ch: cm.getLine(start).length }); }
        else { const indent = (lines[i].match(/^\s*/) || [''])[0]; const text = block.split('\n').map(line => indent + line).join('\n') + '\n\n'; cm.replaceRange(text, { line: i, ch: 0 }); } },
      replaceAll: code => cm.setValue(String(code || '')), setReadOnly: value => cm.setOption('readOnly', !!value), setOption: (name, value) => cm.setOption(name, value),
      getCursor: () => cm.getCursor(), lineCount: () => cm.lineCount()
    };
  }
  globalThis.TurtleEditor = { create };
})();
