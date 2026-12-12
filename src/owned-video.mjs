const JOB_ID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const HEADERS={'cache-control':'private, no-store','x-content-type-options':'nosniff'};
export const OWNED_VIDEO_MODEL='LIA · Wan2.2 5B';

export function ownedVideoConfigured(env){
 if(typeof env.LIA_VIDEO_MOTOR_TOKEN!=='string'||env.LIA_VIDEO_MOTOR_TOKEN.length<32)return false;
 try{
  const url=new URL(env.LIA_VIDEO_MOTOR_URL);
  return url.protocol==='https:'&&!url.username&&!url.password&&url.pathname==='/'&&!url.search&&!url.hash;
 }catch{return false;}
}

async function request(env,path,{body,signal,range,media=false}={}){
 if(!ownedVideoConfigured(env))throw Error('OWNED_VIDEO_DISABLED');
 const timeout=AbortSignal.timeout(media?120000:20000);
 const headers={authorization:'Bearer '+env.LIA_VIDEO_MOTOR_TOKEN,accept:media?'video/mp4':'application/json'};
 if(body)headers['content-type']='application/json';
 if(range&&/^bytes=\d*-\d*$/.test(range))headers.range=range;
 const response=await fetch(new URL(path,env.LIA_VIDEO_MOTOR_URL),{
  method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,redirect:'manual',
  signal:signal?AbortSignal.any([signal,timeout]):timeout
 });
 if(!response.ok){
  await response.body?.cancel().catch(()=>{});
  throw Error(response.status===429?'OWNED_VIDEO_BUSY':response.status===404?'OWNED_VIDEO_MISSING':'OWNED_VIDEO_OFFLINE');
 }
 return response;
}

export async function enqueueOwnedVideo(env,body,signal){
 const result=await (await request(env,'/v1/video/jobs',{body,signal})).json();
 if(!JOB_ID.test(result?.id||''))throw Error('OWNED_VIDEO_RESPONSE');
 return result.id;
}

export async function ownedVideoState(env,id,signal){
 if(!JOB_ID.test(id))throw Error('OWNED_VIDEO_RESPONSE');
 const result=await (await request(env,'/v1/video/jobs/'+id,{signal})).json();
 if(!['queued','running','done','failed'].includes(result?.status))throw Error('OWNED_VIDEO_RESPONSE');
 return result.status;
}

export async function ownedVideoFile(env,id,range,signal){
 if(!JOB_ID.test(id))throw Error('OWNED_VIDEO_RESPONSE');
 const response=await request(env,'/v1/video/jobs/'+id+'/file',{range,signal,media:true});
 if(!response.body||!/^video\/mp4(?:;|$)/i.test(response.headers.get('content-type')||'')){
  await response.body?.cancel().catch(()=>{});
  throw Error('OWNED_VIDEO_RESPONSE');
 }
 const headers=new Headers({...HEADERS,'content-type':'video/mp4','content-disposition':'inline; filename="LIA_video.mp4"'});
 for(const name of ['content-length','content-range','accept-ranges']){
  if(response.headers.has(name))headers.set(name,response.headers.get(name));
 }
 return new Response(response.body,{status:response.status,headers});
}
