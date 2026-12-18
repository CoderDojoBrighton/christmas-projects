/**
 * TurtleEditor - a small CodeMirror 5 wrapper.
 *
 * window.TurtleEditor.create({ container, value, onChange, onRun, onStop, lineNumbers })
 */
(() => {
    'use strict';

    function create({
        container,
        value = '',
        onChange = () => {},
        onRun = () => {},
        onStop = () => {},
        lineNumbers = true,
    } = {}) {
        if (!container) throw new Error('TurtleEditor requires a container');
        if (!globalThis.CodeMirror) throw new Error('CodeMirror did not load');

        const cm = globalThis.CodeMirror(container, {
            value: String(value == null ? '' : value),
            mode: 'python',
            lineNumbers: Boolean(lineNumbers),
            lineWrapping: true,
            indentUnit: 4,
            tabSize: 4,
            indentWithTabs: false,
            electricChars: true,
            matchBrackets: true,
            autoCloseBrackets: false,
            extraKeys: {
                'Ctrl-Enter': onRun,
                'Cmd-Enter': onRun,
                Esc: onStop,
                Tab: (editor) => editor.somethingSelected()
                    ? editor.indentSelection('add')
                    : editor.replaceSelection('    '),
                'Shift-Tab': (editor) => editor.indentSelection('subtract'),
            },
        });

        cm.on('change', (_cm, change) => {
            renderGhost();
            if (change && change.origin === 'setValue') return;
            onChange(cm.getValue(), change);
        });

        const markers = [];
        let ghostWidget = null;
        let ghostText = '';
        let ghostStarter = '';

        function renderGhost() {
            if (ghostWidget) {
                ghostWidget.clear();
                ghostWidget = null;
            }
            if (!ghostText) return;
            const code = cm.getValue();
            const leadingNewlines = (code.match(/^\n*/) || [''])[0].length;
            const withoutLeadingBlankLines = code.slice(leadingNewlines);
            if (!withoutLeadingBlankLines.startsWith(ghostStarter)) return;
            let tail = withoutLeadingBlankLines.slice(ghostStarter.length);
            if (tail.startsWith('\n')) tail = tail.slice(1);
            const expected = ghostText.split('\n');
            const typedLines = tail.split('\n');
            const currentIndex = Math.max(0, typedLines.length - 1);
            const current = typedLines[currentIndex] || '';
            const currentExpected = expected[currentIndex];
            if (currentExpected == null) return;
            const currentRest = currentExpected.startsWith(current) ? currentExpected.slice(current.length) : '';
            const later = expected.slice(currentIndex + 1);
            const rest = currentRest + (later.length ? `\n${later.join('\n')}` : '');
            if (!rest) return;
            const line = cm.lastLine();
            const anchor = { line, ch: cm.getLine(line).length };
            const ghost = document.createElement('pre');
            ghost.className = 'ts-editor-ghost';
            ghost.setAttribute('aria-hidden', 'true');
            const lineHeight = cm.defaultTextHeight();
            const start = cm.charCoords({ line, ch: 0 }, 'local').left;
            const at = cm.cursorCoords(anchor, 'local').left;
            const cursorOffset = Math.max(0, at - start);
            const spacer = document.createElement('div');
            spacer.className = 'ts-editor-ghost-spacer';
            spacer.style.height = `${(rest.split('\n').length + 1) * lineHeight}px`;
            ghost.style.position = 'absolute';
            ghost.style.top = `${-lineHeight}px`;
            ghost.style.left = '0px';
            const lines = rest.split('\n');
            const activeLine = document.createElement('span');
            activeLine.className = 'ts-editor-ghost-current';
            activeLine.style.marginLeft = `${cursorOffset}px`;
            activeLine.textContent = lines.shift() || '\u200b';
            ghost.append(activeLine);
            lines.forEach((line) => {
                const continuation = document.createElement('span');
                continuation.className = 'ts-editor-ghost-line';
                continuation.textContent = line;
                ghost.append(continuation);
            });
            spacer.append(ghost);
            ghostWidget = cm.addLineWidget(line, spacer, {
                coverGutter: false,
                above: false,
            });
        }

        function setGhost(text, starter = '') {
            ghostText = String(text || '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
            ghostStarter = String(starter || '').replace(/\r\n?/g, '\n');
            const current = cm.getValue();
            const withoutLeadingBlankLines = current.replace(/^\n+/, '');
            const cleanStart = withoutLeadingBlankLines.startsWith(ghostStarter)
                && /^\n*$/.test(withoutLeadingBlankLines.slice(ghostStarter.length));
            if (ghostText && cleanStart) {
                if (!current.endsWith('\n')) {
                    const last = cm.lastLine();
                    const end = { line: last, ch: cm.getLine(last).length };
                    cm.replaceRange('\n', end, end, 'setGhost');
                }
                cm.setCursor({ line: cm.lastLine(), ch: 0 });
            }
            renderGhost();
        }

        cm.on('cursorActivity', renderGhost);

        function clearMarkers() {
            for (const marker of markers) {
                try {
                    cm.removeLineClass(marker.handle, 'background', marker.cls);
                } catch {
                    // The document may have been replaced; nothing to clear.
                }
            }
            markers.length = 0;
        }

        function markLine(lineNo, cls) {
            const n = Number(lineNo);
            if (!Number.isInteger(n) || n < 1 || n > cm.lineCount()) return false;
            const handle = cm.getLineHandle(n - 1);
            if (!handle) return false;
            cm.addLineClass(handle, 'background', cls);
            markers.push({ handle, cls });
            return true;
        }

        function setValue(code, { keepCursor = false } = {}) {
            const cursor = keepCursor ? cm.getCursor() : null;
            cm.setValue(String(code == null ? '' : code));
            if (cursor) {
                const line = Math.min(cursor.line, cm.lastLine());
                const ch = Math.min(cursor.ch, cm.getLine(line).length);
                cm.setCursor({ line, ch });
            }
        }

        function replaceAll(code) {
            setValue(code);
            cm.setCursor({ line: 0, ch: 0 });
            cm.scrollTo(0, 0);
        }

        function insertAboveDone(code) {
            const block = String(code == null ? '' : code)
                .replace(/\r\n?/g, '\n')
                .replace(/^\n+|\n+$/g, '');
            if (!block) return;

            const lines = cm.getValue().split('\n');
            let doneIndex = -1;
            for (let i = lines.length - 1; i >= 0; i -= 1) {
                if (!lines[i].trim()) continue;
                if (/^\s*turtle\.done\(\)\s*(#.*)?$/.test(lines[i])) doneIndex = i;
                break;
            }

            if (doneIndex >= 0) {
                const indent = (lines[doneIndex].match(/^\s*/) || [''])[0];
                const indented = block.split('\n')
                    .map((line) => (line.trim() ? indent + line : ''))
                    .join('\n');
                const previousIsBlank = doneIndex === 0 || !lines[doneIndex - 1].trim();
                const prefix = previousIsBlank ? '' : '\n';
                cm.replaceRange(`${prefix}${indented}\n\n`, { line: doneIndex, ch: 0 });
                return;
            }

            const text = cm.getValue();
            const last = cm.lastLine();
            let prefix = '';
            if (text.trim()) {
                const trailingNewlines = (text.match(/\n*$/) || [''])[0].length;
                if (trailingNewlines === 0) prefix = '\n\n';
                else if (trailingNewlines === 1) prefix = '\n';
            }
            cm.replaceRange(prefix + block, { line: last, ch: cm.getLine(last).length });
        }

        return {
            getValue: () => cm.getValue(),
            setGhost,
            setValue,
            replaceAll,
            insertAboveDone,
            focus: () => cm.focus(),
            refresh: () => cm.refresh(),
            clearMarkers,
            markLine,
            setReadOnly: (readOnly) => cm.setOption('readOnly', Boolean(readOnly)),
            setOption: (name, optionValue) => cm.setOption(name, optionValue),
            getCursor: () => cm.getCursor(),
            lineCount: () => cm.lineCount(),
            getLine: (n) => cm.getLine(n),
            lastLine: () => cm.lastLine(),
        };
    }

    globalThis.TurtleEditor = { create };
})();
