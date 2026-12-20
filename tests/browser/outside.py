"""Real video PiP with a constrained mobile feature profile on headed Linux Chrome."""
from pathlib import Path
from PIL import ImageGrab
from playwright.sync_api import sync_playwright
from deployed import wait_for_production

wait_for_production()

out = Path("companion-evidence")
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=False, args=[
        "--window-size=1250,800", "--window-position=20,10"])
    try:
        context = browser.new_context(no_viewport=True)
        lia = context.new_page()
        # Only hide the desktop-only entry points. Leave the actual video,
        # user gesture, OS PiP, tab switch and visibility lifecycle intact.
        lia.add_init_script("""delete window.documentPictureInPicture;
            Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:undefined})""")
        posts=[]
        lia.on("request",lambda r:posts.append(r.url) if r.method=="POST" else None)
        source=context.new_page()
        for address in ["https://www.ufmt.br/", "https://example.com/"]:
            try:
                result=source.goto(address,wait_until="domcontentloaded",timeout=28000)
                if result and result.ok:
                    print("Test destination",address,result.status)
                    break
            except Exception:
                continue
        else:
            raise RuntimeError("No public QA destination loaded")
        lia.bring_to_front()
        lia.goto("https://lia-ai.educamaisdigital.workers.dev/conversar",wait_until="domcontentloaded")
        lia.wait_for_function("document.querySelector('.lia-mobile-pip-source')?.readyState>=1",timeout=35000)
        lia.get_by_role("button",name="Ativar acompanhamento",exact=True).first.click()
        lia.locator("#liaDock textarea").wait_for()
        lia.locator("#liaDock .lia-character").first.wait_for()
        assert lia.evaluate("!document.pictureInPictureElement")
        lia.locator('#liaDock [data-action=more]').click()
        lia.locator('#liaDock [data-action=away]').click()
        lia.wait_for_function("document.pictureInPictureElement?.classList.contains('lia-mobile-pip-source')",timeout=10000)
        source.bring_to_front()
        source.wait_for_timeout(2500)
        sample="() => {const v=document.pictureInPictureElement;return v&&!v.paused?v.currentTime:null;}"
        a=lia.evaluate(sample)
        source.wait_for_timeout(850)
        b=lia.evaluate(sample)
        assert a is not None and b is not None and a!=b,(a,b)
        print("Chrome",browser.version,"native video presentation advanced across tabs",a,b)
        ImageGrab.grab(xdisplay=None).save(out/"outside.png")
        lia.bring_to_front()
        lia.locator('.lia-dock [data-action=close]').click()
        lia.wait_for_function("!document.pictureInPictureElement && document.querySelector('.lia-mobile-pip-source').paused")
        assert not any("/screen/ask" in url for url in posts)
        print("Closed native PiP. No site images sent to LIA.")
    finally:
        browser.close()
