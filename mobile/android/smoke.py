"""Exercise the installed app with Android's real system permission UI on a disposable emulator."""
import subprocess
import time
import re
import xml.etree.ElementTree as ET

def adb(*args):
    return subprocess.check_output(["adb", "shell", *args], text=True)

def android_ui():
    """Only use a fresh UI tree. The launcher can restart during cold boot."""
    path = "/data/local/tmp/lia-ui.xml"
    for _ in range(8):
        adb("rm","-f",path)
        try:
            adb("uiautomator","dump",path)
            adb("test","-s",path)
            root = ET.fromstring(adb("cat",path))
        except (subprocess.CalledProcessError, ET.ParseError):
            time.sleep(1)
            continue
        labels = {node.get("text","") for node in root.iter("node")}
        # Handle only a transient launcher ANR on this disposable emulator.
        # Never dismiss errors for LIA, Chrome or a permission dialog.
        if "Pixel Launcher isn't responding" in labels and "Wait" in labels:
            action = next(node for node in root.iter("node") if node.get("text")=="Wait")
            x,y,r,b = map(int,re.findall(r"\d+",action.get("bounds")))
            adb("input","tap",str((x+r)//2),str((y+b)//2))
            time.sleep(1)
            continue
        return root
    raise RuntimeError("Android did not expose a current UI hierarchy")

def tap(pattern):
    print("Looking for", pattern)
    for _ in range(12):
        root = android_ui()
        for node in root.iter("node"):
            if re.search(pattern, node.get("text", ""), re.I):
                x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
                adb("input", "tap", str((x1+x2)//2), str((y1+y2)//2))
                return
        time.sleep(.4)
    print([node.get("text","")[:64] for node in root.iter("node") if node.get("text")][:24])
    raise RuntimeError("Expected control unavailable: "+pattern)

# sys.boot_completed can precede the usable launcher and accessibility tree.
adb("wm","dismiss-keyguard")
android_ui()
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
# Wait out the launcher transition. Starting an activity during the Home
# animation can send it straight back to the background.
def resume_from_home(package,component=None):
    time.sleep(2)
    intent = ["am","start","-W","-a","android.intent.action.MAIN","-c","android.intent.category.LAUNCHER"]
    intent += ["-n",component] if component else [package]
    for _ in range(4):
        adb(*intent)
        time.sleep(1.5)
        tasks = adb("dumpsys","activity","activities")
        if any(package in line and "topResumedActivity=" in line for line in tasks.splitlines()):
            return
        tree = android_ui()
        if any(n.get("package")==package for n in tree.iter("node")):
            return
    raise RuntimeError("Launcher did not resume "+package)
resume_from_home("dev.liaai.mobile","dev.liaai.mobile/.MainActivity")
tap("^Encerrar compartilhamento$")
for _ in range(15):
    if "dev.liaai.mobile" not in adb("dumpsys","media_projection"):
        break
    time.sleep(.5)
else:
    raise RuntimeError("Projection still active")
print("Android 35: launched, granted display, switched to Home, ended projection.")

def inspect_controls():
    root = android_ui()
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
    # Use the actual Android browser, with its profile, permissions and tab lifecycle.
    # Avoid collecting screenshots or cookie values from the remote debugging session.
    from playwright.sync_api import sync_playwright, expect
    port = subprocess.check_output(["adb","forward","tcp:0","localabstract:chrome_devtools_remote"],text=True).strip()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.connect_over_cdp("http://127.0.0.1:"+port,timeout=25000)
            origin = "https://lia-ai.educamaisdigital.workers.dev"
            page = next(p for ctx in browser.contexts for p in ctx.pages if p.url.startswith(origin+"/conversar"))
            panel = page.locator(".lia-dock")
            expect(panel).to_be_visible()
            external = panel.locator('[data-action="away"]')
            expect(external).to_be_visible()
            def external_state():
                return page.evaluate("""() => ({
                    api:Boolean(document.pictureInPictureEnabled && HTMLVideoElement.prototype.requestPictureInPicture),
                    active:Boolean(document.pictureInPictureElement),
                    playing:!!document.pictureInPictureElement && !document.pictureInPictureElement.paused,
                    phase:document.querySelector('.lia-dock').dataset.away
                })""")
            print("Chrome Android on activation:", external_state())
            # Verify the restore target with PiP still up. Android can place
            # its own overlay in the bottom-right corner, outside the DOM.
            # With a CDP connection, UIAutomator may only expose a "Web View".
            # Use the current layout coordinates to tap Chromium's web content.
            touch = page.context.new_cdp_session(page)
            def tap_web(locator):
                expect(locator).to_be_visible(timeout=12000)
                locator.scroll_into_view_if_needed()
                rect = locator.bounding_box()
                point = {"x":rect["x"]+rect["width"]/2, "y":rect["y"]+rect["height"]/2}
                touch.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[point]})
                touch.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
            tap_web(panel.locator("[data-action=min]"))
            chip = page.locator(".lia-dock-reopen")
            expect(chip).to_be_visible()
            print("Restore position", chip.bounding_box())
            if external_state()["active"]:
                assert chip.bounding_box()["x"] < page.evaluate("innerWidth / 2")
            expect(chip).to_contain_text("Sem captura")
            tap_web(chip)
            expect(panel).to_be_visible(timeout=12000)
            print("Chrome Android: restored by tapping the chip.")
            # Use the site's own new-tab action inside Chrome, avoiding the
            # Android intent handler's option to reuse/replace the caller tab.
            tap_web(panel.locator("[data-action=more]"))
            tap_web(panel.locator("[data-action=browse]"))
            site = page.locator(".lia-browse")
            site.locator("input").fill("https://www.ufmt.br/")
            site.locator("input").blur()
            if not external_state()["active"]:
                tap_web(site.locator(".lia-new-tab"))
                tap_web(panel.locator("[data-action=min]"))
            with page.context.expect_page(timeout=25000) as new_tab:
                tap_web(site.locator(".lia-new-tab"))
            university = new_tab.value
            # A public destination may be offline. Confirm the target actually
            # opened and record navigation separately from PiP availability.
            from playwright.sync_api import TimeoutError as NavigationTimeout
            try:
                university.wait_for_url(re.compile(r"^https://([a-z0-9-]+[.])*ufmt[.]br/"),wait_until="commit",timeout=28000)
                print("Chrome Android: UFMT navigation committed.")
            except NavigationTimeout:
                print("UFMT did not commit a navigation. Checking a second HTTPS origin instead.")
                response = university.goto("https://example.com/",wait_until="commit",timeout=30000)
                assert response and response.ok
            assert university != page and not university.url.startswith(origin)
            time.sleep(2)
            print("Chrome Android on a separate site:",external_state(), "other visibility",university.evaluate("document.visibilityState"))
            if external_state()["active"]:
                first=page.evaluate("document.pictureInPictureElement?.currentTime")
                time.sleep(1)
                second=page.evaluate("document.pictureInPictureElement?.currentTime")
                print("Cross-tab video times:",first,second)
            university.close()
            page.bring_to_front()
            tap_web(site.locator("[type=button]").first)
            expect(panel).to_be_visible(timeout=15000)
            if external_state()["active"]:
                external.click()
                page.wait_for_function("!document.pictureInPictureElement",timeout=9000)
            print("Chrome Android: returned to the original chat after switching sites.")
            question = panel.locator("textarea")
            submit = panel.locator("button[type=submit]")
            # Asking for the screen without a grant must retain the question locally.
            question.fill("LIA, o que você está vendo agora?")
            submit.click()
            expect(panel.locator(".lia-dock-notice")).to_contain_text("Sem captura")
            expect(question).to_have_value("LIA, o que você está vendo agora?")
            if panel.locator("[data-action=voice]").get_attribute("aria-pressed")=="true":
                panel.locator("[data-action=voice]").click()
            question.fill("Quanto é vinte mais onze? Responda apenas com algarismos.")
            with page.expect_response(lambda r: r.url==origin+"/api/chat" and r.request.method=="POST",timeout=60000) as result:
                submit.click()
            assert result.value.ok, result.value.status
            reply = panel.locator(".lia-dock-log .reply").last
            expect(reply).to_contain_text("31",timeout=45000)
            print("Chrome Android: confirmed missing consent and a live reply of 31.")
            adb("input","keyevent","KEYCODE_HOME")
            time.sleep(2)
            assert "com.android.chrome" not in next((s for s in adb("dumpsys","activity","activities").splitlines() if "topResumedActivity=" in s),"")
            resume_from_home("com.android.chrome")
            expect(panel).to_be_visible(timeout=25000)
            expect(reply).to_contain_text("31")
            print("Chrome Android: compact chat retained its answer on returning from Home.")
            tap_web(panel.locator("[data-action=close]"))
            expect(panel).to_be_hidden(timeout=12000)
            assert not external_state()["active"]
    finally:
        subprocess.run(["adb","forward","--remove","tcp:"+port],check=True)
    assert "dev.liaai.mobile" not in adb("dumpsys","media_projection")
    print("Chrome Android: opened, minimized, restored and closed interactive chat.")
else:
    print("Chrome Android is absent from this system image.")
