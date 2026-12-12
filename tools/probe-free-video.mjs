// Opt-in live smoke test on a public repo's standard runner.
// One guest session, one image and one video request; no secrets or paid endpoints.
// NASA public-domain sample: https://scikit-image.org/docs/0.22.x/api/skimage.data.html#skimage.data.astronaut
import {inflateSync,deflateSync} from 'node:zlib';
import assert from 'node:assert/strict';
const base='https://lia-ai.educamaisdigital.workers.dev';
let cookie='';
async function call(path,{body,method=body?'POST':'GET',headers={},timeout=45000}={}){
 const url=new URL(path,base);assert.equal(url.origin,base);
 return fetch(url,{method,headers:{...(cookie?{cookie}:{}),...(body&&!(body instanceof FormData)?{'content-type':'application/json'}:{}),...headers},...(body?{body:body instanceof FormData?body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(timeout),redirect:'error'});
}
async function data(r,stage){
 const d=await r.json();
 if(!r.ok){console.log(stage,'HTTP',r.status,'CODE',String(d.code||'UNKNOWN').slice(0,80),'DETAIL',String(d.detail||'').slice(0,220));throw Error(stage+'_HTTP_'+r.status);}
 return d;
}
async function upload(bytes,name,type='image/png'){
 const form=new FormData();form.set('file',new File([bytes],name,{type}));
 const d=await data(await call('/api/workspace/upload',{body:form}),'UPLOAD');assert.match(d.id,/^[a-f0-9]{32}$/);return d.id;
}
async function vision(id,question){
 const d=await data(await call('/api/workspace/vision',{body:{file_id:id,question}}),'VISION');assert.ok(d.response?.trim());return d.response;
}
// Decode the pinned RGB PNG fixture without system packages, then crop a small border.
function cropFixture(input){
 const sig=Buffer.from([137,80,78,71,13,10,26,10]);assert.deepEqual(input.subarray(0,8),sig);
 let header,parts=[];
 for(let p=8;p+12<=input.length;){const n=input.readUInt32BE(p),name=input.toString('ascii',p+4,p+8);assert.ok(p+12+n<=input.length);const chunk=input.subarray(p+8,p+8+n);if(name==='IHDR')header=Buffer.from(chunk);if(name==='IDAT')parts.push(chunk);if(name==='IEND')break;p+=12+n;}
 const w=header.readUInt32BE(0),h=header.readUInt32BE(4),channels=header[9]===2?3:header[9]===6?4:0;
 assert.ok(w===512&&h===512&&header[8]===8&&channels&&header[12]===0,'Unexpected fixture format');
 const scan=inflateSync(Buffer.concat(parts)),stride=w*channels,pixels=Buffer.alloc(h*stride);
 function paeth(a,b,c){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;}
 for(let y=0;y<h;y++){const filter=scan[y*(stride+1)];assert.ok(filter<=4);for(let x=0;x<stride;x++){const i=y*stride+x,l=x>=channels?pixels[i-channels]:0,u=y?pixels[i-stride]:0,ul=y&&x>=channels?pixels[i-stride-channels]:0;pixels[i]=(scan[y*(stride+1)+1+x]+[0,l,u,Math.floor((l+u)/2),paeth(l,u,ul)][filter])&255;}}
 const side=480,newStride=side*channels,crop=Buffer.alloc(side*(newStride+1));
 for(let y=0;y<side;y++)pixels.copy(crop,y*(newStride+1)+1,(y+16)*stride+16*channels,(y+16)*stride+(16+side)*channels);
 header.writeUInt32BE(side,0);header.writeUInt32BE(side,4);
 function chunk(name,data){const type=Buffer.from(name),payload=Buffer.concat([type,data]);let crc=0xffffffff;for(const value of payload){crc^=value;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}const pre=Buffer.alloc(4),post=Buffer.alloc(4);pre.writeUInt32BE(data.length);post.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([pre,payload,post]);}
 return Buffer.concat([sig,chunk('IHDR',header),chunk('IDAT',deflateSync(crop)),chunk('IEND',Buffer.alloc(0))]);
}
async function main(){
 let health;
 for(let i=0;i<30;i++){
  health=await data(await call('/api/health?probe='+i),'HEALTH');
  if(health.conversation_revision==='threads-r2')break;
  await new Promise(resolve=>setTimeout(resolve,5000));
 }
 assert.equal(health.conversation_revision,'threads-r2','New production revision not active');assert.equal(health.plan_revision,'daily-plan-r1');assert.equal(health.paid_video_enabled,false);
 const session=await call('/api/access/guest',{method:'POST'});await data(session,'GUEST');cookie=session.headers.get('set-cookie')?.split(';')[0]||'';assert.match(cookie,/^lia3_session=[a-f0-9]{64}$/);
 const threads=[];
 try{
  const newThread=async()=>{const {id}=await data(await call('/api/conversations',{method:'POST'}),'THREAD');threads.push(id);return id;};
  const chat=async(id,message)=>{
   const r=await call('/api/chat',{body:{message},headers:{'x-lia-conversation':id},timeout:100000});
   if(!r.ok)throw Error('CHAT_HTTP_'+r.status);
   const events=(await r.text()).trim().split('\n').map(JSON.parse),done=events.at(-1);
   if(done.type!=='done')throw Error('CHAT_'+String(done.code||done.type));
   return done.response;
  };
  const a=await newThread(),b=await newThread();
  await chat(a,'Neste exercício fictício o código do projeto Aurora é LARANJA. Responda apenas OK.');
  await chat(a,'Correção: o código do projeto Aurora é AZUL. Responda apenas OK.');
  await chat(b,'Neste exercício fictício o código do projeto Aurora é VERDE. Responda apenas OK.');
  const aa=await chat(a,'Qual é o código atualizado? Responda só a palavra.');
  const bb=await chat(b,'Qual é o código atualizado? Responda só a palavra.');
  assert.match(aa,/\bazul\b/i);assert.doesNotMatch(aa,/\b(?:laranja|verde)\b/i);
  assert.match(bb,/\bverde\b/i);assert.doesNotMatch(bb,/\b(?:laranja|azul)\b/i);
  console.log('LIVE_CHAT_CORRECTION_AND_THREAD_ISOLATION_OK');
  const source=await fetch('https://raw.githubusercontent.com/scikit-image/scikit-image/v0.22.0/skimage/data/astronaut.png',{signal:AbortSignal.timeout(30000)});
  assert.ok(source.ok,'PUBLIC_FIXTURE_UNAVAILABLE');
  const input=Buffer.from(await source.arrayBuffer());
  const bytes=cropFixture(input);assert.ok(bytes.length>1000&&bytes.length<1200000);
  const id=await upload(bytes,'nasa-public-test.png');
  const route=await data(await call('/api/assistant/route',{body:{message:'Troque o fundo para azul, mantendo o rosto e o traje laranja',has_image:true,reference_id:id}}),'ROUTE');
  assert.equal(route.action,'image');
  const history=await data(await call('/api/history'),'HISTORY');assert.equal(history.reference_id===id,true,'Guest photo context missing');
  console.log('LIVE_REFERENCE_CONTEXT_OK');
  const d=await data(await call('/api/workspace/video/free',{body:{prompt:'A person raises one hand and waves, turns their head and smiles, natural shoulder and arm motion, fixed camera, preserve the orange suit and appearance.',reference_id:id,confirm_reference:true,confirm_external:true,duration_seconds:3,quality:'quality',aspect:'square'},timeout:290000}),'VIDEO');
  assert.equal(d.kind,'generative_video');assert.equal(d.reference_used,true);
  assert.match(d.provider,/LTX-2\.5/,'New image-to-video engine not used');
  const r=await call(d.url,{timeout:45000});assert.ok(r.ok);
  const video=new Uint8Array(await r.arrayBuffer());assert.equal(String.fromCharCode(...video.slice(4,8)),'ftyp');assert.ok(video.length>1000);
  console.log('LIVE_MODERN_I2V_MP4_OK',d.provider,'bytes',video.length,'duration',d.duration_seconds);
  console.log('MOTION_QUALITY_NOT_VERIFIED');
 }finally{for(const id of threads)await call('/api/history',{method:'DELETE',headers:{'x-lia-conversation':id}}).catch(()=>{});await call('/api/history',{method:'DELETE'}).catch(()=>{});await call('/api/access/logout',{method:'POST'}).catch(()=>{});cookie='';}
}
main().catch(e=>{console.error('LIVE_PROBE_FAILED',e.message.slice(0,200));process.exitCode=1;});
