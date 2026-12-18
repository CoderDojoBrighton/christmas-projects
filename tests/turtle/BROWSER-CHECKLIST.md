# Turtle Studio browser checklist

Manual checks remain outstanding in this environment. Record browser version, date and results here when run.

| Browser/device | Status | Notes |
|---|---|---|
| Chrome desktop | Untested | |
| Edge desktop | Untested | |
| Firefox desktop | Untested | |
| Safari desktop | Untested | |
| Mobile Safari/Chrome at 360px | Untested | |

## Checks

- [ ] Page loads without console errors; studio assets resolve under `/christmas-projects/`.
- [ ] Desktop editor, canvas, messages and steps have the expected layout.
- [ ] Run shows a loading state and renders the snowman and tree correctly.
- [ ] Tree lights animate; Stop, Restart, Instant mode and speed changes work.
- [ ] `import turle` and `1/0` show a highlighted line and a useful message without freezing.
- [ ] `while True: pass` times out with a friendly message and leaves the page responsive.
- [ ] Fresh load opens step 1 with the project prelude (import + turtle setup) pre-filled in the editor and only the first drawing lines in the ghost code.
- [ ] Hints, ghost code, Type it for me, Show me the code, learn card and next step work.
- [ ] Progress persists after reload; unavailable localStorage fails silently.
- [ ] `↺ Reset` prompts when code changed, restores the saved snapshot for the current step (falling back to starter code), keeps step progress/hints intact, survives reload, and stops a running program.
- [ ] `↺ Reset all` prompts when there is progress/code, clears only the current tutorial's progress/code/snapshots/hints/canvas, restores `💡 Hint` and step 1 ghost code, stops a running program, survives reload, and leaves speed, tour and the other tutorial intact.
- [ ] Fullscreen, Escape, resize redraw, PNG download and `.py` download work.
- [ ] Prose “Try this in the editor” loads the selected step.
- [ ] At 320px / 200% zoom, controls do not overlap or cause horizontal page overflow; touch targets are at least 40px.
- [ ] Reduced motion disables transitions/confetti and smooth scrolling.
- [ ] Print preview hides the studio.
