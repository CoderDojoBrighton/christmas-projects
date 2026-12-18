"""turtle.py shim for Pyodide - minimal API for Christmas projects."""
import math
import time


class TurtleStopped(BaseException):
    pass

# Per-run state; the worker resets these before each run via _ts_reset().
_ts_ops = []
_ts_max_ops = 3000
_ts_limit_ms = 0  # 0 means no limit
_ts_start = None
_ts_op_count = 0  # cumulative ops emitted this run

def _ts_reset():
    global _ts_ops, _ts_start, _ts_op_count
    _ts_ops = []
    _ts_start = None
    _ts_op_count = 0

def _ts_check():
    global _ts_start
    if _ts_start is None:
        _ts_start = time.monotonic()
    if _ts_limit_ms and (time.monotonic() - _ts_start) * 1000 >= _ts_limit_ms:
        raise TurtleStopped('limit')
    if _ts_op_count >= _ts_max_ops:
        raise TurtleStopped('op-limit')

def _ts_flush():
    if not _ts_ops:
        return
    try:
        import json
        import js  # Pyodide's JS interop; only exists inside Pyodide.
        js._ts_post(json.dumps({'ops': list(_ts_ops)}))
    except Exception:  # noqa: BLE001 - shim must never crash on a missing hook
        pass
    finally:
        _ts_ops.clear()

def _ts_colour(name):
    cmap = {'black': '#000000', 'white': '#ffffff', 'red': '#ff0000',
            'green': '#00ff00', 'blue': '#0000ff', 'yellow': '#ffff00',
            'purple': '#a020f0', 'brown': '#a52a2a', 'pink': '#ffc0cb',
            'orange': '#ffa500', 'skyblue': '#87ceeb', 'chocolate': '#d2691e'}
    return cmap.get(name, name) if isinstance(name, str) else name

def _ts_emit(op):
    global _ts_op_count
    _ts_ops.append(op)
    _ts_op_count += 1
    if _ts_op_count % 50 == 0:
        _ts_flush()

class _State:

    def __init__(self):
        self.x = 0.0
        self.y = 0.0
        self.heading = 0.0  # degrees, 0=east, CCW positive
        self.down = True
        self.color = 'black'
        self.fillcolor = 'black'
        self.pensize = 1
        self.visible = True
        self.speed = 3
        self.filling = False
        self.fill_subpaths = []  # list of point lists

