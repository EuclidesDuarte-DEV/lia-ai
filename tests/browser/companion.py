"""Run the packaged extension from a second browser tab against the live Worker."""
import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import expect, sync_playwright

ORIGIN = "https://lia-ai.educamaisdigital.workers.dev"
with TemporaryDirectory() as folder, sync_playwright() as playwright:
    directory = Path(folder) / "extension"
    with ZipFile("public/static/lia-companion-r22.zip") as archive:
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
        # Playwright forces the page to appear focused even behind another tab.
        cdp = browser.new_cdp_session(main)
        cdp.send("Emulation.setFocusEmulationEnabled", {"enabled": False})
        main.bring_to_front()
        other.bring_to_front()
        main.wait_for_function("document.hidden", polling=200, timeout=10000)
        print("Confirmed visibility of the original LIA page:",main.evaluate("document.visibilityState"))
        other.locator("#question").fill("Quanto é 16 mais 21? Responda apenas com algarismos.")
        other.locator("#ask").click()
        try:
            expect(other.locator("#answer")).to_contain_text("37",timeout=60000)
        except AssertionError:
            print("Extension status:",other.locator("#status").inner_text()[:130])
            raise
        print("Production returned 37 to the installed extension while the LIA tab was hidden.")
        main.bring_to_front()
        main.wait_for_function("document.querySelector('#chat .assistant:last-child .content')?.textContent.includes('37')",timeout=30000)
        print("Original tab synchronized the answer after returning.")
        compact = browser.new_page()
        compact.goto(ORIGIN+"/conversar?companhia=1",wait_until="domcontentloaded")
        compact.wait_for_function("document.querySelector('.lia-dock-log')?.textContent.includes('37')",timeout=30000)
        print("Compact window restored the same conversation from authorized history.")
        compact.locator('.lia-dock [data-action=close]').click()
        assert compact.locator('.lia-dock').is_hidden()
    finally:
        browser.close()
