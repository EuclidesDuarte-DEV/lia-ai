import test from 'node:test';
import assert from 'node:assert/strict';
import { LiaAvatar } from '../public/static/js/lia-avatar.mjs';
import { speakLocal } from '../public/static/js/lia-browser-voice.mjs';

class Clip extends EventTarget {
  dataset = {}; attrs = {}; paused = true; src = '';
  classList = { add: () => {}, remove: () => {} };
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
  return new LiaAvatar(root);
}
test('avatar chooses both thinking clips on different turns and stays silent for text-only replies', t=>{
  const a=avatar(t);
  assert.match(a.root.dataset.avatarSrc,/lia-parada/);
  a.setMode('thinking');assert.match(a.root.dataset.avatarSrc,/pensando-mudo/);
  a.setMode('thinking');assert.match(a.root.dataset.avatarSrc,/pensando-mudo/);
  a.setMode('idle');a.setMode('thinking');assert.match(a.root.dataset.avatarSrc,/pensando-v2/);
  a.setMode('listening');assert.match(a.root.dataset.avatarSrc,/ouvindo/);
  a.setMode('speaking');assert.equal(a.active,'idle');
  assert.ok([...a.clips.values()].every(c=>c.muted && c.loop && c.playsInline));
});
test('Kokoro drives speech through real playback state, including quiet and interrupted audio', t=>{
  const a=avatar(t),audio=new EventTarget();
  Object.assign(audio,{paused:false,ended:false,muted:false,volume:1,readyState:4,currentTime:0});
  a.setMode('speaking');
  a.beginAudioMotion(audio,{interval_ms:40,active:[1,0,0,0,0,0,1]});
  assert.equal(a.active,'speaking');
  audio.currentTime=.2;audio.dispatchEvent(new Event('timeupdate'));assert.equal(a.active,'idle');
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
