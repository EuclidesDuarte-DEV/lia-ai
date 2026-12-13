"""Real browser engines with mobile viewports, without emulating permissions."""
from playwright.sync_api import sync_playwright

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
            panel.locator('[data-action="min"]').click()
            page.locator('.lia-dock-reopen').click()
            panel.locator('[data-action="close"]').click()
            assert panel.is_hidden()
            assert page.locator('#liaAvatarPanel #portrait').count()==1
            print(engine.name,browser.version,"5 viewports, minimize, reopen and close OK")
        finally:
            browser.close()
