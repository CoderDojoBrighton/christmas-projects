# Turtle Studio - Dev Harness (Phase 0 Spike)

## Verified Results

Tested in Firefox 162 headless via WebDriver against `python3 -m http.server 8000`
from the repo root, with Pyodide 0.26.4 loaded from the CDN. All six Phase 0
verification checks pass:

- **Snowman:** draws successfully (`ok`). Canvas contains the sky-blue background,
  white snowman body/head, black hat/eyes/mouth/buttons, orange nose, red ribbon,
  and chocolate-brown arms. All 17 filled shapes are filled; the base circle is not
  clipped (it maps well inside the 1000x1000 canvas with the 4% letterbox padding).
- **Christmas tree (Animated, speed 4):** runs and stops automatically with
  `stopped: op-limit` and `ok` in about 1.2 seconds from Run to the worker's
  completion (fresh Pyodide load included). Canvas shows three green triangles,
  brown trunk, yellow star, six coloured baubles, and the three flashing lights.
- **Instant mode (slider 10):** tree draws immediately and stops with
  `stopped: op-limit` + `ok`; the frame is stable afterwards and shows all tree
  shape colours.
- **Stop button:** stopping during pyodide/run load terminates the worker and
  logs `stopped by user`; the next Run creates a fresh worker and succeeds.
  Stopping during animated playback cancels the queue, logs `stopped`, and keeps
  the last frame unchanged (canvas hash stays constant).
- **Error line:** `import turle` produces
  `error: ModuleNotFoundError: No module named 'turle' (line 1)` without freezing
  the page.
- **`turtle.done()`:** completes normally without blocking/closing the page.
  Student `print()` output is captured and shown before `ok`
  (`hello from student`).

**Visual notes / differences:** No material differences from the expected
screenshots during the spike. Circles use 60 samples for a full 360-degree turn,
and the tree's flashing lights cycle until the 3000-op cap; the final canvas keeps
the last frame from the stopped run. The only rough edges are the intentionally
simple speed-slider animation and the fixed `-500..500` world rectangle.

## Files

- `studio.html` - Development harness page with canvas, code editor, controls,
  and the inline Blob worker + run logic.
- `../py/turtle.py` - Minimal Python turtle shim for Pyodide (297 lines).
- `../js/renderer.js` - Canvas renderer (`window.TurtleRenderer` singleton).
- `README.md` - This file.

## Requirements

- Open `studio.html` via `python3 -m http.server 8000` from the repo root.
- Pyodide is loaded from CDN by the worker:
  `https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js`
- Local `file://` URLs do not work for Pyodide workers due to CORS restrictions.

## How to Use

1. Open `http://localhost:8000/static/turtle/dev/studio.html` in a browser.
2. Click **Run** - the editor is pre-filled with `code/snowman.py`.
3. Paste `code/christmas-tree.py` into the editor to test the tree and its
   infinite flashing-lights loop.
4. Adjust the speed slider:
   - `0` = Slowest animated playback
   - `1-9` = Increasing playback rates
   - `10` = Instant draw
5. Click **Stop** to terminate the worker and keep the current canvas frame.
   The next Run creates a fresh worker.

## Manual Verification Checklist

1. **Snowman:** Run `code/snowman.py`; check all parts are visible and the base is
   not clipped.
2. **Tree:** Run `code/christmas-tree.py`; it should stop with
   `stopped: op-limit` and no error in ~1-3 seconds.
3. **Instant mode:** Set slider to `10` and rerun the tree; it draws immediately,
   stops quickly, and leaves the final frame.
4. **Stop:** Set slider to `4`, run the tree, press Stop after a second; the
   canvas keeps the last frame and a new Run works.
5. **Error line:** Change `import turtle` to `import turle` and Run; the console
   shows `ModuleNotFoundError` with `(line 1)`.
6. **`turtle.done()`:** Run code with `turtle.done()`; it completes without
   blocking or closing the page.

## Technical Notes

- **Worker:** built inline from a Blob in `studio.html`; student code runs only
  in the worker. The shim is written to `/home/pyodide/turtle.py` via
  `pyodide.FS.writeFile`, and `js._ts_post` streams batched drawing ops.
- **Op limits:** 3000 emitted `poly`/`dot` ops per run; the shim raises
  `TurtleStopped('op-limit')`, which the worker treats as a successful stop.
- **Time limits:** 3000 ms in instant mode (slider `10`), 60000 ms in animated
  mode; the shim raises `TurtleStopped('limit')`.
- **Coordinate system:** fixed Phase 0 world `xMin: -500, xMax: 500,
  yMin: -500, yMax: 500`; renderer uses a uniform scale with 4% padding and
  letterbox centring.
- **Canvas:** fixed 1000x1000 backing store, displayed at
  `min(80vmin, 720px)`.
