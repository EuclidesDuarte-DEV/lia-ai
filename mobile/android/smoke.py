"""Exercise the installed app with Android's real system permission UI on a disposable emulator."""
import subprocess
import time
import re
import xml.etree.ElementTree as ET

def adb(*args):
    return subprocess.check_output(["adb", "shell", *args], text=True)

def tap(pattern):
    for _ in range(22):
        adb("uiautomator", "dump", "/data/local/tmp/lia-ui.xml")
        root = ET.fromstring(adb("cat", "/data/local/tmp/lia-ui.xml"))
        for node in root.iter("node"):
            if re.search(pattern, node.get("text", ""), re.I):
                x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
                adb("input", "tap", str((x1+x2)//2), str((y1+y2)//2))
                return
        time.sleep(.4)
    raise RuntimeError("Expected control unavailable: "+pattern)

adb("am","start","-W","-a","android.intent.action.VIEW","-d","liaai://acompanhar","dev.liaai.mobile")
tap("^Ativar acompanhamento$")
tap("^(Start now|Start recording|Start sharing|Share screen|Allow)$")
for _ in range(30):
    if "dev.liaai.mobile" in adb("dumpsys","media_projection"):
        break
    time.sleep(1)
else:
    raise RuntimeError("No projection grant")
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
