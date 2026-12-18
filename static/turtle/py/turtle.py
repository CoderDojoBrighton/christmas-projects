"""turtle.py shim for Pyodide - browser turtle API for Christmas projects."""
import json
import math
import time


class TurtleStopped(BaseException):
    """Raised when a run hits its op limit or time limit."""


_TS_COLORS = {
    'green': '#00ff00',
    'purple': '#a020f0',
    'brown': '#a52a2a',
    'pink': '#ffc0cb',
    'orange': '#ffa500',
    'skyblue': '#87ceeb',
    'chocolate': '#d2691e',
    'white': '#ffffff',
    'black': '#000000',
    'red': '#ff0000',
    'yellow': '#ffff00',
    'blue': '#0000ff',
}

# Per-run state; the worker resets these before each run via _ts_reset().
_ts_ops = []
_ts_max_ops = 3000
_ts_limit_ms = 0  # 0 means no time limit
_ts_start = None
_ts_flushed = 0
_ts_stop_reason = None
_default_turtle = None
_screen = None
_ts_cursor_hidden = False


def _ts_reset():
    """Reset all module-level run state for a fresh execution."""
    global _ts_ops, _ts_start, _ts_flushed, _ts_stop_reason, _default_turtle, _screen, _ts_cursor_hidden
    _ts_ops = []
    _ts_start = None
    _ts_flushed = 0
    _ts_stop_reason = None
    _default_turtle = None
    _screen = None
    _ts_cursor_hidden = False


def _ts_check():
    """Enforce operation-count and wall-clock time limits."""
    global _ts_start, _ts_stop_reason
    if _ts_start is None:
        _ts_start = time.monotonic()
    if _ts_flushed + len(_ts_ops) >= _ts_max_ops:
        _ts_stop_reason = 'op-limit'
        raise TurtleStopped('op-limit')
    if _ts_limit_ms and (time.monotonic() - _ts_start) * 1000 >= _ts_limit_ms:
        _ts_stop_reason = 'time-limit'
        raise TurtleStopped('time-limit')


def _ts_flush():
    """Flush buffered drawing ops to JS via globalThis._ts_post."""
    global _ts_flushed
    if not _ts_ops:
        return
    batch = _ts_ops[:]
    del _ts_ops[:]
    _ts_flushed += len(batch)
    try:
        import js
        js._ts_post(json.dumps({'ops': batch}))
    except Exception:
        pass


def _ts_finish():
    """Flush any remaining ops at the end of a run; safe to call twice."""
    _ts_flush()


def _ts_emit(op):
    _ts_ops.append(op)
    if len(_ts_ops) >= 50:
        _ts_flush()


def _is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _rgb_to_hex(r, g, b):
    if not (_is_number(r) and _is_number(g) and _is_number(b)):
        raise TypeError('RGB colour components must be numbers')
    # Support 0..1 floats (CPython default colormode) and 0..255 ints.
    if 0 <= r <= 1 and 0 <= g <= 1 and 0 <= b <= 1 and (
        isinstance(r, float) or isinstance(g, float) or isinstance(b, float)
        or max(r, g, b) <= 1
    ):
        r, g, b = r * 255, g * 255, b * 255
    ri = max(0, min(255, int(round(r))))
    gi = max(0, min(255, int(round(g))))
    bi = max(0, min(255, int(round(b))))
    return f'#{ri:02x}{gi:02x}{bi:02x}'


def _ts_colour(value):
    """Convert a Tk colour name, hex string, or 3-number RGB tuple to CSS colour."""
    if isinstance(value, str):
        return _TS_COLORS.get(value.lower(), value)
    if isinstance(value, (tuple, list)) and len(value) == 3:
        return _rgb_to_hex(value[0], value[1], value[2])
    raise TypeError(f'bad color argument: {value!r}')


class _State:

    def __init__(self):
        self.x = 0.0
        self.y = 0.0
        self.heading = 0.0  # degrees, 0=east, CCW positive
        self.down = True
        self.color = '#000000'
        self.fillcolor = '#000000'
        self.pensize = 1
        self.visible = True
        self.speed = 3
        self.filling = False
        self.fill_subpaths = []


