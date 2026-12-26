"""LIA Gestos for Windows. Camera in, local mouse events out."""
import argparse
import ctypes as ct
import sys
import threading
import time
import queue
from ctypes import wintypes as win

from gestures import Controller, pose

TITLE = 'LIA Gestos   |   Esc para sair'
LINKS = ((0, 1, 2, 3, 4), (0, 5, 6, 7, 8), (5, 9, 10, 11, 12),
         (9, 13, 14, 15, 16), (13, 17, 18, 19, 20), (17, 0))


class MouseInput(ct.Structure):
    _fields_ = [('dx', win.LONG), ('dy', win.LONG), ('data', win.DWORD),
                ('flags', win.DWORD), ('time', win.DWORD), ('extra', ct.c_size_t)]


class Input(ct.Structure):
    # MOUSEINPUT is the largest member of the INPUT union.
    _fields_ = [('type', win.DWORD), ('mouse', MouseInput)]


class Mouse:
    def __init__(self, api):
        self.api = api
        self.held = 0
        self.x = api.GetSystemMetrics(0) - 1
        self.y = api.GetSystemMetrics(1) - 1

    def send(self, flag, data=0):
        event = Input(0, MouseInput(0, 0, data, flag, 0, 0))
        if self.api.SendInput(1, ct.byref(event), ct.sizeof(event)) != 1:
            raise RuntimeError('O Windows bloqueou o comando do mouse.')

    def release(self):
        if self.held:
            self.send(self.held)
            self.held = 0

    def apply(self, events):
        for action, *args in events:
            if action == 'move':
                if not self.api.SetCursorPos(round(args[0] * self.x), round(args[1] * self.y)):
                    raise RuntimeError('O Windows bloqueou o ponteiro.')
            elif action == 'scroll':
                self.send(0x800, 120 * args[0])
            elif action == 'up':
                self.release()
            elif action in ('click', 'right', 'down'):
                self.send(8 if action == 'right' else 2)
                self.held = 16 if action == 'right' else 4
                if action != 'down':
                    self.release()



