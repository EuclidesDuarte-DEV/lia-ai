"""Use real Chrome tab capture on a disposable desktop; the source contains only QA text."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

TITLE = "LIA companion test card"
class Source(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        self.wfile.write(("<title>" + TITLE + "</title><body style='background:white;color:black;"
            "font:64px sans-serif;text-align:center'><h1>Teste</h1><strong>VIOLETA 84</strong>"
            "<p id='clock'></p><script>setInterval(()=>clock.textContent=Date.now(),200)</script>").encode())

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
    companion = page.locator(".lia-screen-tools > .lia-companion-button").first
    companion.click(timeout=45000)
    page.wait_for_function("document.querySelector('.lia-screen-tools > button')?.dataset.active==='true'", timeout=45000)
    print("Chrome", browser.version, "autorizou uma aba real", flush=True)
    source.locator("strong").evaluate("e=>e.textContent='CARTÃO LARANJA 57'")
    page.bring_to_front()
    page.locator("#cloudVoiceToggle").evaluate("e=>{e.checked=false;e.dispatchEvent(new Event('change'))}")
    page.locator("#userInput").fill("LIA, olha minha tela. Qual é a cor escrita e o número do cartão?")
    try:
        with page.expect_response(lambda r: "/api/workspace/screen/ask" in r.url and r.request.method == "POST", timeout=90000) as pending:
            page.locator("#sendButton").click()
        response = pending.value
        assert response.ok, f"Análise de produção devolveu HTTP {response.status}"
        data = response.json()
        assert data.get("screen_analyzed") is True
        answer = data.get("response", "").lower()
        assert "laranja" in answer and "57" in answer, "Modelo não reconheceu o novo cartão"
        print("Worker identificou a cor e o número depois da mudança de aba.", flush=True)
    finally:
        if companion.inner_text().startswith("Concluir"):
            companion.click()
        companion.click()
        page.wait_for_function("document.querySelector('.lia-screen-tools > button')?.dataset.active==='false'")
        print("Acompanhamento encerrado pelo botão da LIA.", flush=True)
        browser.close()
server.server_close()
