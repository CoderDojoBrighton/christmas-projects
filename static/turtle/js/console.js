(() => {
  'use strict';
  function create({ container, onReady = () => {} } = {}) {
    if (!container) throw new Error('TurtleConsole requires a container');
    let term = null, fitAddon = null, fallback = null, lines = 0;
    if (globalThis.Terminal) {
      term = new Terminal({ convertEol: true, scrollback: 500, cursorBlink: false, fontFamily: 'ui-monospace, monospace', theme: { background: '#111827', foreground: '#e5e7eb' } });
      if (globalThis.FitAddon) { fitAddon = new FitAddon.FitAddon(); term.loadAddon(fitAddon); }
      term.open(container); if (fitAddon) fitAddon.fit();
    } else { fallback = document.createElement('pre'); fallback.className = 'ts-console-fallback'; container.replaceChildren(fallback); }
    const api = {
      write(text, { err = false } = {}) { let value = String(text == null ? '' : text).replace(/\r?\n/g, '\r\n'); if (!value) return; lines += (value.match(/\n/g) || []).length;
        if (term) { term.write(err ? `\x1b[31m${value}\x1b[0m` : value); term.scrollToBottom(); } else { fallback.textContent += (err ? 'Error: ' : '') + value; if (fallback.textContent.length > 30000) fallback.textContent = fallback.textContent.slice(-30000); fallback.scrollTop = fallback.scrollHeight; } },
      writeLine(text, kind = 'info') { if (!term) { this.write(`${text}\n`, { err: kind === 'err' }); return; } const colors = { info: '\x1b[36m', ok: '\x1b[32m', err: '\x1b[31m', warn: '\x1b[33m', muted: '\x1b[2m' }; this.write(`${colors[kind] || ''}${text}${colors[kind] ? '\x1b[0m' : ''}\n`, { err: kind === 'err' }); },
      clear() { lines = 0; if (term) term.clear(); else if (fallback) fallback.textContent = ''; }, fit() { if (fitAddon) fitAddon.fit(); }, focus() { if (term) term.focus(); }, dispose() { if (term) term.dispose(); if (observer) observer.disconnect(); }
    };
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => api.fit()) : null; if (observer) observer.observe(container);
    onReady(api); return api;
  }
  globalThis.TurtleConsole = { create };
})();
