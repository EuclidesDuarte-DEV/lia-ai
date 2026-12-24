"""Offline regression tests. No third-party libraries, real mouse or webcam."""
from pathlib import Path
from types import SimpleNamespace
import sys
import unittest
import zipfile
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'desktop' / 'gestos'))
from gestures import Controller, pose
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
        self.assertTrue(self.c.active)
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

    def test_index_middle_fingertip_click(self):
        self.arm()
        self.frame(hand())
        fingers = (True, True, False, False)
        touching = (fingers, .9, .8, (.45, .48), True, (.45, .48), .15)
        released = (fingers, .9, .8, (.45, .48), True, (.45, .48), .65)
        self.assertEqual(self.frame(touching), [])
        self.assertEqual(self.frame(released), [('click',)])

    def test_coordinates_and_distance(self):
        p = [SimpleNamespace(x=.5, y=.55) for _ in range(21)]
        self.assertIsNone(pose(p, 640, 480))
        p[0].y, p[8].x, p[8].y = .9, .9, .06
        p[4].x, p[4].y = .91, .06
        fingers, gap, _, xy, _, palm_xy, tip_gap = pose(p, 640, 480)
        self.assertEqual(fingers, (True, False, False, False))
        self.assertEqual(xy, (1, 0))
        self.assertAlmostEqual(gap, 6.4/168)
        p[12].y = float('nan')
        self.assertIsNone(pose(p, 640, 480))

    def test_cursor_tremor_is_filtered(self):
        self.arm()
        initial = self.frame(hand(x=.45, y=.48))[0]
        self.assertEqual(initial[0], 'move')
        jitter = self.frame(hand(x=.453, y=.482))[0]
        self.assertEqual(jitter, initial)
        intentional = self.frame(hand(x=.52, y=.48))[0]
        self.assertNotEqual(intentional, initial)

    def test_pause_resets_cursor_filter(self):
        self.arm()
        self.frame(hand(x=.3))
        self.c.pause()
        self.assertIsNone(self.c.filtered_target)
        self.assertIsNone(self.c.cursor)

    def test_cursor_blend_clamps_bad_frame_intervals(self):
        a = Controller()
        a.move((.2, .2), 0)
        long_frame = a.move((.8, .8), 100)
        b = Controller()
        b.move((.2, .2), 0)
        normal_frame = b.move((.8, .8), .1)
        self.assertEqual(long_frame, normal_frame)
        self.assertTrue(all(0 <= x <= 1 for x in long_frame[1:]))

    def test_dwell_click_once_and_rearm_on_movement(self):
        self.c = Controller(dwell_click=True)
        self.arm()
        first = [event for _ in range(15) for event in self.frame(hand())]
        self.assertEqual(first.count(('click',)), 1)
        for _ in range(20):
            self.assertNotIn(('click',), self.frame(hand()))
        self.frame(hand(x=.55))
        second = [event for _ in range(15) for event in self.frame(hand(x=.55))]
        self.assertEqual(second.count(('click',)), 1)

    def test_dwell_cancels_when_tracking_lost(self):
        self.c = Controller(dwell_click=True)
        self.arm()
        for _ in range(8):
            self.assertNotIn(('click',), self.frame(hand()))
        self.frame(None)
        for _ in range(10):
            self.assertNotIn(('click',), self.frame(hand()))

    def test_dwell_disabled_by_default(self):
        self.arm()
        for _ in range(30):
            self.assertNotIn(('click',), self.frame(hand()))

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


if __name__ == '__main__':
    unittest.main()
