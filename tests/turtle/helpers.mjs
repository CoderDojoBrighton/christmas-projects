import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPyodide } from 'pyodide';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '../..');

export async function loadTurtle() {
    await import('../../static/turtle/js/worker.js');
    const prelude = globalThis.TurtleWorker?.PY_PRELUDE;
    if (!prelude) {
        throw new Error('Failed to load PY_PRELUDE from static/turtle/js/worker.js');
    }

    const shimPath = path.join(REPO_ROOT, 'static/turtle/py/turtle.py');
    const shim = fs.readFileSync(shimPath, 'utf8');

    const py = await loadPyodide();
    py.FS.writeFile('/home/pyodide/turtle.py', shim);
    py.runPython(
        "import sys; sys.path.insert(0, '/home/pyodide'); " +
        'import importlib; importlib.invalidate_caches(); import turtle'
    );
    py.runPython(prelude);

    let collected = [];
    globalThis._ts_post = (s) => {
        const parsed = JSON.parse(s);
        if (parsed && Array.isArray(parsed.ops)) {
            collected.push(...parsed.ops);
        }
    };

    async function run(code, limits = { maxOps: 3000, maxMs: 60000 }) {
        collected = [];
        const maxOps = Number(limits.maxOps ?? 3000);
        const maxMs = Number(limits.maxMs ?? 60000);
        py.globals.get('_ts_set_limits')(maxOps, maxMs);
        const raw = JSON.parse(py.globals.get('_ts_exec')(code));
        let stopped = raw.stopped;
        if (stopped === 'time-limit') {
            stopped = maxMs <= 3000 ? 'instant-limit' : 'safety-limit';
        }
        const ok = stopped !== null ? true : Boolean(raw.ok);
        const error = stopped !== null ? null : raw.error;
        return {
            ok,
            stopped,
            error,
            stdout: raw.stdout || '',
            ops: collected.slice(),
        };
    }

    return { py, run, repoRoot: REPO_ROOT };
}
