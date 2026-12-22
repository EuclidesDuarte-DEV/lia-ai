"""Local, time-based controller. Points are normalized and already mirrored."""
import math


def clamp(v):
    return min(1., max(0., v))


def pose(points, width, height):
    if points is None or len(points) != 21:
        return None
    p = [(pt.x * width, pt.y * height) for pt in points]
    if not all(math.isfinite(v) for pt in p for v in pt):
        return None
    length = lambda i, j: math.dist(p[i], p[j])
    scale = max(length(0, 9), length(5, 17))
    if scale < .085 * min(width, height):
        return None
    straight = tuple(p[i][1] < p[i-2][1] - .12 * scale and
                     length(0, i) > length(0, i-2) for i in (8, 12, 16, 20))
    xy = (clamp((points[8].x - .16) / .68), clamp((points[8].y - .14) / .68))
    return straight, length(4, 8) / scale, length(4, 12) / scale, xy, p[12][1] < p[9][1] - .08 * scale


class Controller:
    def __init__(self, allow_drag=True, sensitivity=1.0):
        self.allow_drag = allow_drag
        self.sensitivity = sensitivity
        self.active = self.latched = self.dragging = False
        self.last = self.palm = self.cursor = self.seen = None
        self.cancel()

    def cancel(self):
        result = [('up',)] if self.dragging else []
        self.dragging = self.armed = False
        self.pinching = self.start = self.pointing = self.scroll_y = None
        return result

    def pause(self):
        self.active = False
        self.palm = self.cursor = None
        return self.cancel()

    def move(self, xy, dt):
        target = tuple(clamp(.5 + self.sensitivity * (v - .5)) for v in xy)
        if self.cursor is None:
            self.cursor = target
        else:
            speed = 10 + min(34, 145 * math.dist(self.cursor, target))
            blend = 1 - math.exp(-speed * dt)
            self.cursor = tuple(a + (b - a) * blend for a, b in zip(self.cursor, target))
        return ('move', *self.cursor)

    def update(self, hand, now):
        dt = now - self.last if self.last is not None else 0
        self.last = now
        if dt > .55 and self.active:
            return 'Pausa de seguranca', self.pause()
        if hand is None:
            self.palm = None
            if self.seen is not None and now - self.seen >= .5:
                self.latched = False
                return 'Pausado - mostre a palma', self.pause()
            return 'Mostre uma mao por inteiro', self.cancel()
        self.seen = now
        straight, left, right, xy, high = hand
        index, middle, ring, pinky = straight

        if all(straight) and min(left, right) > .43:
            actions = self.cancel()
            if self.palm is None:
                self.palm = now
            if not self.latched:
                elapsed = now - self.palm
                if elapsed < .9:
                    return ('Pausar' if self.active else 'Ativar') + f'  {int(elapsed / .009)}%', actions
                self.latched = True
                self.active = not self.active
                self.cursor = None
            return ('Ativo - aponte o indicador' if self.active else 'Pausado - abaixe a mao'), actions
        self.palm = None
        self.latched = False
        if not self.active:
            return 'Mostre a palma por 1 segundo', []

        # Pinches never click on loss of tracking. Only an observed release can click.
        if self.pinching:
            primary = self.pinching == 'click'
            gap = left if primary else right
            held = now - self.start
            if gap >= .43:
                action = self.pinching
                was_dragging = self.dragging
                actions = self.cancel()
                if was_dragging:
                    return 'Soltou', actions
                if .065 <= held < 1.2:
                    return ('Clique' if primary else 'Botao direito'), [(action,)]
                return 'Aponte para mover', []
            if primary and self.allow_drag and held >= .52:
                actions = []
                if not self.dragging:
                    self.dragging = True
                    actions.append(('down',))
                return 'Arrastando', actions + [self.move(xy, dt)]
            return 'Solte a pinca', []

        if self.armed and left < .26 and (left <= right or not high) and not (ring or pinky):
            self.pinching, self.start = 'click', now
            return 'Pinca - segure para arrastar' if self.allow_drag else 'Solte para clicar', []
        if self.armed and right < .26 and index and high and not (ring or pinky):
            self.pinching, self.start = 'right', now
            return 'Solte para o botao direito', []
        if index and middle and not ring and not pinky and min(left, right) > .46:
            self.armed = False
            self.pointing = None
            if self.scroll_y is None:
                self.scroll_y = xy[1]
            delta = self.scroll_y - xy[1]
            if abs(delta) >= .075:
                self.scroll_y = xy[1]
                return 'Rolando pagina', [('scroll', 1 if delta > 0 else -1)]
            return 'Mova os dois dedos para rolar', []
        self.scroll_y = None
        if index and not (middle or ring or pinky) and left > .43:
            if self.pointing is None:
                self.pointing = now
            self.armed = now - self.pointing >= .12
            if self.armed:
                return 'Movendo', [self.move(xy, dt)]
            return 'Indicador', []
        # Keep a short grace interval while fingers bend to form a pinch.
        if self.pointing is not None and self.armed:
            self.pointing = None
            self.start = now
        if not self.armed or now - self.start > .32:
            self.cancel()
        return 'Aponte o indicador', []


