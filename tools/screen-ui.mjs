import {readFileSync,writeFileSync} from 'node:fs';
const app='public/static/js/app.js',page='public/assistente.html';
let js=readFileSync(app,'utf8'),html=readFileSync(page,'utf8');
function replace(before,after){if(!js.includes(before))throw Error('Screen integration hook: '+before);js=js.replace(before,after);}
js="import {createScreenShare,screenQuestion} from './lia-screen.mjs?v=1';\n"+js;
replace("lia-floating.mjs?v=avatar1","lia-floating.mjs?v=screen1");
replace("async function sendMessage(input,inlineVideoGrant=null) {","async function sendMessage(input,inlineVideoGrant=null) {\n  if(screenQuestion(input)&&!selectedImageId&&!selectedFileIds.length&&!pendingUploads){if(!screenShare.active()){readout('Clique em Compartilhar aba primeiro. A LIA só vê a tela quando você autoriza.');return;}return askSharedScreen(String(input).trim());}");
replace("const floatingLia=setupFloatingLia({","const screenStatusNodes=[];\nlet screenStatus={active:false,pending:false,message:'Tela não compartilhada.'},screenRequest=null;\nconst screenShare=createScreenShare({notify:status=>{screenStatus=status;if(!status.active&&screenRequest)screenRequest.abort();syncScreenControls();}});\nconst screenControls={stop:()=>screenShare.stop(),toggle:media=>screenShare.active()||screenStatus.pending?screenShare.stop():void screenShare.start(media),ask:text=>{if(!screenShare.active()){readout('Compartilhe uma aba antes de pedir análise.');return false;}void askSharedScreen(text);return true;},bind:(button,status)=>{screenStatusNodes.push({button,status});syncScreenControls();}};\nfunction syncScreenControls(){for(let i=screenStatusNodes.length-1;i>=0;i--){const {button,status}=screenStatusNodes[i];if(!button.isConnected&&button.ownerDocument!==document&&button.ownerDocument?.defaultView?.closed){screenStatusNodes.splice(i,1);continue;}button.textContent=screenStatus.active?'Parar compartilhamento':screenStatus.pending?'Cancelar':'Compartilhar aba';button.dataset.active=String(screenStatus.active);button.setAttribute('aria-pressed',String(screenStatus.active));status.textContent=screenStatus.message;}}\nconst floatingLia=setupFloatingLia({\n screenControls,");
js+=String.raw`
async function askSharedScreen(question){
 if(state.busy){readout('Aguarde a resposta atual ou toque em Interromper.');return;}
 if(!screenShare.active()||!question)return;
 let frame;try{frame=screenShare.frame();}catch(error){readout(error.message);return;}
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
  updateMessage(answer,data.response);state.history.push({role:'user',content:question},{role:'assistant',content:data.response});lastVoiceAnswer=data.response;$('replayVoiceButton').disabled=false;readout(data.response.slice(0,1200));
  if($('cloudVoiceToggle').checked&&!controller.signal.aborted){
   const voice=new StreamingVoice(turn,controller,performance.now());let offset=0;
   while(offset<data.response.length){const at=nextSpeechBoundary(data.response,offset,true);if(at===null||at<=offset)break;voice.enqueue(data.response.slice(offset,at),{start:offset,end:at});offset=at;}
   voice.close();await voice.done;
  }
 }catch(error){if(!controller.signal.aborted&&turn===state.activeTurn)updateMessage(answer,'Não consegui analisar a tela: '+error.message);}
 finally{frame=null;if(screenRequest===controller)screenRequest=null;if(turn===state.activeTurn){state.busy=false;endSpeech();}}
}
const screenBar=document.createElement('div');screenBar.className='lia-screen-tools';
const companion=document.createElement('button');companion.type='button';companion.textContent='Ativar acompanhamento (PiP)';companion.onclick=()=>{const setting=$('liaAutoFloat');if(setting){setting.checked=true;setting.dispatchEvent(new Event('change'));}void floatingLia?.open();};
const share=document.createElement('button');share.type='button';share.onclick=()=>screenControls.toggle();const screenNotice=document.createElement('p');screenNotice.setAttribute('role','status');
screenBar.append(companion,share,screenNotice);dom.composer.before(screenBar);screenControls.bind(share,screenNotice);
if(!screenShare.supported()){share.disabled=true;screenNotice.textContent='Compartilhamento indisponível neste navegador.';}
if(!floatingLia){companion.disabled=true;companion.title='Use Chrome ou Edge compatível no computador.';}
window.addEventListener('pagehide',()=>screenShare.stop(),{once:true});
`;
html=html.replace('focus50-avatar2','focus50-avatar2-screen1').replaceAll('28-focus2-avatar2','28-focus2-avatar2-screen1');
writeFileSync(app,js);writeFileSync(page,html);
