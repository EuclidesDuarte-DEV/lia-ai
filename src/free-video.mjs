import {visualPrompt,videoProfile,videoNegativePrompt,sportsVideoPrompt,mediaIntent} from './media-quality.mjs';
import {validVideoDuration,DEFAULT_VIDEO_SECONDS,MAX_VIDEO_SECONDS,SPORTS_VIDEO_SECONDS} from '../public/static/js/lia-video-duration.mjs';
// Official Gradio endpoint. Optional operator-authorized HF token; no paid fallback or quota bypass.
const HOST='https://lightricks-ltx-video-distilled.hf.space';
const MODERN_HOST='https://lightricks-ltx-2-5.hf.space';
export const FREE_VIDEO_MODEL='LTX-Video 13B Distilled (Hugging Face ZeroGPU)';
export const MODERN_VIDEO_MODEL='LTX-2.5 Distilled (Hugging Face ZeroGPU)';
export function modernVideoProfile(quality,aspect,compact=false){
 const short=512,long=compact?(quality==='fast'?576:640):(quality==='fast'?768:832);
 const [height,width]=aspect==='portrait'?[long,short]:aspect==='square'?(compact?[512,512]:[576,576]):[short,long];
 return {height,width,texture:true,quality};
}
export function validVideoUrl(value,expectedOrigin){
 try{const u=new URL(value,HOST);if(![HOST,MODERN_HOST].includes(u.origin)||expectedOrigin&&u.origin!==expectedOrigin||u.username||u.password||u.search||u.hash||!/^\/(?:gradio_api\/)?file=\/[A-Za-z0-9_./-]+\.mp4$/i.test(u.pathname)||u.pathname.includes('..'))return null;return u.href;}catch{return null;}
}
export function providerFailure(status,body=''){
 const message=String(body).slice(0,2000);
 if(status===429||/quota|rate.?limit|too many requests/i.test(message))return 'FREE_VIDEO_QUOTA';
 if(/out of memory|cuda oom|cuda error.*memory|insufficient (?:gpu )?memory|resource exhausted|allocation failed/i.test(message))return 'FREE_VIDEO_RESOURCE';
 if(/content (?:policy|filter|moderation)|flagged|nsfw|safety (?:filter|check)/i.test(message))return 'FREE_VIDEO_CONTENT';
 if(status===401||status===403||/log.?in|sign.?in|authentication|not authenticated|unauthorized/i.test(message))return 'FREE_VIDEO_AUTH';
 if([400,422].includes(status)||/validation error|invalid input|parameter/i.test(message))return 'FREE_VIDEO_INPUT';
 if(status===404)return 'FREE_VIDEO_ENDPOINT';
 if(status===503||status===502||/overloaded|capacity|sleeping|starting|queue (?:is )?full/i.test(message))return 'FREE_VIDEO_OFFLINE';
 return 'FREE_VIDEO_FAILED';
}
// Workers before fetch_redirect_error do not support redirect:"error".
// Reject redirects manually so credentials cannot escape the fixed origin.
async function fixedFetch(fetcher,host,url,options){
 const u=new URL(url);
 if(u.origin!==host||u.username||u.password)throw Error('FREE_VIDEO_REDIRECT');
 const r=await fetcher(u.href,{...options,redirect:'manual'});
 if([301,302,303,307,308].includes(r.status)){if(r.body)void r.body.cancel().catch(()=>{});throw Error('FREE_VIDEO_REDIRECT');}
 return r;
}
function quotaRecovery(error,detail,header){
 if(error.message!=='FREE_VIDEO_QUOTA')return error;
 const text=String(detail).slice(0,2000);
 const pair=text.match(/(\d{1,6})s?\s+requested\s+vs\.?\s+(\d{1,6})s?\s+left/i);
 if(pair){error.requestedGpuSeconds=Number(pair[1]);error.remainingGpuSeconds=Number(pair[2]);}
 const clock=text.match(/(?:try again in|resets? in)\s+(\d{1,2}):(\d{2}):(\d{2})/i);
 const seconds=/^\d{1,6}$/.test(header||'')?Number(header):header?(Date.parse(header)-Date.now())/1000:clock?Number(clock[1])*3600+Number(clock[2])*60+Number(clock[3]):0;
 if(seconds>0&&seconds<=172800)error.retryAfterSeconds=Math.ceil(seconds);
 return error;
}

