// Extension-only message channel. No window message listener, no credential export.
const api=globalThis.browser||globalThis.chrome;
api.runtime.onMessage.addListener((message,sender,sendResponse)=>{
 if(sender.id!==api.runtime.id||message?.type!=='LIA_PAGE_GUIDE')return false;
 if(location.origin!=='https://lia-ai.educamaisdigital.workers.dev'||!['/conversar','/assistente','/assistente.html'].includes(location.pathname))return false;
 if(message.confirm_page!==true||typeof message.page!=='string'||message.page.length>10000||typeof message.question!=='string'||message.question.length>2000)return false;
 (async()=>{
  try{
   const r=await fetch('/api/workspace/page/ask',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','x-lia-conversation':new URL(location.href).searchParams.get('chat')||''},body:JSON.stringify({page:message.page,question:message.question,confirm_page:true})});
   const d=await r.json();
   sendResponse(r.ok&&d.page_analyzed?{ok:true,response:d.response}:{ok:false,message:d.detail||'Entre na LIA e tente novamente.'});
  }catch{sendResponse({ok:false,message:'Não consegui comunicar com a LIA. Atualize a aba da conversa.'});}
 })();return true;
});
