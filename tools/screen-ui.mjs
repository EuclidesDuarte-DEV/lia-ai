import {readFileSync,writeFileSync} from 'node:fs';
const app='public/static/js/app.js',page='public/assistente.html';
let js=readFileSync(app,'utf8'),html=readFileSync(page,'utf8');
function replace(before,after){if(!js.includes(before))throw Error('Screen integration hook: '+before);js=js.replace(before,after);}
js="import {createScreenShare,screenQuestion} from './lia-screen.mjs?v=2';\n"+js;
replace("lia-floating.mjs?v=avatar1","lia-floating.mjs?v=reading3");
replace("async function sendMessage(input,inlineVideoGrant=null) {","async function sendMessage(input,inlineVideoGrant=null) {\n  if(screenQuestion(input)&&!selectedImageId&&!selectedFileIds.length&&!pendingUploads){if(!screenShare.active()){readout('Ative o acompanhamento para a LIA ver sua tela.');return;}return askSharedScreen(String(input).trim());}");
replace("const floatingLia=setupFloatingLia({","const screenStatusNodes=[];\nlet screenStatus={active:false,pending:false,message:'A LIA analisa a tela somente quando você pergunta.'},screenRequest=null,screenCapturePending=false;\nconst screenShare=createScreenShare({notify:status=>{screenStatus=status;if(!status.active&&screenRequest)screenRequest.abort();syncScreenControls();}});\nconst screenControls={\n stop:()=>screenShare.stop(),\n active:()=>screenShare.active(),\n toggle:media=>void toggleCompanion(media),\n ask:text=>{if(!screenShare.active()){readout('Ative o acompanhamento primeiro.');return false;}if(state.busy||screenCapturePending){readout('Aguarde a resposta atual.');return false;}void askSharedScreen(text);return true;},\n bind:(button,status)=>{screenStatusNodes.push({button,status});syncScreenControls();}\n};\nasync function toggleCompanion(media){\n if(screenStatus.pending){screenShare.stop();return;}\n if(screenShare.active()){\n  if(floatingLia&&!floatingLia.isOpen()){await floatingLia.open();syncScreenControls();return;}\n  screenShare.stop();floatingLia?.close();syncScreenControls();return;\n }\n const setting=$('liaAutoFloat');\n if(setting){setting.checked=true;setting.dispatchEvent(new Event('change'));}\n // Capture must be requested in the trusted click before awaiting the chooser.\n const ok=await screenShare.start(media);\n if(ok&&floatingLia&&!floatingLia.isOpen()&&navigator.userActivation?.isActive)await floatingLia.open();\n syncScreenControls();\n}\nfunction syncScreenControls(){\n for(let i=screenStatusNodes.length-1;i>=0;i--){\n  const {button,status}=screenStatusNodes[i];\n  if(!button.isConnected&&button.ownerDocument!==document&&button.ownerDocument?.defaultView?.closed){screenStatusNodes.splice(i,1);continue;}\n  const open=typeof floatingLia!=='undefined'&&floatingLia?.isOpen();\n  button.textContent=screenStatus.pending?'Cancelar':screenStatus.active?(open||!floatingLia?'Encerrar acompanhamento':'Concluir acompanhamento'):'Ativar acompanhamento';\n  button.dataset.active=String(screenStatus.active);button.setAttribute('aria-pressed',String(screenStatus.active));\n  status.textContent=screenStatus.message+(screenStatus.active&&floatingLia&&!open?' · Clique para abrir a LIA flutuante.':'');\n }\n}\nconst floatingLia=setupFloatingLia({\n screenControls,answerSource:dom.chat,");
js+=String.raw`
async function askSharedScreen(question){
 if(state.busy||screenCapturePending){readout('Aguarde a resposta atual ou toque em Interromper.');return;}
 if(!screenShare.active()||!question)return;
 let frame;screenCapturePending=true;try{frame=await screenShare.freshFrame();}catch(error){readout(error.message);return;}finally{screenCapturePending=false;}
 if(!screenShare.active()||state.busy)return;
 abortCurrent();
 const turn=state.activeTurn,controller=new AbortController();screenRequest=controller;state.controller=controller;state.busy=true;
 dom.input.value='';syncInlineVideoNotice();
 makeMessage('user',question+' · Tela compartilhada');
 const answer=makeMessage('assistant','Analisando a tela autorizada…');
 label('LIA está analisando sua tela…','thinking');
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
if(!screenShare.supported()){companion.disabled=true;screenNotice.textContent='Compartilhamento indisponível neste navegador.';}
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
html=html.replace('focus50-avatar2','focus50-avatar2-reading3').replaceAll('28-focus2-avatar2','28-focus2-avatar2-reading3');
writeFileSync(app,js);writeFileSync(page,html);
