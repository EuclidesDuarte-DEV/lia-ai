// Independent Kokoro client. No speech is stored or transmitted to a voice service.
let worker,ready,sequence=0,prepared=false;const pending=new Map();
function reset(error){if(worker)worker.terminate();worker=null;ready=null;prepared=false;for(const p of pending.values()){clearTimeout(p.timer);p.reject(error);}pending.clear();}
function call(data,timeout){return new Promise((resolve,reject)=>{const id=++sequence;const timer=setTimeout(()=>reset(Error('Kokoro: tempo limite excedido')),timeout);pending.set(id,{resolve,reject,timer});worker.postMessage({...data,id});});}
export function prepare(){if(ready)return ready;worker=new Worker('/static/js/lia-paradee-wasm.js?v=lia4',{type:'module'});
worker.onmessage=({data})=>{if(data.type==='progress')return;const id=data.id??(data.type==='ready'||data.type==='error'?pending.keys().next().value:undefined);const p=pending.get(id);if(!p)return;clearTimeout(p.timer);pending.delete(id);if(data.type==='error'){p.reject(Error(data.message||data.detail||'Falha na voz neural'));reset(Error('Kokoro indisponível'));}else {if(data.type==='ready')prepared=true;p.resolve(data);}};
worker.onerror=()=>reset(Error('Não foi possível carregar Kokoro'));ready=call({type:'prepare',mode:'wasm'},30000).catch(e=>{reset(e);throw e;});return ready;}
export const isPrepared=()=>prepared;
export async function synthesize(text){await prepare();const data=await call({type:'speak',text:String(text).slice(0,360),style:'natural',mode:'wasm',speed:1.03},16000);
const blob=new Blob([data.buffer],{type:'audio/wav'});const view=new DataView(data.buffer);if(view.byteLength<2044)throw Error('Áudio neural vazio');const hz=view.getUint32(24,true);if(hz<8000||hz>48000)throw Error('Áudio inválido');const step=Math.max(1,Math.floor(hz*.04));const active=[];for(let start=44;start+1<view.byteLength;start+=step*2){let peak=0;for(let i=start;i+1<Math.min(view.byteLength,start+step*2);i+=2)peak=Math.max(peak,Math.abs(view.getInt16(i,true)));active.push(peak>180?1:0);}
if(!active.includes(1))throw Error('O modelo produziu áudio silencioso.');return {audio_url:URL.createObjectURL(blob),speech_activity:{interval_ms:40,active},local:true};}