export async function verifyFreeHfToken(token,fetcher=fetch,signal){
 const auth=hfAuthorization(token);
 if(!auth.Authorization)return 'FREE_VIDEO_TOKEN_INVALID';
 const endpoint='https://huggingface.co';
 const timeout=AbortSignal.timeout(10000);
 try{
  const response=await fixedFetch(fetcher,endpoint,endpoint+'/api/whoami-v2',{headers:{...auth,Accept:'application/json'},signal:signal?AbortSignal.any([signal,timeout]):timeout});
  if(response.status===401||response.status===403){await response.body?.cancel();return 'FREE_VIDEO_TOKEN_INVALID';}
  if(!response.ok){await response.body?.cancel();return 'FREE_VIDEO_TOKEN_CHECK';}
  const account=await response.json();
  return account?.type==='user'&&account.isPro===false&&account.canPay===false&&Array.isArray(account.orgs)&&!account.orgs.length&&account.auth?.accessToken?.role==='read'
   ? null : 'FREE_VIDEO_TOKEN_PLAN';
 }catch{
  return 'FREE_VIDEO_TOKEN_CHECK';
 }
}

async function checkResponse(r){
 if(r.ok)return;
 let body='';try{body=(await r.text()).slice(0,2000);}catch{}
 throw quotaRecovery(Error(providerFailure(r.status,body)),body,r.headers.get('retry-after'));
}
function videoResult(payload,host){
 if(payload===null||Array.isArray(payload)&&(!payload.length||payload[0]===null))throw Error('FREE_VIDEO_REJECTED');
 const url=validVideoUrl(payload?.[0]?.video?.url||payload?.[0]?.url,host);
 if(!url)throw Error('FREE_VIDEO_RESULT');
 return url;
}

function raiseProviderError(detail){
 const code=providerFailure(0,detail);
 throw quotaRecovery(Error(code==='FREE_VIDEO_FAILED'?'FREE_VIDEO_REJECTED':code),detail);
}

export function parseVideoSSE(raw,host=HOST){
 for(const block of raw.split(/\r?\n\r?\n/)){
  const event=block.match(/^event:\s*(\S+)/m)?.[1];
  const data=block.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>line.slice(5).replace(/^ /,'')).join('\n');
  if(event==='error')raiseProviderError(data);
  if(event==='complete'){
   let payload;try{payload=JSON.parse(data);}catch{throw Error('FREE_VIDEO_RESULT');}
   return videoResult(payload,host);
  }
 }
 return null;
}
function parseQueueEvents(raw,host,id,render){
 for(const block of raw.split(/\r?\n\r?\n/)){
  const data=block.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
  if(!data)continue;
  let item;try{item=JSON.parse(data);}catch{throw Error('FREE_VIDEO_RESULT');}
  if(!item||item.event_id&&item.event_id!==id)continue;
  if(item.msg==='queue_full')throw Error('FREE_VIDEO_OFFLINE');
  if(item.msg==='unexpected_error')raiseProviderError(item.message||item.output?.error||'');
  if(item.msg==='process_starts')render();
  if(item.msg==='process_completed'){
   if(item.success!==true||item.output?.error)raiseProviderError(item.output?.error||item.message||'');
   return videoResult(item.output?.data,host);
  }
 }
 return null;
}

async function readVideoEvents(response,parse){
 await checkResponse(response);
 if(!response.body)throw Error('FREE_VIDEO_OFFLINE');
 const reader=response.body.getReader(),decoder=new TextDecoder();
 let raw='';
 try{
  for(;;){
   const item=await reader.read();
   if(item.done)break;
   raw+=decoder.decode(item.value,{stream:true});
   if(raw.length>200000)throw Error('FREE_VIDEO_RESULT');
   const lf=raw.lastIndexOf('\n\n'),crlf=raw.lastIndexOf('\r\n\r\n');
   const end=Math.max(lf<0?0:lf+2,crlf<0?0:crlf+4);
   if(end){
    const url=parse(raw.slice(0,end));
    if(url)return url;
    raw=raw.slice(end);
   }
  }
  const url=parse(raw+decoder.decode());
  if(url)return url;
  throw Error('FREE_VIDEO_INTERRUPTED');
 }finally{void reader.cancel().catch(()=>{});}
}

