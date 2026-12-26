// No window message listener. An uninvoked copy of this resource has no
// conversation, history, microphone, external page data or enabled controls.
(async()=>{
 const api=globalThis.browser||globalThis.chrome;
 const get=q=>document.querySelector(q);
 const loading=get('#loading'),log=get('#log'),video=get('video');
 const key=location.hash.slice(1);
 try{
  if(top===window||!key)throw Error();
  const grant=await api.runtime.sendMessage({type:'LIA_FLOAT_ATTACH',key});
  if(!Number.isInteger(grant?.id)||typeof grant.thread!=='string')throw Error();
  const send=(type,id,question)=>api.tabs.sendMessage(grant.id,{type,id,question,thread:grant.thread});
  const field=get('textarea'),form=get('form'),read=get('#read'),stop=get('#stop');
  const speech=window.speechSynthesis;
  let request=null,answer='',speaking=false;
  const row=(text,mine=false)=>{
   const node=document.createElement('p');if(mine)node.className='mine';
   node.textContent=text;log.append(node);
   while(log.children.length>16)log.firstChild.remove();
   log.scrollTop=log.scrollHeight;return node;
  };
  const sync=()=>{
   get('form button').disabled=!!request||!field.value.trim();
   stop.disabled=!request&&!speaking;read.disabled=!answer||!speech||!!request||speaking;
  };
  function cancel(){
   if(request){void send('LIA_CANCEL',request).catch(()=>{});request=null;log.lastChild.textContent='Interrompido.';}
   if(speaking)speech?.cancel();speaking=false;sync();
  }
  loading.hidden=true;form.hidden=false;get('footer').hidden=false;
  video.src='https://lia-ai.educamaisdigital.workers.dev/static/videos/lia-parada.mp4';
  video.poster='https://lia-ai.educamaisdigital.workers.dev/static/img/lia-lovable-poster.jpg';
  video.hidden=false;void video.play().catch(()=>{});
  row('Conversa conectada. Só envio o que você digitar aqui.');
  field.oninput=sync;sync();
  form.onsubmit=async e=>{
   e.preventDefault();
   const question=field.value.trim();if(request||!question)return;
   cancel();row(question,true);field.value='';answer='';
   const output=row('Pensando…'),id=crypto.randomUUID();request=id;sync();
   try{
    const result=await send('LIA_CHAT',id,question);
    if(request!==id)return;
    if(!result?.ok||!result.response)throw Error();
    output.textContent=answer=result.response;
   }catch{if(request===id)output.textContent='Confira se a conversa original da LIA continua aberta.';}
   finally{if(request===id){request=null;log.scrollTop=log.scrollHeight;sync();}}
  };
  read.onclick=()=>{
   if(!answer||!speech)return;
   const voice=new SpeechSynthesisUtterance(answer);
   voice.lang='pt-BR';speaking=true;sync();voice.onerror=voice.onend=()=>{speaking=false;sync();};speech.speak(voice);
  };
  stop.onclick=cancel;
  window.addEventListener('pagehide',()=>{cancel();video.pause();log.replaceChildren();field.value='';},{once:true});
 }catch{loading.textContent='Abra a extensão e escolha “Fixar chat nesta aba”.';}
})();
