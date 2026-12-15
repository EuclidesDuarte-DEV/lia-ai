import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {googleLiveConfigured,liveRoute} from '../src/google-live.mjs';
import {askGoogleLive} from '../public/static/js/lia-google-live.mjs';
import {takePhoto} from '../public/static/js/lia-live.mjs';

const origin='https://lia.test';
const env={account:{id:'testing'},LIA_GEMINI_LIVE_KEY:crypto.randomUUID(),LIA_GEMINI_FREE_TIER:'true'};
const post=(allowed=true,from=origin)=>new Request(origin+'/api/live/token',{method:'POST',
 headers:{origin:from,'Content-Type':'application/json'},body:JSON.stringify({google_live_consent:allowed})});
const status=()=>new Request(origin+'/api/live/status');

test('live adapter stays off without both prerequisites, even for the owner',async()=>{
 assert.equal(googleLiveConfigured({}),false);
 for(const e of [{...env,LIA_GEMINI_FREE_TIER:'false'},{...env,LIA_GEMINI_LIVE_KEY:''}]){
  assert.equal((await (await liveRoute(status(),e,{premium:true})).json()).google_available,false);
  assert.equal((await liveRoute(post(),e,{premium:true})).status,503);
 }
});
test('no external request without matching origin, full Premium session and opt-in',async()=>{
 let calls=0;
 for(const [request,e,extra] of [[post(false),env,{}],[post(true,'https://other.test'),env,{}],[post(),env,{premium:false}],[post(),env,{shortcut:true}],[post(),{...env,account:{guest:true}},{}]]){
  const res=await liveRoute(request,e,{premium:true,fetcher:async()=>{calls++;},...extra});
  assert.equal(res.status,403);
 }
 assert.equal(calls,0);
});
test('one-use constrained ticket, no persistent key, no server cache',async()=>{
 let url,opts;
 const res=await liveRoute(post(),env,{premium:true,fetcher:async(u,o)=>{url=u;opts=o;return Response.json({name:'auth_tokens/test'});}});
 assert.match(res.headers.get('cache-control'),/no-store/);
 const data=await res.json(),params=JSON.parse(opts.body);
 assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/auth_tokens');
 assert.equal(opts.headers['x-goog-api-key'],env.LIA_GEMINI_LIVE_KEY);
 assert.ok(!JSON.stringify(data).includes(env.LIA_GEMINI_LIVE_KEY));
 assert.equal(params.uses,1);assert.deepEqual(params.bidiGenerateContentSetup,data.setup);
 assert.equal(data.setup.model,'models/gemini-4-live');
 assert.ok(Date.parse(params.expireTime)-Date.now()<=300000);
 assert.ok(Date.parse(params.newSessionExpireTime)-Date.now()<=60000);
});
test('Google errors do not relay credentials or silently switch engines',async()=>{
 for(const code of [429,500,200]){
  const res=await liveRoute(post(),env,{premium:true,fetcher:async()=>Response.json({error:env.LIA_GEMINI_LIVE_KEY},{status:code})});
  assert.equal(res.status,code===429?429:502);
  assert.ok(!(await res.text()).includes(env.LIA_GEMINI_LIVE_KEY));
 }
});
function mock(){
 let connection;const sent=[];
 class Socket{
  constructor(){connection=this;queueMicrotask(()=>this.onopen());}
  send(value){sent.push(JSON.parse(value));}
  close(){this.closed=true;}
  receive(data){this.onmessage({data:new TextEncoder().encode(JSON.stringify(data)).buffer});}
 }
 const controller=new AbortController();
 const args={consent:true,Socket,signal:controller.signal,frame:'data:image/jpeg;base64,AAAA',question:'Cor?',
  fetchOk:async()=>Response.json({token:'auth_tokens/demo',setup:{model:'models/gemini-4-live'}})};
 return {args,controller,sent,get socket(){return connection;}};
}
test('browser waits for setup, sends just one still and its question, then closes after transcription',async()=>{
 const m=mock();const promise=askGoogleLive(m.args);await new Promise(r=>setImmediate(r));
 assert.equal(m.sent.length,1);m.socket.receive({setupComplete:{}});m.socket.receive({setupComplete:{}});
 assert.deepEqual(m.sent.slice(1),[{realtimeInput:{video:{mimeType:'image/jpeg',data:'AAAA'}}},{realtimeInput:{text:'Cor?'}}]);
 m.socket.receive({serverContent:{outputTranscription:{text:'Ver'}}});
 m.socket.receive({serverContent:{outputTranscription:{text:'de'},turnComplete:true}});
 assert.equal(await promise,'Verde');assert.ok(m.socket.closed);
});
test('cancel and no-consent prevent sending even with a late setup',async()=>{
 const m=mock();await assert.rejects(askGoogleLive({...m.args,consent:false}));assert.equal(m.socket,undefined);
 const promise=askGoogleLive(m.args);await new Promise(r=>setImmediate(r));m.controller.abort();await assert.rejects(promise);
 m.socket.receive({setupComplete:{}});assert.ok(m.socket.closed);assert.equal(m.sent.length,1);
});
test('camera refuses muted, replaced or ended streams, including a stale decoded frame',async()=>{
 const track={readyState:'live',muted:true};const stream={getVideoTracks:()=>[track]};
 const video={srcObject:stream,requestVideoFrameCallback(cb){queueMicrotask(()=>{track.readyState='ended';cb();});}};
 await assert.rejects(takePhoto(video,stream),/interrompida/);track.muted=false;
 await assert.rejects(takePhoto({...video,srcObject:null},stream),/interrompida/);
 await assert.rejects(takePhoto(video,stream),/imagem nova/);
});
test('home shortcut launches only the compact chat, never capture',()=>{
 const config=JSON.parse(readFileSync('public/lia.webmanifest','utf8'));
 assert.equal(config.start_url,'/conversar?companhia=1&inicio=1');
 for(const icon of config.icons)assert.ok(readFileSync('public'+icon.src).length>5000);
});
