"""Offline composer integration. All network requests intercepted, no API credentials."""
from pathlib import Path
from urllib.parse import urlparse
import json
import base64
import os
import shutil
from playwright.sync_api import sync_playwright, expect

PUBLIC = Path(__file__).resolve().parents[2] / "public"
HOST = "https://lia.test"
snapshots = os.getenv("LIA_TEST_SCREENSHOTS")
calls, problems = [], []
enabled = False
adapted = False
route_calls=[]
free_requests=[]
photo_requests=[]
cast_previews=[]
cast_uploads=[]
sample_png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=')

def intercept(route):
    global adapted
    req = route.request
    url = urlparse(req.url)
    if url.hostname != "lia.test":
        route.abort()
        return
    path = url.path
    if not path.startswith("/api/"):
        file = (PUBLIC / {"/":"portal-assets/index.html","/conversar":"assistente.html","/neural":"neural.html"}.get(path,path[1:])).resolve()
        if file.is_relative_to(PUBLIC) and file.is_file():
            if file.suffix in [".mjs", ".js"]:
                route.fulfill(path=str(file),content_type="text/javascript")
            else:
                route.fulfill(path=str(file))
        else:
            route.fulfill(status=404,body="")
        return
    if path == "/api/workspace/image":
        photo_requests.append(req.post_data_json)
        route.fulfill(status=429,json={"detail":"Cota de foto simulada"})
        return
    if path == "/api/workspace/image/"+"a"*32+"/file":
        route.fulfill(content_type="image/png",body=b"mock photo")
        return
    if path == "/api/workspace/video/cast":
        cast_previews.append(req.post_data_json)
        route.fulfill(json={"id":"d"*32,"video_started":False})
        return
    if path == "/api/workspace/attachment/"+"d"*32+"/image":
        route.fulfill(content_type="image/png",body=sample_png)
        return
    if path == "/api/workspace/upload" and b"elenco.jpg" in (req.post_data_buffer or b""):
        cast_uploads.append(req.url)
        route.fulfill(json={"id":("a" if len(cast_uploads)%2 else "e")*32,"type":"image"})
        return
    if path == "/api/workspace/upload":
        route.fulfill(json={"id":"b"*32})
        return
    if path == "/api/workspace/video/free":
        free_requests.append(req.post_data_json)
        route.fulfill(status=429,json={"code":"FREE_VIDEO_QUOTA","detail":"Cota de teste atingida"})
        return
    if path == "/api/workspace/video/status":
        route.fulfill(json={"generative":True,"owned_video":False})
        return
    if path == "/api/chat":
        data=req.post_data_json
        calls.append(data)
        model="gpt-6.3-astra" if data["provider"]=="astra" else "@cf/google/gemma-4-26b-a4b-it"
        events=[{"type":"status","model":model,"effort":data["effort"]},
                {"type":"delta","text":"Resposta de teste"},
                {"type":"done","response":"Resposta de teste","model":model}]
        route.fulfill(content_type="application/x-ndjson",body="".join(json.dumps(x)+"\n" for x in events))
        return
    if path == "/api/assistant/route":
        message=req.post_data_json["message"]
        route_calls.append(message)
        if message=="quem são o CJ e o CR7?":
            route.fulfill(json={"action":"cast-info","answer":"Carl Johnson (GTA San Andreas) · Cristiano Ronaldo (Futebol).","cast":[{"name":"Carl Johnson","context":"GTA San Andreas"},{"name":"Cristiano Ronaldo","context":"Futebol"}]})
            return
        if message=="faz um vd do Ronaldo":
            route.fulfill(json={"action":"clarify","question":"Qual Ronaldo?","draft":message,"options":[{"name":"Ronaldo Fenômeno","draft":"faz um vídeo do Ronaldo Fenômeno"}]})
            return
        if message=="um gato andando de moto":
            route.fulfill(json={"action":"clarify","question":"Você quer uma foto ou um vídeo dessa cena?","choice":message})
            return
        if message=="Crie uma foto de um gato andando de moto":
            route.fulfill(json={"action":"image","engine":"leve"})
            return
        if message=="faz ele se mecher":
            route.fulfill(json={"action":"workflow","steps":[{"kind":"video","generatedSource":"a"*32,"prompt":"Anime a imagem. Faz ele se mexer."}]})
            return
        if message=="Crie um vídeo":
            route.fulfill(json={"action":"clarify","question":"O que deve aparecer no vídeo?","draft":"Crie um vídeo de "})
            return
    if path == "/api/neural/preferences" and req.method=="POST":
        assert req.post_data_json["openai"]==enabled
        adapted=req.post_data_json["adapt"]
    responses={
        "/api/neural":{"knowledge":[],"memories":[]},
        "/api/neural/graph":{"nodes":[],"links":[],"origin":"teste"},
        "/api/access/status":{"authenticated":True,"name":"Visitante" if not enabled else "Teste","guest":not enabled,
                              "plan":{"tier":"premium" if enabled else "visitor","remaining":{"messages":10}}},
        "/api/neural/preferences":{"openai_configured":enabled,"astra_configured":enabled,"openai":enabled,"turns":3,"recall":False,"adapt":adapted,"adapted":[]},
        "/api/history":{"turns":[]},"/api/conversations":{"conversations":[{"id":"","title":"Conversa principal"}]},
        "/api/assistant/route":{"action":"chat"},"/api/status":{"ready":True},
        "/api/voice/budget":{"ok":False}
    }
    route.fulfill(json=responses.get(path,{}))

