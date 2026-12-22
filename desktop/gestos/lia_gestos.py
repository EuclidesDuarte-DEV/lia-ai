"""LIA Gestos for Windows. Camera in, local mouse events out."""
import argparse
import ctypes as ct
import os
import sys
import threading
import time
from ctypes import wintypes as win

from gestures import Controller, FingerController, pose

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


def display(frame, points, active, status, finger=False):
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
    if finger and not active:
        cv2.circle(view, (280, bottom//2-7), 52, accent, 1, cv2.LINE_AA)
    hint = 'Pare para clicar   |   F9: pausar   |   Esc: sair' if finger else 'Palma 1s: ligar/pausar    |    F9: pausar    |    Esc: sair'
    for y, text, size, color in [
        (29, 'LIA   /   UM DEDO' if finger else 'LIA   /   GESTOS', .55, (252, 252, 252)),
        (bottom-45, ('ATIVO   ' if active else 'PAUSA   ') + status, .56, accent),
        (bottom-16, hint, .48, (218, 209, 208))
    ]:
        cv2.putText(view, text, (17, y), cv2.FONT_HERSHEY_SIMPLEX, size, color, 1, cv2.LINE_AA)
    cv2.imshow(TITLE, view)


def control(engine, api, args):
    import cv2
    import numpy as np
    from halo import Halo
    controller = FingerController(args.sensitivity) if args.finger else Controller(not args.no_drag, args.sensitivity)
    halo = Halo() if args.finger else None
    open_companion = args.companion
    mouse = Mouse(api)
    camera = Camera(args.camera)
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
                if halo:
                    halo.hide()
                else:
                    controller.latched = True
            if camera.error:
                raise camera.error
            item = camera.latest
            if item is None or item[0] <= last:
                age = time.monotonic() - last
                if age > .4 and controller.active:
                    mouse.apply(controller.pause())
                    if halo:
                        halo.hide()
                    display(frame, None, False, 'Sinal da camera interrompido', args.finger)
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
            if api.GetAsyncKeyState(0x1B) & 0x8000:
                break
            mouse.apply(events)
            if halo:
                if controller.active and events:
                    halo.draw(controller.progress, controller.zone)
                else:
                    halo.hide()
            display(frame, points, controller.active, status, args.finger)
            if open_companion:
                open_companion = False
                link = 'https://lia-ai.educamaisdigital.workers.dev/conversar?modo=gestos&acompanhar=1'
                try:
                    os.startfile(link)
                except OSError:
                    print('Abra no navegador:', link)
    finally:
        camera.done.set()
        try:
            mouse.release()
        finally:
            if halo:
                halo.close()
            cv2.destroyAllWindows()
            camera.join(timeout=1.5)


def main(model, argv):
    import cv2
    import numpy as np
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='Testar sem abrir a webcam ou mover o mouse')
    parser.add_argument('--camera', type=int, default=0)
    parser.add_argument('--no-drag', action='store_true')
    parser.add_argument('--finger', action='store_true', help='Controle por um indicador')
    parser.add_argument('--companion', action='store_true', help='Abrir a LIA no navegador')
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
            if args.finger and sys.platform == 'win32':
                from halo import Halo
                ring = Halo()
                try:
                    ring.draw(.7, None, visible=False)
                    ring.draw(1, 'up', visible=False)
                finally:
                    ring.close()
                print('Indicador de clique do Windows OK.')
            if track(engine, np.zeros((240, 320, 3), dtype=np.uint8), 0):
                raise RuntimeError('Deteccao inesperada')
            print('LIA Gestos OK. Detector carregado sem ligar a camera ou controlar o mouse.')
            return 0
        control(engine, api, args)
    return 0
