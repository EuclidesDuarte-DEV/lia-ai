"""Additional flows for the offline composer integration in reasoning.py."""
from zipfile import ZipFile
from playwright.sync_api import expect


def exercise_modes(page, host, calls, capture, png):
    loc = page.locator
    open_modes = loc(".lia-premium-accompany .lia-mode-open")
    screen = []
    def answer(route):
        screen.append(route.request.post_data_json)
        route.fulfill(json={"screen_analyzed":True,"response":"Selecione a guia Inserir."})
    page.route("**/api/workspace/screen/ask", answer)
    page.goto(host+"/conversar", wait_until="load")
    before = len(calls)
    for w,h in [(320,568),(390,844),(844,390),(1366,900)]:
        page.set_viewport_size({"width":w,"height":h})
        open_modes.click()
        assert loc("[data-mode]").count()>=8
        capture("modes-"+str(w))
        for name in ("vision","gestures","gamer","studio","adaptive","presence","local","programming"):
            loc("#liaModes [data-mode="+name+"]").click()
            assert loc("#liaModes .mode-body").evaluate("el=>el.scrollWidth<=el.clientWidth+1"),(w,name)
            loc("#liaModes [data-back]").click()
        loc("#liaModes [data-close]").click()
        assert open_modes.is_visible()
    def enter(name):
        open_modes.click()
        loc("#liaModes [data-mode="+name+"]").click()
    def close():
        loc("#liaModes [data-close]").click()
    enter("studio")
    loc("#studioIdea").fill("Um barco atravessa a baía ao amanhecer")
    loc("#studioRatio").select_option("portrait")
    loc("#buildShots").click()
    loc("#studioShot").select_option("1")
    assert "Plano médio" in loc("#studioDraft").input_value()
    loc("#studioPhoto").click()
    assert "Crie uma foto" in loc("#userInput").input_value()
    assert len(calls)==before
    loc("#userInput").fill("")
    enter("studio")
    loc("#studioVideo").click()
    expect(loc("#liaCinema")).to_be_visible()
    expect(loc("#liaCinema [value=portrait]")).to_be_checked()
    assert "baía" in loc("#cinScene").input_value()
    loc("#liaCinema [data-dismiss]").click()
    enter("gamer")
    loc("#gameName").fill("REMATCH")
    expect(loc("#gameTip")).to_contain_text("diagonal")
    loc("#gameFocus").select_option("fps")
    loc("#gameRig").fill("GTX 1650")
    loc("#gameBefore").fill("45")
    loc("#gameAfter").fill("60")
    expect(loc("#gameDelta")).to_contain_text("33,3%")
    loc("#gameChat").click()
    assert "GTX 1650" in loc("#userInput").input_value()
    loc("#userInput").fill("")
    enter("gamer")
    loc("#gameGuide").click()
    assert "REMATCH" in loc("#guideGoal").input_value()
    picture = {"name":"tela.png","mimeType":"image/png","buffer":png}
    loc("#guidePrint").set_input_files(picture)
    expect(loc("#guidePreview")).to_be_visible()
    assert not screen
    close()
    enter("vision")
    assert not screen
    loc("#guidePrint").set_input_files(picture)
    loc("#guideAuthorize").click()
    expect(loc("#guideResult")).to_contain_text("Inserir")
    assert len(screen)==1 and screen[0]["monitor_region"] and screen[0]["live_source"]=="print"
    assert "33,3%" in screen[0]["question"] and "REMATCH" in screen[0]["question"] and screen[0]["confirm_screen"]
    close()
    page.evaluate("""() => {
       const c=document.createElement('canvas');c.width=360;c.height=200;
       const ctx=c.getContext('2d');let n=0;
       navigator.mediaDevices.getDisplayMedia=async opts=>{
         window.captureOptions=opts;
         window.captureTicker=setInterval(()=>{ctx.fillStyle=n++%2?'#aaa':'#bbb';ctx.fillRect(0,0,360,200)},80);
         return window.testStream=c.captureStream(10);
       };
    }""")
    enter("vision")
    loc("#guideShare").click()
    expect(loc("#guidePreview")).to_be_visible()
    assert len(screen)==1
    loc("#guideAuto").check()
    loc("#guideAuthorize").click()
    expect(loc(".mode-guide-text")).to_contain_text("Inserir")
    assert len(screen)==2 and page.evaluate("window.captureOptions.audio===false")
    loc("#liaModeStatus").get_by_text("Parar guia").click()
    assert page.evaluate("testStream.getVideoTracks()[0].readyState")== "ended"
    page.evaluate("clearInterval(captureTicker)")
    print("OK Studio drafts, Gamer, Vision preview/cancel/print/live synthetic track and stop, eight modes at four widths")
    enter("local")
    loc("#localSelection").set_input_files([picture,{"name":"ideia.txt","mimeType":"text/plain","buffer":b"texto de teste"}])
    expect(loc("#localList")).to_contain_text("Imagens/tela.png")
    with page.expect_download() as download:
        loc("#localZip").click()
    with ZipFile(download.value.path()) as archive:
        assert archive.read("Imagens/tela.png")==png
        assert archive.read("Documentos/ideia.txt")==b"texto de teste"
    loc("#localTask").select_option("json")
    loc("#localCode").fill("{")
    loc("#localFormat").click()
    expect(loc("#localState")).to_contain_text("inválido")
    loc("#localCode").fill('{"valor":9007199254740993}')
    loc("#localFormat").click()
    expect(loc("#localFormatted")).to_contain_text("9007199254740993")
    loc("#localTask").select_option("project")
    expect(loc("#localList")).to_contain_text("Codigo/index.html")
    close()
    assert len(calls)==before
    enter("adaptive")
    loc("#adaptChoice").select_option("step")
    loc("#adaptApply").click()
    loc("#cloudVoiceToggle").evaluate("el=>el.checked=false")
    loc("#userInput").fill("Como organizar os estudos?")
    loc("#sendButton").click()
    expect(loc("#chat .message.assistant").last).to_contain_text("Resposta de teste")
    assert calls[-1]["guidance"]=="step"
    page.evaluate("""() => {
       window.mics=0;
       window.SpeechRecognition=class {
         start(){window.fakeMic=this;window.mics++;this.onstart();}
         abort(){this.onend?.();}
         phrase(text){const item=[{transcript:text}];item.isFinal=true;this.onresult({results:[item],resultIndex:0});}
       };
    }""")
    enter("presence")
    loc("#presencePace").select_option("700")
    loc("#presenceStart").click()
    page.wait_for_function("mics===1")
    page.evaluate("document.querySelector('#cloudVoiceToggle').checked=false;fakeMic.phrase('Como estudar melhor?')")
    page.wait_for_function("mics===2")
    assert calls[-1]["presence"] and calls[-1]["message"]=="Como estudar melhor?"
    page.evaluate("fakeMic.phrase('LIA, parar conversa')")
    expect(loc("#liaModeStatus").get_by_text("Parar voz")).to_be_hidden()
    assert len(calls)==before+2
    print("OK Autônoma local ZIP roundtrip, JSON, starter, Adaptativa payload, Presença simulated microphone turns and voice stop")
