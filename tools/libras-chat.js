
// A signed draft is a text-only turn in this conversation. It never consumes
// pending uploads, voice, screen capture, tool grants or an external AI choice.
document.addEventListener('lia-sign-submit',event=>{
 const detail=event.detail;
 if(!detail||typeof detail.receive!=='function'||typeof detail.text!=='string')return;
 const text=detail.text.trim();
 if(!text||text.length>500||state.busy||hasCredential(text)){
  detail.receive(Promise.reject(Error(state.busy?'Aguarde a resposta atual.':'Confira a mensagem antes de enviar.')));
  return;
 }
 detail.receive((async()=>{
  abortCurrent();
  const turn=state.activeTurn;
  const controller=new AbortController();
  state.controller=controller;state.busy=true;
  makeSentMessage(text);
  const answer=makeMessage('assistant','LIA está respondendo…');
  try{
   const response=await fetchOk('/api/chat',{method:'POST',signal:controller.signal,
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({provider:'lia',effort:'auto',libras:true,message:text})});
   const rows=(await response.text()).split('\n').filter(line=>line.trim()).map(line=>JSON.parse(line));
   if(turn!==state.activeTurn||controller.signal.aborted)throw Error('Resposta interrompida.');
   const error=rows.find(row=>row.type==='error');
   if(error)throw Error(error.message||'Não foi possível responder.');
   const result=rows.find(row=>row.type==='done')?.response;
   if(typeof result!=='string'||!result.trim())throw Error('Resposta incompleta. Tente novamente.');
   const reply=result.trim();
   state.history.push({role:'user',content:text},{role:'assistant',content:reply.slice(0,1400)});
   renderRichAnswer(answer,reply);publishTurn();
   return reply;
  }catch(error){
   answer.parentElement?.classList.add('error');
   updateMessage(answer,error.message||'A resposta não chegou.');
   throw error;
  }finally{
   if(turn===state.activeTurn){state.busy=false;state.controller=null;label('LIA pronta','idle');}
  }
 })());
});
