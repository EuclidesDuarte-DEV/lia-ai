import test from 'node:test';
import assert from 'node:assert/strict';
import { LiaAvatar } from '../public/static/js/lia-avatar.mjs';
import { speakLocal } from '../public/static/js/lia-browser-voice.mjs';

class Clip extends EventTarget {
  dataset = {}; attrs = {}; paused = true; src = '';
  classes=new Set();
  classList={add:(...names)=>names.forEach(n=>this.classes.add(n)),remove:(...names)=>names.forEach(n=>this.classes.delete(n))};
  duration=5;currentTime=0;readyState=4;
  setAttribute(key, value) { this.attrs[key] = value; }
  getAttribute(key) { return key === 'src' ? this.src : this.attrs[key]; }
  removeAttribute(key) { if (key === 'src') this.src = ''; }
  async play() { this.paused = false; }
  pause() { this.paused = true; }
  load() {}
}
function avatar(t) {
  const byId = new Map(['#clipA','#clipB','#neuralVideo'].map(id => [id, new Clip()]));
  const root = {dataset:{},querySelector:id=>byId.get(id),insertBefore(c){c.parentNode=this;}};
  const previous = new Map(['document','requestAnimationFrame','cancelAnimationFrame'].map(k=>[k,globalThis[k]]));
  globalThis.document={createElement:()=>new Clip()};
  globalThis.requestAnimationFrame=()=>1;
  globalThis.cancelAnimationFrame=()=>{};
  t.after(()=>{for(const [key,value] of previous){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}});
  const a=new LiaAvatar(root);t.after(()=>{clearTimeout(a.fadeTimer);clearTimeout(a.voiceTimer);});return a;
}
test('avatar chooses both thinking clips on different turns and stays silent for text-only replies', async t=>{
  const a=avatar(t);
  await Promise.resolve();assert.match(a.root.dataset.avatarSrc,/lia-parada/);
  a.setMode('thinking');await Promise.resolve();assert.match(a.root.dataset.avatarSrc,/pensando-mudo/);
  a.setMode('thinking');await Promise.resolve();assert.match(a.root.dataset.avatarSrc,/pensando-mudo/);
  a.setMode('idle');a.setMode('thinking');await Promise.resolve();assert.match(a.root.dataset.avatarSrc,/pensando-v2/);
  a.setMode('listening');await Promise.resolve();assert.match(a.root.dataset.avatarSrc,/ouvindo/);
  a.setMode('speaking');assert.equal(a.active,'idle');
  assert.ok([...a.clips.values()].every(c=>c.muted && c.loop && c.playsInline));
});
test('Kokoro drives speech through real playback state, including quiet and interrupted audio', t=>{
  const a=avatar(t),audio=new EventTarget();
  Object.assign(audio,{paused:false,ended:false,muted:false,volume:1,readyState:4,currentTime:0});
  a.setMode('speaking');
  a.beginAudioMotion(audio,{interval_ms:40,active:[1,0,0,0,0,0,1]});
  assert.equal(a.active,'speaking');
  audio.currentTime=.2;audio.dispatchEvent(new Event('timeupdate'));assert.equal(a.active,'speaking');
  audio.currentTime=.25;audio.dispatchEvent(new Event('timeupdate'));assert.equal(a.active,'speaking');
  audio.paused=true;audio.dispatchEvent(new Event('pause'));assert.equal(a.active,'idle');
  a.endAudioMotion();audio.paused=false;audio.dispatchEvent(new Event('playing'));assert.equal(a.active,'idle');
});
test('neural rendering starts on playback and stops completely on abort',async t=>{
  const a=avatar(t), ctrl=new AbortController();a.setMode('thinking');
  const done=a.showNeural('/signed-video',ctrl.signal);
  assert.notEqual(a.active,'neural');a.neural.onplaying();assert.equal(a.active,'neural');
  a.neural.onwaiting();assert.equal(a.active,'thinking');
  ctrl.abort();await done;assert.equal(a.neural.src,'');assert.equal(a.neural.onplaying,null);
});
test('device voice emits start, pause, resume and one final stop, ignoring stale callbacks',async t=>{
  const original=[globalThis.speechSynthesis,globalThis.SpeechSynthesisUtterance];
  t.after(()=>{for(const [i,k] of ['speechSynthesis','SpeechSynthesisUtterance'].entries()){if(original[i]===undefined)delete globalThis[k];else globalThis[k]=original[i];}});
  let utterance;globalThis.SpeechSynthesisUtterance=class {};
  globalThis.speechSynthesis={getVoices:()=>[{localService:true,lang:'pt-BR',name:'Maria'}],speak:u=>{utterance=u;},cancel(){}};
  const events=[],controller=new AbortController();
  const done=speakLocal('Olá',controller.signal,()=>events.push('start'),v=>events.push(v));
  assert.deepEqual(events,[]);utterance.onstart();utterance.onpause();utterance.onresume();controller.abort();
  await done;utterance.onresume();utterance.onend();
  assert.deepEqual(events,['start',true,false,true,false]);
});