class Turtle:
    """Minimal browser turtle matching the tutorial CPython API."""

    def __init__(self):
        self._s = _State()
        self._emit_cursor()

    def _emit_cursor(self):
        if self._s.filling:
            return
        _ts_emit({'op': 'cursor', 'x': self._s.x, 'y': self._s.y,
                  'heading': self._s.heading,
                  'visible': self._s.visible and not _ts_cursor_hidden})

    def _move_to(self, nx, ny):
        ox, oy = self._s.x, self._s.y
        self._s.x, self._s.y = nx, ny
        emitted_path = False
        if self._s.down:
            if self._s.filling:
                if not self._s.fill_subpaths:
                    self._s.fill_subpaths.append({'points': [[ox, oy]], 'circle_radius': None})
                sub = self._s.fill_subpaths[-1]
                if not sub['points']:
                    sub['points'].append([ox, oy])
                sub['points'].append([nx, ny])
                sub['circle_radius'] = None
            else:
                _ts_emit({
                    'op': 'poly',
                    'points': [[ox, oy], [nx, ny]],
                    'color': self._s.color,
                    'width': self._s.pensize,
                    'closed': False,
                    'heading': self._s.heading,
                    'visible': self._s.visible,
                })
                emitted_path = True
        if not emitted_path:
            self._emit_cursor()

    def forward(self, d=100):
        _ts_check()
        if not _is_number(d):
            raise TypeError('distance must be a number')
        h = math.radians(self._s.heading)
        nx = self._s.x + d * math.cos(h)
        ny = self._s.y + d * math.sin(h)
        self._move_to(nx, ny)

    fd = forward

    def backward(self, d=100):
        _ts_check()
        if not _is_number(d):
            raise TypeError('distance must be a number')
        self.forward(-d)

    bk = backward
    back = backward

    def left(self, a=90):
        _ts_check()
        if not _is_number(a):
            raise TypeError('angle must be a number')
        self._s.heading = (self._s.heading + a) % 360.0
        self._emit_cursor()

    lt = left

    def right(self, a=90):
        _ts_check()
        if not _is_number(a):
            raise TypeError('angle must be a number')
        self._s.heading = (self._s.heading - a) % 360.0
        self._emit_cursor()

    rt = right

    def up(self):
        _ts_check()
        self._s.down = False
        if self._s.filling and self._s.fill_subpaths and self._s.fill_subpaths[-1]['points']:
            self._s.fill_subpaths.append({'points': [], 'circle_radius': None})
        self._emit_cursor()

    penup = up
    pu = up

    def down(self, color=None):
        _ts_check()
        self._s.down = True
        if color is not None:
            self.color(color)
        if self._s.filling:
            self._s.fill_subpaths.append({'points': [[self._s.x, self._s.y]], 'circle_radius': None})
        self._emit_cursor()

    pendown = down
    pd = down

    def setposition(self, x, y=None):
        _ts_check()
        if y is None:
            if not isinstance(x, (tuple, list)) or len(x) != 2:
                raise TypeError('setposition() takes (x, y) or a 2-tuple')
            px, py = x[0], x[1]
        else:
            if isinstance(x, (tuple, list)):
                raise TypeError('setposition() takes (x, y) or a 2-tuple')
            px, py = x, y
        if not (_is_number(px) and _is_number(py)):
            raise TypeError('coordinates must be numbers')
        self._move_to(float(px), float(py))

    goto = setposition
    setpos = setposition

    def setx(self, x):
        _ts_check()
        if not _is_number(x):
            raise TypeError('x must be a number')
        self._move_to(float(x), self._s.y)

    def sety(self, y):
        _ts_check()
        if not _is_number(y):
            raise TypeError('y must be a number')
        self._move_to(self._s.x, float(y))

    def home(self):
        _ts_check()
        self._s.x = 0.0
        self._s.y = 0.0
        self._s.heading = 0.0
        self._emit_cursor()
        if self._s.filling and self._s.down:
            self._s.fill_subpaths.append({'points': [[0.0, 0.0]], 'circle_radius': None})

    def color(self, *args):
        _ts_check()
        if len(args) == 0:
            raise TypeError('color() requires at least 1 argument')
        if len(args) == 1:
            col = _ts_colour(args[0])
            self._s.color = col
            self._s.fillcolor = col
        elif len(args) == 2:
            self._s.color = _ts_colour(args[0])
            self._s.fillcolor = _ts_colour(args[1])
        elif len(args) == 3:
            col = _rgb_to_hex(args[0], args[1], args[2])
            self._s.color = col
            self._s.fillcolor = col
        else:
            raise TypeError('color() takes 1, 2, or 3 arguments')

    def pencolor(self, *args):
        _ts_check()
        if len(args) == 0:
            return self._s.color
        if len(args) == 1:
            self._s.color = _ts_colour(args[0])
        elif len(args) == 3:
            self._s.color = _rgb_to_hex(args[0], args[1], args[2])
        else:
            raise TypeError('pencolor() takes 0, 1, or 3 arguments')

    def fillcolor(self, *args):
        _ts_check()
        if len(args) == 0:
            return self._s.fillcolor
        if len(args) == 1:
            self._s.fillcolor = _ts_colour(args[0])
        elif len(args) == 3:
            self._s.fillcolor = _rgb_to_hex(args[0], args[1], args[2])
        else:
            raise TypeError('fillcolor() takes 0, 1, or 3 arguments')

    def pensize(self, w=None):
        _ts_check()
        if w is None:
            return self._s.pensize
        if not _is_number(w):
            raise TypeError('pensize must be a number')
        val = max(1.0, float(w))
        self._s.pensize = int(val) if val.is_integer() else val

    width = pensize

    def speed(self, n=None):
        _ts_check()
        if n is None:
            return self._s.speed
        self._s.speed = n

    def hideturtle(self):
        _ts_check()
        global _ts_cursor_hidden
        self._s.visible = False
        _ts_cursor_hidden = True
        self._emit_cursor()

    ht = hideturtle

    def showturtle(self):
        _ts_check()
        global _ts_cursor_hidden
        self._s.visible = True
        _ts_cursor_hidden = False
        self._emit_cursor()

    st = showturtle

    def begin_fill(self):
        _ts_check()
        self._s.filling = True
        self._s.fill_subpaths = (
            [{'points': [[self._s.x, self._s.y]], 'circle_radius': None}]
            if self._s.down
            else []
        )

    def end_fill(self):
        _ts_check()
        if self._s.filling:
            for sub in self._s.fill_subpaths:
                pts = sub['points']
                if len(pts) >= 2:
                    op = {
                        'op': 'poly',
                        'points': pts,
                        'color': self._s.color,
                        'width': self._s.pensize,
                        'fill': self._s.fillcolor,
                        'closed': True,
                    }
                    if sub['circle_radius'] is not None:
                        op['circleRadius'] = sub['circle_radius']
                    _ts_emit(op)
            self._s.filling = False
            self._s.fill_subpaths = []
        self._emit_cursor()

    def circle(self, radius, extent=360, steps=None):
        _ts_check()
        if not _is_number(radius) or not _is_number(extent):
            raise TypeError('circle() radius and extent must be numbers')
        radius = float(radius)
        extent = float(extent)
        n = int(steps) if steps is not None else max(12, int(abs(extent) / 6))
        n = max(1, n)
        sign = 1 if radius > 0 else -1
        step = math.radians(extent) * sign / n
        h = math.radians(self._s.heading)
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
        self._s.heading = (self._s.heading + math.degrees(step) * n) % 360.0

        if self._s.filling:
            if self._s.down:
                if not self._s.fill_subpaths:
                    self._s.fill_subpaths.append({'points': [], 'circle_radius': None})
                sub = self._s.fill_subpaths[-1]
                if len(sub['points']) <= 1 and sub['circle_radius'] is None:
                    sub['circle_radius'] = radius
                else:
                    sub['circle_radius'] = None
                if sub['points'] and sub['points'][-1] == points[0]:
                    sub['points'].extend(points[1:])
                else:
                    sub['points'].extend(points)
        elif self._s.down:
            _ts_emit({
                'op': 'poly',
                'points': points,
                'color': self._s.color,
                'width': self._s.pensize,
                'closed': False,
                'circleRadius': radius,
            })
        self._emit_cursor()

    def dot(self, size=None, color=None):
        _ts_check()
        if isinstance(size, str) and color is None:
            color = size
            size = None
        if size is None:
            sz = float(max(self._s.pensize + 4, 2 * self._s.pensize))
        else:
            if not _is_number(size):
                raise TypeError('dot() size must be a number')
            sz = float(size)
        col = _ts_colour(color) if color is not None else self._s.color
        _ts_emit({
            'op': 'dot',
            'x': self._s.x,
            'y': self._s.y,
            'size': sz,
            'color': col,
        })
        self._emit_cursor()

    def write(self, arg, move=False, align='left', font=('Arial', 8, 'normal')):
        _ts_check()
        size = font[1] if isinstance(font, (tuple, list)) and len(font) >= 2 and _is_number(font[1]) else 8
        _ts_emit({
            'op': 'text',
            'x': self._s.x,
            'y': self._s.y,
            'text': str(arg),
            'color': self._s.color,
            'size': float(size),
        })
        self._emit_cursor()

    def position(self):
        return (self._s.x, self._s.y)

    pos = position

    def xcor(self):
        return self._s.x

    def ycor(self):
        return self._s.y

    def heading(self):
        return self._s.heading

    def isdown(self):
        return self._s.down

    def isvisible(self):
        return self._s.visible


