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
            if (change && change.origin === 'setValue') return;
            onChange(cm.getValue(), change);
        });

        const markers = [];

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
