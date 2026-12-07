// Independent Kokoro client. No speech is stored or transmitted to a voice service.
let worker,ready,sequence=0;const pending=new Map();
function reset(error){if(worker)worker.terminate();worker=null;ready=null;for(const p of pending.values()){clearTimeout(p.timer);p.reject(error);}pending.clear();}
function call(data,timeout){return new Promise((resolve,reject)=>{const id=++sequence;const timer=setTimeout(()=>reset(Error('Kokoro: tempo limite excedido')),timeout);pending.set(id,{resolve,reject,timer});worker.postMessage({...data,id});});}
export function prepare(){if(ready)return ready;worker=new Worker('/static/js/lia-kokoro-worker.js?v=lia2',{type:'module'});
worker.onmessage=({data})=>{if(data.type==='progress')return;const id=data.id??(data.type==='ready'||data.type==='error'?pending.keys().next().value:undefined);const p=pending.get(id);if(!p)return;clearTimeout(p.timer);pending.delete(id);if(data.type==='error'){p.reject(Error(data.detail||'Falha Kokoro'));reset(Error('Kokoro indisponível'));}else p.resolve(data);};
worker.onerror=()=>reset(Error('Não foi possível carregar Kokoro'));ready=call({type:'prepare',mode:'wasm'},120000).catch(e=>{reset(e);throw e;});return ready;}
export async function synthesize(text){await prepare();const data=await call({type:'speak',text:String(text).slice(0,360),style:'natural',mode:'wasm'},45000);
const blob=new Blob([data.buffer],{type:'audio/wav'});const view=new DataView(data.buffer);const hz=view.getUint32(24,true);const step=Math.max(1,Math.floor(hz*.04));const active=[];for(let start=44;start+1<view.byteLength;start+=step*2){let peak=0;for(let i=start;i+1<Math.min(view.byteLength,start+step*2);i+=2)peak=Math.max(peak,Math.abs(view.getInt16(i,true)));active.push(peak>180?1:0);}
return {audio_url:URL.createObjectURL(blob),speech_activity:{interval_ms:40,active},local:true};}