async function queueFunction(fetcher,host,name,arity,headers,signal){
 const response=await fixedFetch(fetcher,host,host+'/config',{headers,signal});
 if(response.status===404){await response.body?.cancel();return null;}
 await checkResponse(response);
 const config=await response.json().catch(()=>null);
 if(!Array.isArray(config?.dependencies)||!/^sse_v[23](?:\.\d+)?$/.test(config.protocol))return null;
 const fn=config.dependencies.find(d=>d?.api_name===name&&d.queue!==false&&Array.isArray(d.inputs)&&d.inputs.length===arity);
 return Number.isSafeInteger(fn?.id)&&fn.id>=0?fn.id:null;
}
function jobId(payload){
 const value=payload?.event_id;
 if(typeof value!=='string'||!/^[a-zA-Z0-9_-]{8,100}$/.test(value))throw Error('FREE_VIDEO_RESULT');
 return value;
}

export function hfAuthorization(token){return typeof token==='string'&&/^hf_[A-Za-z0-9]{12,200}$/.test(token)?{Authorization:'Bearer '+token}:{};}
// The Space rounds to 8n+1 frames at 30 fps. Move to the next supported duration
// when that rounding would otherwise make the result shorter than requested.
export function spaceDuration(seconds){
 const frames=Math.round(seconds*30);
 const count=(frames-1)/8;
 const lower=Math.floor(count);
 const nearest=count-lower===0.5?lower+lower%2:Math.round(count);
 if(Math.max(9,nearest*8+1)>=frames)return seconds;
 const minimum=Math.ceil((nearest+0.5)*8+2);
 return Math.min(MAX_VIDEO_SECONDS,Math.ceil(minimum/3)/10);
}

function modernDuration(seconds){
 const requested=Math.ceil(seconds*2)/2;
 const frames=Math.max(25,Math.floor(Math.round(requested*24)/8)*8+1);
 return frames/24>=seconds?requested:requested+0.5;
}

