// Browser-only assembly of actual generated clips. No simulated movement or silent duplicate frames.
import {MAX_PROJECT_SCENES} from './lia-video-project.mjs';
function waitEvent(el,event,ms=20000,signal){
 return new Promise((resolve,reject)=>{
  let timer;const clean=()=>{clearTimeout(timer);el.removeEventListener(event,ok);el.removeEventListener('error',bad);signal?.removeEventListener('abort',cancel);};
  const ok=()=>{clean();resolve();},bad=()=>{clean();reject(Error('Falha ao decodificar mídia.'));},cancel=()=>{clean();reject(Error('Montagem cancelada.'));};
  if(signal?.aborted)return cancel();
  el.addEventListener(event,ok,{once:true});el.addEventListener('error',bad,{once:true});signal?.addEventListener('abort',cancel,{once:true});timer=setTimeout(()=>{clean();reject(Error('Tempo limite da mídia.'));},ms);
 });
}
async function loadVideo(url,signal){
 const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';
 const loaded=waitEvent(v,'loadeddata',20000,signal);v.src=url;v.load();await loaded;
 if(!Number.isFinite(v.duration)||v.duration<=0||!v.videoWidth||!v.videoHeight)throw Error('Clipe inválido.');
 return v;
}
export async function lastFrame(url,signal){
 const v=await loadVideo(url,signal);
 try{
  const time=Math.max(0,v.duration-0.12);if(time>0.01){const seek=waitEvent(v,'seeked',15000,signal);v.currentTime=time;await seek;}
  const c=document.createElement('canvas');const scale=Math.min(1,768/Math.max(v.videoWidth,v.videoHeight));c.width=Math.max(2,Math.round(v.videoWidth*scale));c.height=Math.max(2,Math.round(v.videoHeight*scale));c.getContext('2d').drawImage(v,0,0,c.width,c.height);
  return await new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(Error('Quadro final indisponível.')),'image/jpeg',0.87));
 }finally{v.removeAttribute('src');v.load();}
}
export async function joinVideoClips(urls,{signal,onProgress=()=>{}}={}){
 if(!Array.isArray(urls)||urls.length<2||urls.length>MAX_PROJECT_SCENES)throw Error('Selecione de 2 a '+MAX_PROJECT_SCENES+' cenas.');
 if(document.hidden)throw Error('Mantenha a aba da LIA visível durante a montagem.');
 if(typeof MediaRecorder==='undefined'||!HTMLCanvasElement.prototype.captureStream)throw Error('Navegador sem suporte à montagem. Baixe as cenas separadamente.');
 const mime=['video/mp4;codecs=avc1.42001f','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
 if(!mime)throw Error('Formato de exportação indisponível.');
 const videos=[];let recorder,stream,raf=0,visibility;
 try{
  for(const url of urls)videos.push(await loadVideo(url,signal));
  if(signal?.aborted||document.hidden)throw Error('Montagem interrompida.');
  const canvas=document.createElement('canvas');canvas.width=videos[0].videoWidth;canvas.height=videos[0].videoHeight;const ctx=canvas.getContext('2d');
  stream=canvas.captureStream(30);recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4000000});const chunks=[];
  const done=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType||mime}));recorder.onerror=()=>reject(Error('Erro na gravação da montagem.'));});done.catch(()=>{});
  const controller=new AbortController();const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});
  visibility=()=>{if(document.hidden)controller.abort();};document.addEventListener('visibilitychange',visibility);
  try{
   for(let i=0;i<videos.length;i++){
    if(controller.signal.aborted)throw Error('Montagem interrompida. Mantenha a aba visível.');
    const v=videos[i];onProgress(i+1,videos.length);
    const draw=()=>{ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);const scale=Math.min(canvas.width/v.videoWidth,canvas.height/v.videoHeight),w=v.videoWidth*scale,h=v.videoHeight*scale;ctx.drawImage(v,(canvas.width-w)/2,(canvas.height-h)/2,w,h);};
    draw();const ended=waitEvent(v,'ended',Math.ceil(v.duration*1000)+20000,controller.signal);ended.catch(()=>{});
    await v.play();
    if(i===0)recorder.start(500);else recorder.resume();
    const frame=()=>{draw();if(!v.ended&&!controller.signal.aborted)raf=requestAnimationFrame(frame);};frame();await ended;cancelAnimationFrame(raf);draw();
    if(i<videos.length-1)recorder.pause();
   }
   recorder.stop();const blob=await done;if(!blob.size)throw Error('Montagem vazia.');return {blob,format:blob.type.includes('mp4')?'mp4':'webm'};
  }finally{signal?.removeEventListener('abort',abort);}
 }finally{cancelAnimationFrame(raf);if(visibility)document.removeEventListener('visibilitychange',visibility);if(recorder&&recorder.state!=='inactive')try{recorder.stop();}catch{}stream?.getTracks().forEach(t=>t.stop());for(const v of videos){v.pause();v.removeAttribute('src');v.load();}}
}
