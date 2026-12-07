// Adapt Workers AI SSE to the assistant's existing NDJSON protocol.
export function chatBudget(query,files=[]){
 const simple=/^(?:oi|olá|ola|bom dia|boa tarde|boa noite|tudo bem|obrigad[oa])[!?.\s]*$/i.test(query.trim());
 return !files.length&&simple?120:!files.length&&query.length<100?400:1400;
}
export function streamChat({run,model,save,signal,started=Date.now()}){
 const encoder=new TextEncoder();let reader,cancelled=false;
 const stream=new ReadableStream({
  async start(out){
   let full='',first=null,finished=false;
   const send=x=>{if(!cancelled)out.enqueue(encoder.encode(JSON.stringify(x)+'\n'));};
   let timer;
   const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('AI_TIMEOUT')),45000);});
   const bounded=p=>Promise.race([p,deadline]);
   const delta=t=>{if(typeof t!=='string'||!t)return;if(first===null){first=Date.now()-started;send({type:'first_token',latency_ms:first});}full+=t;send({type:'delta',text:t});};
   try{
    send({type:'status',model});
    const response=await bounded(run());
    if(cancelled||signal?.aborted)return;
    if(response instanceof ReadableStream||response?.body instanceof ReadableStream){
     reader=(response instanceof ReadableStream?response:response.body).getReader();
     const decoder=new TextDecoder();let buffer='';
     const parse=line=>{if(!line.startsWith('data:'))return;const raw=line.slice(5).trim();if(raw==='[DONE]'){finished=true;return;}if(!raw)return;const d=JSON.parse(raw);if(d.error)throw Error('AI_PROVIDER');const choice=d.choices?.[0];delta(d.response??choice?.delta?.content);if(choice?.finish_reason)finished=true;};
     while(!cancelled&&!signal?.aborted&&!finished){const next=await bounded(reader.read());if(next.done){buffer+=decoder.decode();if(buffer.trim())parse(buffer.trim());break;}buffer+=decoder.decode(next.value,{stream:true});const lines=buffer.split(/\r?\n/);buffer=lines.pop();for(const line of lines)parse(line);}
    }else{delta(response?.response??response?.choices?.[0]?.message?.content);finished=true;}
    if(cancelled||signal?.aborted)return;
    if(!full.trim())throw Error('EMPTY_MODEL');
    await save(full);send({type:'done',response:full,model,first_token_ms:first,partial:!finished});
   }catch(error){send({type:'error',message:error.message==='AI_TIMEOUT'?'A IA demorou mais que 45 segundos. Tente novamente.':'Não foi possível concluir a resposta do motor de IA.'});}
   finally{clearTimeout(timer);if(reader)void reader.cancel().catch(()=>{});if(!cancelled)out.close();}
  },
  cancel(){cancelled=true;if(reader)void reader.cancel().catch(()=>{});}
 });
 return new Response(stream,{headers:{'cache-control':'no-store','x-content-type-options':'nosniff','content-type':'application/x-ndjson'}});
}