export async function freeVideo(prompt,fetcher=fetch,signal,{token,onStage=()=>{},duration=DEFAULT_VIDEO_SECONDS,quality='fast',aspect='landscape',planned='',reference=null,modern=false,detailedQueue=false,compact=false}={}){
 if(!validVideoDuration(duration)||modern&&(reference||duration<1||duration>SPORTS_VIDEO_SECONDS))throw Error('FREE_VIDEO_DURATION');
 const host=modern?MODERN_HOST:HOST;
 let stage='submit';
 const mark=value=>{stage=value;onStage(value);};
 try{
 const deadline=AbortSignal.timeout(300000),requestSignal=signal&&typeof AbortSignal.any==='function'?AbortSignal.any([signal,deadline]):deadline;
 const headers={'Content-Type':'application/json','Accept':'application/json','User-Agent':'LIA-AI/2.0',...hfAuthorization(token)};
 const profile=modern?modernVideoProfile(quality,aspect,compact):videoProfile(quality,aspect,!!reference);
 let file=null;
 if(reference){
  mark('upload');
  if(!(reference.bytes instanceof Uint8Array)||reference.bytes.length>1200000||!['image/jpeg','image/png'].includes(reference.mime))throw Error('FREE_VIDEO_REFERENCE');
  const form=new FormData(),name=reference.mime==='image/png'?'reference.png':'reference.jpg';
  form.append('files',new Blob([reference.bytes],{type:reference.mime}),name);
  const up=await fixedFetch(fetcher,host,host+'/gradio_api/upload',{method:'POST',headers:hfAuthorization(token),body:form,signal:requestSignal});
  await checkResponse(up);
  const paths=await up.json(),path=paths?.[0];
  if(typeof path!=='string'||!/^\/tmp\/gradio\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+\.(?:png|jpg|jpeg)$/i.test(path)||path.includes('..'))throw Error('FREE_VIDEO_REFERENCE');
  file={path,orig_name:name,mime_type:reference.mime,meta:{_type:'gradio.FileData'}};
 }
 const apiName=modern?'run':file?'image_to_video':'text_to_video';
 const endpoint=host+'/gradio_api/call/'+apiName;
 const actionDescription=modern?'':visualPrompt(prompt,'video',planned);
 const conditioned=file?('Use the supplied image as the opening visual reference. Keep the same depicted subject, preserving identity and appearance where visible. Continue the actual requested physical action, with independent body and object motion; fit the whole requested action inside the frame without zooming in or cutting off the head, and widen framing when needed. '+actionDescription).slice(0,2048):actionDescription.slice(0,2048);
 mark('submit');
 const data=modern
  ? [mediaIntent(prompt,'video').soccer?sportsVideoPrompt(prompt,planned):visualPrompt(prompt,'video',planned),null,profile.height,profile.width,modernDuration(duration),42,'conv',false,true,false]
  : [conditioned,videoNegativePrompt(prompt)+(file?', unintended identity changes, face distortion, inconsistent appearance':''),file,null,profile.height,profile.width,file?'image-to-video':'text-to-video',spaceDuration(duration),9,42,true,3,profile.texture];
 const auth=hfAuthorization(token);
 const fn=detailedQueue?await queueFunction(fetcher,host,apiName,data.length,auth,requestSignal):null;
 if(fn!==null){
  const session_hash=crypto.randomUUID().replaceAll('-','');
  const request=await fixedFetch(fetcher,host,host+'/gradio_api/queue/join',{method:'POST',headers,signal:requestSignal,body:JSON.stringify({data,fn_index:fn,session_hash})});
  await checkResponse(request);
  const event=jobId(await request.json());
  mark('queue');
  const response=await fixedFetch(fetcher,host,host+'/gradio_api/queue/data?session_hash='+session_hash,{headers:{Accept:'text/event-stream',...auth},signal:requestSignal});
  return await readVideoEvents(response,raw=>parseQueueEvents(raw,host,event,()=>{if(stage!=='render')mark('render');}));
 }
 const request=await fixedFetch(fetcher,host,endpoint,{method:'POST',headers,signal:requestSignal,body:JSON.stringify({data})});
 await checkResponse(request);
 const event=jobId(await request.json());
 mark('queue');
 const response=await fixedFetch(fetcher,host,endpoint+'/'+event,{headers:{Accept:'text/event-stream',...auth},signal:requestSignal});
 if(response.ok)mark('render');
 return await readVideoEvents(response,raw=>parseVideoSSE(raw,host));
 }catch(error){if(error?.name==='TimeoutError'||/timeout/i.test(String(error?.cause?.code||'')))throw Error('FREE_VIDEO_TIMEOUT_'+stage.toUpperCase());if(error instanceof TypeError)throw Error('FREE_VIDEO_NETWORK_'+stage.toUpperCase());if(error instanceof Error)error.videoStage=stage;throw error;}
}
export async function generateFreeVideo(prompt,fetcher,signal,{allowAlternate=false,onStage=()=>{},...options}){
 const deadline=AbortSignal.timeout(285000);
 const requestSignal=signal?AbortSignal.any([signal,deadline]):deadline;
 let attempt=options;
 let retried=false;
 for(;;){
  try{
   const url=await freeVideo(prompt,fetcher,requestSignal,{...attempt,onStage});
   const profile=attempt.modern?modernVideoProfile(attempt.quality,attempt.aspect,attempt.compact):videoProfile(attempt.quality,attempt.aspect,!!attempt.reference);
   return {url,provider:attempt.modern?MODERN_VIDEO_MODEL:FREE_VIDEO_MODEL,profile,retried};
  }catch(error){
   if(retried||requestSignal.aborted)throw error;
   const unavailableBeforeQueue=error?.videoStage==='submit'&&['FREE_VIDEO_OFFLINE','FREE_VIDEO_ENDPOINT'].includes(error.message);
   const lowerLoad=['FREE_VIDEO_REJECTED','FREE_VIDEO_RESOURCE','FREE_VIDEO_INPUT'].includes(error?.message)&&attempt.quality!=='fast';
   // The alternate Space is used only after a confirmed pre-queue outage.
   // An opaque end-of-job failure can only retry the same request on the same Space.
   if(unavailableBeforeQueue&&allowAlternate)attempt={...attempt,modern:!attempt.modern,quality:'fast'};
   else if(lowerLoad)attempt={...attempt,quality:'fast'};
   else throw error;
   retried=true;
   onStage('retry');
  }
 }
}

export async function serveFreeVideo(url,range,fetcher=fetch,token){
 const safe=validVideoUrl(url);if(!safe)return new Response('Vídeo inválido.',{status:404});
 const headers=hfAuthorization(token);if(range&&/^bytes=\d*-\d*$/.test(range))headers.Range=range;
 const r=await fixedFetch(fetcher,new URL(safe).origin,safe,{headers,signal:AbortSignal.timeout(90000)});
 if(![200,206].includes(r.status)||!r.body||!/^video\/mp4(?:;|$)/i.test(r.headers.get('content-type')||'')){if(r.body)void r.body.cancel();return new Response('Vídeo expirado ou indisponível.',{status:410});}
 const h=new Headers({'Content-Type':'video/mp4','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'inline; filename="LIA_video.mp4"'});
 for(const k of ['content-length','content-range','accept-ranges'])if(r.headers.has(k))h.set(k,r.headers.get(k));
 return new Response(r.body,{status:r.status,headers:h});
}
