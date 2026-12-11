import {readFileSync,writeFileSync} from 'node:fs';
const app='public/static/js/app.js',page='public/assistente.html';
let js=readFileSync(app,'utf8'),html=readFileSync(page,'utf8');
function replace(before,after){if(!js.includes(before))throw Error('Screen integration hook: '+before);js=js.replace(before,after);}
js="import {createScreenShare,screenQuestion,screenshotFrame,mobileAvatarPiP} from './lia-screen.mjs?v=4';\n"+js;
replace("lia-floating.mjs?v=avatar1","lia-floating.mjs?v=reading3");
replace("async function sendMessage(input,inlineVideoGrant=null) {","async function sendMessage(input,inlineVideoGrant=null) {\n  if(mobileScreenshot&&!selectedImageId&&!selectedFileIds.length&&!pendingUploads&&String(input).trim()){return askSharedScreen(String(input).trim(),mobileScreenshot);}\n  if(screenQuestion(input)&&!selectedImageId&&!selectedFileIds.length&&!pendingUploads){if(!screenShare.active()){if(!screenShare.supported()){mobileScreenHint();return;}readout('Ative o acompanhamento para a LIA ver sua tela.');return;}return askSharedScreen(String(input).trim());}");
replace("const floatingLia=setupFloatingLia({","const screenStatusNodes=[];\nlet screenStatus={active:false,pending:false,message:'A LIA analisa a tela somente quando você pergunta.'},screenRequest=null,screenCapturePending=false;\nconst screenShare=createScreenShare({notify:status=>{screenStatus=status;if(!status.active&&screenRequest)screenRequest.abort();syncScreenControls();}});\nconst screenControls={\n stop:()=>screenShare.stop(),\n active:()=>screenShare.active(),\n toggle:media=>void toggleCompanion(media),\n ask:text=>{if(!screenShare.active()){readout('Ative o acompanhamento primeiro.');return false;}if(state.busy||screenCapturePending){readout('Aguarde a resposta atual.');return false;}void askSharedScreen(text);return true;},\n bind:(button,status)=>{screenStatusNodes.push({button,status});syncScreenControls();}\n};\nasync function toggleCompanion(media){\n if(screenStatus.pending){screenShare.stop();return;}\n if(screenShare.active()){\n  if(floatingLia&&!floatingLia.isOpen()){await floatingLia.open();syncScreenControls();return;}\n  screenShare.stop();floatingLia?.close();syncScreenControls();return;\n }\n const setting=$('liaAutoFloat');\n if(setting){setting.checked=true;setting.dispatchEvent(new Event('change'));}\n // Capture must be requested in the trusted click before awaiting the chooser.\n const ok=await screenShare.start(media);\n if(ok&&floatingLia&&!floatingLia.isOpen()&&navigator.userActivation?.isActive)await floatingLia.open();\n syncScreenControls();\n}\nfunction syncScreenControls(){\n for(let i=screenStatusNodes.length-1;i>=0;i--){\n  const {button,status}=screenStatusNodes[i];\n  if(!button.isConnected&&button.ownerDocument!==document&&button.ownerDocument?.defaultView?.closed){screenStatusNodes.splice(i,1);continue;}\n  const open=typeof floatingLia!=='undefined'&&floatingLia?.isOpen();\n  button.textContent=screenStatus.pending?'Cancelar':screenStatus.active?(open||!floatingLia?'Encerrar acompanhamento':'Concluir acompanhamento'):'Ativar acompanhamento';\n  button.dataset.active=String(screenStatus.active);button.setAttribute('aria-pressed',String(screenStatus.active));\n  status.textContent=screenStatus.message+(screenStatus.active&&floatingLia&&!open?' · Clique para abrir a LIA flutuante.':'');\n }\n}\nconst floatingLia=setupFloatingLia({\n screenControls,answerSource:dom.chat,");
js+=String.raw`
let mobileScreenshot=null,mobileSelection=0;
async function askSharedScreen(question,manualFrame=null){
 if(state.busy||screenCapturePending){readout('Aguarde a resposta atual ou toque em Interromper.');return;}
 if((!screenShare.active()&&!manualFrame)||!question)return;
 let frame=manualFrame;
 if(!frame){screenCapturePending=true;try{frame=await screenShare.freshFrame();}catch(error){readout(error.message);return;}finally{screenCapturePending=false;}}
 if((!manualFrame&&!screenShare.active())||state.busy)return;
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
  updateMessage(answer,data.response);state.history.push({role:'user',content:question},{role:'assistant',content:data.response});lastVoiceAnswer=data.response;$('replayVoiceButton').disabled=false;readout('Análise da tela concluída.');
  if($('cloudVoiceToggle').checked&&!controller.signal.aborted){
   const voice=new StreamingVoice(turn,controller,performance.now());let offset=0;
   while(offset<data.response.length){const at=nextSpeechBoundary(data.response,offset,true);if(at===null||at<=offset)break;voice.enqueue(data.response.slice(offset,at),{start:offset,end:at});offset=at;}
   voice.close();await voice.done;
  }
 }catch(error){if(!controller.signal.aborted&&turn===state.activeTurn)updateMessage(answer,'Não consegui analisar a tela: '+error.message);}
 finally{frame=null;if(screenRequest===controller)screenRequest=null;if(turn===state.activeTurn){state.busy=false;endSpeech();}}
}
const screenBar=document.createElement('div');screenBar.className='lia-screen-tools';
const companion=document.createElement('button');companion.type='button';companion.className='lia-companion-button';companion.onclick=()=>screenControls.toggle();
const screenNotice=document.createElement('p');screenNotice.setAttribute('role','status');
screenBar.append(companion,screenNotice);dom.composer.before(screenBar);screenControls.bind(companion,screenNotice);
if(!screenShare.supported()){
 companion.hidden=true;screenNotice.hidden=true;
}
const mobileTools=document.createElement('div');mobileTools.className='lia-mobile-screen';
const screenshotPicker=document.createElement('input');screenshotPicker.type='file';screenshotPicker.accept='image/png,image/jpeg,image/webp,image/heic,image/heif';screenshotPicker.hidden=true;
const screenshotButton=document.createElement('button');screenshotButton.type='button';screenshotButton.className='lia-companion-button';screenshotButton.textContent='Analisar print da tela';screenshotButton.onclick=()=>screenshotPicker.click();
const screenshotPreview=document.createElement('img');screenshotPreview.alt='Print escolhido para análise';screenshotPreview.hidden=true;
const screenshotRemove=document.createElement('button');screenshotRemove.type='button';screenshotRemove.textContent='Remover print';screenshotRemove.hidden=true;screenshotRemove.onclick=clearMobileScreenshot;
const screenshotStatus=document.createElement('p');screenshotStatus.setAttribute('role','status');
mobileTools.append(screenshotPicker,screenshotButton,screenshotPreview,screenshotRemove,screenshotStatus);screenBar.append(mobileTools);
mobileTools.hidden=screenShare.supported();
function mobileScreenHint(){mobileTools.hidden=false;screenshotStatus.textContent='Neste navegador, faça um print de outra aba, volte à LIA e selecione a imagem. Não é compartilhamento ao vivo.';}
function clearMobileScreenshot(){++mobileSelection;mobileScreenshot=null;screenshotPreview.removeAttribute('src');screenshotPreview.hidden=true;screenshotRemove.hidden=true;screenshotButton.textContent='Analisar print da tela';screenshotStatus.textContent='';}
screenshotPicker.onchange=async()=>{
 const file=screenshotPicker.files?.[0];screenshotPicker.value='';if(!file)return;
 if(selectedImageId||selectedFileIds.length||pendingUploads){screenshotStatus.textContent='Remova os outros anexos antes de analisar um print.';return;}
 clearMobileScreenshot();const token=mobileSelection;screenshotStatus.textContent='Preparando print no dispositivo…';
 try{const frame=await screenshotFrame(file);if(token!==mobileSelection)return;mobileScreenshot=frame;screenshotPreview.src=frame;screenshotPreview.hidden=false;screenshotRemove.hidden=false;screenshotButton.textContent='Trocar print';screenshotStatus.textContent='A imagem será enviada à LIA somente quando você enviar a pergunta. Evite dados privados.';dom.input.focus();}
 catch(error){if(token===mobileSelection)screenshotStatus.textContent=error.message;}
};
if(!screenShare.supported())mobileScreenHint();
// Native companions can deliver one local frame after the user explicitly requests it.
// There is no native capture API exposed to arbitrary web content.
window.addEventListener('lia-native-screenshot',event=>{
 const frame=event.detail;
 if(typeof frame!=='string'||frame.length>380000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(frame))return;
 if(selectedImageId||selectedFileIds.length||pendingUploads){screenshotStatus.textContent='Remova os anexos antes de analisar a captura.';return;}
 clearMobileScreenshot();mobileTools.hidden=false;mobileScreenshot=frame;screenshotPreview.src=frame;screenshotPreview.hidden=false;screenshotRemove.hidden=false;screenshotButton.textContent='Trocar print';
 screenshotStatus.textContent='Captura selecionada no aplicativo. Envie sua pergunta para analisar.';
});
if(!screenShare.supported()&&!floatingLia){
 const avatarVideo=document.createElement('video');avatarVideo.src='/static/videos/lia-parada.mp4';avatarVideo.muted=true;avatarVideo.loop=true;avatarVideo.playsInline=true;avatarVideo.preload='metadata';avatarVideo.className='lia-mobile-pip-preview';avatarVideo.setAttribute('aria-label','Prévia do avatar em repouso');
 const mini=mobileAvatarPiP(avatarVideo),miniButton=document.createElement('button');miniButton.type='button';miniButton.textContent='Mini-janela do avatar';miniButton.hidden=true;
 const miniStatus=document.createElement('p');miniStatus.hidden=true;miniStatus.textContent='Apenas vídeo do avatar em repouso. Não captura outras abas; voz em segundo plano depende do navegador.';
 function refreshMini(){miniButton.hidden=!mini.supported();miniStatus.hidden=!mini.supported();avatarVideo.hidden=!mini.supported();}
 miniButton.onclick=()=>{void mini.toggle().then(active=>{miniButton.textContent=active?'Fechar mini-janela':'Mini-janela do avatar';}).catch(error=>{miniStatus.hidden=false;miniStatus.textContent=error.message;});};
 avatarVideo.addEventListener('loadedmetadata',refreshMini);mobileTools.append(avatarVideo,miniButton,miniStatus);refreshMini();
}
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
html=html.replace('focus50-avatar2','focus50-avatar2-mobile5').replaceAll('28-focus2-avatar2','28-focus2-avatar2-mobile5');
writeFileSync(app,js);writeFileSync(page,html);