class FingerController:
    """Optional single-index interaction for either hand. No pinch or key events."""
    def __init__(self, sensitivity=1.0):
        self.sensitivity = sensitivity
        self.active = self.locked = False
        self.last = self.seen = self.cursor = self.clicked = None
        self.reset_timer()

    def reset_timer(self):
        self.anchor = self.since = self.zone = self.tick = None
        self.progress = 0.

    def pause(self):
        self.active = False
        self.locked = True
        self.clicked = self.cursor = None
        self.reset_timer()
        return []

    def update(self, hand, now):
        dt = now - self.last if self.last is not None else 0
        self.last = now
        if dt > .45:
            return 'Pausa de seguranca - abaixe o dedo', self.pause()
        if hand is None or hand[0] != (True, False, False, False):
            self.reset_timer()
            if self.active and self.seen is not None and now - self.seen >= .5:
                self.pause()
            self.locked = False
            return 'Mostre so o indicador', []

        self.seen = now
        xy = hand[3]
        if not self.active:
            if self.locked:
                return 'Abaixe o indicador para rearmar', []
            if math.dist(xy, (.5, .5)) > .23:
                self.reset_timer()
                return 'Aponte no centro para ativar', []
            if self.since is None:
                self.since = now
            self.progress = clamp((now-self.since) / 1.15)
            if self.progress < 1:
                return f'Ativar no centro   {int(100*self.progress)}%', []
            self.active = True
            self.clicked = xy
            self.cursor = xy
            self.reset_timer()
            return 'Mova para o primeiro alvo', []

        # Time-based smoothing and a dead zone keep tremor from moving a click.
        target = tuple(clamp(.5+self.sensitivity*(v-.5)) for v in xy)
        delta = math.dist(self.cursor, target)
        if delta > .004:
            blend = 1 - math.exp(-dt * min(55, 12 + delta * 195))
            self.cursor = tuple(a+(b-a)*blend for a, b in zip(self.cursor, target))
        x, y = self.cursor
        # The central right edge is a scroll rail, never a click target.
        zone = None
        if x >= .993 and .15 <= y <= .85:
            zone = 'up' if y < .45 else 'down' if y > .55 else 'rest'
        if zone != self.zone:
            self.reset_timer()
            self.zone = zone
        move = ('move', x, y)
        if zone:
            self.clicked = self.cursor
            if zone == 'rest':
                return 'Borda direita - suba ou desca', [move]
            if self.since is None:
                self.since = now
            self.progress = clamp((now-self.since) / .55)
            events = [move]
            if self.progress >= 1 and (self.tick is None or now-self.tick >= .2):
                self.tick = now
                events.append(('scroll', 1 if zone == 'up' else -1))
            return 'Rolar para cima' if zone == 'up' else 'Rolar para baixo', events

        if self.clicked is not None:
            if math.dist(self.clicked, self.cursor) < .031:
                return 'Mova para outro alvo', [move]
            self.clicked = None
        if self.anchor is None or math.dist(self.anchor, self.cursor) > .012 or delta > .036:
            self.anchor = self.cursor
            self.since = now
            self.progress = 0.
            return 'Movendo - pare para clicar', [move]
        self.progress = clamp((now-self.since)/1.1)
        # Always aim at the same point throughout the countdown.
        events = [('move', *self.anchor)]
        if self.progress >= 1:
            self.clicked = self.anchor
            self.reset_timer()
            return 'Clique', events + [('click',)]
        return f'Clique   {int(100*self.progress)}%', events
