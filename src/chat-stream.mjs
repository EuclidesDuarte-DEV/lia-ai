// Adapt provider SSE and JSON responses to the existing NDJSON protocol.
export function chatBudget(query,files=[]){
 const simple=/^(?:oi|olá|ola|bom dia|boa tarde|boa noite|tudo bem|obrigad[oa])[!?.\s]*$/i.test(query.trim());
 return !files.length&&simple?120:!files.length&&query.length<100?400:1400;
}
function providerError(e){
 const code=Number(e?.status||e?.statusCode||0),message=String(e?.message||'');
 if(code===429||/\b(?:429|quota|neurons|daily limit|rate limit|out of capacity|3040)\b/i.test(message))return {code:'AI_LIMIT',message:'Workers AI atingiu uma cota ou está sem capacidade. Tente novamente mais tarde.'};
 if(code===401||code===403||/\b(?:401|403|5035|permission|unauthorized)\b/i.test(message))return {code:'AI_ACCESS',message:'O provedor não autorizou o modelo de conversa. Verifique a configuração.'};
 if(message==='AI_TIMEOUT')return {code:'AI_TIMEOUT',message:'A IA excedeu o tempo de resposta. Tente novamente.'};
 if(message==='EMPTY_MODEL')return {code:'AI_EMPTY',message:'O modelo não retornou texto. Tente reformular a pergunta.'};
 return {code:'AI_PROVIDER',message:'Não foi possível concluir a resposta do motor de IA. Tente novamente.'};
}
function extract(value){
 const d=value?.result??value;const c=d?.choices?.[0];
 const raw=d?.response??c?.delta?.content??c?.message?.content??d?.output_text;
 if(typeof raw==='string')return raw;
 if(Array.isArray(raw))return raw.map(p=>typeof p==='string'?p:p?.text||'').join('');
 return '';
}
export function streamChat({run,fallback,model,effort,save,signal,guard,started=Date.now(),timeoutMs=45000}){
 const encoder=new TextEncoder();let reader,cancelled=false;
 const stream=new ReadableStream({
  async start(out){
   let full='',first=null,finished=false,stage='provider';
   const active=()=>!cancelled&&!signal?.aborted;
   const send=x=>{if(active())out.enqueue(encoder.encode(JSON.stringify(x)+'\n'));};
   let timer;
   const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('AI_TIMEOUT')),timeoutMs);});
   const bounded=p=>Promise.race([p,deadline]);
   const delta=t=>{if(typeof t!=='string'||!t)return;if(first===null){first=Date.now()-started;send({type:'first_token',latency_ms:first});}full+=t;if(!guard)send({type:'delta',text:t});};
   async function receive(response){
    if(response instanceof Response&&!response.ok)throw Object.assign(Error('Provider HTTP '+response.status),{status:response.status});
    if(response?.headers?.get('content-type')?.includes('application/json')&&typeof response.json==='function'){const d=await bounded(response.json());if(d.error||d.success===false)throw Error(String(d.error?.message||d.errors?.[0]?.message||'AI_PROVIDER'));delta(extract(d));finished=true;return;}
    if(response instanceof ReadableStream||response?.body instanceof ReadableStream){
     reader=(response instanceof ReadableStream?response:response.body).getReader();
     const decoder=new TextDecoder();let buffer='';
     const parse=line=>{const trimmed=line.trim();if(!trimmed||trimmed.startsWith(':')||trimmed.startsWith('event:')||trimmed.startsWith('id:')||trimmed.startsWith('retry:'))return;const raw=trimmed.startsWith('data:')?trimmed.slice(5).trim():trimmed.startsWith('{')?trimmed:'';if(!raw)return;if(raw==='[DONE]'){finished=true;return;}const d=JSON.parse(raw);if(d.error||d.success===false)throw Error(String(d.error?.message||d.errors?.[0]?.message||'AI_PROVIDER'));delta(extract(d));if(d.choices?.[0]?.finish_reason)finished=true;};
     while(active()&&!finished){const next=await bounded(reader.read());if(next.done){buffer+=decoder.decode();if(buffer.trim())parse(buffer);break;}buffer+=decoder.decode(next.value,{stream:true});const lines=buffer.split(/\r?\n/);buffer=lines.pop();for(const line of lines)parse(line);}
     if(!active())return;
    }else{if(response?.error||response?.success===false)throw Error(String(response.error?.message||response.errors?.[0]?.message||'AI_PROVIDER'));delta(extract(response));finished=true;}
    if(!full.trim())throw Error('EMPTY_MODEL');
   }
   try{
    send({type:'status',model,effort});
    try{await receive(await bounded(run()));}catch(error){
     const info=providerError(error);
     // Retry once without SSE, only before any text is emitted. Never retry quotas,
     // access denials or timeouts; both attempts share the same deadline.
     if(!active()||full||!fallback||!['AI_PROVIDER','AI_EMPTY'].includes(info.code))throw error;
     if(reader){void reader.cancel().catch(()=>{});reader=null;}finished=false;
     await receive(await bounded(fallback()));
    }
    if(!active())return;
    if(!full.trim())throw Error('EMPTY_MODEL');
    if(guard){full=guard(full);send({type:'delta',text:full});}
    stage='storage';await save(full);send({type:'done',response:full,model,effort,first_token_ms:first,partial:!finished});
   }catch(error){const info=stage==='storage'?{code:'HISTORY_SAVE',message:'A resposta foi gerada, mas não pôde ser salva no histórico.'}:providerError(error);send({type:'error',...info});}
   finally{clearTimeout(timer);if(reader)void reader.cancel().catch(()=>{});if(!cancelled)out.close();}
  },
  cancel(){cancelled=true;if(reader)void reader.cancel().catch(()=>{});}
 });
 return new Response(stream,{headers:{'cache-control':'no-store','x-content-type-options':'nosniff','content-type':'application/x-ndjson'}});
}
