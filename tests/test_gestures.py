"""Offline regression tests. No third-party libraries, real mouse or webcam."""
from pathlib import Path
from types import SimpleNamespace
import sys
import unittest
import zipfile
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'desktop' / 'gestos'))
from gestures import Controller, FingerController, pose
from lia_gestos import Mouse
from bootstrap import unpack


def hand(fingers='1000', left=.9, right=.8, x=.45, y=.48):
    return tuple(i == '1' for i in fingers), left, right, (x, y), True


palm = hand('1111')
pinch = hand('0000', left=.18)


class Gestures(unittest.TestCase):
    def setUp(self):
        self.c = Controller()
        self.now = 0

    def frame(self, value, dt=.1):
        self.now += dt
        return self.c.update(value, self.now)[1]

    def arm(self):
        for _ in range(12):
            self.assertEqual(self.frame(palm), [])
        self.assertTrue(self.c.active)
        self.frame(hand())
        self.assertEqual(self.frame(hand(), .15)[0][0], 'move')

    def test_no_pointer_or_click_before_activation(self):
        for v in [hand(), pinch, hand(), palm, None]*6:
            self.assertEqual(self.frame(v), [])
        self.assertFalse(self.c.active)

    def test_latched_palm_and_fresh_point(self):
        self.arm()
        for _ in range(24):
            self.assertEqual(self.frame(palm), [])
        self.assertFalse(self.c.active)
        self.frame(hand())
        for _ in range(12):
            self.frame(palm)
        self.assertTrue(self.c.active)
        self.assertEqual(self.frame(pinch), [])
        self.assertEqual(self.frame(hand()), [])

    def test_click_once_on_release_and_filter_noise(self):
        self.arm()
        self.assertEqual(self.frame(pinch), [])
        self.assertEqual(self.frame(hand(left=.33)), [])
        self.assertEqual(self.frame(hand()), [('click',)])
        self.assertEqual(self.frame(pinch), [])
        self.assertEqual(self.frame(hand()), [])
        self.frame(hand(), .16)
        self.frame(pinch)
        self.assertEqual(self.frame(hand(), .03), [])

    def test_drag_release_and_track_loss(self):
        for lost in (None, hand(), palm):
            self.setUp()
            self.arm()
            self.frame(pinch)
            self.frame(pinch, .3)
            self.assertEqual(self.frame(pinch, .23)[0], ('down',))
            self.assertEqual(self.frame(pinch)[0][0], 'move')
            self.assertEqual(self.frame(lost), [('up',)])
            self.assertEqual(self.c.pause(), [])

    def test_loss_cancels_click_and_pauses(self):
        self.arm()
        self.frame(pinch)
        self.assertEqual(self.frame(None), [])
        self.assertEqual(self.frame(hand()), [])
        for _ in range(7):
            self.frame(None)
        self.assertFalse(self.c.active)

    def test_stall_and_manual_pause_release_immediately(self):
        for stall in (True, False):
            self.setUp()
            self.arm()
            self.frame(pinch)
            self.frame(pinch, .54)
            self.assertEqual(self.frame(pinch, 1.) if stall else self.c.pause(), [('up',)])
            self.assertFalse(self.c.active)

    def test_right_click_and_scroll(self):
        self.arm()
        self.frame(hand(right=.14))
        self.assertEqual(self.frame(hand()), [('right',)])
        self.assertEqual(self.frame(hand('1100')), [])
        self.assertEqual(self.frame(hand('1100', y=.3)), [('scroll', 1)])
        self.assertEqual(self.frame(hand('1100', y=.5)), [('scroll', -1)])
        self.assertEqual(self.frame(hand('1100', y=.51)), [])

    def test_coordinates_and_distance(self):
        p = [SimpleNamespace(x=.5, y=.55) for _ in range(21)]
        self.assertIsNone(pose(p, 640, 480))
        p[0].y, p[8].x, p[8].y = .9, .9, .06
        p[4].x, p[4].y = .91, .06
        fingers, gap, _, xy, _ = pose(p, 640, 480)
        self.assertEqual(fingers, (True, False, False, False))
        self.assertEqual(xy, (1, 0))
        self.assertAlmostEqual(gap, 6.4/168)
        p[12].y = float('nan')
        self.assertIsNone(pose(p, 640, 480))

    def test_win32_events_using_stub(self):
        commands = []
        api = SimpleNamespace(GetSystemMetrics=lambda i: (1920, 1080)[i],
                              SetCursorPos=lambda x, y: commands.append((x, y)) or 1,
                              SendInput=lambda n, p, size: commands.append(p._obj.mouse.flags) or 1)
        m = Mouse(api)
        m.apply([('move', 1, 1), ('click',), ('right',), ('scroll', -1), ('down',)])
        m.release()
        m.release()
        self.assertEqual(commands, [(1919, 1079), 2, 4, 8, 16, 2048, 2, 4])

    def test_unsafe_archives(self):
        with TemporaryDirectory() as d:
            z = Path(d) / 'test.whl'
            with zipfile.ZipFile(z, 'w') as out:
                out.writestr('../unexpected', 'x')
            with self.assertRaises(ValueError):
                unpack(z, Path(d)/'target')
            self.assertFalse((Path(d)/'unexpected').exists())


class FingerTests(unittest.TestCase):
    def setUp(self):
        self.c = FingerController()
        self.t = 0

    def hold(self, value, count=18, delay=.1):
        actions = []
        for _ in range(count):
            self.t += delay
            actions.extend(self.c.update(value, self.t)[1])
        return actions

    def activate(self):
        self.assertTrue(all(e[0] == "move" for e in self.hold(hand())))
        self.assertTrue(self.c.active)

    def test_no_initial_click_or_pinch_needed(self):
        self.assertEqual(self.hold(hand(x=.13)), [])
        self.assertEqual(self.hold(pinch), [])
        self.activate()
        self.assertNotIn(('click',), self.hold(hand()))
        events = self.hold(hand(x=.7), 42)
        self.assertEqual(events.count(('click',)), 1)
        self.assertEqual(self.hold(hand(x=.61)).count(('click',)), 1)

    def test_loss_and_movement_cancel_pending_clicks(self):
        self.activate()
        for i in range(3):
            self.assertNotIn(('click',), self.hold(hand(x=.2 if i%2 else .7), 8))
        self.assertEqual(self.hold(None, 8), [])
        self.assertFalse(self.c.active)
        self.assertEqual(self.hold(hand(x=.71, y=.3), 20), [])

    def test_scroll_rail_does_not_click(self):
        self.activate()
        for y, direction in ((.28, 1), (.72, -1)):
            events = self.hold(hand(x=1, y=y), 25)
            self.assertIn(('scroll', direction), events)
            self.assertNotIn(('click',), events)
        self.assertFalse(any(e[0]=='scroll' for e in self.hold(hand(x=.4), 3)))

    def test_manual_pause_needs_finger_lowered_and_new_activation(self):
        self.activate()
        self.c.pause()
        self.assertEqual(self.hold(hand()), [])
        self.assertFalse(self.c.active)
        self.hold(None, 2)
        self.activate()
        self.assertEqual(self.hold(hand(), 1, .55), [])
        self.assertFalse(self.c.active)

    def test_both_hands_and_tremor(self):
        for x in (.3, .7):
            self.setUp()
            self.activate()
            events = []
            for i in range(24):
                events.extend(self.hold(hand(x=x+.002*(-1)**i), 1))
            self.assertEqual(events.count(('click',)), 1)


if __name__ == '__main__':
    unittest.main()
