// Opt-in live smoke test on a public repo's standard runner.
// One guest session, one image and one video request; no secrets or paid endpoints.
// NASA public-domain sample: https://scikit-image.org/docs/0.22.x/api/skimage.data.html#skimage.data.astronaut
import {spawnSync} from 'node:child_process';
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
async function upload(bytes,name){
 const form=new FormData();form.set('file',new File([bytes],name,{type:'image/jpeg'}));
 const d=await data(await call('/api/workspace/upload',{body:form}),'UPLOAD');assert.match(d.id,/^[a-f0-9]{32}$/);return d.id;
}
async function vision(id,question){
 const d=await data(await call('/api/workspace/vision',{body:{file_id:id,question}}),'VISION');assert.ok(d.response?.trim());return d.response;
}
function toJpeg(input){
 for(const [cmd,args] of [['ffmpeg',['-hide_banner','-loglevel','error','-i','pipe:0','-vf','scale=480:480:force_original_aspect_ratio=decrease','-frames:v','1','-f','image2pipe','-vcodec','mjpeg','pipe:1']],['magick',['-','-resize','480x480','-quality','88','jpeg:-']],['convert',['-','-resize','480x480','-quality','88','jpeg:-']]]){
  const result=spawnSync(cmd,args,{input,maxBuffer:2e6});if(result.status===0&&result.stdout?.length>1000)return result;
 }
 throw Error('IMAGE_FIXTURE_CONVERSION_FAILED');
}
async function main(){
 const health=await data(await call('/api/health'),'HEALTH');
 assert.equal(health.visual_reference_revision,'r2');assert.equal(health.plan_revision,'daily-plan-r1');assert.equal(health.paid_video_enabled,false);
 const session=await call('/api/access/guest',{method:'POST'});await data(session,'GUEST');cookie=session.headers.get('set-cookie')?.split(';')[0]||'';assert.match(cookie,/^lia3_session=[a-f0-9]{64}$/);
 try{
  const source=await fetch('https://raw.githubusercontent.com/scikit-image/scikit-image/v0.22.0/skimage/data/astronaut.png',{signal:AbortSignal.timeout(30000)});
  assert.ok(source.ok,'PUBLIC_FIXTURE_UNAVAILABLE');
  const input=Buffer.from(await source.arrayBuffer());
  const conversion=toJpeg(input);
  assert.equal(conversion.status,0,'IMAGE_FIXTURE_CONVERSION_FAILED');
  const bytes=conversion.stdout;assert.ok(bytes.length>1000&&bytes.length<250000);
  const id=await upload(bytes,'nasa-public-test.jpg');
  const route=await data(await call('/api/assistant/route',{body:{message:'Troque o fundo para azul, mantendo o rosto e o traje laranja',has_image:true,reference_id:id}}),'ROUTE');
  assert.equal(route.action,'image');
  const history=await data(await call('/api/history'),'HISTORY');assert.equal(history.reference_id,id);
  console.log('LIVE_REFERENCE_CONTEXT_OK');
  const tasks=[
   ['vision',async()=>{const description=await vision(id,'Descreva as cores da roupa, o cabelo, a expressão, o cenário e os objetos visíveis. Não identifique a pessoa.');console.log('LIVE_VISION_OK',description.slice(0,700));}],
   ['image',async()=>{
    const d=await data(await call('/api/workspace/image',{body:{reference_id:id,prompt:'Replace only the background with a plain light blue studio backdrop. Keep the orange astronaut suit, hairstyle, expression and facial features unchanged.',aspect:'square'},timeout:100000}),'IMAGE');
    assert.equal(d.reference_used,true);assert.equal(d.reference_id,id);
    const r=await call(d.image_url);assert.ok(r.ok);const out=Buffer.from(await r.arrayBuffer());assert.ok(out.length>1000);assert.notDeepEqual(out,bytes);
    console.log('LIVE_EDIT_OK',d.provider,'bytes',out.length,'content_type',r.headers.get('content-type'));
    const jpeg=toJpeg(out);assert.equal(jpeg.status,0);
    const edited=await upload(jpeg.stdout,'nasa-edited-test.jpg');
    const description=await vision(edited,'Descreva objetivamente a cor do fundo, a roupa, o cabelo e a expressão da pessoa. Não identifique a pessoa.');
    console.log('LIVE_EDIT_VISUAL_DESCRIPTION',description.slice(0,700));
   }],
   ['video',async()=>{
    const d=await data(await call('/api/workspace/video/free',{body:{prompt:'A natural subtle smile and gentle head movement, stationary camera, preserve the orange suit and original appearance.',reference_id:id,confirm_reference:true,confirm_external:true,duration_seconds:3,quality:'fast',aspect:'square'},timeout:220000}),'VIDEO');
    assert.equal(d.kind,'generative_video');assert.equal(d.reference_used,true);
    const r=await call(d.url,{headers:{range:'bytes=0-65535'},timeout:45000});assert.ok(r.ok);
    const bytes=new Uint8Array(await r.arrayBuffer());assert.equal(String.fromCharCode(...bytes.slice(4,8)),'ftyp');
    console.log('LIVE_REFERENCE_VIDEO_MP4_OK',d.provider,'bytes',bytes.length,'duration',d.duration_seconds);
   }]
  ];
  const results=await Promise.allSettled(tasks.map(async([name,fn])=>{try{await fn();console.log('LIVE_CHECK_PASS',name);}catch(e){console.log('LIVE_CHECK_FAIL',name,e.message.slice(0,160));throw e;}}));
  if(results.some(x=>x.status==='rejected'))process.exitCode=1;
 }finally{await call('/api/history',{method:'DELETE'}).catch(()=>{});await call('/api/access/logout',{method:'POST'}).catch(()=>{});cookie='';}
}
main().catch(e=>{console.error('LIVE_PROBE_FAILED',e.message.slice(0,200));process.exitCode=1;});
