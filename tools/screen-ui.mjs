import {readFileSync,writeFileSync} from 'node:fs';
const app='public/static/js/app.js',page='public/assistente.html';
let js=readFileSync(app,'utf8'),html=readFileSync(page,'utf8');
function replace(before,after){if(!js.includes(before))throw Error('Screen integration hook: '+before);js=js.replace(before,after);}
js="import {installVision} from './lia-live.mjs?v=24';\nimport {outsideTab} from './lia-away.mjs?v=23';\nimport {installCompanion,watchMicrophone} from './lia-companion.mjs?v=66';\nimport {universalCapabilities,universalSummary} from './lia-universal.mjs?v=21';\nimport {createPiPConversation} from './lia-pip-conversation.mjs?v=21';\nimport {screenWatch} from './lia-screen-watch.mjs?v=22';\nimport {createScreenShare,screenQuestion,declinesScreen,screenshotFrame,mobileAvatarPiP,mobileCompanionPhase,companionMediaControls} from './lia-screen.mjs?v=67';\nimport {latestAnswer,renderAnswer} from './lia-floating-answer.mjs?v=1';\n"+js;
replace("lia-floating.mjs?v=avatar1","lia-floating.mjs?v=69");
replace("async function sendMessage(input,inlineVideoGrant=null) {",`async function sendMessage(input,inlineVideoGrant=null) {
  if(!selectedImageId&&!selectedFileIds.length&&!pendingUploads&&String(input).trim()){
   if(mobileScreenshot)return askSharedScreen(String(input).trim(),mobileScreenshot);
   if(screenQuestion(input,{sharing:screenShare.active()})){
    if(screenShare.active())return askSharedScreen(String(input).trim());
    if(!floatingLia&&!dock?.active())mobileScreenHint();
    return screenFeedback(floatingLia
     ?'Para ver a página, ative o acompanhamento e escolha a aba ou janela. Para acompanhar trocas de aplicativo, escolha Tela inteira.'
     :'Sem captura ativa. Em Opções, compartilhe a tela ou escolha um print da página.');
   }
  }`);
replace("const floatingLia=setupFloatingLia({","const screenStatusNodes=[];\nlet screenStatus={active:false,pending:false,message:'A LIA analisa a tela somente quando você pergunta.'},screenRequest=null,screenCapturePending=false,updateWatch=()=>{},mobileSyncMode=()=>{},dock=null,away=null,stopMobile=()=>{};\nconst screenShare=createScreenShare({notify:status=>{screenStatus=status;updateWatch(status);if((!status.active||status.paused)&&screenRequest)screenRequest.abort();syncScreenControls();mobileSyncMode();dock?.sync();}});\nconst screenControls={\n status:()=>screenStatus,\n character:node=>avatar.mirror(node),\n guide:media=>dock?.guideFromWindow(media),\n guiding:()=>dock?.guiding(),\n stop:()=>screenShare.stop(),\n active:()=>screenShare.active(),\n toggle:media=>void toggleCompanion(media),\n ask:text=>{if(!screenShare.active()){readout('Ative o acompanhamento primeiro.');return false;}if(state.busy||screenCapturePending){readout('Aguarde a resposta atual.');return false;}void askSharedScreen(text);return true;},\n bind:(button,status)=>{screenStatusNodes.push({button,status});syncScreenControls();}\n};\nasync function toggleCompanion(media){\n if(screenStatus.pending){screenShare.stop();return;}\n if(screenShare.active()){\n  if(floatingLia&&!floatingLia.isOpen()){await floatingLia.open();syncScreenControls();return;}\n  screenShare.stop();floatingLia?.close();syncScreenControls();return;\n }\n const setting=$('liaAutoFloat');\n if(setting){setting.checked=true;setting.dispatchEvent(new Event('change'));}\n // Capture must be requested in the trusted click before awaiting the chooser.\n const ok=await screenShare.start(media);\n if(ok&&floatingLia&&!floatingLia.isOpen()&&navigator.userActivation?.isActive)await floatingLia.open();\n syncScreenControls();\n}\nfunction syncScreenControls(){\n for(let i=screenStatusNodes.length-1;i>=0;i--){\n  const {button,status}=screenStatusNodes[i];\n  if(!button.isConnected&&button.ownerDocument!==document&&button.ownerDocument?.defaultView?.closed){screenStatusNodes.splice(i,1);continue;}\n  const open=typeof floatingLia!=='undefined'&&floatingLia?.isOpen();\n  button.textContent=screenStatus.pending?'Cancelar':screenStatus.active?(open||!floatingLia?'Encerrar acompanhamento':'Concluir acompanhamento'):'Ativar acompanhamento';\n  button.dataset.active=String(screenStatus.active);button.setAttribute('aria-pressed',String(screenStatus.active));\n  status.textContent=screenStatus.message+(screenStatus.active&&floatingLia&&!open?' · Clique para abrir a LIA flutuante.':'');\n }\n floatingLia?.refresh();\n}\nconst floatingLia=setupFloatingLia({\n screenControls,answerSource:dom.chat,");
// Recognition runs inside the original gesture. Watch permission changes in
// parallel because some engines omit onerror when the mic is already denied.
replace("state.voiceWanted = true;", `state.voiceWanted = true;
  voiceWatch?.();
  voiceWatch=watchMicrophone(navigator.permissions,()=>{
    disableMicrophone();
    readout('Microfone bloqueado. Autorize o acesso no navegador ou use o teclado.');
  });`);
replace("dom.micLabel.textContent = 'Desligar microfone';", "dom.micLabel.textContent = 'Cancelar conexão do microfone';");
replace("Escutando em português brasileiro. Pausas são respeitadas conforme o ajuste.", "Conectando o microfone. Autorize o acesso se o navegador solicitar.");
replace("try { recognition.start(); }", `clearTimeout(voiceStartTimer);
  voiceStartTimer=setTimeout(()=>{
    if(state.recognition!==recognition||state.recognitionRunning)return;
    disableMicrophone();
    readout('O microfone não respondeu. Toque em Falar para tentar novamente.');
  },15000);
  try { recognition.start(); }`);
