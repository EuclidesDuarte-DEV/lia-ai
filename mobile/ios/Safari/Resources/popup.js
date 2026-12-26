const api=globalThis.browser||globalThis.chrome;
const $=id=>document.getElementById(id),ORIGIN='https://lia-ai.educamaisdigital.workers.dev';
const tabs=new Map();
const recognition=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
let inspected=false,busy=false,preview=null,request=null,dictation=null,expires,revision=0;
function status(text){$('status').textContent=text;}
function sync(){
 const canSend=!!$('question').value.trim()&&tabs.has($('conversation').value);
 $('ask').disabled=busy||!canSend||(inspected&&!preview?.frame&&!$('page').value.trim());
 $('ask').textContent=inspected?'Autorizar e enviar':'Enviar';
 for(const name of ['pin','conversation','read','capture','mic','question','clear'])$(name).disabled=busy;
 $('stop').disabled=!busy&&!dictation&&!globalThis.speechSynthesis?.speaking;
 $('listen').disabled=busy||!$('answer').textContent||!globalThis.speechSynthesis;
}
function discard(){
 clearTimeout(expires);inspected=false;preview=null;
 $('image').removeAttribute('src');$('preview').hidden=true;$('page').value='';sync();
}
function selectPreview(tab,item){
 preview={id:tab.id,url:tab.url,at:Date.now(),...item};inspected=true;
 $('preview').hidden=false;$('image').hidden=!item.frame;$('page').hidden=!!item.frame;
 if(item.frame)$('image').src=item.frame;
 else $('page').value=item.text;
 expires=setTimeout(()=>{discard();status('A prévia expirou. Confira a aba de novo.');},45000);
 status('Somente a prévia autorizada será enviada.');sync();
}
async function currentTab(){
 const [tab]=await api.tabs.query({active:true,currentWindow:true});
 if(!tab?.id||!/^https?:\/\//.test(tab.url||''))throw Error('Autorize uma página comum pelo ícone da extensão.');
 return tab;
}
async function relay(message){
 const tab=tabs.get($('conversation').value);
 if(!tab)throw Error('Abra a conversa da LIA no mesmo navegador.');
 const response=await api.tabs.sendMessage(tab.id,{...message,thread:tab.thread});
 if(!response?.ok)throw Error(response?.message||'Atualize a aba da LIA.');
 return response;
}
async function loadHistory(){
 const id=++revision;
 discard();$('history').replaceChildren();$('answer').textContent='';
 if(!tabs.has($('conversation').value)){status('Selecione a conversa que deseja continuar.');return;}
 try{
  const {turns}=await relay({type:'LIA_HISTORY',id:crypto.randomUUID()});
  if(id!==revision)return;
  for(const turn of turns){
   const row=document.createElement('p');row.textContent='Você · '+turn.user+'\nLIA · '+turn.assistant;
   $('history').append(row);
  }
  $('history').scrollTop=$('history').scrollHeight;
  status('Conversa conectada. A tela está desligada.');
 }catch{status('Atualize a aba da LIA e reabra a extensão.');}
 sync();
}
async function connect(){
 const open=await api.tabs.query({url:ORIGIN+'/*',currentWindow:true});
 let index=0;
 for(const tab of open){
  if(!tab.url)continue;
  const address=new URL(tab.url);
  if(address.origin!==ORIGIN||!['/conversar','/assistente','/assistente.html'].includes(address.pathname))continue;
  const thread=address.searchParams.get('chat')||'';
  if(tabs.has(thread))continue;
  const title=thread?'Conversa '+(++index)+' · '+thread.slice(0,6):'Conversa principal';
  tabs.set(thread,{id:tab.id,thread});
  $('conversation').add(new Option(title,thread));
 }
 if(!tabs.size){status('Abra a LIA em outra aba deste navegador.');return;}
 if(tabs.size>1){
  const option=new Option('Escolha a conversa','choose',true,true);
  $('conversation').add(option,0);$('conversation').value='choose';
 }
 await loadHistory();
}
$('conversation').onchange=loadHistory;
$('page').oninput=$('question').oninput=sync;
$('clear').onclick=()=>{discard();status('Prévia descartada.');};
$('capture').hidden=typeof api.tabs.captureVisibleTab!=='function';
$('capture').onclick=async()=>{
 if(busy)return;
 discard();busy=true;sync();
 try{
  const tab=await currentTab();
  const [result]=await api.scripting.executeScript({target:{tabId:tab.id},func:()=>{
   const fields='input[type=password],input[autocomplete^="cc-"],input[autocomplete="one-time-code"]';
   return !document.hidden&&![...document.querySelectorAll(fields)].some(field=>{
    const r=field.getBoundingClientRect();return r.width&&r.height&&r.bottom>0&&r.top<innerHeight;
   });
  }});
  if(!result?.result)throw Error('Captura indisponível ou campo protegido visível.');
  const src=await api.tabs.captureVisibleTab(tab.windowId,{format:'jpeg',quality:85});
  const check=await currentTab();
  if(check.id!==tab.id||check.url!==tab.url)throw Error('A aba mudou. Capture novamente.');
  const image=new Image();image.src=src;await image.decode();
  const canvas=document.createElement('canvas');let scale=Math.min(1,1440/Math.max(image.width,image.height));
  for(let i=0;i<4;i++){
   canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
   canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
   const frame=canvas.toDataURL('image/jpeg',.78);
   if(frame.length<=380000){selectPreview(tab,{frame});return;}
   scale*=.72;
  }
  throw Error('A imagem da aba é grande demais.');
 }catch(error){status(error.message);}
 finally{busy=false;sync();}
};
async function readPage(){
 discard();$('answer').textContent='';busy=true;sync();
 try{
  const tab=await currentTab();
  if(!tab?.id)throw Error('Nenhuma aba disponível.');
  const results=await api.scripting.executeScript({target:{tabId:tab.id},func:()=>{
   if(!['http:','https:'].includes(location.protocol))return {error:'Página protegida pelo navegador.'};
   const selection=window.getSelection();
   const selected=selection?.anchorNode?.parentElement?.closest('input,textarea,select,[contenteditable]')?'':selection?.toString()?.trim();
   if(selected)return {text:selected.slice(0,10000)};
   // Read visible text nodes, never form values, editable fields, scripts or hidden nodes.
   const root=document.body;if(!root)return {error:'A página ainda não carregou.'};
   const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let text='',node;
   while((node=walk.nextNode())&&text.length<10000){
    const parent=node.parentElement;if(!parent||parent.closest('script,style,noscript,input,textarea,select,[contenteditable],[hidden],[aria-hidden="true"]'))continue;
    const style=getComputedStyle(parent),rect=parent.getBoundingClientRect();
    if(style.display==='none'||style.visibility!=='visible'||rect.width<=0||rect.height<=0||rect.bottom<0||rect.top>innerHeight)continue;
    const part=node.textContent.trim();if(part)text+=(text?'\n':'')+part;
   }
   return {text:text.slice(0,10000)};
  }});
  const result=results?.[0]?.result;if(result?.error)throw Error(result.error);
  if(!result?.text)throw Error('Nenhum texto acessível. Selecione um trecho da página.');
  selectPreview(tab,result);status('Revise e remova dados privados antes de enviar.');
 }catch(e){status('Não consegui ler esta aba. Autorize a extensão no navegador. '+(e.message||''));}
 finally{busy=false;sync();}
}
$('read').onclick=readPage;
async function submitPreview(question){
 if(!inspected||busy||!preview)return;
 const tab=await currentTab();
 if(!preview||tab.id!==preview.id||tab.url!==preview.url||Date.now()-preview.at>=45000){
  discard();throw Error('A aba mudou ou a prévia expirou. Confira de novo.');
 }
 return preview.frame?{type:'LIA_SNAPSHOT',question,frame:preview.frame,confirm_screen:true}:
  {type:'LIA_PAGE_GUIDE',question,page:$('page').value.trim(),confirm_page:true};
}
$('ask').onclick=async()=>{
 if(busy||$('ask').disabled)return;
 const question=$('question').value.trim();
 const id=crypto.randomUUID();
 try{
  const data=inspected?await submitPreview(question):{type:'LIA_CHAT',question};
  if(!data||busy)return;
  ++revision;request=id;busy=true;discard();sync();status('Consultando a LIA…');
  const answer=await relay({...data,id});
  if(request!==id)return;
  $('answer').textContent=answer.response;$('question').value='';
  status(data.type==='LIA_CHAT'?'Resposta recebida.':'Resposta sobre a prévia enviada.');
 }catch(error){status(error.message);}
 finally{if(request===id){request=null;busy=false;sync();}}
};
$('listen').onclick=()=>{
 const speech=new SpeechSynthesisUtterance($('answer').textContent);
 speech.lang='pt-BR';speech.onstart=speech.onend=sync;
 speech.onerror=()=>{status('Voz indisponível neste navegador.');sync();};
 speechSynthesis.cancel();speechSynthesis.speak(speech);
};
$('mic').hidden=!recognition;
$('mic').onclick=()=>{
 if(dictation){dictation.stop();return;}
 const mic=new recognition();dictation=mic;mic.lang='pt-BR';
 mic.onresult=event=>{if(dictation===mic){$('question').value=event.results[0][0].transcript;sync();}};
 mic.onerror=()=>status('Use o ditado do teclado ou autorize o microfone.');
 mic.onend=()=>{dictation=null;$('mic').textContent='Ditar';sync();};
 try{mic.start();$('mic').textContent='Parar ditado';}catch{dictation=null;status('O navegador bloqueou o microfone. Use o ditado do teclado.');}
 sync();
};
function stop(){
 if(request)void relay({type:'LIA_CANCEL',id:request}).catch(()=>{});
 request=null;busy=false;dictation?.abort();dictation=null;
 globalThis.speechSynthesis?.cancel();discard();
}
$('stop').onclick=stop;
$('close').onclick=()=>{stop();window.close();};
window.addEventListener('pagehide',stop);
$('open').onclick=()=>api.tabs.create({url:ORIGIN+'/conversar'});
sync();void connect().catch(()=>status('Abra a aba da LIA e autorize a extensão.'));