Pen = Turtle


class _Screen:

    def setup(self, width=None, height=None, *a, **k):
        pass  # ignored: world comes from the tutorial data

    def title(self, text):
        _ts_emit({'op': 'title', 'text': str(text)})

    def bgcolor(self, color):
        _ts_emit({'op': 'bgcolor', 'color': _ts_colour(color)})

    def screensize(self, *a, **k):
        return (800, 800)

    def tracer(self, *a, **k):
        pass

    def update(self):
        _ts_flush()

    def exitonclick(self, *a, **k):
        _ts_flush()

    def mainloop(self, *a, **k):
        _ts_flush()

    def done(self, *a, **k):
        _ts_flush()

    def bye(self, *a, **k):
        pass


def Screen(*a, **k):
    """Return the singleton _Screen object."""
    global _screen
    if _screen is None:
        _screen = _Screen()
    return _screen


def _get_turtle():
    global _default_turtle
    if _default_turtle is None:
        _default_turtle = Turtle()
    return _default_turtle


def forward(d=100):
    return _get_turtle().forward(d)


fd = forward


def backward(d=100):
    return _get_turtle().backward(d)


bk = backward
back = backward


def left(a=90):
    return _get_turtle().left(a)


lt = left


def right(a=90):
    return _get_turtle().right(a)