def capture(name):
    if snapshots:
        page.screenshot(path=str(Path(snapshots)/(name+".png")))

with sync_playwright() as driver:
    chrome=os.getenv("LIA_TEST_CHROME") or shutil.which("google-chrome") or shutil.which("chromium")
    browser=driver.chromium.launch(**({"executable_path":chrome} if chrome else {}))
    context=browser.new_context(viewport={"width":390,"height":844},service_workers="block")
    context.route("**/*",intercept)
    page=context.new_page()
    page.set_default_timeout(5500)
    page.on("pageerror",lambda exc:problems.append(str(exc)))
    page.goto(HOST+"/conversar",wait_until="domcontentloaded")
    trigger=page.locator("#lia-reasoning-button")
    trigger.wait_for()
    page.locator(".lia-account-indicator").first.wait_for()
    assert "Automático" in trigger.inner_text()
    for w,h in [(320,568),(390,844),(844,390),(1366,900)]:
        page.set_viewport_size({"width":w,"height":h})
        trigger.click()
        dialog=page.locator("#lia-reasoning")
        dialog.wait_for()
        box=dialog.bounding_box()
        assert box and box["x"]>=0 and box["x"]+box["width"]<=w+1 and box["y"]>=0 and box["y"]+box["height"]<=h+1,box
        assert page.locator('#lia-provider-choice option[value="astra"]').is_disabled()
        assert dialog.locator('input[type="radio"]').count()==6
        assert dialog.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        page.get_by_role("radio",name="Extra alto",exact=True).check()
        capture("dialog-"+str(w))
        page.get_by_role("button",name="Aplicar na LIA").click()
        assert "Extra alto" in trigger.inner_text()
        capture("header-"+str(w))
        assert trigger.evaluate('button=>button.scrollWidth<=button.clientWidth+1')
        assert page.locator("#composer").is_visible()
    page.reload(wait_until="domcontentloaded")
    trigger.wait_for()
    assert "Extra alto" in trigger.inner_text()
    def ask(message,count):
        page.locator("#userInput").fill(message)
        page.locator("#sendButton").click()
        page.get_by_text("Resposta de teste",exact=True).nth(count-1).wait_for()
        assert len(calls)==count,calls
    ask("Explique a gravidade",1)
    assert calls[0]["provider"]=="lia" and calls[0]["effort"]=="xhigh"
    assert "Extra alto" in page.locator(".message.assistant .speaker").last.inner_text()
    enabled=True
    page.locator("#liaThemeToggle").click()
    trigger.click()
    page.locator("#lia-provider-choice").select_option("astra")
    page.get_by_role("radio",name="Máximo",exact=True).check()
    capture("astra-dark")
    page.get_by_role("button",name="Autorizar uma pergunta paga").click()
    ask("Explique as marés",2)
    assert calls[1]=={"provider":"astra","confirm_external":True,"effort":"max","message":"Explique as marés"},calls[1]
    assert "GPT-6.3 Astra" in page.locator(".message.assistant .speaker").last.inner_text()
    assert "LIA AI" in trigger.inner_text()
    ask("Uma curiosidade",3)
    assert calls[2]["provider"]=="lia" and "confirm_external" not in calls[2]
    page.locator("#userInput").fill("Crie um vídeo")
    page.locator("#sendButton").click()
    page.get_by_text("O que deve aparecer no vídeo?",exact=True).wait_for()
    assert page.locator("#userInput").input_value()=="Crie um vídeo de "
    assert len(calls)==3 and route_calls[-1]=="Crie um vídeo"
    # Clicking a format only fills the composer. A new image requires a deliberate send.
    page.set_viewport_size({"width":390,"height":844})
    def send(text):
        page.locator("#userInput").fill(text)
        page.locator("#sendButton").click()
    send("um gato andando de moto")
    photo=page.get_by_role("button",name="Foto",exact=True)
    expect(photo).to_be_in_viewport(ratio=0.98)
    capture("choice-mobile")
    photo.click()
    assert page.locator("#userInput").input_value()=="Crie uma foto de um gato andando de moto"
    assert not free_requests and not photo_requests
    page.locator("#sendButton").click()
    page.get_by_text("Cota de foto simulada",exact=False).first.wait_for()
    assert len(photo_requests)==1
    assert photo_requests[-1]["prompt"]=="Crie uma foto de um gato andando de moto"
    send("faz ele se mecher")
    page.get_by_role("button",name="Autorizar foto nesta sessão",exact=True).wait_for()
    assert not free_requests
    page.get_by_role("button",name="Cancelar",exact=True).click()
    page.get_by_text("Geração cancelada.",exact=False).first.wait_for()
    assert not free_requests
    print("OK: scene choice, explicit submission, prior image permission and cancellation")
    page.goto(HOST+"/neural",wait_until="domcontentloaded")
    page.locator("#lia-adapt").check()
    page.locator("#lia-save-learning").click()
    page.get_by_text("Ainda não identifiquei",exact=False).wait_for()
    assert adapted
    page.reload(wait_until="domcontentloaded")
    page.get_by_text("Ainda não identifiquei",exact=False).wait_for()
    assert page.locator("#lia-adapt").is_checked()
    page.locator("#lia-adapt").uncheck()
    page.locator("#lia-save-learning").click()
    page.get_by_text("As correções de estilo",exact=False).wait_for()
    assert not adapted
    for w,h in [(320,568),(390,844),(768,1024),(844,390),(1024,768),(1366,900)]:
        page.set_viewport_size({"width":w,"height":h})
        page.goto(HOST+"/",wait_until="load")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        capture("portal-"+str(w))
        page.locator('.cin-grid a[href$="-oceano"]').click()
        studio=page.locator("#liaCinema")
        studio.wait_for()
        assert "onda" in page.locator("#cinScene").input_value()
        assert studio.locator("input[name=camera]:checked").input_value()=="fixed"
        assert studio.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        assert studio.locator("input:checked").count()==4
        capture("studio-"+str(w))
        page.keyboard.press("Escape")
        studio.wait_for(state="hidden")
        page.locator("#userInput").fill("rascunho local")
        if w==844:
            page.locator("#liaSidebarToggle").click()
            page.locator(".lia-nav [data-open-cinema]").click()
        else:
            page.locator(".cin-invite").click()
        assert "onda" in page.locator("#cinScene").input_value()
        page.locator("[data-idea=estrada]").click()
        assert "cupê" in page.locator("#cinScene").input_value()
        studio.locator("input[value=portrait]").check()
        studio.locator("input[value=push]").check()
        studio.locator("input[value=hd]").check()
        studio.locator("input[value='5']").check()
        studio.locator("[type=submit]").scroll_into_view_if_needed()
        assert len(free_requests)==0
    studio.locator("[type=submit]").click()
    page.get_by_text("Cota de teste atingida",exact=False).first.wait_for()
    assert len(free_requests)==1
    video=free_requests[0]
    assert video["duration_seconds"]==5 and video["quality"]=="hd" and video["aspect"]=="portrait"
    assert video["studio_text_only"] and not video["confirm_context_reference"] and video["confirm_external"] and "reference_id" not in video
    assert "se aproxima" in video["prompt"] and "cupê" in video["prompt"] and "rascunho" not in video["prompt"]
    assert page.locator("#userInput").input_value()=="rascunho local"
    assert len(calls)==3
    print("OK: portal, studio, presets, draft, six viewports, single free route, quota handling")
    # No real people, no external requests. Tiny fixtures stand in for originals.
    page.goto(HOST+"/conversar",wait_until="load")
    page.set_viewport_size({"width":390,"height":844})
    send("faz um vd do Ronaldo")
    page.get_by_role("button",name="Ronaldo Fenômeno",exact=True).click()
    assert page.locator("#userInput").input_value()=="faz um vídeo do Ronaldo Fenômeno"
    send("quem são o CJ e o CR7?")
    page.get_by_text("Carl Johnson (GTA San Andreas) · Cristiano Ronaldo (Futebol).",exact=True).first.wait_for()
    send("me faz um vd dos dois jogando bola")
    panel=page.locator(".lia-cast")
    expect(panel).to_be_visible()
    assert panel.locator(".lia-cast-row").count()==2
    assert "Cristiano Ronaldo" in panel.inner_text() and "Carl Johnson" in panel.inner_text()
    expect(panel.get_by_text("Preparar prévia")).to_be_disabled()
    for w,h in [(320,568),(1366,900),(390,844)]:
        page.set_viewport_size({"width":w,"height":h})
        assert panel.evaluate("e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1")
        # Short screens have a scrollable message area. Both ends must be reachable.
        panel.get_by_text("Elenco da cena").scroll_into_view_if_needed()
        expect(panel.get_by_text("Elenco da cena")).to_be_in_viewport()
        panel.get_by_text("Criar com personagens originais").scroll_into_view_if_needed()
        expect(panel.get_by_text("Criar com personagens originais")).to_be_in_viewport()
        capture("cast-"+str(w))
    assert not cast_uploads and not cast_previews
    panel.get_by_text("Criar com personagens originais").click()
    assert page.locator("#userInput").input_value()=="Crie um vídeo de dois personagens originais jogando bola"
    page.locator("#userInput").fill("")
    page.goto(HOST+"/conversar#estudio",wait_until="load")
    page.locator("#cinScene").fill("O personagem Zari e a personagem Tura correndo na praia")
    page.locator("#liaCinema [type=submit]").click()
    expect(panel).to_be_visible()
    for name in ["Zari","Tura"]:
        panel.get_by_label("Arquivo de "+name).set_input_files({"name":name+".png","mimeType":"image/png","buffer":sample_png})
    panel.get_by_text("Inverter fotos").click()
    panel.get_by_text("Preparar prévia").click()
    approve=panel.get_by_text("Autorizar e gerar vídeo")
    expect(approve).to_be_visible()
    assert len(cast_previews)==1 and len(free_requests)==1 and len(cast_uploads)==2
    assert cast_previews[0]["names"]==["Zari","Tura"]
    assert cast_previews[0]["reference_ids"]==["a"*32,"e"*32]
    approve.click()
    page.get_by_text("Cota de teste atingida",exact=False).first.wait_for()
    assert len(free_requests)==2 and free_requests[1]["confirm_cast"] and free_requests[1]["confirm_reference"]
    assert free_requests[1]["reference_id"]=="d"*32
    assert not free_requests[1]["confirm_context_reference"]
    print("OK: cast disambiguation, per-person upload, original option, studio preview and one explicit approval")
    assert not problems,problems
    print("OK: 4 viewports, native and mock Astra, single submission, light and dark, clarification, Neural preference toggle")
    from programming import exercise_programming
    exercise_programming(page, HOST, calls, capture)
    assert not problems,problems
    from modes import exercise_modes
    exercise_modes(page, HOST, calls, capture, sample_png)
    assert not problems,problems
    from character import exercise_character
    exercise_character(page, HOST, calls, capture)
    assert not problems,problems
    browser.close()
