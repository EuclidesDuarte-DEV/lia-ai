"""Small non-activating, click-through progress ring around the Windows cursor."""
import ctypes as ct
from ctypes import wintypes as win
import struct

SIDE = 56


def _function(dll, name, result, *args):
    func = getattr(dll, name)
    func.argtypes, func.restype = args, result
    return func


def render(progress, zone):
    import cv2
    import numpy as np
    img = np.zeros((SIDE, SIDE, 4), dtype=np.uint8)
    mid = (SIDE//2, SIDE//2)
    color = (203, 250, 98, 255) if zone else (255, 178, 173, 255)
    cv2.circle(img, mid, 21, (58, 35, 38, 255), 6, cv2.LINE_AA)
    if progress:
        cv2.ellipse(img, mid, (21, 21), -90, 0, int(progress*360), color, 4, cv2.LINE_AA)
    if zone in ('up', 'down'):
        sign = 1 if zone == 'up' else -1
        for offset in (-7, 7):
            cv2.line(img, (28, 28-5*sign), (28+offset, 28+3*sign), color, 3, cv2.LINE_AA)
    return img


class Halo:
    def __init__(self):
        user, gdi = ct.windll.user32, ct.windll.gdi32
        ptr, integer, word = ct.c_void_p, ct.c_int, win.DWORD
        self.show = _function(user, 'ShowWindow', integer, ptr, integer)
        self.destroy = _function(user, 'DestroyWindow', integer, ptr)
        self.select = _function(gdi, 'SelectObject', ptr, ptr, ptr)
        self.delete = _function(gdi, 'DeleteObject', integer, ptr)
        self.free = _function(gdi, 'DeleteDC', integer, ptr)
        self.layer = _function(user, 'UpdateLayeredWindow', integer, ptr, ptr, ptr,
                               ptr, ptr, ptr, word, ptr, word)
        self.position = _function(user, 'GetCursorPos', integer, ptr)
        create = _function(user, 'CreateWindowExW', ptr, word, win.LPCWSTR, win.LPCWSTR,
                           word, integer, integer, integer, integer, ptr, ptr, ptr, ptr)
        memory = _function(gdi, 'CreateCompatibleDC', ptr, ptr)
        dib = _function(gdi, 'CreateDIBSection', ptr, ptr, ptr, word, ptr, ptr, word)
        # NOACTIVATE | LAYERED | TOOLWINDOW | TRANSPARENT | TOPMOST.
        self.hwnd = create(0x080800A8, 'STATIC', 'LIA Gestos', 0x80000000,
                           0, 0, SIDE, SIDE, None, None, None, None)
        self.dc = memory(None)
        self.pixels = ptr()
        header = struct.pack('<IiiHHIIiiII', 40, SIDE, -SIDE, 1, 32, 0, 0, 0, 0, 0, 0)
        self.bitmap = dib(self.dc, ct.c_char_p(header), 0, ct.byref(self.pixels), None, 0)
        self.old = self.select(self.dc, self.bitmap) if self.bitmap else None
        if not (self.hwnd and self.dc and self.old and self.pixels.value):
            self.close()
            raise RuntimeError('Nao foi possivel criar o indicador de clique.')

    def draw(self, progress, zone, visible=True):
        cursor = win.POINT()
        if not self.position(ct.byref(cursor)):
            raise RuntimeError('Ponteiro indisponivel. O controle parou.')
        pixels = render(progress, zone)
        ct.memmove(self.pixels, pixels.ctypes.data, pixels.nbytes)
        dst = win.POINT(cursor.x-SIDE//2, cursor.y-SIDE//2)
        size, origin = win.SIZE(SIDE, SIDE), win.POINT()
        blend = (ct.c_ubyte * 4)(0, 0, 255, 1)
        if not self.layer(self.hwnd, None, ct.byref(dst), ct.byref(size), self.dc,
                          ct.byref(origin), 0, ct.byref(blend), 2):
            raise RuntimeError('O indicador de clique parou.')
        if visible:
            self.show(self.hwnd, 8)  # SW_SHOWNA

    def hide(self):
        self.show(self.hwnd, 0)

    def close(self):
        if self.hwnd:
            self.destroy(self.hwnd)
        if self.old:
            self.select(self.dc, self.old)
        if self.bitmap:
            self.delete(self.bitmap)
        if self.dc:
            self.free(self.dc)
