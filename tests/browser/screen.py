"""Use real Chrome tab capture on a disposable desktop; the source contains only QA text."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
from deployed import wait_for_production

wait_for_production()

TITLE = "LIA companion test panel"
class Source(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        self.wfile.write(("<title>" + TITLE + "</title><body style='background:#976fed;color:black;"
            "font:64px sans-serif;text-align:center'><h1>OFICINA DE CORES</h1><strong>VIOLETA 84</strong>"
            "<p id='clock'>●</p><script>setInterval(()=>clock.style.opacity=clock.style.opacity==='1'?'.4':'1',200)</script>").encode())

server = ThreadingHTTPServer(("127.0.0.1", 0), Source)
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=False, args=[
        "--auto-select-tab-capture-source-by-title=" + TITLE,
        "--auto-select-desktop-capture-source=" + TITLE,
        "--disable-background-timer-throttling", "--disable-renderer-backgrounding"])
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    source = context.new_page()
    source.goto("http://127.0.0.1:" + str(server.server_port))
    page = context.new_page()
    page.goto("https://lia-ai.educamaisdigital.workers.dev/conversar", wait_until="domcontentloaded")
    companion = page.locator(".lia-primary-accompany")
    has_window=page.evaluate("Boolean(window.documentPictureInPicture)")
    if has_window:
        with context.expect_page(timeout=45000) as opened:
            companion.click(timeout=45000)
        floating = opened.value
        floating.locator(".lia-character").wait_for()
        assert not page.evaluate("document.querySelector('.lia-primary-accompany').dataset.active==='true'")
        floating.locator(".lia-float-screen > button").click()
    else:
        companion.click(timeout=45000)
        page.locator("#liaDock [data-action=more]").click()
        page.locator("#liaDock [data-action=capture]").click()
    if has_window:
        page.wait_for_function("document.querySelector('.lia-primary-accompany')?.dataset.active==='true'", timeout=45000)
    else:
        page.wait_for_function("document.querySelector('#liaDock')?.dataset.live==='true'", timeout=45000)
    # The native desktop window remains an actual HTML composer.
    if has_window:
        if companion.inner_text().startswith("Concluir"):
            companion.click()
        page.wait_for_function("!!window.documentPictureInPicture.window?.document.querySelector('.lia-float-form input')",timeout=12000)
        source.bring_to_front()
        assert page.evaluate("""() => {
            const d=window.documentPictureInPicture.window?.document
            const field=d?.querySelector('.lia-float-form input')
            return !!(field && !field.disabled && d.querySelector('.lia-float-form button') && d.querySelector('.lia-float-answer-text'))
        }""")
        print("Desktop Document PiP retained its input, send button and answer in another tab",flush=True)
        page.bring_to_front()
    assert not page.locator(".lia-browse").is_visible()
    print("Chrome", browser.version, "autorizou uma aba real", flush=True)
    # Exercise a local preview independently of the chat question. It must
    # neither transmit this first frame nor reuse it for the new question.
    sent=[]
    page.on("request",lambda r:sent.append(r.url) if r.method=="POST" else None)
    page.get_by_role("button",name="Visão da LIA",exact=True).click()
    dialog=page.locator('#lia-vision')
    dialog.locator('[data-do=screen]').click()
    dialog.locator('img').wait_for(state="visible")
    preview=dialog.locator('img').get_attribute("src")
    assert preview.startswith("data:image/jpeg;base64,")
    dialog.locator('[data-do=end]').click()
    assert not dialog.locator('img').get_attribute('src')
    assert not any('/screen/ask' in url or '/live/token' in url for url in sent)
    source.bring_to_front()
    source.locator("strong").evaluate("e=>{e.textContent='LARANJA 57';document.body.style.background='#ff9728'}")
    source.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
    page.bring_to_front()
    page.locator("#cloudVoiceToggle").evaluate("e=>{e.checked=false;e.dispatchEvent(new Event('change'))}")
    # The question must exercise natural page identification, with no explicit
    # "olha minha tela" keyword or hints about the name of the selected page.
    question="Você consegue ver em qual página eu estou? Diga o título exato da página e a palavra de cor e o número escritos abaixo dele."
    if has_window:
        source.bring_to_front()
        field=floating.locator(".lia-float-form input")
        button=floating.locator(".lia-float-form button")
    else:
        field=page.locator("#userInput")
        button=page.locator("#sendButton")
    field.fill(question)
    try:
        with page.expect_response(lambda r: "/api/workspace/screen/ask" in r.url and r.request.method == "POST", timeout=90000) as pending:
            button.click()
        response = pending.value
        assert response.ok, f"Análise de produção devolveu HTTP {response.status}"
        data = response.json()
        assert data.get("screen_analyzed") is True
        answer = data.get("response", "").lower()
        from base64 import b64decode
        from io import BytesIO
        from PIL import Image
        body = response.request.post_data_json
        assert body["question"]==question and body["confirm_screen"] is True
        frame = body["frame"]
        assert frame!=preview
        with Image.open(BytesIO(b64decode(preview.partition(",")[2]))) as first:
            r,g,b=first.convert("RGB").resize((1,1)).getpixel((0,0))
            assert b>r>g, "O primeiro quadro deveria ser violeta"
        with Image.open(BytesIO(b64decode(frame.partition(",")[2]))) as image:
            red, green, blue = image.convert("RGB").resize((1, 1)).getpixel((0, 0))
        assert red > green > blue and red - blue > 100, "O quadro enviado não contém o novo painel laranja"
        print("Resposta à placa de teste:", answer[:400], flush=True)
        assert "oficina" in answer and "cores" in answer, "Modelo não identificou o título da página"
        assert "laranja" in answer and "57" in answer, "Modelo não reconheceu a nova placa"
        if has_window:
            floating.locator(".lia-float-answer-text").get_by_text("57",exact=False).first.wait_for(timeout=10000)
        print("Worker identificou a página, a cor e o número depois da mudança de aba.", flush=True)
    finally:
        if has_window:
            if companion.inner_text().startswith("Concluir"):
                companion.click()
            companion.click()
            page.wait_for_function("document.querySelector('.lia-primary-accompany')?.dataset.active==='false'")
        else:
            page.locator("#liaDock [data-action=close]").click()
            page.locator("#liaDock").wait_for(state="hidden")
        print("Acompanhamento encerrado pelo botão da LIA.", flush=True)
        browser.close()
server.server_close()
