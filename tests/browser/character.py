"""Avatar, typing and hands-free screen questions without any real capture."""
import os
from pathlib import Path
from playwright.sync_api import expect


def exercise_character(page, host, calls, capture):
    exercise_window(page,host,calls)
    exercise_gesture_sites(page,host,calls)
    errors, frames, outbound = [], [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request",lambda r:outbound.append(r.url) if r.method=="POST" else None)
    def answer(route):
        frames.append(route.request.post_data_json)
        route.fulfill(json={"screen_analyzed":True,"response":"Toque no botão "+str(len(frames))})
    page.route("**/api/workspace/screen/ask", answer)
    page.add_init_script("""delete window.documentPictureInPicture;
    window.mics=window.shares=window.pipCalls=0;
    HTMLVideoElement.prototype.requestPictureInPicture=async()=>{pipCalls++;};
    window.SpeechRecognition=class {
      start(){window.fakeMic=this;window.mics++;this.onstart();}
      abort(){this.onend?.();}
      phrase(text){const item=[{transcript:text}];item.isFinal=true;this.onresult({results:[item],resultIndex:0});}
    };
    Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:
     location.search.includes("companhia") ? async opts=>{
       shares++;window.options=opts;window.color='#f65';
       const c=document.createElement('canvas');c.width=360;c.height=200;
       const ctx=c.getContext('2d');
       window.paint=setInterval(()=>{ctx.fillStyle=color;ctx.fillRect(0,0,360,200)},70);
       return window.testStream=c.captureStream(15);
     }:undefined});
    """)
    loc=page.locator
    dock=loc("#liaDock")
    field=dock.locator("textarea")
    action=lambda key:dock.locator("[data-action="+key+"]")
    page.set_viewport_size({"width":390,"height":844})
    page.goto(host+"/conversar", wait_until="load")
    loc("button.lia-primary-accompany").click()
    avatar=dock.locator(".lia-character #portrait")
    expect(avatar).to_be_visible()
    poster=avatar.locator("img.poster")
    expect(poster).to_be_visible()
    assert poster.evaluate("img=>img.src.endsWith('/static/img/lia-lovable-poster.jpg')&&img.naturalWidth>0")
    assert dock.locator(".lia-character svg").count()==0
    expect(field).to_be_visible()
    assert page.evaluate("!mics&&!pipCalls&&!shares")
    capture("avatar-mobile")
    action('write').click()
    expect(field).to_be_focused()
    draft="Olá, posso digitar aqui?"
    field.fill(draft)
    for w,h in [(320,568),(390,380),(844,390),(568,240)]:
        page.set_viewport_size({"width":w,"height":h})
        page.wait_for_timeout(120)
        for el in (field,dock.locator("[type=submit]")):
            rect=el.bounding_box()
            assert rect and rect['x']>=0 and rect['y']>=0 and rect['x']+rect['width']<=w+1 and rect['y']+rect['height']<=h+1,(w,h,rect)
    page.set_viewport_size({"width":390,"height":844})
    action("min").click()
    chip=loc(".lia-dock-reopen img")
    expect(chip).to_be_visible()
    assert chip.evaluate("img=>img.src")==poster.evaluate("img=>img.src")
    assert avatar.evaluate("node=>Array.from(node.querySelectorAll('.clip')).every(c=>c.paused)")
    capture("avatar-minimized")
    loc(".lia-dock-reopen").click()
    expect(field).to_have_value(draft)
    action("more").click()
    action("style").click()
    expect(dock).to_have_attribute("data-original","true")
    action("more").click()
    action("style").click()
    expect(dock).to_have_attribute("data-original","false")
    loc("#cloudVoiceToggle").evaluate("el=>el.checked=false")
    field.press("Control+Enter")
    expect(dock.locator(".reply").last).to_contain_text("Resposta de teste")
    assert calls[-1]["message"]==draft
    assert not frames and page.evaluate("!mics&&!pipCalls&&!shares")
    action("explain").click()
    expect(action("guide")).to_be_hidden()
    action("listen").click()
    page.wait_for_function("mics===1")
    page.evaluate("document.querySelector('#cloudVoiceToggle').checked=false;fakeMic.phrase('Lia, vamos conversar')")
    page.wait_for_function("mics===2")
    assert calls[-1]["message"]=="vamos conversar" and not frames and page.evaluate("!shares")
    page.evaluate("fakeMic.phrase('Lia, encerrar')")
    expect(action("mic")).to_have_text("Falar")
    field.fill("Em qual página eu estou?")
    field.press("Control+Enter")
    expect(dock.locator(".lia-dock-notice")).to_contain_text("Sem captura ativa")
    assert not frames and page.evaluate("!shares")
    # The user can still attach a single screenshot with no capture permission.
    loc('.lia-mobile-screen input[type=file]').set_input_files({
        "name":"teste.png","mimeType":"image/png","buffer":page.screenshot()
    })
    expect(dock.locator(".lia-dock-print img")).to_be_visible()
    loc("#cloudVoiceToggle").evaluate("el=>el.checked=false")
    field.press("Control+Enter")
    expect(dock.locator(".reply").last).to_contain_text("Toque no botão 1")
    assert len(frames)==1 and frames[0]["confirm_screen"] and page.evaluate("!shares")
    frames.clear()
    field.fill("Continuo escrevendo")
    action("close").click()
    expect(loc("#userInput")).to_have_value("Continuo escrevendo")
    print("OK interactive mobile avatar, keyboard sizes, min/restore, typing, submission and no implicit PiP or mic")
    page.goto(host+"/conversar?companhia=1",wait_until="load")
    expect(field).to_be_visible()
    assert page.evaluate("!mics&&!pipCalls&&!shares")
    action("explain").click()
    expect(action("guide")).to_be_visible()
    action("guide").click()
    page.wait_for_function("mics===1")
    page.evaluate("document.querySelector('#cloudVoiceToggle').checked=false;document.querySelector('#refineSpeechToggle').checked=true;")
    assert page.evaluate("shares===1&&options.audio===false")
    capture("avatar-voice-screen")
    before=len(calls)
    sent=len(outbound)
    page.evaluate("fakeMic.phrase('conversa ambiente')")
    page.wait_for_timeout(2200)
    assert not frames and len(calls)==before and len(outbound)==sent,outbound[sent:]
    for n,q in enumerate(["qual opção escolho","e agora"],1):
        page.evaluate("q=>fakeMic.phrase('LIA, '+q)",q)
        page.wait_for_function("n=>mics===n+1",arg=n)
        expect(dock.locator(".reply").last).to_contain_text("Toque no botão "+str(n))
        assert len(frames)==n and frames[-1]["confirm_screen"] and frames[-1]["question"]==q
        assert frames[-1]["frame"].startswith("data:image/jpeg;base64,")
        page.evaluate("window.color='#01c'")
    assert page.evaluate("shares===1") and frames[0]["frame"]!=frames[1]["frame"]
    page.evaluate("fakeMic.phrase('LIA, encerrar')")
    page.wait_for_function("testStream.getVideoTracks()[0].readyState==='ended'")
    page.evaluate("clearInterval(paint)")
    expect(action("mic")).to_have_text("Falar")
    assert len(calls)==before and len(frames)==2 and not errors,errors
    print("OK one permission, ambient speech ignored, two distinct authorized screen frames, mic resumes, voice stop")


def exercise_window(page, host, calls):
    site=page.context.new_page()
    site.set_default_timeout(5800)
    site.set_viewport_size({"width":1440,"height":850})
    site.goto(host+"/conversar",wait_until="load")
    if not site.evaluate("!!window.documentPictureInPicture"):
        site.close()
        return
    site.evaluate("""() => {
     window.mics=0;window.SpeechRecognition=class{
      start(){mics++;window.mic=this;this.onstart()}
      abort(){this.onend?.()}
      say(text){const item=[{transcript:text}];item.isFinal=true;this.onresult({resultIndex:0,results:[item]})}
     };
    }""")
    frames=[]
    def answer(route):
        frames.append(route.request.post_data_json)
        site.evaluate("document.querySelector('#cloudVoiceToggle').checked=false")
        route.fulfill(json={"screen_analyzed":True,"response":"Você pode continuar. Quadro "+str(len(frames))})
    site.route("**/api/workspace/screen/ask",answer)
    with page.context.expect_page(timeout=7000) as opened:
        site.locator(".lia-primary-accompany").click()
    win=opened.value
    win.set_default_timeout(5800)
    win.set_viewport_size({"width":420,"height":560})
    face=win.locator(".lia-character")
    expect(face).to_be_visible()
    expect(face.locator(".lia-face-frame")).to_be_visible()
    assert face.locator("svg").count()==0
    win.wait_for_function("getComputedStyle(document.querySelector('.lia-float-root')).display==='flex'")
    assert site.evaluate("!mics") and win.locator("video").count()==0
    # Some Document PiP engines cannot fetch a standalone poster. Verify
    # the actual pixels from the chat's original, including in a narrow window.
    win.emulate_media(reduced_motion="reduce")
    win.set_viewport_size({"width":306,"height":464})
    expect(face).to_have_attribute("data-frame","poster")
    expected=site.locator("#portrait img.poster").evaluate("""img=>{
      const c=document.createElement('canvas');c.width=360;c.height=640;
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0,360,640);
      return [...ctx.getImageData(155,172,3,3).data];
    }""")
    actual=face.locator(".lia-face-frame").evaluate("c=>[...c.getContext('2d').getImageData(155,172,3,3).data]")
    assert actual==expected and actual[3]==255
    win.set_viewport_size({"width":420,"height":560})
    win.emulate_media(reduced_motion="no-preference")
    if site.evaluate("!!document.querySelector('#clipA').canPlayType('video/mp4; codecs=\"avc1.42E01E\"')"):
        expect(face).to_have_attribute("data-frame","live")
    win.locator("input").fill("Rascunho")
    page.bring_to_front()
    expect(win.locator("input")).to_have_value("Rascunho")
    win.bring_to_front()
    win.evaluate("""() => {
      navigator.mediaDevices.getDisplayMedia=async opts=>{
        const c=document.createElement("canvas");c.width=300;c.height=200;
        const ctx=c.getContext("2d");
        window.color='#01c';
        window.tick=setInterval(()=>{ctx.fillStyle=color;ctx.fillRect(0,0,300,200)},65);
        return window.sel=c.captureStream(15);
      };
    }""")
    win.locator(".lia-float-guide").click()
    win.locator(".lia-float-consent button").click()
    site.wait_for_function("mics===1")
    expect(face).to_have_attribute("data-mood","listening")
    site.evaluate("document.querySelector('#cloudVoiceToggle').checked=false;mic.say('Lia, qual é o próximo passo?')")
    site.wait_for_function("mics===2")
    assert len(frames)==1 and frames[0]["question"]=="qual é o próximo passo?"
    expect(win.locator(".lia-float-answer-text")).to_contain_text("Você pode continuar.")
    expect(win.locator("input")).to_have_value("Rascunho")
    if os.getenv("LIA_TEST_SCREENSHOTS"):
        win.screenshot(path=str(Path(os.environ["LIA_TEST_SCREENSHOTS"])/"avatar-desktop.png"))
    win.locator(".lia-float-expand").click()
    expect(face).to_be_hidden()
    win.locator(".lia-float-expand").click()
    expect(face).to_be_visible()
    expect(win.locator("input")).to_have_value("Rascunho")
    win.locator(".lia-float-guide").click()
    win.wait_for_function("sel.getTracks()[0].readyState==='ended'")
    # Reproduce a typed question in a separate PiP, without starting voice.
    win.evaluate("clearInterval(tick)")
    before=len(calls)
    field=win.locator(".lia-float-form input")
    reply=win.locator(".lia-float-answer-text")
    field.fill("Em qual página eu estou?")
    field.press("Enter")
    expect(reply).to_contain_text("ative o acompanhamento")
    assert len(frames)==1 and len(calls)==before
    win.locator(".lia-float-screen > button").click()
    expect(win.locator(".lia-float-screen > button")).to_have_attribute("data-active","true")
    for n,q in enumerate(["Você consegue ver em qual página eu estou?", "agora em q site eu to?"],2):
        win.evaluate("value=>window.color=value", "#035" if n==2 else "#f90")
        win.wait_for_timeout(180)
        field.fill(q)
        field.press("Enter")
        expect(reply).to_contain_text("Quadro "+str(n))
        assert len(frames)==n and frames[-1]["question"]==q and frames[-1]["confirm_screen"]
        assert len(calls)==before and frames[-1]["frame"]!=frames[-2]["frame"]
    site.locator("#userInput").fill("Qual site você recomenda?")
    site.locator("#sendButton").click()
    expect(reply).to_contain_text("Resposta de teste")
    assert len(frames)==3 and calls[-1]["message"]=="Qual site você recomenda?"
    win.evaluate("clearInterval(tick)")
    win.wait_for_timeout(300)
    field.fill("Que site é esse?")
    field.press("Enter")
    expect(reply).to_contain_text("não entregou uma imagem nova")
    assert len(frames)==3
    print("OK typed PiP page identification, two fresh frames, text-only chat, missing permission and frozen frames")
    # The window closes synchronously. Observe the result from its opener.
    with win.expect_event("close"):
        site.evaluate("documentPictureInPicture.window.document.querySelector('.lia-float-head button').click()")
    expect(site.locator(".lia-primary-accompany")).to_have_attribute("data-active","false")
    site.close()
    page.bring_to_front()
    print("OK Chromium Document PiP, interactive avatar, typing across tabs, voice and synthetic track in separate window")


def exercise_gesture_sites(page, host, calls):
    """A real Document PiP. Only local test tabs enter the synthetic display stream."""
    import base64
    site = page.context.new_page()
    site.set_viewport_size({"width":1366, "height":850})
    site.set_default_timeout(7000)
    site.goto(host+"/conversar?modo=gestos&acompanhar=1", wait_until="load")
    trigger = site.locator("#gestureBrowse")
    expect(trigger).to_be_visible()
    if not site.evaluate("!!window.documentPictureInPicture"):
        expect(trigger).to_be_disabled()
        site.close()
        return

    frames = []
    def respond(route):
        frames.append(route.request.post_data_json)
        route.fulfill(json={"screen_analyzed":True, "response":"Página de teste "+str(len(frames))})
    site.route("**/api/workspace/screen/ask", respond)
    before = len(calls)
    with page.context.expect_page(timeout=7000) as created:
        trigger.click()
    win = created.value
    win.set_default_timeout(6600)
    win.set_viewport_size({"width":420,"height":560})
    expect(site.locator("#liaModes")).not_to_be_visible()
    site.evaluate("document.querySelector('#cloudVoiceToggle').checked=false")
    share = win.locator(".lia-float-screen > button")
    info = win.locator(".lia-float-screen > p")
    ask = win.locator(".lia-site-identify")
    change = win.locator(".lia-site-change")
    expect(ask).to_be_hidden()
    expect(share).to_have_text("Escolher janela")
    win.evaluate("""() => {
      window.requests=[];window.testTracks=[];
      navigator.mediaDevices.getDisplayMedia=async opts=>{
        requests.push(opts);
        if(requests.length===3)throw new DOMException('Cancelled','NotAllowedError');
        const surface=requests.length===1?'browser':requests.length===2?'window':'monitor';
        const c=document.createElement('canvas');c.width=640;c.height=400;
        const ctx=c.getContext('2d');
        window.setSource=async image=>{
          const img=new Image();img.src=image;await img.decode();ctx.drawImage(img,0,0,640,400);
        };
        const timer=setInterval(()=>{ctx.fillStyle='#543';ctx.fillRect(0,0,1,1)},60);
        const stream=c.captureStream(20),track=stream.getVideoTracks()[0];
        track.getSettings=()=>({displaySurface:surface});
        testTracks.push(track);
        stream.oninactive=()=>clearInterval(timer);
        return stream;
      };
    }""")
    assert not frames and win.evaluate("requests.length") == 0
    share.click()
    expect(info).to_contain_text("Só esta aba")
    change.click()
    expect(info).to_contain_text("Janela compartilhada")
    assert win.evaluate("testTracks[0].readyState==='ended' && requests.every(o=>!o.audio&&o.video.displaySurface==='window')")
    pages = []
    try:
        for n, (name, color) in enumerate((('biblioteca','#499dae'),('oficina','#9e4482')),1):
            tab = page.context.new_page()
            pages.append(tab)
            tab.set_viewport_size({"width":640,"height":400})
            tab.route('https://'+name+'.test/**',lambda route:route.fulfill(content_type='text/html',body=(
                '<body style="background:'+color+';color:white;font:58px sans-serif;">'+name.upper()+'</body>')))
            tab.goto('https://'+name+'.test/')
            tab.bring_to_front()
            win.evaluate("img=>setSource(img)",'data:image/png;base64,'+base64.b64encode(tab.screenshot()).decode())
            win.wait_for_timeout(180)
            assert len(frames)==n-1
            ask.click()
            expect(win.locator('.lia-float-answer-text')).to_contain_text("Página de teste "+str(n))
            assert frames[-1]['question']=='Em que página eu estou?' and frames[-1]['confirm_screen']
        assert frames[0]['frame']!=frames[1]['frame'] and len(calls)==before
        if os.getenv("LIA_TEST_SCREENSHOTS"):
            win.screenshot(path=str(Path(os.environ["LIA_TEST_SCREENSHOTS"])/"gestures-sites.png"))
        change.click()
        expect(info).to_contain_text("não foi autorizada")
        expect(ask).to_be_hidden()
        assert win.evaluate("testTracks.every(t=>t.readyState==='ended')")
        share.click()
        expect(info).to_contain_text("Tela inteira compartilhada")
        assert len(frames)==2
        with win.expect_event("close"):
            site.evaluate("documentPictureInPicture.window.document.querySelector('.lia-float-head button').click()")
        expect(site.locator(".lia-primary-accompany")).to_have_attribute("data-active","false")
    finally:
        for tab in pages:
            tab.close()
        site.close()
        page.bring_to_front()
    print("OK gesture launcher, Document PiP, tab to window, two local sites, cancellation and monitor scope")
