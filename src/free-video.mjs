// Official Gradio endpoint. Optional operator-authorized HF token; no paid fallback or quota bypass.
const HOST='https://lightricks-ltx-video-distilled.hf.space';
const API=HOST+'/gradio_api/call/text_to_video';
export const FREE_VIDEO_MODEL='LTX-Video 13B Distilled (Hugging Face ZeroGPU)';
export function validVideoUrl(value){
 try{const u=new URL(value,HOST);if(u.origin!==HOST||u.username||u.password||u.search||u.hash||!/^\/(?:gradio_api\/)?file=\/[A-Za-z0-9_./-]+\.mp4$/i.test(u.pathname)||u.pathname.includes('..'))return null;return u.href;}catch{return null;}
}
export function providerFailure(status,body=''){
 const message=String(body).slice(0,2000);
 if(status===429||/quota|rate.?limit|exhausted|too many requests/i.test(message))return 'FREE_VIDEO_QUOTA';
 if(status===401||status===403||/log.?in|sign.?in|authentication|not authenticated|unauthorized/i.test(message))return 'FREE_VIDEO_AUTH';
 if([400,422].includes(status)||/validation error|invalid input|parameter/i.test(message))return 'FREE_VIDEO_INPUT';
 if(status===404)return 'FREE_VIDEO_ENDPOINT';
 if(status===503||status===502||/overloaded|capacity|sleeping|starting|queue full/i.test(message))return 'FREE_VIDEO_OFFLINE';
 return 'FREE_VIDEO_FAILED';
}
async function checkResponse(r){
 if(r.ok)return;
 let body='';try{body=(await r.text()).slice(0,2000);}catch{}
 throw Error(providerFailure(r.status,body));
}
export function parseVideoSSE(raw){
 for(const block of raw.split(/\r?\n\r?\n/)){
  const event=block.match(/^event:\s*(\S+)/m)?.[1],data=block.match(/^data:\s*(.+)$/m)?.[1];
  if(event==='error')throw Error(providerFailure(0,data||''));
  if(event==='complete'){let payload;try{payload=JSON.parse(data);}catch{throw Error('FREE_VIDEO_RESULT');}
   const url=validVideoUrl(payload?.[0]?.video?.url||payload?.[0]?.url);if(!url)throw Error('FREE_VIDEO_RESULT');return url;}
 }
 return null;
}
export function hfAuthorization(token){return typeof token==='string'&&/^hf_[A-Za-z0-9]{12,200}$/.test(token)?{Authorization:'Bearer '+token}:{};}
export async function freeVideo(prompt,fetcher=fetch,signal,{token,onStage=()=>{}}={}){
 let stage='submit';
 const mark=value=>{stage=value;onStage(value);};
 try{
 const deadline=AbortSignal.timeout(300000),requestSignal=signal?AbortSignal.any([signal,deadline]):deadline;
 const headers={'Content-Type':'application/json','Accept':'application/json','User-Agent':'LIA-AI/2.0',...hfAuthorization(token)};
 mark('submit');
 const r=await fetcher(API,{method:'POST',headers,redirect:'error',signal:requestSignal,body:JSON.stringify({data:[prompt,'worst quality, blurry, distorted, inconsistent motion, watermark',null,null,320,448,'text-to-video',3,9,42,true,1,false]})});
 await checkResponse(r);
 const event=(await r.json()).event_id;if(!/^[a-zA-Z0-9_-]{8,100}$/.test(event||''))throw Error('FREE_VIDEO_RESULT');
 mark('queue');
 const result=await fetcher(API+'/'+event,{headers:{Accept:'text/event-stream',...hfAuthorization(token)},redirect:'error',signal:requestSignal});
 await checkResponse(result);if(!result.body)throw Error('FREE_VIDEO_OFFLINE');
 mark('render');
 const reader=result.body.getReader(),decoder=new TextDecoder();let raw='';
 try{while(true){const item=await reader.read();if(item.done)break;raw+=decoder.decode(item.value,{stream:true});if(raw.length>200000)throw Error('FREE_VIDEO_RESULT');const boundary=raw.lastIndexOf('\n\n'),crlf=raw.lastIndexOf('\r\n\r\n');const end=Math.max(boundary>=0?boundary+2:0,crlf>=0?crlf+4:0);if(end){const url=parseVideoSSE(raw.slice(0,end));if(url)return url;raw=raw.slice(end);}}raw+=decoder.decode();const url=parseVideoSSE(raw);if(url)return url;throw Error('FREE_VIDEO_FAILED');}
 finally{void reader.cancel().catch(()=>{});}
 }catch(error){if(error?.name==='TimeoutError'||/timeout/i.test(String(error?.cause?.code||'')))throw Error('FREE_VIDEO_TIMEOUT_'+stage.toUpperCase());throw error;}
}
export async function serveFreeVideo(url,range,fetcher=fetch,token){
 const safe=validVideoUrl(url);if(!safe)return new Response('Vídeo inválido.',{status:404});
 const headers=hfAuthorization(token);if(range&&/^bytes=\d*-\d*$/.test(range))headers.Range=range;
 const r=await fetcher(safe,{headers,redirect:'error',signal:AbortSignal.timeout(90000)});
 if(![200,206].includes(r.status)||!r.body||!/^video\/mp4(?:;|$)/i.test(r.headers.get('content-type')||'')){if(r.body)void r.body.cancel();return new Response('Vídeo expirado ou indisponível.',{status:410});}
 const h=new Headers({'Content-Type':'video/mp4','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'inline; filename="LIA_video.mp4"'});
 for(const k of ['content-length','content-range','accept-ranges'])if(r.headers.has(k))h.set(k,r.headers.get(k));
 return new Response(r.body,{status:r.status,headers:h});
}