test('state transition retains last frame until the new decoder plays and resumes original position',async t=>{
 const a=avatar(t);await Promise.resolve();const old=a.shown;old.currentTime=2.2;
 let ready;const next=a.clips.get('thinking');next.play=()=>new Promise(resolve=>{ready=()=>{next.paused=false;resolve();};});
 a.setMode('thinking');assert.equal(a.shown,old);assert.ok(old.classes.has('is-visible'));assert.equal(old.paused,false);
 ready();await Promise.resolve();assert.equal(a.shown,next);assert.ok(old.classes.has('lia-avatar-back'));assert.ok(next.classes.has('lia-avatar-front'));
 a.settle();assert.equal(old.paused,true);a.setMode('idle');await Promise.resolve();assert.equal(a.shown,old);assert.equal(old.currentTime,2.2);
});
test('long playback overlaps decoders before native loop boundary',async t=>{
 const a=avatar(t);await Promise.resolve();const first=a.shown;first.currentTime=1;
 a.maybeLoop(first);const next=a.buffers.get('idle')[1];assert.ok(next.src.includes('lia-parada'));
 first.currentTime=4.75;a.maybeLoop(first);await Promise.resolve();assert.equal(a.shown,next);assert.equal(next.currentTime,0);
 assert.ok(first.classes.has('lia-avatar-back'));a.settle();assert.equal(first.paused,true);
 next.currentTime=4.75;a.maybeLoop(next);await Promise.resolve();assert.equal(a.shown,first);assert.equal(first.currentTime,0);
});
test('short silence is debounced, explicit stop is immediate',t=>{
 const a=avatar(t);a.setMode('speaking');a.setVoice(true);a.setVoice(false);
 assert.equal(a.active,'speaking');a.setVoice(true);assert.equal(a.voiceTimer,null);
 a.closeMouth();assert.equal(a.active,'idle');a.setMode('idle');assert.equal(a.vocal,false);
});

test('V63 presence varies silent listening expressions only across turns',async t=>{
 const a=avatar(t);a.expressive=true;
 for(const key of ['listening','attentive','engaged','listening']){
  a.setMode('listening');a.setMode('listening');await Promise.resolve();
  assert.equal(a.active,key);assert.equal(a.clips.get(key).muted,true);
  a.setMode('thinking');await Promise.resolve();
 }
});

test('the interactive avatar and Document PiP follow playback independently of the videos',async t=>{
 const a=avatar(t),dock=[],window=[];
 const stop=a.mirror({update:(...state)=>window.push(state)});
 a.useCharacter({update:(...state)=>dock.push(state)});
 a.setMode('listening');assert.deepEqual(dock.at(-1),['listening',false]);
 a.setMode('speaking');a.setVoice(true);assert.deepEqual(window.at(-1),['speaking',true]);
 assert.ok([...a.clips.values()].every(c=>c.paused));
 stop();a.setMode('idle');assert.deepEqual(dock.at(-1),['idle',false]);
 assert.deepEqual(window.at(-1),['speaking',true]);
 a.useCharacter(null);await Promise.resolve();assert.match(a.root.dataset.avatarSrc,/lia-parada/);
});

test('the companion follows the original avatar across playback, minimize, restore and close',async t=>{
 const a=avatar(t),dock={update(){}};
 let source,detached=false;
 await Promise.resolve();
 const first=a.shown;
 const close=a.mirror({update(){},follow(read){source=read;return ()=>{detached=true;};}});
 a.useCharacter(dock,false);
 assert.equal(source(),first);
 for(const [phase,vocal,file] of [
  ['listening',false,'lia-ouvindo.mp4'],['thinking',false,'lia-pensando-mudo.mp4'],
  ['speaking',true,'lia-falando.mp4'],['idle',false,'lia-parada.mp4']
 ]){
  a.setMode(phase);a.setVoice(vocal,true);await Promise.resolve();
  assert.equal(source(),a.shown);
  assert.equal(source().dataset.source,'/static/videos/'+file);
  assert.ok(source().muted&&!source().paused);
 }
 a.useCharacter(dock,true);
 assert.equal(source(),null);
 assert.ok([...a.clips.values()].every(c=>c.paused));
 a.useCharacter(dock,false);await Promise.resolve();
 assert.equal(source(),first);
 close();assert.ok(detached);assert.equal(a.mirrorCharacter,null);
 a.useCharacter(null);assert.equal(a.shown,first);
});

test('a failed expression switch stops the old talking loop and reveals the portrait',async t=>{
 const a=avatar(t);await Promise.resolve();
 a.setMode('speaking');a.setVoice(true);await Promise.resolve();
 const talking=a.shown;
 a.clips.get('idle').play=async()=>{throw Error('Playback blocked');};
 a.setMode('idle');await Promise.resolve();await Promise.resolve();
 assert.equal(a.shown,null);assert.equal(talking.paused,true);
 assert.ok(!talking.classes.has('is-visible'));
 a.setMode('listening');await Promise.resolve();
 assert.equal(a.shown,a.clips.get('listening'));
});
