"""Headed Chrome, disposable Xvfb display, local pages only. No live website request."""
from base64 import b64decode
from io import BytesIO
from pathlib import Path
import os
from urllib.parse import urlparse

from PIL import Image
from playwright.sync_api import sync_playwright, expect

if os.getenv("GITHUB_ACTIONS") != "true" or not os.getenv("DISPLAY"):
    raise SystemExit("Only run on the isolated virtual display in CI")
public = Path("public").resolve()
frames = []
colors = {"library.test":"#ec7719", "workshop.test":"#2060e8"}


def local(route):
    req = route.request
    url = urlparse(req.url)
    if url.hostname in colors:
        return route.fulfill(content_type="text/html",body=(
            '<html><title>Test</title><body style="background:'+colors[url.hostname]+
            ';font:64px sans-serif;color:white">'+url.hostname+'</body></html>'))
    if url.hostname != "lia.test":
        return route.abort()
    if url.path == "/api/workspace/screen/ask":
        data = req.post_data_json
        assert data["confirm_screen"] and data["question"] == "Em que página eu estou?"
        frames.append(data["frame"])
        return route.fulfill(json={"screen_analyzed":True,"response":"Teste "+str(len(frames))})
    if url.path.startswith("/api/"):
        return route.fulfill(json={
            "/api/access/status":{"authenticated":True,"guest":True,"name":"Visitante","plan":{"tier":"visitor"}},
            "/api/neural":{"knowledge":[],"memories":[]},
            "/api/history":{"turns":[]}, "/api/status":{"ready":True},
            "/api/conversations":{"conversations":[{"id":"","title":"Teste"}]}
        }.get(url.path, {}))
    path = (public / ("assistente.html" if url.path=="/conversar" else url.path[1:])).resolve()
    if not path.is_relative_to(public) or not path.is_file():
        return route.fulfill(status=404, body="")
    if path.suffix in (".js",".mjs"):
        return route.fulfill(path=path,content_type="text/javascript")
    return route.fulfill(path=path)


with sync_playwright() as p:
    browser=p.chromium.launch(channel="chrome",headless=False,args=[
        "--auto-select-desktop-capture-source=Entire screen",
        "--auto-select-screen-capture-source","--disable-background-timer-throttling",
        "--disable-renderer-backgrounding","--window-size=1250,950","--window-position=0,0"])
    try:
        context=browser.new_context(no_viewport=True,service_workers="block")
        context.route("**/*",local)
        tabs=[]
        for domain in colors:
            tab=context.new_page()
            tab.goto("https://"+domain+"/")
            tabs.append(tab)
        site=context.new_page()
        site.goto("https://lia.test/conversar?modo=gestos&acompanhar=1")
        with context.expect_page(timeout=10000) as window:
            site.locator("#gestureBrowse").click()
        pip=window.value
        pip.locator(".lia-float-screen > button").click()
        expect(pip.locator(".lia-float-screen > p")).to_contain_text("Tela inteira compartilhada",timeout=22000)
        print("Chrome",browser.version,"compartilhou a tela virtual",flush=True)
        site.evaluate("document.querySelector('#cloudVoiceToggle').checked=false")
        for i,tab in enumerate(tabs):
            tab.bring_to_front()
            tab.wait_for_timeout(900)
            assert site.evaluate('document.hidden') and len(frames)==i
            pip.locator(".lia-site-identify").click()
            expect(pip.locator(".lia-float-answer-text")).to_contain_text("Teste "+str(i+1),timeout=10000)
            with Image.open(BytesIO(b64decode(frames[-1].partition(",")[2]))) as image:
                pixels=list(image.convert("RGB").resize((48,36)).getdata())
                matches=sum((red-blue if i==0 else blue-red)>110 for red,green,blue in pixels)
                print("Page", i+1, "color coverage", round(matches/len(pixels),2), flush=True)
                assert matches>len(pixels)*.25
        assert frames[0]!=frames[1]
        pip.locator(".lia-float-screen > button").click()
        expect(site.locator(".lia-primary-accompany")).to_have_attribute("data-active","false")
        print("OK two real tabs with the same screen permission, two distinct current frames, no live API")
    finally:
        browser.close()
