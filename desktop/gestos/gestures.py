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
    palm_xy = (clamp((points[9].x - .16) / .68), clamp((points[9].y - .14) / .68))
    return straight, length(4, 8) / scale, length(4, 12) / scale, xy, p[12][1] < p[9][1] - .08 * scale, palm_xy, length(8, 12) / scale


class Controller:
    def __init__(self, allow_drag=True, sensitivity=1.0, dwell_click=False):
        self.allow_drag = allow_drag
        self.sensitivity = sensitivity
        self.dwell_click = dwell_click
        self.dwell_anchor = self.dwell_start = None
        self.dwell_fired = False
        self.active = self.latched = self.dragging = False
        self.last = self.palm = self.cursor = self.seen = self.open_palm_y = None
        self.filtered_target = None
        self.cancel()

    def cancel(self):
        result = [('up',)] if self.dragging else []
        self.dragging = self.armed = False
        self.pinching = self.start = self.pointing = self.scroll_y = None
        self.dwell_anchor = self.dwell_start = None
        self.dwell_fired = False
        return result

    def pause(self):
        self.active = False
        self.palm = self.cursor = self.filtered_target = self.open_palm_y = None
        return self.cancel()

    def move(self, xy, dt):
        """Suppress fingertip tremor while keeping intentional motion responsive."""
        target = tuple(clamp(.5 + self.sensitivity * (v - .5)) for v in xy)
        if self.cursor is None:
            self.cursor = self.filtered_target = target
        else:
            # A small dead zone stops camera landmark jitter from moving the cursor.
            # Compare against the last accepted target, not the smoothed cursor:
            # slow, intentional movements can still cross the threshold.
            if self.filtered_target is None or math.dist(self.filtered_target, target) >= .008:
                self.filtered_target = target
            target = self.filtered_target
            speed = 10 + min(34, 145 * math.dist(self.cursor, target))
            blend = 1 - math.exp(-speed * max(0., min(dt, .1)))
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
        straight, left, right, xy, high = hand[:5]
        palm_xy = hand[5] if len(hand) > 5 else xy
        fingertips_gap = hand[6] if len(hand) > 6 else 1.
        index, middle, ring, pinky = straight

        if all(straight) and min(left, right) > .43:
            actions = self.cancel()
            if not self.active:
                if self.palm is None:
                    self.palm = now
                if now - self.palm < .9:
                    return 'Ativar  ' + str(int((now-self.palm)/.009)) + '%', actions
                self.active = True
                self.cursor = self.filtered_target = None
                self.open_palm_y = palm_xy[1]
                return 'Ativo - mova a palma para rolar', actions
            # Open palm is scroll mode when active, not a toggle that pauses accidentally.
            if self.open_palm_y is None:
                self.open_palm_y = palm_xy[1]
            delta = self.open_palm_y - palm_xy[1]
            if abs(delta) >= .055:
                self.open_palm_y = palm_xy[1]
                return 'Palma - rolando pagina', [('scroll', 1 if delta > 0 else -1)]
            return 'Palma aberta - suba ou desca para rolar', actions
        self.open_palm_y = None
        self.palm = None
        self.latched = False
        if not self.active:
            return 'Mostre a palma por 1 segundo', []

        # Pinches never click on loss of tracking. Only an observed release can click.
        if self.pinching:
            primary = self.pinching == 'click'
            gap = min(left, fingertips_gap) if primary else right
            if primary and fingertips_gap >= .43 and left >= .43:
                gap = .43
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

        if self.armed and ((left < .26 and (left <= right or not high)) or fingertips_gap < .22) and not (ring or pinky):
            self.pinching, self.start = 'click', now
            self.dwell_anchor = self.dwell_start = None
            return 'Pinca - segure para arrastar' if self.allow_drag else 'Solte para clicar', []
        if self.armed and right < .26 and index and high and not (ring or pinky):
            self.pinching, self.start = 'right', now
            return 'Solte para o botao direito', []
        if index and middle and not ring and not pinky and min(left, right) > .46 and fingertips_gap > .35:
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
                movement = self.move(xy, dt)
                if self.dwell_click:
                    if self.dwell_anchor is None or math.dist(self.dwell_anchor, xy) > .025:
                        self.dwell_anchor, self.dwell_start = xy, now
                        self.dwell_fired = False
                    elif not self.dwell_fired and now - self.dwell_start >= 1.4:
                        self.dwell_fired = True
                        return 'Clique por permanencia', [movement, ('click',)]
                    if self.dwell_fired:
                        return 'Mova o dedo para novo clique', [movement]
                    return 'Mantenha o indicador parado para clicar', [movement]
                return 'Movendo', [movement]
            return 'Indicador', []
        # Keep a short grace interval while fingers bend to form a pinch.
        if self.pointing is not None and self.armed:
            self.pointing = None
            self.start = now
        if not self.armed or now - self.start > .32:
            self.cancel()
        return 'Aponte o indicador', []
