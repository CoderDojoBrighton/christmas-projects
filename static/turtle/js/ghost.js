/**
 * TurtleGhost - ghost code for tutorial steps and detective-style matching helpers.
 *
 * window.TurtleGhost.create({ editor, container }) returns:
 *   update(step, starter), render(), typeForMe(), wasTyped(), isComplete(), getState()
 *
 * The matching helpers (parseTemplate, plainCode, glued, matchTemplate,
 * onlyCapitals, mistakeEnd, indentProblem, INDENT_TIPS) are adapted from
 * python-detective/engine.js and exposed on TurtleGhost as well.
 */
(() => {
    'use strict';

    const parseTemplate = (line) => String(line == null ? '' : line)
        .split(/(⟨[^⟩]*⟩)/)
        .filter(Boolean)
        .map((part) => (part.startsWith('⟨') ? { wild: part.slice(1, -1) } : { lit: part }));
    const plainCode = (code) => String(code == null ? '' : code).replace(/[⟨⟩]/g, '');

    const glued = (a, b) => (/\w/.test(a || '') && /\w/.test(b || ''))
        || ['//', '**', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '%='].includes(a + b);

    function matchTemplate(typed, inputTokens) {
        const tokens = inputTokens.slice();
        const lead = tokens[0]?.lit?.match(/^ */)?.[0].length || 0;
        if (lead) tokens[0] = { lit: tokens[0].lit.slice(lead) };
        let p = typed.length - typed.trimStart().length;
        let quote = null;

        const restFrom = (ti, ci, wildTyped = '') => tokens.slice(ti).map((t, k) => {
            if (k) return t.lit ?? t.wild;
            if (t.lit != null) return t.lit.slice(ci);
            return t.wild.toLowerCase().startsWith(wildTyped.toLowerCase())
                ? t.wild.slice(wildTyped.length)
                : '';
        }).join('');

        if (!typed.trim()) {
            return { state: 'partial', rest: ' '.repeat(Math.max(0, lead - typed.length)) + restFrom(0, 0) };
        }

        for (let ti = 0; ti < tokens.length; ti += 1) {
            const token = tokens[ti];
            if (token.lit != null) {
                for (let ci = 0; ci < token.lit.length; ci += 1) {
                    const want = token.lit[ci];
                    const from = p;
                    while (p < typed.length && typed[p] === ' ' && want !== ' ') p += 1;
                    if (p >= typed.length) return { state: 'partial', rest: restFrom(ti, ci) };
                    if (!quote && p > from && glued(typed[from - 1], want)) {
                        return { state: 'wrong', at: from, rest: restFrom(ti, ci), why: 'space' };
                    }
                    if (typed[p] === want) {
                        p += 1;
                        if (want === '"' || want === "'") {
                            quote = !quote ? want : quote === want ? null : quote;
                        }
                    } else if (want !== ' ') {
                        return { state: 'wrong', at: p, rest: restFrom(ti, ci) };
                    } else if (!quote && glued(typed[p - 1], token.lit[ci + 1])) {
                        return { state: 'wrong', at: p, rest: restFrom(ti, ci), why: 'nospace' };
                    }
                }
            } else {
                const stop = tokens[ti + 1]?.lit?.[0];
                const start = p;
                while (p < typed.length && typed[p] !== stop) p += 1;
                if (p >= typed.length) return { state: 'partial', rest: restFrom(ti, 0, typed.slice(start)) };
                if (p === start) return { state: 'wrong', at: p, rest: restFrom(ti, 0) };
            }
        }
        const extra = typed.slice(p).trim();
        return extra && !extra.startsWith('#')
            ? { state: 'wrong', at: p, rest: '' }
            : { state: 'done', rest: '' };
    }

    function onlyCapitals(text, tokens) {
        const lower = tokens.map((t) => (t.lit != null ? { lit: t.lit.toLowerCase() } : t));
        return matchTemplate(String(text || '').toLowerCase(), lower).state !== 'wrong';
    }

    const INDENT_TIPS = {
        expected: '✖ The line above ends with a colon :, so this line needs more spaces in front. It should be:',
        unexpected: '✖ This line has too many spaces in front. Only lines under a line ending in a colon : get pushed in. It should be:',
        unindent: '✖ The spaces in front of this line don\'t line up with the lines above. It should be:',
    };

    function mistakeEnd(text, at) {
        const m = String(text || '').slice(at).match(/^\w+/);
        return Math.min(String(text || '').length, at + Math.max(1, m ? m[0].length : 1));
    }

    function indentProblem(editor, n) {
        if (!editor || typeof editor.getLine !== 'function') return null;
        const levels = [0];
        let depth = 0;
        let opener = false;
        for (let d = 0; d <= n; d += 1) {
            const text = editor.getLine(d) || '';
            if (depth === 0 && (!text.trim() || text.trim().startsWith('#'))) continue;
            if (depth === 0) {
                const indent = text.length - text.trimStart().length;
                let problem = null;
                if (opener) {
                    if (indent > levels[levels.length - 1]) levels.push(indent);
                    else problem = 'expected';
                } else if (indent > levels[levels.length - 1]) problem = 'unexpected';
                else {
                    while (indent < levels[levels.length - 1]) levels.pop();
                    if (indent !== levels[levels.length - 1]) problem = 'unindent';
                }
                if (d === n) return problem;
                if (problem) return null;
            }
            let quote = null;
            let last = '';
            for (const ch of text) {
                if (quote) {
                    if (ch === quote) quote = null;
                    continue;
                }
                if (ch === '#') break;
                if (ch === '"' || ch === "'") quote = ch;
                else if ('([{'.includes(ch)) depth += 1;
                else if (')]}'.includes(ch)) depth = Math.max(0, depth - 1);
                if (ch.trim()) last = ch;
            }
            opener = depth === 0 && last === ':';
        }
        return null;
    }

    function ghostBlock(lines, cls = 'ts-ghost', label = '') {
        const el = document.createElement('div');
        el.className = cls;
        if (label) {
            const labelEl = document.createElement('div');
            labelEl.className = 'ts-ghost-label';
            labelEl.textContent = label;
            el.append(labelEl);
        }
        const pre = document.createElement('pre');
        pre.textContent = (lines || []).join('\n');
        el.append(pre);
        return el;
    }

    function isDoneLine(line) {
        return /^\s*turtle\.done\(\)\s*(#.*)?$/.test(String(line || ''));
    }

    function stripLineEnd(line) {
        return String(line == null ? '' : line).replace(/[ \t]+$/g, '');
    }

    function cleanLines(text) {
        const lines = String(text == null ? '' : text)
            .replace(/\r\n?/g, '\n')
            .split('\n')
            .map(stripLineEnd);
        while (lines.length && lines[lines.length - 1] === '') lines.pop();
        return lines;
    }

    function expectedLines(text) {
        const lines = cleanLines(text);
        while (lines.length && lines[0].trim() === '') lines.shift();
        return lines;
    }

    function normalizeCode(text) {
        return String(text == null ? '' : text)
            .replace(/\r\n?/g, '\n')
            .split('\n')
            .map(stripLineEnd)
            .join('\n')
            .replace(/\n+$/, '');
    }

    function leadingSpace(line) {
        return (String(line || '').match(/^\s*/) || [''])[0];
    }

    function ghostFromCode(code, starter) {
        const codeLines = expectedLines(code);
        const starterLines = cleanLines(starter);
        let shared = 0;
        while (shared < starterLines.length && shared < codeLines.length
            && starterLines[shared] === codeLines[shared]) shared += 1;
        const extra = codeLines.slice(shared);
        while (extra.length && isDoneLine(extra[extra.length - 1])) extra.pop();
        while (extra.length && extra[extra.length - 1].trim() === '') extra.pop();
        return extra.join('\n');
    }

    function resolveGhostText(step, starter) {
        if (!step) return '';
        if (step.mode === 'replace') return String(step.code || step.ghost || '');
        if (typeof step.ghost === 'string' && step.ghost.trim()) return step.ghost;
        return ghostFromCode(step.code || '', starter || '');
    }

    function attemptFromEditor(step, current, starter) {
        const currentLines = cleanLines(current);
        if (step.mode === 'replace') return currentLines;

        const starterLines = cleanLines(starter);
        let shared = 0;
        while (shared < starterLines.length && shared < currentLines.length
            && starterLines[shared] === currentLines[shared]) shared += 1;
        const attempt = currentLines.slice(shared);
        while (attempt.length && (isDoneLine(attempt[attempt.length - 1]) || attempt[attempt.length - 1].trim() === '')) {
            attempt.pop();
        }
        while (attempt.length && attempt[0].trim() === '') attempt.shift();
        return attempt;
    }

    function lineMatches(text, want, tokens) {
        if (!want.trim()) return !text.trim();
        if (leadingSpace(text) !== leadingSpace(want)) return false;
        return matchTemplate(text, tokens).state === 'done';
    }

    function insertCode(editor, code) {
        if (!editor || !code) return;
        if (typeof editor.insertAboveDone === 'function') editor.insertAboveDone(code);
    }

    function create({ editor, container } = {}) {
        if (!editor) throw new Error('TurtleGhost requires an editor');
        let step = null;
        let starter = '';
        let typed = false;
        let state = { complete: false, remaining: 0, matched: 0, diagnostic: null, typed: false };

        function render() {
            if (container) {
                container.replaceChildren();
                container.hidden = true;
            }
            if (!step) {
                state = { complete: false, remaining: 0, matched: 0, diagnostic: null, typed };
                return state;
            }

            const wanted = resolveGhostText(step, starter);
            if (typeof editor.setGhost === 'function') editor.setGhost(wanted, starter);
            const expected = expectedLines(wanted);
            const current = editor.getValue();
            const codeComplete = Boolean(step.code) && normalizeCode(current) === normalizeCode(step.code);
            if (!expected.length) {
                if (typed && !codeComplete) typed = false;
                state = { complete: codeComplete, remaining: 0, matched: 0, diagnostic: null, typed };
                return state;
            }

            const attempt = attemptFromEditor(step, current, starter);
            const tokenLines = expected.map((line) => parseTemplate(line));
            let matched = 0;
            while (matched < attempt.length && matched < expected.length
                && lineMatches(attempt[matched], expected[matched], tokenLines[matched])) {
                matched += 1;
            }

            const complete = codeComplete || matched === expected.length;
            if (typed && !complete) typed = false;
            if (complete) {
                state = { complete: true, remaining: 0, matched, diagnostic: null, typed };
                return state;
            }

            let diagnostic = null;
            if (matched < attempt.length) {
                const text = attempt[matched];
                const want = expected[matched];
                if (!want.trim()) {
                    if (text.trim()) {
                        diagnostic = {
                            text: '✖ Add a blank line here to separate parts of the code.',
                            should: '',
                            kind: 'blank',
                        };
                    }
                } else if (text.trim() !== '') {
                    const actualIndent = leadingSpace(text);
                    const wantIndent = leadingSpace(want);
                    if (actualIndent !== wantIndent) {
                        const kind = actualIndent.length < wantIndent.length
                            ? 'expected'
                            : actualIndent.length > wantIndent.length ? 'unexpected' : 'unindent';
                        diagnostic = { text: INDENT_TIPS[kind], should: want, kind: 'indent' };
                    } else {
                        const result = matchTemplate(text, tokenLines[matched]);
                        if (result.state === 'wrong') {
                            let message = '✖ Not quite. Check the spelling and punctuation. It should be:';
                            if (onlyCapitals(text, tokenLines[matched])) {
                                let from = result.at;
                                while (from > 0 && /\w/.test(text[from - 1])) from -= 1;
                                const typo = text.slice(from, mistakeEnd(text, result.at)).match(/\w+/)?.[0] || '';
                                const right = want.match(/\w+/g)?.find((w) => w !== typo && w.toLowerCase() === typo.toLowerCase());
                                message = `✖ Watch the capital letters! To Python, ${right ? `${typo} and ${right}` : 'Print and print'} are different words. It should be:`;
                            } else if (result.why === 'nospace') {
                                message = '✖ These words need a space between them. It should be:';
                            } else if (result.why === 'space') {
                                message = '✖ Take out the extra space in the red bit. It should be:';
                            }
                            diagnostic = { text: message, should: want, kind: 'content' };
                        }
                    }
                }
            }

            const remaining = expected.slice(matched);
            if (container) {
                const title = document.createElement('strong');
                title.className = 'ts-ghost-title';
                title.textContent = step.mode === 'replace'
                    ? 'Replace the code in the editor with this step'
                    : 'New code for this step (ghost code)';
                const pre = document.createElement('pre');
                pre.className = 'ts-ghost';
                pre.setAttribute('aria-hidden', 'true');
                remaining.forEach((line, index) => {
                    const span = document.createElement('span');
                    if (index === 0) span.className = 'ts-ghost-next';
                    span.textContent = line;
                    pre.append(span);
                    if (index < remaining.length - 1) pre.append('\n');
                });
                container.append(title, pre);
                if (diagnostic) {
                    const help = document.createElement('div');
                    help.className = 'ts-ghost-help';
                    const note = document.createElement('p');
                    note.className = 'ts-ghost-note';
                    note.textContent = diagnostic.text;
                    help.append(note);
                    if (diagnostic.should) {
                        const should = document.createElement('pre');
                        should.className = 'ts-ghost-should';
                        should.textContent = diagnostic.should;
                        help.append(should);
                    }
                    container.append(help);
                }
                container.hidden = false;
            }

            state = {
                complete: false,
                remaining: remaining.length,
                matched,
                diagnostic,
                typed,
            };
            return state;
        }

        function update(nextStep, nextStarter = '') {
            step = nextStep || null;
            starter = nextStarter || '';
            typed = false;
            return render();
        }

        function typeForMe() {
            if (!step) return false;
            const wanted = resolveGhostText(step, starter);
            if (!wanted.trim()) return false;
            const before = render();
            if (before.complete) return false;
            if (step.mode === 'replace') editor.replaceAll(wanted);
            else insertCode(editor, wanted);
            typed = true;
            render();
            return true;
        }

        return {
            update,
            render,
            typeForMe,
            wasTyped: () => typed,
            isComplete: () => Boolean(state.complete),
            getState: () => state,
        };
    }

    globalThis.TurtleGhost = {
        create,
        parseTemplate,
        plainCode,
        glued,
        matchTemplate,
        mistakeEnd,
        onlyCapitals,
        indentProblem,
        ghostBlock,
        insertCode,
        INDENT_TIPS,
    };
})();