rt = right


def up():
    return _get_turtle().up()


penup = up
pu = up


def down(color=None):
    return _get_turtle().down(color)


pendown = down
pd = down


def setposition(x, y=None):
    return _get_turtle().setposition(x, y)


setpos = setposition
goto = setposition


def setx(x):
    return _get_turtle().setx(x)


def sety(y):
    return _get_turtle().sety(y)


def home():
    return _get_turtle().home()


def circle(radius, extent=360, steps=None):
    return _get_turtle().circle(radius, extent, steps)


def dot(size=None, color=None):
    return _get_turtle().dot(size, color)


def color(*args):
    return _get_turtle().color(*args)


def pencolor(*args):
    return _get_turtle().pencolor(*args)


def fillcolor(*args):
    return _get_turtle().fillcolor(*args)


def pensize(w=None):
    return _get_turtle().pensize(w)


width = pensize


def begin_fill():
    return _get_turtle().begin_fill()


def end_fill():
    return _get_turtle().end_fill()


def speed(n=None):
    return _get_turtle().speed(n)


def hideturtle():
    return _get_turtle().hideturtle()


ht = hideturtle


def showturtle():
    return _get_turtle().showturtle()


st = showturtle


def write(arg, move=False, align='left', font=('Arial', 8, 'normal')):
    return _get_turtle().write(arg, move, align, font)


def position():
    return _get_turtle().position()


pos = position


def xcor():
    return _get_turtle().xcor()


def ycor():
    return _get_turtle().ycor()


def heading():
    return _get_turtle().heading()


def isdown():
    return _get_turtle().isdown()


def isvisible():
    return _get_turtle().isvisible()


def done(*a, **k):
    _ts_flush()


def mainloop(*a, **k):
    _ts_flush()


def exitonclick(*a, **k):
    _ts_flush()


def tracer(*a, **k):
    pass


def update(*a, **k):
    _ts_flush()


def reset(*a, **k):
    pass


def clearscreen(*a, **k):
    pass


def bye(*a, **k):
    pass


__all__ = [
    'Pen', 'Screen', 'Turtle', 'TurtleStopped',
    'forward', 'fd', 'backward', 'bk', 'back', 'left', 'lt', 'right', 'rt',
    'up', 'penup', 'pu', 'down', 'pendown', 'pd',
    'setposition', 'setpos', 'goto', 'setx', 'sety', 'home',
    'circle', 'dot', 'color', 'pencolor', 'fillcolor', 'pensize', 'width',
    'begin_fill', 'end_fill', 'speed', 'hideturtle', 'ht', 'showturtle', 'st',
    'write', 'position', 'pos', 'xcor', 'ycor', 'heading', 'isdown', 'isvisible',
    'done', 'mainloop', 'exitonclick', 'tracer', 'update', 'reset', 'clearscreen', 'bye',
]