replace("state.recognitionRunning = true; if (!state.busy", "state.recognitionRunning = true; if(!state.busy)readout('Escutando em português brasileiro.'); if (!state.busy");
// A stale recognition callback must never restart a closed microphone.
replace("async function finishPhrase() {","let voiceEpoch=0, voiceFailures=0, voiceWatch=null, voiceStartTimer=null;\nasync function finishPhrase() {\n  const epoch=voiceEpoch;");
replace("  void sendMessage(finalText);","  if(state.voiceWanted&&epoch===voiceEpoch)void sendMessage(finalText);");
replace("function disableMicrophone() {","function disableMicrophone() {\n  ++voiceEpoch;voiceFailures=0;clearTimeout(voiceStartTimer);voiceWatch?.();voiceWatch=null;");
replace("if (!state.voiceWanted || state.recognitionRunning) return;", "if (!state.voiceWanted || state.recognitionRunning || state.recognition) return;");
replace("recognition.onstart = () => { state.recognitionRunning", "recognition.onstart = () => { if(state.recognition!==recognition||!state.voiceWanted){recognition.abort();return;}clearTimeout(voiceStartTimer);dom.micLabel.textContent='Desligar microfone';state.recognitionRunning");
replace("recognition.onresult = e => {", "recognition.onresult = e => {\n    if(state.recognition!==recognition||!state.voiceWanted)return;voiceFailures=0;");
replace("recognition.onerror = e => {", `recognition.onerror = e => {
    if(state.recognition!==recognition||!state.voiceWanted)return;
    if(e.error==='audio-capture'||e.error==='network'||e.error==='aborted'){
      if(++voiceFailures>2){disableMicrophone();readout('Microfone interrompido. Toque em Falar para reconectar ou use o teclado.');return;}
      readout('Reconectando o microfone…');return;
    }`);
