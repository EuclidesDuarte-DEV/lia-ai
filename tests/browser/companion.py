"""Run the packaged extension from a second browser tab against the live Worker."""
import hashlib
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import expect, sync_playwright

ORIGIN = "https://lia-ai.educamaisdigital.workers.dev"
with TemporaryDirectory() as folder, sync_playwright() as playwright:
    directory = Path(folder) / "extension"
    with ZipFile("public/static/lia-companion-r23.zip") as archive:
        archive.extractall(directory)
    # Unpacked Chromium extension IDs are generated from the canonical path.
    digest = hashlib.sha256(str(directory.resolve()).encode()).hexdigest()
    ext_id = "".join(chr(ord("a") + int(n,16)) for n in digest[:32])
    browser = playwright.chromium.launch_persistent_context(
        str(Path(folder)/"profile"), headless=False,
        args=[f"--disable-extensions-except={directory}",f"--load-extension={directory}"])
    try:
        main = browser.new_page()
        main.goto(ORIGIN+"/conversar", wait_until="domcontentloaded")
        main.locator("#userInput").wait_for()
        main.wait_for_function("document.readyState==='complete'",timeout=60000)
        other = browser.new_page()
        other.goto(f"chrome-extension://{ext_id}/popup.html", wait_until="domcontentloaded")
        expect(other.locator("#status")).to_contain_text("conectada",timeout=30000)
        # Verify the actual tab IDs and active state through the installed
        # extension. Playwright forces visibilityState even in inactive tabs.
        main.bring_to_front()
        other.bring_to_front()
        state = other.evaluate("""async () => {
            const me = await chrome.tabs.getCurrent();
            await chrome.tabs.update(me.id,{active:true});
            const [origin] = await chrome.tabs.query({url:'https://lia-ai.educamaisdigital.workers.dev/*', currentWindow:true});
            const [active] = await chrome.tabs.query({active:true,currentWindow:true});
            return [me.id===active.id, origin.id!==me.id, !origin.active, origin.windowId===me.windowId];
        }""")
        assert all(state), state
        print("Confirmed a different active tab in the same Chromium window.",main.evaluate("document.visibilityState"))
        other.locator("#question").fill("Quanto é 16 mais 21? Responda apenas com algarismos.")
        other.locator("#ask").click()
        try:
            expect(other.locator("#answer")).to_contain_text("37",timeout=60000)
        except AssertionError:
            print("Extension status:",other.locator("#status").inner_text()[:130])
            raise
        print("Production returned 37 to the installed extension while the LIA tab was inactive.")
        main.bring_to_front()
        main.wait_for_function("document.querySelector('#chat .assistant:last-child .content')?.textContent.includes('37')",timeout=30000)
        print("Original tab synchronized the answer after returning.")
        compact = browser.new_page()
        compact.goto(ORIGIN+"/conversar?companhia=1",wait_until="domcontentloaded")
        compact.wait_for_function("document.querySelector('.lia-dock-log')?.textContent.includes('37')",timeout=30000)
        print("Compact window restored the same conversation from authorized history.")
        compact.locator('.lia-dock [data-action=close]').click()
        assert compact.locator('.lia-dock').is_hidden()
        # Exercise an actual user-invoked activeTab grant on a separate origin.
        # Neither the target site's content nor pixels are sent to the Worker.
        site = browser.new_page()
        site.goto("https://example.com/",wait_until="domcontentloaded")
        site.bring_to_front()
        site.wait_for_timeout(600)
        def active_host_grant():
            return other.evaluate("""async () => {
                const [active] = await chrome.tabs.query({active:true,currentWindow:true});
                return active?.url?.startsWith('https://example.com/') || false;
            }""")
        assert not active_host_grant(), "Unexpected pre-existing access to the example site"
        subprocess.run(["xdotool","key","--clearmodifiers","alt+shift+l"],check=True)
        site.wait_for_timeout(2000)
        assert active_host_grant(), "Chromium has not granted activeTab after the keyboard shortcut"
        print("Checked explicit activeTab grant on a different HTTPS origin.")
        subprocess.run(["xdotool","key","Escape"],check=True)
        site.wait_for_timeout(500)
        other.evaluate("document.querySelector('#pin').click()")
        try:
            expect(other.locator("#status")).to_contain_text("Chat fixado",timeout=15000)
        except AssertionError:
            print("Pin status:",other.locator("#status").inner_text()[:180])
            print("Frame count:",len(site.frames))
            raise
        frame = next(f for f in site.frames if f.url.startswith(f"chrome-extension://{ext_id}/float.html"))
        frame.locator("textarea").fill("Quanto é vinte e seis mais dois? Responda apenas em algarismos.")
        frame.locator("form button").click()
        expect(frame.locator("#log p").last).to_contain_text("28",timeout=60000)
        assert active_host_grant()
        assert "vinte e seis" not in site.locator("body").inner_text()
        print("Pinned chat answered 28 in the example site. No page text or image was requested.")
        Path("companion-evidence").mkdir(exist_ok=True)
        site.screenshot(path="companion-evidence/pinned.png")
        site.close()
    finally:
        browser.close()