// Keep the text response independent of voice preparation.
// The fallback uses an installed local Portuguese voice, never an external TTS API.
export async function speakLocal(text,signal,onStart,onActivity){
 if(signal?.aborted)return;
 if(!globalThis.speechSynthesis||!globalThis.SpeechSynthesisUtterance)throw Error('Voz local indisponível neste navegador.');
 const speech=globalThis.speechSynthesis;
 let voices=speech.getVoices();
 if(!voices.length){await new Promise(resolve=>{const timeout=setTimeout(done,800);function done(){clearTimeout(timeout);speech.removeEventListener('voiceschanged',done);resolve();}speech.addEventListener('voiceschanged',done,{once:true});});voices=speech.getVoices();}
 if(signal?.aborted)return;
 const options=voices.filter(v=>v.localService&&/^pt(?:[-_]|$)/i.test(v.lang));
 const voice=options.find(v=>/pt[-_]br/i.test(v.lang)&&/maria|francisca|luciana|female|fernanda/i.test(v.name))||options.find(v=>/pt[-_]br/i.test(v.lang))||options[0];
 if(!voice)throw Error('Nenhuma voz portuguesa local está instalada. Use o Kokoro ou instale uma voz pt-BR no dispositivo.');
 await new Promise((resolve,reject)=>{
  const utterance=new SpeechSynthesisUtterance(text);utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=1;
  let finished=false,started=false;const timer=setTimeout(()=>{finish(Error('Tempo limite da voz local.'));speech.cancel();},45000);const startTimer=setTimeout(()=>{finish(Error('O navegador não iniciou a voz. Toque em Ouvir última resposta.'));speech.cancel();},5000);
  function abort(){finish();speech.cancel();}
  function finish(error){if(finished)return;finished=true;onActivity?.(false);clearTimeout(timer);clearTimeout(startTimer);signal?.removeEventListener('abort',abort);error?reject(error):resolve();}
  utterance.onstart=()=>{if(finished)return;started=true;clearTimeout(startTimer);onStart?.();onActivity?.(true);};
  utterance.onpause=()=>{if(started&&!finished)onActivity?.(false);};utterance.onresume=()=>{if(started&&!finished)onActivity?.(true);};utterance.onend=()=>finish(started?undefined:Error('A voz terminou sem iniciar. Toque em Ouvir última resposta.'));utterance.onerror=e=>finish(Error('Voz local: '+e.error));
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return;}speech.speak(utterance);
 });
}
export function hasLocalPortugueseVoice(){
 try{return !!globalThis.speechSynthesis?.getVoices().some(v=>v.localService&&/^pt(?:[-_]|$)/i.test(v.lang));}catch{return false;}
}
// Bound neural wait only when an installed Portuguese voice can actually substitute.
// Do not leave an abandoned synthesis running or leak the resulting object URL.
export async function voiceJob(text){
 const fallback=detail=>({fallback:true,phrase:text,detail});
 const local=hasLocalPortugueseVoice();
 if(local&&!isPrepared()){
  void prepare().catch(()=>{});
  return fallback('Dora aquecendo em segundo plano.');
 }
 if(!local){try{return await synthesize(text);}catch(error){return fallback(error.message);}}
 let timer,abandoned=false;
 const job=synthesize(text).then(value=>{if(abandoned){if(value.local)URL.revokeObjectURL(value.audio_url);return fallback('Síntese neural excedeu a espera rápida.');}return value;},error=>fallback(error.message));
 try{return await Promise.race([job,new Promise(resolve=>{timer=setTimeout(()=>{abandoned=true;reset(Error('Síntese neural lenta; usando voz local.'));resolve(fallback('Síntese neural lenta; usando voz local.'));},1800);})]);}
 finally{clearTimeout(timer);}
}

// Reuse one media element on iOS: a new Audio() per sentence can lose autoplay permission.
// Unlock only during a trusted tap/keypress. The silent WAV contains no user data.
let player,unlocked=false,unlocking=null;
export function audioPlayer(){
 if(!player){player=new Audio();player.preload='auto';player.playsInline=true;player.setAttribute('playsinline','');}
 return player;
}
export function markAudioBlocked(){unlocked=false;}
export function unlockAudio(){
 try{
  // Optional Safari Audio Session: playback rather than ambient, when supported.
  if(navigator.audioSession)navigator.audioSession.type='playback';
 }catch{}
 if(unlocked)return Promise.resolve(true);
 if(unlocking)return unlocking;
 const a=audioPlayer();
 if(!a.paused&&!a.ended)return Promise.resolve(true);
 const buffer=new ArrayBuffer(44+1600),v=new DataView(buffer);
 for(const [i,s] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])for(let j=0;j<s.length;j++)v.setUint8(i+j,s.charCodeAt(j));
 v.setUint32(4,1636,true);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);v.setUint32(40,1600,true);
 const url=URL.createObjectURL(new Blob([buffer],{type:'audio/wav'}));a.src=url;a.muted=false;a.volume=1;
 unlocking=Promise.resolve(a.play()).then(()=>{unlocked=true;return true;},()=>false).finally(()=>{if(a.src===url){a.pause();a.removeAttribute('src');}URL.revokeObjectURL(url);unlocking=null;});
 return unlocking;
}
export async function waitForUnlock(){if(unlocking)await unlocking;}
