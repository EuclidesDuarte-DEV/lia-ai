// Extension messages are bound to the selected first-party tab. Never export credentials.
const api=globalThis.browser||globalThis.chrome;
const activeThread=()=>new URL(location.href).searchParams.get('chat')||'';
const pending=new Map();
api.runtime.onMessage.addListener((message,sender,sendResponse)=>{
 if(sender.id!==api.runtime.id || !message || message.thread!==activeThread())return false;
 if(location.origin!=='https://lia-ai.educamaisdigital.workers.dev'||!['/conversar','/assistente','/assistente.html'].includes(location.pathname))return false;
 if(message.type==='LIA_CANCEL'){
  pending.get(message.id)?.abort();
  sendResponse({ok:true});return false;
 }
 if(!['LIA_CHAT','LIA_PAGE_GUIDE','LIA_SNAPSHOT','LIA_HISTORY'].includes(message.type))return false;
 const reading=message.type==='LIA_HISTORY';
 if(!reading&&(typeof message.question!=='string'||!message.question.trim()||message.question.length>2000))return false;
 const headers={'Content-Type':'application/json','x-lia-conversation':activeThread()};
 const controller=new AbortController();
 let route='/api/chat',payload={message:message.question};
 if(message.type==='LIA_PAGE_GUIDE'){
  if(!message.confirm_page||typeof message.page!=='string'||message.page.length>10000)return false;
  route='/api/workspace/page/ask';payload={question:message.question,page:message.page,confirm_page:true};
 }else if(message.type==='LIA_SNAPSHOT'){
  if(message.confirm_screen!==true||typeof message.frame!=='string'||message.frame.length>380000)return false;
  route='/api/workspace/screen/ask';payload={question:message.question,frame:message.frame,confirm_screen:true};
 }
 pending.set(message.id,controller);
 (async()=>{
  try{
   const request=reading?{}:{method:'POST',body:JSON.stringify(payload)};
   const response=await fetch(reading?'/api/history':route,{...request,headers,signal:controller.signal,credentials:'same-origin',cache:'no-store'});
   if(!response.ok)throw Error((await response.json()).detail||'Abra a LIA e confira sua conta.');
   if(reading){
    const data=await response.json();
    sendResponse({ok:true,turns:(data.turns||[]).slice(-6)});return;
   }
   let answer;
   if(message.type==='LIA_CHAT'){
    for(const line of (await response.text()).trim().split('\n')){
     if(!line.trim())continue;
     const event=JSON.parse(line);
     if(event.type==='error')throw Error(event.message);
     if(event.type==='done')answer=event.response;
    }
   }else{
    const result=await response.json();
    if(result.screen_analyzed||result.page_analyzed)answer=result.response;
   }
   if(!answer)throw Error('A LIA não conseguiu concluir a resposta.');
   if(message.type!=='LIA_PAGE_GUIDE' && typeof BroadcastChannel==='function'){
    const channel=new BroadcastChannel('lia-turns:'+activeThread());
    channel.postMessage('changed');channel.close();
   }
   sendResponse({ok:true,response:answer});
  }catch(error){sendResponse({ok:false,message:controller.signal.aborted?'Pedido interrompido.':error.message});}
  finally{pending.delete(message.id);}
 })();
 return true;
});
