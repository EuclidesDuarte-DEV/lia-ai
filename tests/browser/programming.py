"""Run real local syntax parsers and SQLite without calling the production API."""
import json
import sqlite3
from zipfile import ZipFile
from playwright.sync_api import expect


def exercise_programming(page, host, calls, capture):
    loc = page.locator
    page.goto(host+"/conversar", wait_until="load")
    page.set_viewport_size({"width":390,"height":844})
    loc(".lia-premium-accompany .lia-mode-open").click()
    loc("[data-mode=programming]").click()
    before = len(calls)
    expect(loc("#devSource")).to_be_visible()
    capture("code-phone")
    loc("#devLang").select_option("python")
    loc("#devTask").select_option("fix")
    loc("#devSource").fill("def soma(a, b)\n    return a+b")
    loc("#devRun").click()
    expect(loc("#devResult")).to_contain_text("Linha 1")
    capture("code-error")
    loc("#devSource").fill("def soma(a, b):\n    return a+b")
    loc("#devRun").click()
    expect(loc("#devResult")).to_contain_text("Nenhum erro")
    loc("#devSql").click()
    loc("#devRun").click()
    expect(loc("#devDatabase")).to_be_visible()
    assert loc("#devResult tr").all_text_contents() == ["cursoalunos","Lógica2","Python1"]
    for w,h in [(320,568),(390,844),(844,390),(1366,900)]:
        page.set_viewport_size({"width":w,"height":h})
        loc("#devDatabase").scroll_into_view_if_needed()
        assert loc("#liaModes .mode-body").evaluate("el=>el.scrollWidth<=el.clientWidth+1"),w
        capture("sql-"+str(w))
    with page.expect_download() as download:
        loc("#devDatabase").click()
    assert download.value.suggested_filename=="banco.sqlite"
    db=sqlite3.connect("file:"+str(download.value.path())+"?mode=ro", uri=True)
    assert db.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
    assert db.execute("SELECT count(*) FROM matriculas").fetchone()[0]==3
    assert not db.execute("PRAGMA foreign_key_check").fetchall()
    db.close()
    loc("#devSource").fill("CREATE TABLE a(id INTEGER PRIMARY KEY); INSERT INTO a VALUES (1),(1);")
    expect(loc("#devDatabase")).to_be_hidden()
    loc("#devRun").click()
    expect(loc("#devResult")).to_contain_text("UNIQUE")
    expect(loc("#devDatabase")).to_be_hidden()
    loc("#devSource").fill("BEGIN; CREATE TABLE teste(id INTEGER);")
    loc("#devRun").click()
    expect(loc("#devResult")).to_contain_text("transação")
    loc("#devSource").fill("SELECT * FROM matriculas;")
    loc("#devRun").click()
    expect(loc("#devResult")).to_contain_text("no such table")
    assert len(calls)==before
    print("OK local Python syntax, real SQLite, constraints, isolation, integrity, file opened by independent SQLite")

    loc("#devCode").click()
    expect(loc("#devSource")).to_have_value("def soma(a, b):\n    return a+b")
    loc("#devSource").fill("def soma(a, b)\n    return a+b")
    loc("#devRun").click()
    expect(loc("#devResult")).to_contain_text("Linha 1")
    loc("#devDraft").click()
    message = loc("#userInput").input_value()
    assert "Corrija" in message and "Linha 1" in message and "\n    return a+b" in message
    assert len(calls)==before
    code = "def soma(a, b):\n    return a+b"
    answer = "Faltou o sinal no fim da primeira linha.\n```python soma.py\n"+code+"\n```\n\n```sqlite exemplo.sql\nSELECT 2+3 AS soma;\n```"
    asked=[]
    def chat(route):
        asked.append(route.request.post_data_json)
        events=[{"type":"delta","text":answer},{"type":"done","response":answer}]
        route.fulfill(content_type="application/x-ndjson",body="".join(json.dumps(x)+"\n" for x in events))
    page.route("**/api/chat",chat)
    page.set_viewport_size({"width":390,"height":844})
    loc("#sendButton").click()
    expect(loc(".lia-code-zip").last).to_be_visible()
    assert len(asked)==1 and asked[0]["message"]==message
    assert asked[0]["provider"]=="lia" and not asked[0]["file_ids"]
    loc(".lia-code-zip").last.scroll_into_view_if_needed()
    capture("code-chat")
    assert loc(".lia-snippet").first.evaluate("e=>e.clientWidth>200 && e.scrollWidth<=e.clientWidth+2")
    with page.expect_download() as saved:
        loc(".lia-code-zip").last.click()
    with ZipFile(saved.value.path()) as archive:
        assert archive.read("Codigo/soma.py").decode()==code
        assert archive.read("Codigo/exemplo.sql").decode()=="SELECT 2+3 AS soma;"
    page.once("dialog",lambda dialog: dialog.accept())  # preserve edited SQL unless replacement is confirmed
    loc(".lia-snippet").last.get_by_text("Abrir no SQLite").click()
    expect(loc("#devSource")).to_have_value("SELECT 2+3 AS soma;")
    expect(loc("#devResult")).to_be_hidden()
    loc("#devRun").click()
    expect(loc("#devResult")).to_contain_text("soma5")
    loc("#liaModes [data-close]").click()
    page.unroute("**/api/chat",chat)
    print("OK review draft, real chat rendering, source ZIP round trip, explicit SQL handoff")