class FloatingBall:
    """Click-through Windows cursor indicator, drawn by Tk on its own UI thread."""
    def __init__(self):
        self.positions = queue.Queue(maxsize=1)
        self.stop = threading.Event()
        self.thread = threading.Thread(target=self.run, daemon=True)

    def start(self):
        self.thread.start()

    def move(self, x, y):
        try:
            self.positions.put_nowait((x, y))
        except queue.Full:
            try:
                self.positions.get_nowait()
            except queue.Empty:
                pass
            self.positions.put_nowait((x, y))

    def close(self):
        self.stop.set()
        if self.thread.is_alive():
            self.thread.join(timeout=1)

    def run(self):
        """Draw the indicator with built-in Win32 APIs; no Tk dependency."""
        user32 = ct.windll.user32
        gdi32 = ct.windll.gdi32
        kernel32 = ct.windll.kernel32
        user32.CreateWindowExW.restype = win.HWND
        user32.CreateWindowExW.argtypes = [win.DWORD, win.LPCWSTR, win.LPCWSTR, win.DWORD, ct.c_int, ct.c_int, ct.c_int, ct.c_int, win.HWND, win.HANDLE, win.HINSTANCE, ct.c_void_p]
        user32.DefWindowProcW.restype = ct.c_ssize_t
        user32.DefWindowProcW.argtypes = [win.HWND, win.UINT, win.WPARAM, win.LPARAM]
        user32.SetWindowPos.argtypes = [win.HWND, win.HWND, ct.c_int, ct.c_int, ct.c_int, ct.c_int, win.UINT]
        user32.BeginPaint.restype = win.HDC
        user32.BeginPaint.argtypes = [win.HWND, ct.c_void_p]
        gdi32.CreateSolidBrush.restype = win.HBRUSH
        gdi32.SelectObject.restype = win.HANDLE
        LRESULT = ct.c_ssize_t
        WNDPROC = ct.WINFUNCTYPE(LRESULT, win.HWND, win.UINT, win.WPARAM, win.LPARAM)

        class WNDCLASSW(ct.Structure):
            _fields_ = [('style', win.UINT), ('lpfnWndProc', WNDPROC),
                        ('cbClsExtra', ct.c_int), ('cbWndExtra', ct.c_int),
                        ('hInstance', win.HINSTANCE), ('hIcon', win.HICON),
                        ('hCursor', win.HANDLE), ('hbrBackground', win.HBRUSH),
                        ('lpszMenuName', win.LPCWSTR), ('lpszClassName', win.LPCWSTR)]

        @WNDPROC
        def wndproc(hwnd, msg, wparam, lparam):
            if msg == 0x000F:  # WM_PAINT
                ps = ct.create_string_buffer(72)
                hdc = user32.BeginPaint(hwnd, ps)
                brush = gdi32.CreateSolidBrush(0x005AF590)
                old = gdi32.SelectObject(hdc, brush)
                gdi32.Ellipse(hdc, 2, 2, 34, 34)
                gdi32.SelectObject(hdc, old)
                gdi32.DeleteObject(brush)
                user32.EndPaint(hwnd, ps)
                return 0
            return user32.DefWindowProcW(hwnd, msg, wparam, lparam)

        name = 'LIAFloatingBall_' + str(kernel32.GetCurrentProcessId())
        cls = WNDCLASSW()
        cls.lpfnWndProc = wndproc
        cls.hInstance = kernel32.GetModuleHandleW(None)
        cls.lpszClassName = name
        if not user32.RegisterClassW(ct.byref(cls)):
            return
        # WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE
        exstyle = 0x80000 | 0x20 | 0x8 | 0x80 | 0x8000000
        hwnd = user32.CreateWindowExW(exstyle, name, '', 0x80000000,
                                      0, 0, 36, 36, None, None, cls.hInstance, None)
        if not hwnd:
            return
        # Black is transparent; the green circle remains visible.
        user32.SetLayeredWindowAttributes(hwnd, 0x000000, 255, 0x1)
        point = None
        msg = win.MSG()
        try:
            while not self.stop.is_set():
                while user32.PeekMessageW(ct.byref(msg), None, 0, 0, 1):
                    user32.TranslateMessage(ct.byref(msg))
                    user32.DispatchMessageW(ct.byref(msg))
                while True:
                    try:
                        point = self.positions.get_nowait()
                    except queue.Empty:
                        break
                if point is not None:
                    x, y = point
                    user32.SetWindowPos(hwnd, -1, int(x)-18, int(y)-18, 36, 36,
                                        0x0010 | 0x0040)  # NOACTIVATE | SHOWWINDOW
                time.sleep(.025)
        finally:
            user32.DestroyWindow(hwnd)
            user32.UnregisterClassW(name, cls.hInstance)


def detector(model):
    import mediapipe as mp
    from mediapipe.tasks.python import vision
    return vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_buffer=model.read_bytes()),
        running_mode=vision.RunningMode.VIDEO, num_hands=1,
        min_hand_detection_confidence=.6, min_hand_presence_confidence=.6,
        min_tracking_confidence=.55))


def track(engine, frame, stamp):
    import cv2
    import mediapipe as mp
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    hands = engine.detect_for_video(image, stamp).hand_landmarks
    return hands[0] if hands else None


class Camera(threading.Thread):
    """Keep escape and drag release responsive even if camera reads stall."""
    def __init__(self, index):
        super().__init__(daemon=True)
        self.index = index
        self.latest = self.error = None
        self.done = threading.Event()

    def run(self):
        import cv2
        source = cv2.VideoCapture(self.index)
        try:
            if not source.isOpened():
                raise RuntimeError('Webcam indisponivel. Confira a permissao de camera do Windows.')
            source.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            source.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
            while not self.done.is_set():
                ok, frame = source.read()
                if not ok:
                    raise RuntimeError('A webcam parou de responder.')
                self.latest = (time.monotonic(), cv2.flip(frame, 1))
        except Exception as exc:
            self.error = exc
        finally:
            source.release()