class Turtle:

    def __init__(self):
        self._s = _State()

    def forward(self, d=100):
        _ts_check()
        h = math.radians(self._s.heading)
        ox, oy = self._s.x, self._s.y
        nx = ox + d * math.cos(h)
        ny = oy + d * math.sin(h)
        if self._s.down:
            if self._s.filling:
                if not self._s.fill_subpaths:
                    self._s.fill_subpaths.append([])
                # append both old and new so the subpath starts at the right point
                sub = self._s.fill_subpaths[-1]
                if not sub:
                    sub.append([ox, oy])
                sub.append([nx, ny])
            else:
                _ts_emit({'op': 'poly', 'points': [[ox, oy], [nx, ny]],
                         'color': self._s.color, 'width': int(self._s.pensize),
                         'closed': False})
        self._s.x, self._s.y = nx, ny

    fd = forward

    def backward(self, d=100):
        self.forward(-d)

    bk = backward

    def left(self, a=90):
        _ts_check()
        self._s.heading += a

    lt = left

    def right(self, a=90):
        _ts_check()
        self._s.heading -= a

    rt = right

    def up(self):
        _ts_check()
        self._s.down = False
        # mark subpath break while filling
        if self._s.filling and self._s.fill_subpaths and self._s.fill_subpaths[-1]:
            self._s.fill_subpaths.append([])

    penup = up

    def down(self, color=None):
        _ts_check()
        self._s.down = True
        if color is not None:
            self.color(color)
        # start a fresh subpath at the current position
        if self._s.filling:
            self._s.fill_subpaths.append([[self._s.x, self._s.y]])

    pendown = down

    def setposition(self, x, y=None):
        _ts_check()
        if isinstance(x, (list, tuple)):
            if len(x) >= 2:
                self._s.x, self._s.y = float(x[0]), float(x[1])
            elif len(x) == 1:
                self._s.x = float(x[0])
        elif y is not None:
            self._s.x, self._s.y = float(x), float(y)
        # While filling with pen down, a jump starts a new subpath (no line drawn).
        if self._s.filling and self._s.down:
            self._s.fill_subpaths.append([[self._s.x, self._s.y]])

    goto = setposition
    setpos = setposition

    def setx(self, x):
        _ts_check()
        self._s.x = float(x)
        if self._s.filling and self._s.down:
            self._s.fill_subpaths.append([[self._s.x, self._s.y]])

    def sety(self, y):
        _ts_check()
        self._s.y = float(y)
        if self._s.filling and self._s.down:
            self._s.fill_subpaths.append([[self._s.x, self._s.y]])

    def color(self, *args):
        """1 arg sets pen+fill; 2 args set pen then fill."""
        _ts_check()
        if not args:
            return
        self._s.color = _ts_colour(args[0])
        if len(args) >= 2:
            self._s.fillcolor = _ts_colour(args[1])
        else:
            self._s.fillcolor = self._s.color

    def pencolor(self, *args):
        """Set only the pen colour."""
        _ts_check()
        if args:
            self._s.color = _ts_colour(args[0])

    def fillcolor(self, c):
        """Set only the fill colour."""
        _ts_check()
        if c is not None:
            self._s.fillcolor = _ts_colour(c)

    def pensize(self, w):
        _ts_check()
        self._s.pensize = int(max(1, float(w)))

    width = pensize

    def speed(self, n):
        self._s.speed = n

    def hideturtle(self):
        self._s.visible = False

    def showturtle(self):
        self._s.visible = True

    def begin_fill(self):
        _ts_check()
        self._s.filling = True
        self._s.fill_subpaths = []

    def end_fill(self):
        _ts_check()
        if self._s.filling:
            for sub in self._s.fill_subpaths:
                if len(sub) >= 2:
                    _ts_emit({'op': 'poly', 'points': sub,
                             'color': self._s.color, 'width': int(self._s.pensize),
                             'fill': self._s.fillcolor, 'closed': True})
            self._s.filling = False
            self._s.fill_subpaths = []

    def circle(self, radius, extent=360, steps=None):
        _ts_check()
        radius = float(radius)
        extent = float(extent)
        n = int(steps) if steps is not None else max(12, int(abs(extent) / 6))
        sign = 1 if radius > 0 else -1
        step = math.radians(extent) * sign / n
        h = math.radians(self._s.heading)
        # Centre is to the left of heading (works for negative radius too).
        cx = self._s.x - radius * math.sin(h)
        cy = self._s.y + radius * math.cos(h)
        vx, vy = self._s.x - cx, self._s.y - cy

        points = [[self._s.x, self._s.y]]
        x, y = self._s.x, self._s.y
        for i in range(1, n + 1):
            a = i * step
            px = cx + vx * math.cos(a) - vy * math.sin(a)
            py = cy + vx * math.sin(a) + vy * math.cos(a)
            points.append([px, py])
            x, y = px, py
        self._s.x, self._s.y = x, y
        self._s.heading += math.degrees(step) * n

        if self._s.filling:
            if self._s.down:
                if not self._s.fill_subpaths:
                    self._s.fill_subpaths.append([])
                self._s.fill_subpaths[-1].extend(points)
        elif self._s.down:
            _ts_emit({'op': 'poly', 'points': points, 'color': self._s.color,
                     'width': int(self._s.pensize), 'closed': False,
                     'circleRadius': radius})

    def dot(self, size=20, color=None):
        _ts_check()
        col = _ts_colour(color) if color is not None else self._s.color
        _ts_emit({'op': 'dot', 'x': self._s.x, 'y': self._s.y,
                 'size': float(size), 'color': col})

Pen = Turtle

class _Screen:
    def setup(self, width=None, height=None, *a, **k):
        pass  # ignored: world comes from the page

    def title(self, text):
        _ts_ops.append({'op': 'title', 'text': str(text)})

    def bgcolor(self, color):
        _ts_ops.append({'op': 'bgcolor', 'color': _ts_colour(color)})

    def screensize(self, *a, **k):
        return (800, 800)

_screen = None

def Screen(*a, **k):
    global _screen
    if _screen is None:
        _screen = _Screen()
    return _screen

def done():
    _ts_flush()

def mainloop():
    _ts_flush()

def exitonclick():
    _ts_flush()

def tracer(*a, **k):
    pass

def update():
    _ts_flush()

__all__ = ['Pen', 'Screen', 'Turtle', 'TurtleStopped']
