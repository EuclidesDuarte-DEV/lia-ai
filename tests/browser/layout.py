"""Real browser engines with mobile viewports, without emulating permissions."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from io import BytesIO
from PIL import Image
from deployed import wait_for_production

wait_for_production()

with sync_playwright() as playwright:
    for engine in [playwright.webkit, playwright.firefox]:
        browser = engine.launch()
        try:
            context = browser.new_context(viewport={"width":390, "height":844},has_touch=True,
                                          is_mobile=engine.name=="webkit")
            page = context.new_page()
            page.goto("https://lia-ai.educamaisdigital.workers.dev/conversar?companhia=1",wait_until="domcontentloaded")
            panel=page.locator(".lia-dock")
            panel.wait_for(state="visible")
            for width,height in [(390,844),(844,390),(360,760),(768,1024),(1024,768)]:
                page.set_viewport_size({"width":width,"height":height})
                page.wait_for_timeout(350)
                for selector in ['[data-action="close"]', '[data-action="mic"]','textarea','[type=submit]']:
                    box=panel.locator(selector).bounding_box()
                    assert box and box['x']>=0 and box['y']>=0 and box['x']+box['width']<=width+1 and box['y']+box['height']<=height+1,(engine.name,selector,box)
            # One local preview with a known QA file. No device permissions or uploads.
            posts=[]
            page.on("request",lambda r:posts.append(r.url) if r.method=="POST" else None)
            page.set_viewport_size({"width":390,"height":844})
            panel.locator('[data-action="more"]').click()
            panel.locator('[data-action="vision"]').click()
            vision=page.locator('#lia-vision')
            assert vision.is_visible()
            assert not vision.locator('video').evaluate("v=>!!v.srcObject")
            assert not vision.locator('[data-do=screen]').is_visible()
            assert vision.locator('option[value=google]').evaluate("o=>o.disabled")
            buf=BytesIO()
            Image.new("RGB",(460,190),"teal").save(buf,format="PNG")
            vision.locator('[type=file]').set_input_files(dict(name="check.png",mimeType="image/png",buffer=buf.getvalue()))
            vision.locator('img').wait_for(state="visible")
            vision.locator('textarea').fill("Qual é a cor?")
            assert vision.locator('button[type=submit]').is_enabled()
            assert vision.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
            Path("companion-evidence").mkdir(exist_ok=True)
            page.screenshot(path="companion-evidence/"+engine.name+"-preview.png")
            vision.locator('[data-do=end]').click()
            assert not vision.locator('img').get_attribute('src')
            assert not any('/screen/ask' in u or '/live/token' in u for u in posts)
            panel.locator('[data-action="min"]').click()
            chip=page.locator('.lia-dock-reopen')
            chip.wait_for(state="visible")
            assert chip.evaluate("""chip=>{
                const box=chip.getBoundingClientRect();
                const input=document.querySelector('#userInput').getBoundingClientRect();
                return box.top>=0 && box.bottom<=input.top && box.right<=innerWidth;
            }"""), "The avatar must leave the main message field clear"
            chip.click()
            panel.wait_for(state="visible")
            panel.locator('[data-action="write"]').click()
            assert panel.locator("textarea").evaluate("e=>document.activeElement===e")
            panel.locator("textarea").fill("Meu rascunho")
            panel.locator('[data-action="min"]').click()
            chip.tap()
            panel.wait_for(state="visible")
            assert panel.locator("textarea").input_value()=="Meu rascunho"
            # Several real, sandboxed sites share exactly one chat and one draft.
            panel.locator('[data-action="sites"]').click()
            sites=page.locator('.lia-browse')
            for url in ("example.org","example.com"):
                sites.locator('input').fill(url)
                sites.locator('button[type=submit]').click()
                assert panel.is_visible()
                if url=="example.org":panel.locator("textarea").fill("Meu rascunho")
            assert sites.locator('iframe').count()==2
            assert sites.locator('iframe:visible').count()==1
            sites.get_by_role('button',name='example.org',exact=True).click()
            assert sites.locator('iframe:visible').get_attribute('src')=="https://example.org/"
            assert sites.locator('iframe:visible').get_attribute('sandbox')=="allow-scripts"
            assert panel.locator("textarea").input_value()=="Meu rascunho"
            page.screenshot(path="companion-evidence/"+engine.name+"-sites.png")
            sites.locator('.sites-end').click()
            assert sites.locator('iframe').count()==0 and sites.is_hidden()
            assert not any('/screen/ask' in u or '/live/token' in u for u in posts)
            print(engine.name, "kept the active chat and draft over two isolated sites")
            panel.locator('[data-action="close"]').click()
            assert panel.is_hidden()
            assert page.locator('#liaAvatarPanel #portrait').count()==1
            print(engine.name,browser.version,"5 viewports, minimize, reopen and close OK")
        finally:
            browser.close()