def display(frame, points, active, status):
    import cv2
    h, w = frame.shape[:2]
    if points:
        coords = [(int(p.x*w), int(p.y*h)) for p in points]
        for chain in LINKS:
            for a, b in zip(chain, chain[1:]):
                cv2.line(frame, coords[a], coords[b], (228, 228, 248), 2, cv2.LINE_AA)
        for i, xy in enumerate(coords):
            cv2.circle(frame, xy, 8 if i == 8 else 4, (187, 250, 90) if i in (4, 8) else (250, 165, 200), -1, cv2.LINE_AA)
    view = cv2.resize(frame, (560, round(560*h/w)))
    view = cv2.copyMakeBorder(view, 44, 75, 0, 0, cv2.BORDER_CONSTANT, value=(39, 26, 25))
    bottom = len(view)
    accent = (188, 249, 114) if active else (255, 189, 187)
    for y, text, size, color in [
        (29, 'LIA   /   GESTOS', .55, (252, 252, 252)),
        (bottom-45, ('ATIVO   ' if active else 'PAUSA   ') + status, .56, accent),
        (bottom-16, 'Palma 1s: ativar  |  Palma: rolar  |  F9: pausar  |  Esc: sair', .48, (218, 209, 208))
    ]:
        cv2.putText(view, text, (17, y), cv2.FONT_HERSHEY_SIMPLEX, size, color, 1, cv2.LINE_AA)
    cv2.imshow(TITLE, view)
    # Keep the camera preview visible when another application receives a click.
    cv2.setWindowProperty(TITLE, cv2.WND_PROP_TOPMOST, 1)


def control(engine, api, args):
    import cv2
    import numpy as np
    controller = Controller(not args.no_drag, args.sensitivity, args.dwell_click)
    mouse = Mouse(api)
    camera = Camera(args.camera)
    ball = FloatingBall()
    ball.start()
    last = time.monotonic()
    stamp = -1
    cv2.namedWindow(TITLE, cv2.WINDOW_AUTOSIZE)
    display(np.zeros((240, 320, 3), dtype=np.uint8), None, False, 'Abrindo a camera...')
    camera.start()
    try:
        while True:
            key = cv2.waitKey(8)
            if key == 27 or api.GetAsyncKeyState(0x1B) & 0x8000 or cv2.getWindowProperty(TITLE, cv2.WND_PROP_VISIBLE) < 1:
                break
            if api.GetAsyncKeyState(0x78) & 0x8000:
                mouse.apply(controller.pause())
                controller.latched = True
            if camera.error:
                raise camera.error
            item = camera.latest
            if item is None or item[0] <= last:
                age = time.monotonic() - last
                if age > .4 and controller.active:
                    mouse.apply(controller.pause())
                    display(frame, None, False, 'Sinal da camera interrompido')
                if age > (4 if item else 20):
                    raise RuntimeError('Sem sinal da camera.')
                continue
            last, frame = item
            stamp = max(stamp+1, int(last*1000))
            points = track(engine, frame, stamp)
            now = time.monotonic()
            if now - last > .4:
                mouse.apply(controller.pause())
                points = None
            status, events = controller.update(pose(points, frame.shape[1], frame.shape[0]), now)
            mouse.apply(events)
            for event in events:
                if event[0] == 'move':
                    ball.move(round(event[1] * mouse.x), round(event[2] * mouse.y))
            display(frame, points, controller.active, status)
    finally:
        camera.done.set()
        ball.close()
        try:
            mouse.release()
        finally:
            cv2.destroyAllWindows()
            camera.join(timeout=1.5)


def main(model, argv):
    import cv2
    import numpy as np
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='Testar sem abrir a webcam ou mover o mouse')
    parser.add_argument('--camera', type=int, default=0)
    parser.add_argument('--no-drag', action='store_true')
    parser.add_argument('--dwell-click', action='store_true', help='Clicar ao manter o indicador parado por 1.4 segundo')
    parser.add_argument('--sensitivity', type=float, default=1.)
    args = parser.parse_args(argv)
    if not .5 <= args.sensitivity <= 2:
        parser.error('Sensibilidade entre 0.5 e 2.')
    if sys.platform == 'win32':
        if ct.sizeof(Input) != 40:
            raise RuntimeError('Use Windows de 64 bits.')
        api = ct.windll.user32
        api.SetProcessDPIAware()
    elif not args.check:
        raise RuntimeError('O controle do mouse requer Windows 10 ou 11 x64.')
    with detector(model) as engine:
        if args.check:
            if track(engine, np.zeros((240, 320, 3), dtype=np.uint8), 0):
                raise RuntimeError('Deteccao inesperada')
            print('LIA Gestos OK. Detector carregado sem ligar a camera ou controlar o mouse.')
            return 0
        control(engine, api, args)
    return 0
