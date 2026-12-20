import test from 'node:test';
import assert from 'node:assert/strict';
import {voiceGuide,voiceQuestion} from '../public/static/js/lia-voice-guide.mjs';

function fixture(t){
 const prev=globalThis.location;
 globalThis.location={search:'?chat=one'};
 const calls=[],events=[];
 const source={live:false,paused:false,ready:true};
 const share={
  active:()=>source.live,
  start:async()=>{events.push('share');return source.live=true;},
  stop:()=>{source.live=false;events.push('stopped');}
 };
 const guide=voiceGuide({share,status:()=>source,canSend:()=>source.ready,
  startMic:()=>events.push('mic'),stopMic:()=>events.push('off'),note:()=>{},changed:()=>{},
  ask:(text,allowed)=>{if(allowed())calls.push(text);}});
 t.after(()=>{guide.end();if(prev===undefined)delete globalThis.location;else globalThis.location=prev;});
 return {guide,share,source,calls,events};
}
test('voice guide only routes a wake word followed by a meaningful question',()=>{
 for(const word of ['olhe a tela','meu dia','Lia','a família me ajuda','Liana!','LIA,   ','Lia,'+'x'.repeat(2001)])assert.equal(voiceQuestion(word),null);
 assert.deepEqual(voiceQuestion('Oi, Lía! e agora?'),{text:'e agora?'});
 assert.deepEqual(voiceQuestion('LIA, encerrar.'),{stop:true});
});
test('one active source per session, no ambient send and stop without another upload',async t=>{
 const {guide,calls,events}=fixture(t);
 await guide.start();
 assert.equal(guide.spoken('Ouvi uma conversa.'),false);
 await guide.spoken('Lia, primeiro')();await guide.spoken('Lia, segundo')();
 assert.equal(guide.spoken('Lia, parar'),false);
 assert.deepEqual(calls,['primeiro','segundo']);
 assert.deepEqual(events,['share','mic','off','stopped']);
});
test('guide never starts a microphone after the person cancels the screen picker',async t=>{
 const {guide,share,events}=fixture(t);
 let done;share.start=()=>new Promise(resolve=>done=resolve);
 const start=guide.start();guide.end();done(true);await start;
 assert.equal(guide.busy(),false);assert.ok(!events.includes('mic'));
});
test('a pause, changed conversation or mic revocation cancels even queued visual questions',async t=>{
 const {guide,source,calls}=fixture(t);
 for(const stop of [()=>{source.paused=true;},()=>{location.search='?chat=two';},guide.micOff]){
  source.paused=false;
  await guide.start();
  const ask=guide.spoken('Lia, onde?');
  stop();guide.check();await ask();
  assert.ok(!guide.busy()&&!source.live);
 }
 assert.deepEqual(calls,[]);
});
test('expiry closes both the microphone and the stream',async t=>{
 const {guide,source}=fixture(t);
 let now=4567;
 t.mock.method(Date,'now',()=>now);
 await guide.start();
 now+=180000;guide.check();
 assert.equal(guide.busy(),false); assert.equal(source.live,false);
});
test('a rejected capture does not fall back to an ambient microphone',async t=>{
 const {guide,share,events}=fixture(t);
 share.start=async()=>false;await guide.start();
 assert.ok(!guide.busy()&&!events.includes('mic'));
});
