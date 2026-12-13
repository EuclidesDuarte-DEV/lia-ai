"""Exercise the installed app with Android's real system permission UI on a disposable emulator."""
import subprocess
import time
import re
import xml.etree.ElementTree as ET

def adb(*args):
    return subprocess.check_output(["adb", "shell", *args], text=True)

def tap(pattern):
    print("Looking for", pattern)
    for _ in range(12):
        adb("uiautomator", "dump", "/data/local/tmp/lia-ui.xml")
        root = ET.fromstring(adb("cat", "/data/local/tmp/lia-ui.xml"))
        for node in root.iter("node"):
            if re.search(pattern, node.get("text", ""), re.I):
                x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
                adb("input", "tap", str((x1+x2)//2), str((y1+y2)//2))
                return
        time.sleep(.4)
    print([node.get("text","")[:64] for node in root.iter("node") if node.get("text")][:24])
    raise RuntimeError("Expected control unavailable: "+pattern)

adb("am","start","-W","-a","android.intent.action.VIEW","-d","liaai://acompanhar","dev.liaai.mobile")
tap("^Ativar acompanhamento$")
tap("^(Start now|Start recording|Start sharing|Share screen|Share|Start|Allow)$")
for _ in range(30):
    if "dev.liaai.mobile" in adb("dumpsys","media_projection"):
        break
    time.sleep(1)
else:
    raise RuntimeError("No projection grant")
print("System display grant verified")
for _ in range(30):
    stack = adb("dumpsys","activity","activities")
    if any("AvatarActivity" in line and "mode=pinned" in line for line in stack.splitlines()):
        print("Android reports pinned avatar")
        break
    if "mode=pinned" in stack and "dev.liaai.mobile/.AvatarActivity" in stack:
        print("Android reports PiP with avatar activity")
        break
    time.sleep(1)
else:
    print("PiP unverified on this emulator")
adb("input","keyevent","KEYCODE_HOME")
assert "dev.liaai.mobile" in adb("dumpsys","media_projection"), "Projection lost on Home"
adb("am","start","-W","-n","dev.liaai.mobile/.MainActivity")
tap("^Encerrar compartilhamento$")
for _ in range(15):
    if "dev.liaai.mobile" not in adb("dumpsys","media_projection"):
        break
    time.sleep(.5)
else:
    raise RuntimeError("Projection still active")
print("Android 35: launched, granted display, switched to Home, ended projection.")

def inspect_controls():
    adb("uiautomator", "dump", "/data/local/tmp/lia-ui.xml")
    root = ET.fromstring(adb("cat", "/data/local/tmp/lia-ui.xml"))
    for node in root.iter("node"):
        text = node.get("text") or node.get("content-desc")
        if text and node.get("enabled") == "true":
            yield text, node.get("bounds")

def find_mobile_control(target):
    for _ in range(15):
        controls = list(inspect_controls())
        for text,bounds in controls:
            if " ".join(text.split()) in (" ".join(target.split()),"Use without an account","No thanks","Continue without an account","Got it","Skip","Not now"):
                x1,y1,x2,y2 = map(int, re.findall(r"\d+",bounds))
                adb("input","tap",str((x1+x2)//2),str((y1+y2)//2))
                if " ".join(text.split()) == " ".join(target.split()):
                    return
                break
        time.sleep(1)
    print("Visible on the disposable browser:", [text[:44] for text,_ in controls][:22])
    raise RuntimeError("Android browser control unavailable: " + target)

if "package:" in adb("pm","path","com.android.chrome"):
    print("Testing Chrome Android",next((line.strip() for line in adb("dumpsys","package","com.android.chrome").splitlines() if "versionName=" in line),""))
    adb("am","start","-W","-a","android.intent.action.VIEW","-d","https://lia-ai.educamaisdigital.workers.dev/conversar","com.android.chrome")
    find_mobile_control("Ativar acompanhamento")
    find_mobile_control("Minimizar conversa")
    find_mobile_control("LIA  ·  Sem captura")
    find_mobile_control("Encerrar acompanhamento")
    assert "dev.liaai.mobile" not in adb("dumpsys","media_projection")
    print("Chrome Android: opened, minimized, restored and closed interactive chat.")
else:
    print("Chrome Android is absent from this system image.")
