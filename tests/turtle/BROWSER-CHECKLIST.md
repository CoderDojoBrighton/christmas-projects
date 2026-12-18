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
- [ ] Hints, ghost code, Type it for me, Show me the code, learn card and next step work.
- [ ] Progress persists after reload; unavailable localStorage fails silently.
- [ ] Fullscreen, Escape, resize redraw, PNG download and `.py` download work.
- [ ] Prose “Try this in the editor” loads the selected step.
- [ ] At 320px / 200% zoom, controls do not overlap or cause horizontal page overflow; touch targets are at least 40px.
- [ ] Reduced motion disables transitions/confetti and smooth scrolling.
- [ ] Print preview hides the studio.
