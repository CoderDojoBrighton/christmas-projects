/**
 * TurtleExplain - plain-English, per-line explanations and the turtle reference.
 *
 * window.TurtleExplain exposes:
 *   line(line) -> { text, hint }
 *   explain(code) -> [{ lineNo, line, hint }]
 *   render(container, code, { open })
 *   reference() -> [{ name, what, example }]
 */
(() => {
    'use strict';

    function splitTop(s, sep = ',') {
        const out = [];
        let depth = 0;
        let quote = null;
        let start = 0;
        for (let i = 0; i < s.length; i += 1) {
            const ch = s[i];
            if (quote) {
                if (ch === '\\') i += 1;
                else if (ch === quote) quote = null;
                continue;
            }
            if (ch === '"' || ch === "'") quote = ch;
            else if ('([{'.includes(ch)) depth += 1;
            else if (')]}'.includes(ch)) depth -= 1;
            else if (depth === 0 && s.startsWith(sep, i)) {
                out.push(s.slice(start, i).trim());
                start = i + sep.length;
                i += sep.length - 1;
            }
        }
        const tail = s.slice(start).trim();
        if (tail || out.length) out.push(tail);
        return out;
    }

    function stripComment(s) {
        let quote = null;
        for (let i = 0; i < s.length; i += 1) {
            const ch = s[i];
            if (quote) {
                if (ch === '\\') i += 1;
                else if (ch === quote) quote = null;
                continue;
            }
            if (ch === '"' || ch === "'") quote = ch;
            else if (ch === '#') return s.slice(0, i).trimEnd();
        }
        return s.trimEnd();
    }

    const isQuoted = (x) => /^(['"]).*\1$/.test(String(x || '').trim());
    const unquote = (x) => String(x || '').trim().replace(/^(['"])(.*)\1$/, '$2');
    const isNumber = (x) => /^-?\d+(?:\.\d+)?$/.test(String(x || '').trim());

    function joinWords(words) {
        if (!words.length) return '';
        if (words.length === 1) return words[0];
        if (words.length === 2) return `${words[0]} and ${words[1]}`;
        return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
    }

    function describeValue(expr) {
        const x = String(expr || '').trim();
        if (!x) return 'a value';
        if (isNumber(x)) return `the number ${x}`;
        if (isQuoted(x)) return `the text ${x}`;
        if (/^\[.*\]$/.test(x)) return 'a list of values';
        if (/^[A-Za-z_]\w*$/.test(x)) return `the value stored in ${x}`;
        return `the result of ${x}`;
    }

    function describeArg(expr) {
        const x = String(expr || '').trim();
        if (!x) return 'a value';
        if (isQuoted(x)) return x;
        if (isNumber(x)) return x;
        if (/^[A-Za-z_]\w*$/.test(x)) return `the value stored in ${x}`;
        return `the result of ${x}`;
    }

    function colourArg(expr) {
        const x = String(expr || '').trim();
        if (isQuoted(x)) return unquote(x);
        if (/^[A-Za-z_]\w*$/.test(x)) return `the colour stored in ${x}`;
        return `the colour given by ${x}`;
    }

    function amountArg(expr) {
        const x = String(expr == null ? '' : expr).trim();
        if (isNumber(x)) return x;
        if (/^[A-Za-z_]\w*$/.test(x)) return `the value stored in ${x}`;
        return `the value of ${x}`;
    }

    function methodHint(method, args) {
        const a = args.filter((x) => x !== '');
        switch (method) {
            case 'setup':
                return 'Sets the size and position of the drawing window.';
            case 'screensize':
                return 'Sets the size of the drawing area.';
            case 'bgcolor':
                return a[0]
                    ? `Sets the background colour of the drawing window to ${colourArg(a[0])}.`
                    : 'Returns the current background colour of the drawing window.';
            case 'title':
                return a[0]
                    ? `Sets the title of the drawing window to ${a[0]}.`
                    : 'Returns the title of the drawing window.';
            case 'speed':
                return a[0]
                    ? `Sets the turtle's own speed setting to ${a[0]}. The Speed slider in this studio controls how fast the drawing plays.`
                    : 'Returns the turtle\'s speed setting. The Speed slider controls playback.';
            case 'penup':
            case 'up':
                return 'Lifts the pen so moving the turtle does not draw a line.';
            case 'pendown':
            case 'down':
                return 'Lowers the pen so moving the turtle draws a line.';
            case 'setposition':
            case 'setpos':
            case 'goto':
                if (a.length >= 2) return `Moves the turtle to the point (${a[0]}, ${a[1]}) without changing which way it faces.`;
                if (a.length === 1) return `Moves the turtle to ${a[0]} without changing which way it faces.`;
                return 'Moves the turtle to a new position.';
            case 'setx':
                return a[0]
                    ? `Moves the turtle horizontally so its x position is ${a[0]}, keeping its height.`
                    : 'Moves the turtle to a new horizontal position.';
            case 'sety':
                return a[0]
                    ? `Moves the turtle vertically so its y position is ${a[0]}, keeping its horizontal position.`
                    : 'Moves the turtle to a new vertical position.';
            case 'home':
                return 'Moves the turtle back to the centre (0, 0) and resets its heading.';
            case 'forward':
            case 'fd':
                return a[0]
                    ? `Moves the turtle forward ${amountArg(a[0])} steps in the direction it is facing.`
                    : 'Moves the turtle forward in the direction it is facing.';
            case 'backward':
            case 'bk':
            case 'back':
                return a[0]
                    ? `Moves the turtle backward ${amountArg(a[0])} steps.`
                    : 'Moves the turtle backward.';
            case 'left':
            case 'lt':
                return a[0]
                    ? `Turns the turtle ${amountArg(a[0])} degrees to the left (anticlockwise).`
                    : 'Turns the turtle to the left (anticlockwise).';
            case 'right':
            case 'rt':
                return a[0]
                    ? `Turns the turtle ${amountArg(a[0])} degrees to the right (clockwise).`
                    : 'Turns the turtle to the right (clockwise).';
            case 'circle':
                if (a.length >= 2) {
                    return `Draws a circular arc with radius ${amountArg(a[0])} and ${amountArg(a[1])} degrees, starting where the turtle is now.`;
                }
                if (a[0] && !isNumber(a[0]) && !/^[A-Za-z_]\w*$/.test(a[0])) {
                    return `Draws a circle with radius ${a[0]}, starting where the turtle is now.`;
                }
                return a[0]
                    ? `Draws a circle with radius ${amountArg(a[0])}, starting where the turtle is now.`
                    : 'Draws a circle starting where the turtle is now.';
            case 'dot':
                if (a.length >= 2) return `Draws a filled dot ${amountArg(a[0])} pixels across in ${colourArg(a[1])} at the turtle's current position.`;
                if (a.length === 1) return `Draws a filled dot ${amountArg(a[0])} pixels across at the turtle's current position.`;
                return 'Draws a filled dot at the turtle\'s current position.';
            case 'color':
                if (a.length >= 2) return `Sets the pen colour to ${colourArg(a[0])} and the fill colour to ${colourArg(a[1])}.`;
                if (a.length === 1) return `Sets both the pen colour and the fill colour to ${colourArg(a[0])}.`;
                return 'Returns the current pen colour.';
            case 'pencolor':
                return a[0]
                    ? `Sets the pen colour (the outline of shapes) to ${colourArg(a[0])}.`
                    : 'Returns the current pen colour.';
            case 'fillcolor':
                return a[0]
                    ? `Sets the fill colour (the inside of shapes) to ${colourArg(a[0])}.`
                    : 'Returns the current fill colour.';
            case 'begin_fill':
                return 'Starts recording the outline of a shape so it can be filled with colour.';
            case 'end_fill':
                return 'Finishes the shape and fills it with the current fill colour.';
            case 'fill':
                return 'Fills the current shape with a colour.';
            case 'pensize':
            case 'width':
                return a[0]
                    ? `Sets the thickness of the pen line to ${amountArg(a[0])}.`
                    : 'Returns the current pen thickness.';
            case 'hideturtle':
            case 'ht':
                return 'Hides the turtle cursor so only the drawing is visible.';
            case 'showturtle':
            case 'st':
                return 'Shows the turtle cursor again.';
            case 'write':
                return 'Writes text at the turtle\'s current position on the drawing.';
            case 'clear':
                return 'Erases the drawing but leaves the turtle where it is.';
            case 'reset':
                return 'Resets the turtle and clears the drawing.';
            case 'position':
            case 'pos':
                return 'Returns the turtle\'s current (x, y) position.';
            case 'xcor':
                return 'Returns the turtle\'s horizontal x position.';
            case 'ycor':
                return 'Returns the turtle\'s vertical y position.';
            case 'heading':
                return 'Returns the direction the turtle is facing.';
            case 'isdown':
                return 'Checks whether the pen is down.';
            case 'isvisible':
                return 'Checks whether the turtle cursor is visible.';
            case 'done':
            case 'mainloop':
                return 'Finishes the turtle program and keeps the drawing window open. In this studio it does not block.';
            case 'exitonclick':
                return 'Keeps the drawing window open until it is closed.';
            case 'update':
                return 'Updates the drawing on screen.';
            case 'tracer':
                return 'Controls how often the drawing is updated on screen.';
            case 'bye':
                return 'Closes the turtle drawing window.';
            default:
                return null;
        }
    }

    function parseParamNames(paramText) {
        return splitTop(paramText || '')
            .map((part) => part.split('=')[0].trim())
            .filter(Boolean);
    }

    function studentCallHint(name, rawArgs, definitions) {
        const argList = splitTop(rawArgs || '').filter((x, i, arr) => x !== '' || arr.length > 1);
        const params = definitions && definitions.has(name) ? definitions.get(name) : null;
        if (params && params.length) {
            const pairs = argList.map((arg, i) => (params[i] ? `${params[i]} = ${arg}` : arg));
            return `Calls the ${name}() function you wrote above, giving it ${joinWords(pairs)}.`;
        }
        if (argList.length) {
            return `Calls the function ${name}() with ${joinWords(argList.map((arg) => describeArg(arg)))}.`;
        }
        return `Calls the function ${name}().`;
    }

    function lineInfo(raw, definitions) {
        const text = String(raw == null ? '' : raw);
        const trimmed = text.trim();
        const code = stripComment(trimmed).trim();

        if (!trimmed) return { text, hint: 'A blank line separates parts of the program and makes it easier to read.' };
        if (trimmed.startsWith('#')) return { text, hint: 'A comment. Python ignores it; it helps people read the code.' };

        if (/^import\s+turtle\b/.test(code)) return { text, hint: 'Imports the turtle module so the program can use its drawing commands.' };
        if (/^import\s+/.test(code)) {
            const mod = code.replace(/^import\s+/, '').split(',')[0].trim();
            return { text, hint: `Imports the ${mod} module so the program can use its tools.` };
        }
        if (/^from\s+\S+\s+import\s+/.test(code)) return { text, hint: 'Imports specific tools from a Python module so the program can use them.' };

        let m = code.match(/^def\s+([A-Za-z_]\w*)\s*\((.*?)\)\s*:$/);
        if (m) {
            const params = parseParamNames(m[2]);
            return {
                text,
                hint: params.length
                    ? `Defines a function you wrote called ${m[1]} that takes ${joinWords(params)}. The indented lines below are its instructions.`
                    : `Defines a function you wrote called ${m[1]}. The indented lines below are its instructions.`,
            };
        }

        m = code.match(/^for\s+([A-Za-z_]\w*)\s+in\s+range\s*\((.*)\)\s*:$/);
        if (m) {
            const rangeArgs = splitTop(m[2]);
            if (rangeArgs.length === 1 && isNumber(rangeArgs[0])) {
                const n = Number(rangeArgs[0]);
                return {
                    text,
                    hint: n > 0
                        ? `Repeats the indented lines below ${n} times, with ${m[1]} taking the values 0 to ${n - 1}.`
                        : `Repeats the indented lines below ${n} times.`,
                };
            }
            if (rangeArgs.length === 2 && isNumber(rangeArgs[0]) && isNumber(rangeArgs[1])) {
                return {
                    text,
                    hint: `Repeats the indented lines below for ${m[1]} counting from ${rangeArgs[0]} up to ${rangeArgs[1]} (not including ${rangeArgs[1]}).`,
                };
            }
            return { text, hint: `Repeats the indented lines below for each number in range(${m[2]}), with ${m[1]} holding the current number.` };
        }
        m = code.match(/^for\s+([A-Za-z_]\w*)\s+in\s+(.+)\s*:$/);
        if (m) {
            return { text, hint: `Starts a loop that repeats the indented lines below once for each item in ${m[2]}, with ${m[1]} holding the current item.` };
        }
        m = code.match(/^while\s+(.+)\s*:$/);
        if (m) {
            if (/^True$/i.test(m[1].trim())) {
                return { text, hint: 'Repeats the indented lines below forever while the condition is true. Use Stop to end the loop.' };
            }
            return { text, hint: `Repeats the indented lines below while ${m[1]} is true.` };
        }
        if (/^if\s+.+:$/.test(code)) return { text, hint: 'Checks whether the condition is true. The indented lines below only run if it is.' };
        m = code.match(/^elif\s+(.+):$/);
        if (m) return { text, hint: `If the test above was false, checks whether ${m[1]} is true instead.` };
        if (/^else\s*:$/.test(code)) return { text, hint: 'Otherwise (if the test above was false), the indented lines below run instead.' };
        if (/^return\b/.test(code)) {
            const expr = code.replace(/^return\b/, '').trim();
            return { text, hint: expr ? `Sends ${describeValue(expr)} back as the function's answer.` : 'Leaves the function and sends nothing back.' };
        }
        if (/^break\b/.test(code)) return { text, hint: 'Leaves the loop immediately and carries on with the code after it.' };
        if (/^continue\b/.test(code)) return { text, hint: 'Skips the rest of this round of the loop and starts the next one.' };
        if (/^pass\b/.test(code)) return { text, hint: 'Does nothing. It is a placeholder where Python needs a line of code.' };
        if (/^raise\b/.test(code)) return { text, hint: 'Raises an error on purpose to show that something went wrong.' };
        if (/^assert\b/.test(code)) return { text, hint: 'Checks that something is true, and stops with an error if it is not.' };

        if (/^print\s*\(/.test(code)) return { text, hint: 'Shows the given value in the Messages console.' };
        if (/^input\s*\(/.test(code)) return { text, hint: 'Asks the person running the program to type something.' };

        // Assignments
        m = code.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
        if (m && !code.includes('==')) {
            const name = m[1];
            const rhs = m[2].trim();
            if (/^turtle\.Screen\s*\(\s*\)$/.test(rhs)) {
                return { text, hint: `Creates the drawing window and stores it in ${name} so you can set its size, title and background.` };
            }
            if (/^turtle\.(?:Pen|Turtle)\s*\(\s*\)$/.test(rhs)) {
                return { text, hint: `Creates a turtle pen called ${name}. You can move it, turn it and draw with it.` };
            }
            if (new RegExp(`^${name}\\s*\\+\\s*1$`).test(rhs)) {
                return { text, hint: `Adds 1 to ${name} and stores the new value back in ${name}.` };
            }
            if (/^\[.*\]$/.test(rhs)) {
                const items = splitTop(rhs.slice(1, -1)).filter(Boolean);
                if (items.length && items.every(isQuoted)) {
                    return {
                        text,
                        hint: `Stores a list of ${items.length} values (${joinWords(items.map(unquote))}) in a variable called ${name}.`,
                    };
                }
                return { text, hint: `Stores a list of ${items.length} values in a variable called ${name}.` };
            }
            return { text, hint: `Stores ${describeValue(rhs)} in a variable called ${name} so the program can use it later.` };
        }

        // Calls, including method/module calls such as t.forward(100) or turtle.done()
        m = code.match(/^([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\s*\((.*)\)\s*$/);
        if (m) {
            const callee = m[1];
            const args = splitTop(m[2]).map((a) => a.trim());
            const parts = callee.split('.');
            const last = parts[parts.length - 1];
            if (last === 'Screen') {
                return { text, hint: 'Creates the drawing window so you can set its size, title and background.' };
            }
            if (last === 'Pen' || last === 'Turtle') {
                return { text, hint: `Creates a turtle pen${last === 'Turtle' ? ' (a Turtle object)' : ''} that you can move, turn and draw with.` };
            }
            if (parts.length > 1) {
                const hint = methodHint(last, args);
                if (hint) return { text, hint };
                return { text, hint: `Calls the ${last}() method to run a turtle or Python instruction.` };
            }
            if (last === 'range') return { text, hint: 'Makes a sequence of numbers for a loop to count through.' };
            if (last === 'len') return { text, hint: 'Counts how many items or characters are in a value.' };
            if (last === 'str') return { text, hint: 'Turns a value into text (a string).' };
            if (last === 'int') return { text, hint: 'Turns a value into a whole number.' };
            if (last === 'float') return { text, hint: 'Turns a value into a decimal number.' };
            if (definitions && definitions.has(last)) return { text, hint: studentCallHint(last, m[2], definitions) };
            return { text, hint: `Calls ${last}() to run a Python instruction.` };
        }

        if (/^[A-Za-z_]\w*$/.test(code)) return { text, hint: `A single value or variable name: ${code}.` };
        return { text, hint: 'A line of Python that helps build and control the drawing.' };
    }

    function publicLine(raw, definitions) {
        const result = lineInfo(raw, definitions);
        return { text: result.text, hint: result.hint };
    }

    function explain(code) {
        const lines = String(code == null ? '' : code).replace(/\r\n?/g, '\n').split('\n');
        const definitions = new Map();
        for (const raw of lines) {
            const m = stripComment(raw.trim()).trim().match(/^def\s+([A-Za-z_]\w*)\s*\((.*?)\)\s*:$/);
            if (m) definitions.set(m[1], parseParamNames(m[2]));
        }
        return lines.map((raw, i) => {
            const info = lineInfo(raw, definitions);
            return { lineNo: i + 1, line: raw, hint: info.hint };
        });
    }

    function render(container, code, { open = false } = {}) {
        if (!container) return null;
        const details = document.createElement('details');
        details.className = 'ts-explain';
        details.open = Boolean(open);
        const summary = document.createElement('summary');
        summary.textContent = 'Line by line explanation';
        details.append(summary);

        const table = document.createElement('table');
        table.className = 'ts-explain-table';
        const tbody = document.createElement('tbody');
        for (const row of explain(code)) {
            const tr = document.createElement('tr');
            const lineCell = document.createElement('td');
            lineCell.className = 'ts-explain-code';
            const num = document.createElement('span');
            num.className = 'ts-explain-lineno';
            num.textContent = String(row.lineNo);
            const codeEl = document.createElement('code');
            codeEl.textContent = row.line || ' ';
            lineCell.append(num, codeEl);
            const hintCell = document.createElement('td');
            hintCell.className = 'ts-explain-hint';
            hintCell.textContent = row.hint;
            tr.append(lineCell, hintCell);
            tbody.append(tr);
        }
        table.append(tbody);
        details.append(table);
        container.replaceChildren(details);
        return details;
    }

    function reference() {
        return [
            { name: 'import turtle', what: 'Imports the turtle graphics module so you can draw.', example: 'import turtle' },
            { name: 'Screen()', what: 'Creates the drawing window.', example: 's = turtle.Screen()' },
            { name: 'setup(width, height)', what: 'Sets the size and position of the window.', example: 's.setup(500, 500)' },
            { name: 'bgcolor(colour)', what: 'Sets the background colour.', example: 's.bgcolor("skyblue")' },
            { name: 'title(text)', what: 'Sets the window title.', example: 's.title("Snowman!")' },
            { name: 'Pen()', what: 'Creates a turtle pen for drawing.', example: 't = turtle.Pen()' },
            { name: 'speed(n)', what: 'Sets the turtle speed setting (playback here uses the Speed slider).', example: 't.speed(0)' },
            { name: 'forward(d) / fd(d)', what: 'Moves the turtle forward by d steps.', example: 't.forward(100)' },
            { name: 'backward(d) / bk(d)', what: 'Moves the turtle backward by d steps.', example: 't.backward(50)' },
            { name: 'left(a) / lt(a)', what: 'Turns the turtle a degrees to the left.', example: 't.left(90)' },
            { name: 'right(a) / rt(a)', what: 'Turns the turtle a degrees to the right.', example: 't.right(45)' },
            { name: 'penup() / up()', what: 'Lifts the pen so moving does not draw.', example: 't.penup()' },
            { name: 'pendown() / down()', what: 'Lowers the pen so moving draws a line.', example: 't.pendown()' },
            { name: 'setposition(x, y) / goto(x, y)', what: 'Moves the turtle to the point (x, y).', example: 't.setposition(0, -100)' },
            { name: 'setx(x)', what: 'Moves the turtle horizontally to x.', example: 't.setx(-35)' },
            { name: 'sety(y)', what: 'Moves the turtle vertically to y.', example: 't.sety(-250)' },
            { name: 'circle(radius)', what: 'Draws a circle with the given radius.', example: 't.circle(150)' },
            { name: 'dot(size, colour)', what: 'Draws a filled dot at the current position.', example: 't.dot(20, "blue")' },
            { name: 'color(colour)', what: 'Sets both the pen and fill colours.', example: 't.color("white")' },
            { name: 'pencolor(colour)', what: 'Sets the colour of the pen outline.', example: 't.pencolor("black")' },
            { name: 'fillcolor(colour)', what: 'Sets the colour used inside filled shapes.', example: 't.fillcolor("red")' },
            { name: 'begin_fill()', what: 'Starts recording a shape so it can be filled.', example: 't.begin_fill()' },
            { name: 'end_fill()', what: 'Finishes and fills the shape.', example: 't.end_fill()' },
            { name: 'pensize(width)', what: 'Sets the thickness of pen lines.', example: 't.pensize(5)' },
            { name: 'hideturtle()', what: 'Hides the turtle cursor.', example: 't.hideturtle()' },
            { name: 'done()', what: 'Finishes the turtle program and keeps the window open.', example: 'turtle.done()' },
            { name: 'def name(args):', what: 'Defines a reusable function of your own.', example: 'def draw_circle(x, y, radius):' },
            { name: 'for i in range(n):', what: 'Repeats the indented lines n times.', example: 'for i in range(5):' },
            { name: 'while True:', what: 'Repeats forever until the program is stopped.', example: 'while True:' },
            { name: 'if / elif / else', what: 'Runs code only when a condition is true.', example: 'if counter > 5:' },
            { name: 'variable = value', what: 'Stores a value in a named box for later.', example: 'width = 500' },
            { name: '# comment', what: 'A note for humans; Python ignores it.', example: '# Draw the head' },
        ];
    }

    function missing(code) {
        // Returns the lines of code that lineInfo() cannot explain with a
        // specific hint (i.e. lines falling through to the generic fallback).
        const GENERIC = 'A line of Python that helps build and control the drawing.';
        const UNEXPLAINED = 'A single value or variable name:';
        return explain(code)
            .filter((row) => {
                const hint = String(row.hint || '');
                return hint === GENERIC || hint.startsWith(UNEXPLAINED);
            })
            .map((row) => row.line);
    }

    globalThis.TurtleExplain = {
        line: (raw) => publicLine(raw),
        explain,
        missing,
        render,
        reference,
    };
})();
