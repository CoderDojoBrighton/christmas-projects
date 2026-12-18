/**
 * TurtleConsole - lazy xterm.js output console with a plain <pre> fallback.
 *
 * window.TurtleConsole.create({ container, onReady }) returns:
 *   write(text, { err }), writeLine(text, kind), clear(), fit(), focus(), dispose()
 */
(() => {
    'use strict';

    const ANSI = {
        info: '\x1b[36m',
        ok: '\x1b[32m',
        err: '\x1b[31m',
        warn: '\x1b[33m',
        muted: '\x1b[2m',
        reset: '\x1b[0m',
    };
    const MAX_LINES = 500;
    const MAX_FALLBACK_CHARS = 40000;

    function create({ container, onReady = () => {} } = {}) {
        if (!container) throw new Error('TurtleConsole requires a container');

        let term = null;
        let fitAddon = null;
        let fallback = null;
        let observer = null;
        let ready = false;
        let disposed = false;

        function appendFallback(text) {
            const clean = String(text == null ? '' : text)
                .replace(/\x1b\[[0-9;]*m/g, '');
            fallback.textContent += clean;
            const lines = fallback.textContent.split('\n');
            if (lines.length > MAX_LINES) {
                fallback.textContent = lines.slice(-MAX_LINES).join('\n');
            }
            if (fallback.textContent.length > MAX_FALLBACK_CHARS) {
                fallback.textContent = fallback.textContent.slice(-MAX_FALLBACK_CHARS);
            }
            fallback.scrollTop = fallback.scrollHeight;
        }

        function ensure() {
            if (ready || disposed) return;
            ready = true;

            if (globalThis.Terminal) {
                try {
                    term = new globalThis.Terminal({
                        convertEol: false,
                        scrollback: MAX_LINES,
                        cursorBlink: false,
                        disableStdin: true,
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                        fontSize: 12,
                        theme: { background: '#0b1220', foreground: '#e5e7eb' },
                    });
                    if (globalThis.FitAddon && globalThis.FitAddon.FitAddon) {
                        fitAddon = new globalThis.FitAddon.FitAddon();
                        term.loadAddon(fitAddon);
                    }
                    term.open(container);
                    try {
                        fitAddon?.fit();
                    } catch {
                        // The pane may not be visible yet; fit() is called again later.
                    }
                    if (typeof globalThis.ResizeObserver !== 'undefined') {
                        observer = new globalThis.ResizeObserver(() => api.fit());
                        observer.observe(container);
                    }
                    term.attachCustomKeyEventHandler((event) => {
                        if (event.type === 'keydown' && event.ctrlKey && event.key.toLowerCase() === 'c' && term.hasSelection()) {
                            navigator.clipboard?.writeText(term.getSelection());
                            term.clearSelection();
                            return false;
                        }
                        return true;
                    });
                } catch (error) {
                    console.warn('Falling back to plain text console:', error);
                    try { term?.dispose(); } catch { /* ignore */ }
                    term = null;
                    fitAddon = null;
                    if (observer) {
                        observer.disconnect();
                        observer = null;
                    }
                }
            }

            if (!term) {
                fallback = document.createElement('pre');
                fallback.className = 'ts-console-fallback';
                fallback.setAttribute('aria-live', 'polite');
                container.replaceChildren(fallback);
            }

            try {
                onReady(api);
            } catch (error) {
                console.error('TurtleConsole onReady failed:', error);
            }
        }

        function fit() {
            if (!term || !fitAddon) return;
            try {
                fitAddon.fit();
            } catch {
                // Ignore when hidden or not measured yet.
            }
        }

        const api = {
            write(text, { err = false } = {}) {
                ensure();
                if (disposed) return;
                const normalised = String(text == null ? '' : text)
                    .replace(/\r\n?/g, '\n')
                    .replace(/\n/g, '\r\n');
                if (!normalised) return;
                if (term) {
                    term.write(err ? `${ANSI.err}${normalised}${ANSI.reset}` : normalised);
                    try { term.scrollToBottom(); } catch { /* older xterm */ }
                } else if (fallback) {
                    appendFallback(normalised);
                }
            },

            writeLine(text, kind = 'info') {
                ensure();
                if (disposed) return;
                const plain = String(text == null ? '' : text);
                const color = ANSI[kind] || '';
                const decorated = color ? `${color}${plain}${ANSI.reset}` : plain;
                const normalised = `${decorated}\n`.replace(/\r\n?/g, '\n').replace(/\n/g, '\r\n');
                if (term) {
                    term.write(normalised);
                    try { term.scrollToBottom(); } catch { /* older xterm */ }
                } else if (fallback) {
                    appendFallback(`${plain}\n`);
                }
            },

            clear() {
                ensure();
                if (disposed) return;
                if (term) {
                    term.write('\x1b[2J\x1b[3J\x1b[H');
                } else if (fallback) {
                    fallback.textContent = '';
                }
            },

            fit,
            focus() {
                ensure();
                if (term) term.focus();
            },

            dispose() {
                disposed = true;
                if (observer) {
                    observer.disconnect();
                    observer = null;
                }
                if (term) {
                    try { term.dispose(); } catch { /* ignore */ }
                    term = null;
                }
                fitAddon = null;
                fallback = null;
                container.replaceChildren();
            },
        };

        return api;
    }

    globalThis.TurtleConsole = { create };
})();