replace("if (state.recognition === recognition) state.recognition = null;", "if(state.recognition!==recognition)return;clearTimeout(voiceStartTimer);state.recognition = null;if(state.voiceWanted)dom.micLabel.textContent='Cancelar conexão do microfone';");
replace("setTimeout(() => ensureRecognition(), 450)", "setTimeout(() => ensureRecognition(), voiceFailures ? 700*voiceFailures : 450)");
replace("readout('Não foi possível iniciar o reconhecimento: ' + err.message); state.recognition = null;", "disableMicrophone();readout('Não foi possível iniciar o reconhecimento. Toque em Falar para tentar de novo.');");
replace("cloudHistoryLoaded=true;if(!lastVisualId", "cloudHistoryLoaded=true;knownTurn=d.turns?.at(-1)?.id||0;if(!lastVisualId");
replace("    updateMessage(answer, complete);\n    enqueueSpeakable(true);", "    updateMessage(answer, complete);publishTurn();\n    enqueueSpeakable(true);");
replace("function endSpeech() {", "function endSpeech() {\n  if(historySyncQueued)void receiveTurns();");
js+=String.raw`
let mobileScreenshot=null,mobileSelection=0;
let historySyncBusy=false, historySyncQueued=false, knownTurn=0;
const activeThread=new URL(location.href).searchParams.get('chat')||'';
let conversationUpdates=null;
try{conversationUpdates=new BroadcastChannel('lia-turns:'+activeThread);}catch{}
function publishTurn(){conversationUpdates?.postMessage('changed');}
async function receiveTurns(){
 if(state.busy||historySyncBusy||document.hidden||!cloudHistoryLoaded){historySyncQueued=true;return;}
 historySyncBusy=true;historySyncQueued=false;
 try{
  const data=await (await fetchOk('/api/history')).json();
  if(state.busy){historySyncQueued=true;return;}
  const turns=(data.turns||[]).filter(t=>t.id>knownTurn);
  // Fetch only this account's history. The channel never carries messages or images.
  const mine=state.history.slice(-60);
  let cursor=0;
  for(const turn of turns){
   knownTurn=turn.id;
   const found=mine.findIndex((item,i)=>i>=cursor&&item.role==='user'&&item.content===turn.user&&mine[i+1]?.role==='assistant'&&turn.assistant.startsWith(mine[i+1].content));
   if(found>=0){cursor=found+2;continue;}
   makeMessage('user',turn.user);makeMessage('assistant',turn.assistant);
   state.history.push({role:'user',content:turn.user.slice(0,1500)},{role:'assistant',content:turn.assistant.slice(0,1500)});
   lastVoiceAnswer=turn.assistant;$('replayVoiceButton').disabled=false;
  }
 }catch{readout('Não consegui atualizar esta conversa. Tente abrir a janela de novo.');}
 finally{historySyncBusy=false;if(historySyncQueued&&!state.busy&&!document.hidden)void receiveTurns();}
}
if(conversationUpdates)conversationUpdates.onmessage=event=>{if(event.data==='changed')void receiveTurns();};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(historySyncQueued||dock?.active()))void receiveTurns();});
window.addEventListener('pagehide',event=>{if(!event.persisted)conversationUpdates?.close();});

// The companion prioritizes the last reply over the status line. Display
// capture failures in the same place without saving them as model turns.
function screenFeedback(message){
 readout(message);
 makeMessage('assistant',message);
}
async function askSharedScreen(question,manualFrame=null,allowed=()=>true){
 if(declinesScreen(question))return screenFeedback('Nenhuma imagem enviada. Para conversar só por texto, retire o print ou encerre Voz + tela.');
 if(state.busy||screenCapturePending){readout('Aguarde a resposta atual ou toque em Interromper.');return;}
 if((!screenShare.active()&&!manualFrame)||!question)return;
 let frame=manualFrame;
 if(!frame){
  screenCapturePending=true;
  const thread=location.search;
  try{frame=await screenShare.freshFrame();}
  catch(error){
   if(thread===location.search)screenFeedback(error.message);
   return;
  }finally{screenCapturePending=false;}
  if(thread!==location.search)return;
 }
 if((!manualFrame&&!screenShare.active())||state.busy||!allowed())return;
 if(manualFrame)clearMobileScreenshot();
 abortCurrent();
 const turn=state.activeTurn,controller=new AbortController();screenRequest=controller;state.controller=controller;state.busy=true;
 dom.input.value='';syncInlineVideoNotice();
 makeMessage('user',question+(manualFrame?' · Print enviado':' · Tela compartilhada'));
 const answer=makeMessage('assistant','Analisando a tela autorizada…');
 label(manualFrame?'LIA está analisando seu print…':'LIA está analisando sua tela…','thinking');
 try{
  const res=await fetchOk('/api/workspace/screen/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,frame,confirm_screen:true}),signal:controller.signal});frame=null;
  const data=await res.json();if(controller.signal.aborted||turn!==state.activeTurn)return;
  if(!data.screen_analyzed||!data.response)throw Error('Não recebi uma análise visual.');
  updateMessage(answer,data.response);publishTurn();state.history.push({role:'user',content:question},{role:'assistant',content:data.response});lastVoiceAnswer=data.response;$('replayVoiceButton').disabled=false;readout('Análise da tela concluída.');
  if($('cloudVoiceToggle').checked&&!controller.signal.aborted){
   const voice=new StreamingVoice(turn,controller,performance.now());let offset=0;
   while(offset<data.response.length){const at=nextSpeechBoundary(data.response,offset,true);if(at===null||at<=offset)break;voice.enqueue(data.response.slice(offset,at),{start:offset,end:at});offset=at;}
   voice.close();await voice.done;
  }
 }catch(error){
  if(turn===state.activeTurn)updateMessage(answer,controller.signal.aborted?'Análise interrompida. Verifique o compartilhamento e pergunte novamente.':'Não consegui analisar a tela: '+error.message);
 }
 finally{frame=null;if(screenRequest===controller)screenRequest=null;if(turn===state.activeTurn){state.busy=false;endSpeech();}}
}
let shortcutOptions;
const screenBar=document.createElement('div');screenBar.className='lia-screen-tools';
const universalInfo=document.createElement('details'),universalTitle=document.createElement('summary'),universalStatus=document.createElement('p');
universalInfo.className='lia-device-options';universalTitle.textContent='Opções';
 universalTitle.setAttribute('aria-label','Opções de acompanhamento');
 const technicalHeading=document.createElement('strong');technicalHeading.textContent='Acompanhamento da LIA';
 const privacyHelp=document.createElement('p');privacyHelp.textContent='A captura exige sua autorização. A análise contínua de mudanças exige uma autorização separada.';
 const technicalDetails=document.createElement('details'),technicalTitle=document.createElement('summary');
 technicalTitle.textContent='Compatibilidade neste dispositivo';universalStatus.setAttribute('role','status');
 technicalDetails.append(technicalTitle,universalStatus);universalInfo.append(universalTitle,technicalHeading,privacyHelp,technicalDetails);
 screenBar.append(universalInfo);
const refreshUniversal=()=>{universalStatus.textContent=universalSummary(universalCapabilities()).join(' ');};refreshUniversal();universalInfo.addEventListener('toggle',()=>{if(universalInfo.open)refreshUniversal();});technicalDetails.addEventListener('toggle',()=>{if(technicalDetails.open)refreshUniversal();});
const companion=document.createElement('button');companion.type='button';companion.className='lia-companion-button';companion.onclick=async()=>{
 if(!floatingLia||screenShare.active()||screenStatus.pending)return screenControls.toggle();
 if(floatingLia.isOpen()){floatingLia.close();return;}
 if(!await floatingLia.open())dock.show();
};
const screenNotice=document.createElement('p');screenNotice.setAttribute('role','status');
screenBar.append(companion,screenNotice);dom.composer.after(screenBar);screenControls.bind(companion,screenNotice);
if(!floatingLia){
 companion.hidden=true;screenNotice.hidden=true;
}
const mobileTools=document.createElement('div');mobileTools.className='lia-mobile-screen';
const screenshotPicker=document.createElement('input');screenshotPicker.type='file';screenshotPicker.accept='image/png,image/jpeg,image/webp,image/heic,image/heif';screenshotPicker.hidden=true;
const screenshotButton=document.createElement('button');screenshotButton.type='button';screenshotButton.className='lia-companion-button';screenshotButton.textContent='Analisar print da tela';screenshotButton.onclick=()=>screenshotPicker.click();
const screenshotPreview=document.createElement('img');screenshotPreview.alt='Print escolhido para análise';screenshotPreview.hidden=true;
const screenshotRemove=document.createElement('button');screenshotRemove.type='button';screenshotRemove.textContent='Remover print';screenshotRemove.hidden=true;screenshotRemove.onclick=clearMobileScreenshot;
const screenshotStatus=document.createElement('p');screenshotStatus.setAttribute('role','status');
mobileTools.append(screenshotPicker,screenshotButton,screenshotPreview,screenshotRemove,screenshotStatus);screenBar.append(mobileTools);
updateWatch=screenWatch(screenBar,screenShare,fetchOk);
mobileTools.hidden=screenShare.supported();
function mobileScreenHint(){mobileTools.hidden=false;screenshotStatus.textContent=screenShare.supported()?'Ative o compartilhamento ou selecione um print de outra aba.':'Selecione um print de outra aba. Não é compartilhamento ao vivo.';if(!floatingLia&&document.body.dataset.avatar!=='open')$('liaAvatarToggle')?.click();}
function clearMobileScreenshot(){++mobileSelection;mobileScreenshot=null;screenshotPreview.removeAttribute('src');screenshotPreview.hidden=true;screenshotRemove.hidden=true;screenshotButton.textContent='Analisar print da tela';screenshotStatus.textContent='';}
screenshotPicker.onchange=async()=>{
 const file=screenshotPicker.files?.[0];screenshotPicker.value='';if(!file)return;
 if(selectedImageId||selectedFileIds.length||pendingUploads){screenshotStatus.textContent='Remova os outros anexos antes de analisar um print.';return;}
 clearMobileScreenshot();const token=mobileSelection;screenshotStatus.textContent='Preparando print no dispositivo…';
 try{const frame=await screenshotFrame(file);if(token!==mobileSelection)return;mobileScreenshot=frame;screenshotPreview.src=frame;screenshotPreview.hidden=false;screenshotRemove.hidden=false;screenshotButton.textContent='Trocar print';screenshotStatus.textContent='A imagem será enviada à LIA somente quando você enviar a pergunta. Evite dados privados.';if(!dock?.active())($('liaMobileQuestion')||dom.input).focus();}
 catch(error){if(token===mobileSelection)screenshotStatus.textContent=error.message;}
};
if(!screenShare.supported())screenshotStatus.textContent='Selecione um print quando quiser ajuda com outra aba. Não é compartilhamento ao vivo.';
// Native companions can deliver one local frame after the user explicitly requests it.
// There is no native capture API exposed to arbitrary web content.
window.addEventListener('lia-native-screenshot',event=>{
 const frame=event.detail;
 if(typeof frame!=='string'||frame.length>380000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(frame))return;
 if(selectedImageId||selectedFileIds.length||pendingUploads){screenshotStatus.textContent='Remova os anexos antes de analisar a captura.';return;}
 clearMobileScreenshot();mobileTools.hidden=false;mobileScreenshot=frame;screenshotPreview.src=frame;screenshotPreview.hidden=false;screenshotRemove.hidden=false;screenshotButton.textContent='Trocar print';
 screenshotStatus.textContent='Captura selecionada no aplicativo. Envie sua pergunta para analisar.';
});
// An interactive in-page panel is needed whenever Document PiP is missing,
// independently of whether native screen capture is available.
if(!floatingLia){
 const panel=$('liaAvatarPanel'),portrait=$('portrait'),launcher=document.createElement('button');
 launcher.type='button';launcher.className='lia-companion-button';launcher.textContent='Ativar acompanhamento';
 launcher.setAttribute('aria-controls','liaDock');launcher.setAttribute('aria-expanded',String(document.body.dataset.avatar==='open'));
 let stopComposedMode=async()=>{},composed=null,composedPiP=null,mediaControl=null,mini=null,miniVideo=null,starting=false,panelToggle=null,panelStatus=null,basicButton=null,stopButton=null,finishPending=false;
 const modeStatus=document.createElement('p');modeStatus.className='lia-mobile-mode-status';modeStatus.setAttribute('role','status');
 const openPanel=()=>{if(document.body.dataset.avatar!=='open')$('liaAvatarToggle')?.click();};
 function syncMode(){
  const live=screenShare.active(),cap=screenShare.availability();
  const phase=mobileCompanionPhase({starting,live,pipSupported:!!mini?.supported(),pipActive:!!mini?.active()});
  launcher.setAttribute('aria-expanded',String(!!dock?.visible()));
  launcher.textContent=dock?.active()?'Retomar conversa':'Ativar acompanhamento';
  launcher.disabled=starting||finishPending;launcher.dataset.active=String(live);launcher.setAttribute('aria-pressed',String(live));
  modeStatus.textContent=starting?'Autorize a captura no seletor do sistema.':live?screenStatus.message:screenStatus.code?screenStatus.message:'';
  modeStatus.hidden=!modeStatus.textContent&&!mini?.active()&&!composedPiP?.active();
  if(!live&&mini?.active())modeStatus.textContent+=' Avatar flutuante: somente vídeo. Não concede visão de tela.';
  if(!live&&composedPiP?.active())modeStatus.textContent+=' Avatar com respostas: texto somente para leitura. Não concede visão de tela.';
  if(!live&&['TAB_ONLY','WINDOW_ONLY'].includes(screenStatus.code))modeStatus.textContent+=' Selecione Tela inteira no seletor do sistema; se não aparecer, a captura completa não está disponível neste navegador.';

  if(live&&mini?.active())modeStatus.textContent+=' Avatar flutuante ativo. A voz fora da aba depende do navegador e do sistema.';
  if(panelToggle){panelToggle.textContent=phase==='authorizing'?'Autorizando…':phase==='finish'?'Abrir vídeo PiP':live?'Parar compartilhamento':cap.ok?'Compartilhar tela inteira':'Captura indisponível neste navegador';panelToggle.disabled=starting||finishPending||(!cap.ok&&!live);panelToggle.setAttribute('aria-pressed',String(live));panelStatus.textContent=modeStatus.textContent;}
  if(stopButton)stopButton.hidden=!live;
  if(basicButton)basicButton.hidden=!cap.ok||live||starting;
 }
 mobileSyncMode=syncMode;
 async function stopMobileCapture(){screenShare.stop();disableMicrophone();abortCurrent();mediaControl?.stop();clearMobileScreenshot();if(composed?.active())await stopComposedMode();await away?.stop();syncMode();}
 async function requestMobileCapture(simple=true,explicit=false){
  if(starting||finishPending)return;
  if(!explicit){
   if(composed?.active())void stopComposedMode();
   if(mini?.active()||away?.phase()==='opening')void away.stop();
   dock.show();syncMode();return;
  }
  if(composedPiP?.active()){await stopMobileCapture();return;}
  if(screenShare.active()){
   if(mini?.supported()&&!mini.active()){
    finishPending=true;syncMode();
    try{away?.unblock();await mini.start();}catch(error){readout(error.message||'O navegador não abriu o avatar flutuante.');}
    finally{finishPending=false;syncMode();}
    return;
   }
   await stopMobileCapture();return;
  }
  // Invoke the permission picker before any panel click or asynchronous work.
  if(!screenShare.supported()){
   if(mini?.active()){if(dock.active())dock.close();else await stopMobileCapture();return;}
   dock.show();
   syncMode();return;
  }
  starting=true;
  try{const capturePromise=screenShare.start(navigator.mediaDevices,{wholeDisplay:true,simple});dock.show();syncMode();const granted=await capturePromise;if(!granted){tools.open=true;readout(screenStatus.message);}else{tools.open=false;}}
  finally{starting=false;syncMode();}
 }
 stopMobile=stopMobileCapture;
 launcher.onclick=()=>requestMobileCapture(true);
 screenBar.prepend(launcher,modeStatus);
 panel.classList.add('lia-mobile-companion');
 const make=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text)node.textContent=text;return node;};
 const response=make('section','lia-mobile-response');response.setAttribute('aria-label','Resposta da LIA');
 const heading=make('div','lia-mobile-response-head');const headingText=make('strong','','Resposta da LIA');
 const expand=make('button','','Expandir');expand.type='button';expand.setAttribute('aria-pressed','false');
 expand.onclick=()=>{const expanded=panel.dataset.expanded!=='true';panel.dataset.expanded=String(expanded);expand.setAttribute('aria-pressed',String(expanded));expand.textContent=expanded?'Mostrar avatar':'Expandir';};
 heading.append(headingText,expand);
 const answerText=make('div','lia-mobile-answer');answerText.tabIndex=0;response.append(heading,answerText);
 const form=make('form','lia-mobile-question-form'),question=make('textarea','','');question.id='liaMobileQuestion';question.rows=1;question.maxLength=6000;question.placeholder='Fale ou digite…';question.setAttribute('aria-label','Pergunta para a LIA');
 const send=make('button','','Enviar');send.type='submit';form.append(question,send);
 const talk=make('button','','Falar');talk.type='button';talk.setAttribute('aria-label','Ativar ou desativar microfone da LIA');talk.setAttribute('aria-pressed','false');talk.onclick=()=>{void unlockAudio();toggleMicrophone();};form.append(talk);
 form.onsubmit=event=>{event.preventDefault();const text=question.value.trim();if(!text||state.busy||pendingUploads||screenCapturePending)return;
  question.value='';void sendMessage(text);
 };
 const tools=make('details','lia-mobile-options'),summary=make('summary','','Acompanhar outras abas');tools.append(summary,mobileTools);
 const note=make('p','lia-mobile-limit',screenShare.supported()?'Autorize a tela. A LIA analisa a captura quando você pergunta; voz em segundo plano depende do navegador.':'Se o seletor do sistema não oferecer Tela inteira, o site não pode criar essa permissão. Use um navegador compatível, o aplicativo nativo quando disponível ou envie um print.');
 tools.append(note);
 const nativeLink=make('a','','Abrir aplicativo LIA instalado');
 const nativeAddress=()=>{const thread=new URL(location.href).searchParams.get('chat');return 'liaai://acompanhar'+(thread&&/^[a-f0-9-]{36}$/.test(thread)?'?chat='+encodeURIComponent(thread):'');};
 nativeLink.href=nativeAddress();nativeLink.addEventListener('click',()=>{nativeLink.href=nativeAddress();});
 const nativeHelp=make('p','lia-mobile-limit','No iPhone, instale o aplicativo nativo e use Ativar chat fora da LIA para digitar ou ditar pela Central de Notificações. Para visão da tela, autorize Siri e Atalhos e ReplayKit e diga “Perguntar sobre a tela com LIA AI”. No Android, use os controles nativos de conversa e captura. A mesma conta deve ter acesso à conversa.');
 const nativeActions=make('div','lia-mobile-native-actions');nativeActions.append(nativeLink,nativeHelp);
 const shortcuts=make('details','lia-mobile-options'),shortcutSummary=make('summary','','Conversar fora do navegador sem instalar a LIA');
 const shortcutInfo=make('p','lia-mobile-limit','Entre na sua conta. A chave vale por até 24 horas nesta conversa, substitui a anterior e permite fazer perguntas e enviar prints. Ela é privada. Nunca a coloque em um link nem compartilhe o atalho.');
 const shortcutCreate=make('button','','Gerar chave para Atalhos'),shortcutRevoke=make('button','','Revogar chave');
 shortcutCreate.type=shortcutRevoke.type='button';
 const shortcutToken=make('input');shortcutToken.type='password';shortcutToken.readOnly=true;shortcutToken.hidden=true;shortcutToken.setAttribute('aria-label','Chave temporária para Atalhos');
 const shortcutCopy=make('button','','Copiar chave');shortcutCopy.type='button';shortcutCopy.hidden=true;
 const shortcutStatus=make('p','lia-mobile-mode-status');shortcutStatus.setAttribute('role','status');
 const shortcutGuide=make('div','lia-shortcut-guide');
 const shortcutAddress=location.origin+'/api/companion/ask';
 const addressCopy=make('button','','Copiar endereço da LIA');
 addressCopy.type='button';
 addressCopy.onclick=async()=>{try{await navigator.clipboard.writeText(shortcutAddress);shortcutStatus.textContent='Endereço copiado.';}catch{shortcutStatus.textContent=shortcutAddress;}};
 shortcutGuide.append(
  make('p','','1. Crie um atalho no iPhone com “Pedir Entrada” do tipo Texto. O teclado aparece quando você executar o atalho.'),
  make('p','','2. Em “Obter Conteúdo de URL”, use POST para '+shortcutAddress+'. No cabeçalho Authorization, coloque Bearer, um espaço e a chave. No corpo JSON, adicione question do tipo Texto e selecione a entrada fornecida.'),
  addressCopy,
  make('p','','3. Use “Obter Valor do Dicionário” com a chave response e depois “Mostrar Resultado” ou “Falar Texto”.'),
  make('p','','4. Na Central de Controle, toque em +, Adicionar um Controle e Atalho. Selecione o atalho criado. A pergunta vai para esta conversa quando você confirmar o texto.')
 );
 const shortcutsLink=make('a','','Abrir Atalhos do iPhone');shortcutsLink.href='shortcuts://';
 const clearShortcut=()=>{shortcutToken.type='password';shortcutToken.value='';shortcutToken.hidden=shortcutCopy.hidden=true;};
 let shortcutBusy=false;
 shortcutCreate.onclick=async()=>{if(shortcutBusy)return;shortcutBusy=true;clearShortcut();shortcutStatus.textContent='Gerando autorização…';try{const res=await fetchOk('/api/companion/link',{method:'POST',headers:{'content-type':'application/json','x-lia-conversation':new URL(location.href).searchParams.get('chat')||''},body:'{}'});const data=await res.json();if(!/^[a-f0-9]{64}$/.test(data.token))throw Error('Chave não recebida');shortcutToken.value=data.token;shortcutToken.hidden=shortcutCopy.hidden=false;shortcutStatus.textContent='Autorização criada. Copie a chave somente para seu Atalho.';}catch(error){shortcutStatus.textContent=error.message;}finally{shortcutBusy=false;}};
 shortcutCopy.onclick=async()=>{try{await navigator.clipboard.writeText(shortcutToken.value);shortcutStatus.textContent='Chave copiada. Cole somente no seu Atalho.';}catch{shortcutToken.select();shortcutStatus.textContent='Copie manualmente a chave.';}};
 shortcutRevoke.onclick=async()=>{if(shortcutBusy)return;shortcutBusy=true;try{await fetchOk('/api/companion/link',{method:'DELETE'});clearShortcut();shortcutStatus.textContent='Autorização revogada.';}catch(error){shortcutStatus.textContent=error.message;}finally{shortcutBusy=false;}};
 window.addEventListener('pagehide',clearShortcut);
 shortcuts.append(shortcutSummary,shortcutInfo,shortcutCreate,shortcutToken,shortcutCopy,shortcutRevoke,shortcutStatus,shortcutGuide,shortcutsLink);
 nativeActions.prepend(shortcuts);shortcutOptions=shortcuts;
 const permissionRow=make('div','lia-mobile-permission-row');panelToggle=make('button','','Compartilhar tela inteira');panelToggle.type='button';panelToggle.onclick=()=>requestMobileCapture(true,true);
 basicButton=make('button','','Tentar preferência de tela inteira');basicButton.type='button';basicButton.onclick=()=>requestMobileCapture(false,true);tools.append(basicButton);
 panelStatus=make('p','lia-mobile-mode-status');panelStatus.setAttribute('role','status');stopButton=make('button','lia-mobile-stop','Parar tela');stopButton.type='button';stopButton.hidden=true;stopButton.onclick=()=>void stopMobileCapture();permissionRow.append(panelToggle,stopButton,panelStatus);
 if(!floatingLia){
  const avatarVideo=make('video','lia-mobile-pip-preview');miniVideo=avatarVideo;avatarVideo.src='/static/videos/lia-parada.mp4';avatarVideo.poster='/static/img/lia-lovable-poster.jpg';avatarVideo.muted=true;avatarVideo.loop=true;avatarVideo.playsInline=true;avatarVideo.preload='metadata';avatarVideo.setAttribute('playsinline','');avatarVideo.setAttribute('muted','');
  avatarVideo.setAttribute('aria-label','Vídeo flutuante opcional, sem visão da tela');
  mini=mobileAvatarPiP(avatarVideo);const miniButton=make('button','','Abrir avatar flutuante');miniButton.type='button';
  const miniStatus=make('p','lia-mobile-limit','O vídeo acompanha o estado do avatar enquanto o navegador mantém a página ativa.');
  const pipTools=make('div','lia-mobile-pip-tools');pipTools.append(miniButton,miniStatus);tools.append(pipTools);
  const mediaOpt=make('input');mediaOpt.type='checkbox';
  const mediaLabel=make('label');mediaLabel.append(mediaOpt,document.createTextNode(' Experimentar comandos de voz pela janela flutuante'));
  const mediaHint=make('p','lia-mobile-limit','Opcional: quando o sistema disponibilizar, Avançar ou Microfone alterna a voz; Voltar repete a última resposta. Autorize o microfone na página primeiro. O navegador pode suspender a conversa fora da aba.');
  const mediaStatus=make('p','lia-mobile-mode-status');mediaStatus.setAttribute('role','status');
  mediaControl=companionMediaControls({isActive:()=>mini.active()||!!composedPiP?.active(),onVoice:()=>{void unlockAudio();toggleMicrophone();},onReplay:()=>{if(lastVoiceAnswer)$('replayVoiceButton')?.click();},onStatus:text=>{mediaStatus.textContent=text;}});
  const showMediaResult=actions=>{mediaStatus.textContent=!mediaOpt.checked?'Controles experimentais desativados.':!mini.active()?'Abra o avatar flutuante para testar.':actions.length?'Comandos registrados; teste se o sistema os entrega.':'O navegador não aceitou os controles.';};
  mediaOpt.onchange=()=>showMediaResult(mediaControl.setEnabled(mediaOpt.checked));
  pipTools.append(mediaLabel,mediaHint,mediaStatus);
  window.addEventListener('pagehide',()=>mediaControl.stop(),{once:true});
  const composedVideo=make('video','lia-mobile-pip-preview');composedVideo.muted=true;composedVideo.playsInline=true;composedVideo.hidden=true;
  composedVideo.setAttribute('aria-label','Avatar com resposta em vídeo experimental');
  portrait.append(composedVideo);
  const composedButton=make('button','','Preparar avatar com respostas');composedButton.type='button';
  const composedStatus=make('p','lia-mobile-limit','Experimental: mostra respostas em texto dentro do vídeo. Não adiciona teclado. Se falhar, use o avatar original.');
  let externalAnswer='',externalThread='',externalTurn=0,externalTimer=null,externalBusy=false,externalEpoch=0;
  const threadNow=()=>new URL(location.href).searchParams.get('chat')||'';
  const localAnswer=()=>latestAnswer(dom.chat)?.text||'';
  let baseline='';
  composed=createPiPConversation({source:avatarVideo,target:composedVideo,read:()=>{
   const local=localAnswer(),current=threadNow();
   if(local!==baseline){baseline=local;externalAnswer='';}
   if(current!==externalThread){externalAnswer='';externalTurn=0;externalThread=current;}
   return {status:state.busy?'Pensando':state.recognitionRunning?'Ouvindo':'Conversa',text:externalAnswer||local||'Use a voz ou os Atalhos para conversar.'};
  },onError:()=>{composedStatus.textContent='Composição interrompida. Use o avatar original.';void stopComposed();}});
  composedPiP=mobileAvatarPiP(composedVideo);
  async function pollExternal(){
   if(externalBusy||!composed?.active()||!composedPiP?.active())return;
   externalBusy=true;const thread=threadNow(),epoch=externalEpoch;
   try{
    const res=await fetchOk('/api/history',{headers:{'x-lia-conversation':thread}}),data=await res.json();
    if(epoch!==externalEpoch||!composed?.active()||!composedPiP?.active()||thread!==threadNow())return;
    const latest=data.turns?.at(-1);
    if(latest&&Number(latest.id)>externalTurn&&typeof latest.assistant==='string'){externalTurn=Number(latest.id);externalAnswer=latest.assistant;}
   }catch{}finally{externalBusy=false;}
  }
  async function stopComposed(){
   ++externalEpoch;clearInterval(externalTimer);externalTimer=null;externalAnswer='';externalTurn=0;
   try{await composedPiP.stop();}catch{}composed.stop();composedVideo.hidden=true;
   composedButton.textContent='Preparar avatar com respostas';
   mediaControl.refresh();disableMicrophone();syncMode();
  }
  stopComposedMode=stopComposed;
  composedButton.onclick=()=>{
   if(composedPiP.active()){void stopComposed();return;}
   if(!composed.active()){
    if(mini.active()){composedStatus.textContent='Feche o avatar original antes de preparar o novo.';return;}
    try{composedVideo.hidden=false;baseline=localAnswer();externalThread=threadNow();composed.prepare();composedButton.textContent='Abrir avatar com respostas';composedStatus.textContent='Toque novamente para abrir a janela experimental.';}catch(error){void stopComposed();composedStatus.textContent=error.message;}
    return;
   }
   if(!composedPiP.supported()){composedStatus.textContent='O sistema não aceita este vídeo em PiP. Use o avatar original.';void stopComposed();return;}
   void composedPiP.start().then(()=>{composedStatus.textContent='Solicitação de janela enviada. Verifique se o texto aparece.';}).catch(error=>{composedStatus.textContent=error.message;void stopComposed();});
  };
  for(const event of ['webkitpresentationmodechanged','enterpictureinpicture','leavepictureinpicture'])composedVideo.addEventListener(event,()=>{
   if(composedPiP.active()){composedButton.textContent='Fechar avatar com respostas';syncMode();mediaControl.refresh();if(!externalTimer){void pollExternal();externalTimer=setInterval(()=>void pollExternal(),8000);}}
   else if(externalTimer)void stopComposed();
  });
  pipTools.append(composedButton,composedStatus);
  window.addEventListener('pagehide',()=>{clearInterval(externalTimer);composed.stop();},{once:true});
  // Keep a real inline video outside the closed disclosure, ready for native PiP.
  // Its small preview is shown only in the companion while PiP is unavailable/inactive.
  portrait.append(avatarVideo);avatarVideo.classList.add('lia-mobile-pip-source');
  function refreshMini(){const supported=mini.supported();pipTools.hidden=false;miniButton.hidden=!supported;avatarVideo.hidden=false;avatarVideo.controls=!supported;composedButton.hidden=!supported||!composed.supported();if(!supported)miniStatus.textContent='Este navegador não oferece abertura programática. Se houver um botão PiP nos controles do vídeo, use-o; caso contrário, converse no painel desta página.';refreshUniversal();syncMode();}
  function mirrorMini(){
   // Never replace an MP4 source under a system PiP presentation.
   // Some mobile browsers dismiss the window if its track is replaced.
   if(mini.active()||(!composed?.active()&&away?.phase()!=='manual'))return;
   const source=portrait.dataset.avatarSrc;
   if(!source||!/^\/static\/videos\/lia-[a-z0-9-]+\.mp4$/.test(source)||avatarVideo.getAttribute('src')===source)return;
   avatarVideo.src=source;void avatarVideo.play().catch(()=>{miniStatus.textContent='O sistema pausou o vídeo flutuante.';});
  }
  const miniObserver=new MutationObserver(mirrorMini);
  miniObserver.observe(portrait,{attributes:true,attributeFilter:['data-avatar-src']});
  window.addEventListener('pagehide',()=>miniObserver.disconnect(),{once:true});
  function syncMini(){const active=mini.active();if(!active&&mediaOpt.checked){mediaOpt.checked=false;mediaControl.stop();disableMicrophone();}showMediaResult(mediaControl.refresh());mirrorMini();miniButton.textContent=active?'Fechar vídeo flutuante':'Abrir avatar flutuante';avatarVideo.dataset.pip=String(active);syncMode();}
  away=outsideTab({video:avatarVideo,pip:mini,
   changed:()=>{syncMode();dock?.sync();},
   onExit:()=>{disableMicrophone();mediaControl?.stop();mediaOpt.checked=false;}
  });
  miniButton.onclick=()=>{away.unblock();if(composed?.active()){composedStatus.textContent='Feche o modo experimental antes de abrir o original.';return;}void mini.toggle().then(syncMini).catch(error=>{miniStatus.textContent=error.message;});};
  for(const event of ['webkitpresentationmodechanged','enterpictureinpicture','leavepictureinpicture'])avatarVideo.addEventListener(event,syncMini);
  avatarVideo.addEventListener('loadedmetadata',()=>{refreshMini();dock?.sync();});refreshMini();
 }
 panel.append(response,tools,form);panel.insertBefore(permissionRow,tools);tools.append(nativeActions);mobileTools.hidden=false;tools.open=false;syncMode();
 let source=null,last='';
 const sync=()=>{
  launcher.setAttribute('aria-expanded',String(!!dock?.visible()));
  const current=latestAnswer(dom.chat),text=current?.text||'Olá! Converse comigo ou envie um print para receber orientação.';
  if(text!==last||source!==current?.source){const top=answerText.scrollTop,keep=source===current?.source;renderAnswer(document,answerText,text);answerText.scrollTop=keep?top:0;source=current?.source;last=text;}
  panel.dataset.reading=String(!!current?.text);send.disabled=state.busy||pendingUploads>0||screenCapturePending;talk.textContent=state.voiceWanted?'Parar voz':'Falar';talk.setAttribute('aria-pressed',String(!!state.voiceWanted));nativeActions.hidden=screenShare.active();
 };
 const mobileObserver=new MutationObserver(sync);mobileObserver.observe(dom.chat,{childList:true,subtree:true,characterData:true});mobileObserver.observe(document.body,{attributes:true,attributeFilter:['data-avatar']});mobileObserver.observe($('sendButton'),{attributes:true,attributeFilter:['disabled']});if(dom.micLabel)mobileObserver.observe(dom.micLabel,{childList:true,subtree:true,characterData:true,attributes:true});sync();
 // Open the explicit screen tools when a visual question needs a screenshot.
 const openTools=()=>{openPanel();tools.open=true;};
 screenshotButton.addEventListener('click',openTools);
 window.addEventListener('lia-native-screenshot',openTools);
 const hintObserver=new MutationObserver(()=>{if(/^(Selecione um print de outra aba|Ative o compartilhamento)/.test(screenshotStatus.textContent))tools.open=true;});
 hintObserver.observe(screenshotStatus,{childList:true,characterData:true,subtree:true});
 window.addEventListener('pagehide',()=>{mobileObserver.disconnect();hintObserver.disconnect();void mini?.stop().catch(()=>{});},{once:true});
}
let beforeVisionVoice='',visionVoice='',visionTurn;
const visionDialog=installVision({
 bar:screenBar,screen:screenShare,screenshotFrame,fetchOk,
 play:answer=>{
  if(lastVoiceAnswer!==visionVoice)beforeVisionVoice=lastVoiceAnswer;
  lastVoiceAnswer=visionVoice=answer;
  $('replayVoiceButton').disabled=false;$('replayVoiceButton').click();visionTurn=state.activeTurn;
 },
 halt:()=>{
  if(visionTurn===state.activeTurn)abortCurrent();
  if(lastVoiceAnswer===visionVoice){lastVoiceAnswer=beforeVisionVoice;$('replayVoiceButton').disabled=!lastVoiceAnswer;}
  beforeVisionVoice=visionVoice='';
 }
});
dock=installCompanion({
 avatar,floating:floatingLia,shortcutOptions,openVision:visionDialog.open,
 onChange:()=>mobileSyncMode(),
 stopVoice:disableMicrophone,
 askFrame:(question,allowed)=>askSharedScreen(question,null,allowed),
 dom,state,screen:screenShare,status:()=>screenStatus,away,
 onStop:()=>{
  visionDialog.close();
  if(!floatingLia){void stopMobile();return;}
  clearMobileScreenshot();screenShare.stop();disableMicrophone();abortCurrent();floatingLia.close();
 },
 openOptions:()=>{
  if(document.body.dataset.avatar!=='open')$('liaAvatarToggle')?.click();
  const options=$('liaAvatarPanel')?.querySelector('.lia-mobile-options');
  if(options)options.open=true;
 },
 pick:{input:screenshotPicker,preview:screenshotPreview},clearPrint:clearMobileScreenshot,
 blocked:text=>{
  if(pendingUploads||selectedImageId||selectedFileIds.length||failedAttachmentFiles.length)return 'Conclua ou remova os anexos na conversa principal.';
  if(screenCapturePending)return 'Aguarde a captura atual.';
  if(!mobileScreenshot&&!screenShare.active()&&screenQuestion(text,{sharing:false}))return 'Sem captura ativa. Use Opções para compartilhar a tela ou escolher um print.';
  return '';
 },
 onSubmit:text=>{
  if($('cloudVoiceToggle').checked){void unlockAudio();void prepareKokoro().catch(()=>{});}
  return sendMessage(text);
 }
});
if(floatingLia){
 const compact=document.createElement('button');compact.type='button';compact.textContent='Chat compacto';
 compact.className='lia-companion-button';compact.onclick=()=>dock.show();technicalDetails.before(compact);
}
// Keep actual controls, live state and stop actions visible; collapse only optional diagnostics.
screenBar.classList.add('lia-premium-accompany');
screenBar.setAttribute('aria-label','Acompanhamento da LIA');
const visionTrigger=Array.from(screenBar.children).find(node=>node.tagName==='BUTTON'&&node.textContent==='Visão da LIA');
visionTrigger?.classList.add('lia-vision-action');
const stopOrStart=Array.from(screenBar.children).find(node=>node.tagName==='BUTTON'&&node.classList.contains('lia-companion-button')&&!node.hidden&&node!==visionTrigger);
stopOrStart?.classList.add('lia-primary-accompany');
const idleStatus=(node)=>/^(A LIA analisa a tela somente quando você pergunta\.|Chat nesta página\. Use um print para pedir ajuda com outra tela\.|Tela não compartilhada\. Toque para autorizar\.|O avatar pode sair da aba em vídeo\. O chat fica aqui\. Sem captura de tela\.)$/.test(node.textContent.trim());
const refreshAccompany=()=>{
 for(const node of screenBar.querySelectorAll(':scope > p')){const value=String(idleStatus(node)&&!screenShare.active());if(node.dataset.idle!==value)node.dataset.idle=value;}
};
const accompanyObserver=new MutationObserver(refreshAccompany);
accompanyObserver.observe(screenBar,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-active','hidden','aria-pressed']});
refreshAccompany();
window.addEventListener('pagehide',()=>accompanyObserver.disconnect(),{once:true});
window.addEventListener('pagehide',()=>clearMobileScreenshot(),{once:true});
for(const id of ['liaFloatingButton','liaFloatingNotice'])if($(id))$(id).hidden=true;
$('liaAutoFloat')?.closest('label')?.setAttribute('hidden','');
function cleanTechnicalReadout(){
 const node=dom.readout;
 if(node&&/Modelo\s+.*(?:primeiro texto|primeira voz)|@cf\/.*(?:primeiro texto|primeira voz)/i.test(node.textContent||''))node.textContent='LIA pronta para conversar.';
}
if(dom.readout&&typeof MutationObserver==='function')new MutationObserver(cleanTechnicalReadout).observe(dom.readout,{childList:true,subtree:true,characterData:true});
cleanTechnicalReadout();
window.addEventListener('pagehide',()=>screenShare.stop(),{once:true});
`;
html=html.replace('focus50-avatar2','focus50-avatar2-mobile25d-creative56').replaceAll('28-focus2-avatar2','28-focus2-avatar2-mobile25d');
html=html.replace('</head>','<link rel="stylesheet" href="/static/css/lia-companion.css?v=66"><link rel="stylesheet" href="/static/css/lia-live.css?v=24"><link rel="manifest" href="/lia.webmanifest"><link rel="apple-touch-icon" href="/static/lia-home-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="LIA AI"></head>');
writeFileSync(app,js);writeFileSync(page,html);
