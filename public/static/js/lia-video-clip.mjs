// Free local video export: a camera animation of one AI-generated still, not
// a temporal generative model. No paid video requests or remote recording.
export async function animateStill(url,{seconds=5,progress=()=>{}}={}){
 if(typeof MediaRecorder==='undefined'||!HTMLCanvasElement.prototype.captureStream)throw Error('Este navegador não permite exportar vídeo local. Use Chrome ou Edge.');
 const type=['video/webm;codecs=vp8','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
 if(!type)throw Error('Exportação WebM indisponível neste navegador.');
 if(!url.startsWith('/api/workspace/image/'))throw Error('Imagem de origem inválida.');
 const img=new Image();img.src=url;await img.decode();
 const canvas=document.createElement('canvas');canvas.width=720;canvas.height=720;const ctx=canvas.getContext('2d');
 if(!ctx)throw Error('Não foi possível iniciar o vídeo.');
 const duration=Math.max(3,Math.min(8,seconds))*1000,stream=canvas.captureStream(24);let recorder;
 try{
  recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:2200000});
  const chunks=[];const done=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>resolve(new Blob(chunks,{type:'video/webm'}));recorder.onerror=()=>reject(Error('Falha ao gravar o clipe.'));});
  const draw=p=>{const z=1+0.12*p,s=Math.max(canvas.width/img.width,canvas.height/img.height)*z,w=img.width*s,h=img.height*s;ctx.fillStyle='#101521';ctx.fillRect(0,0,720,720);ctx.drawImage(img,(720-w)/2,(720-h)/2,w,h);};
  draw(0);recorder.start(250);const start=performance.now();
  // Timers work even when requestAnimationFrame pauses on a background tab;
  // browser throttling can still affect video smoothness.
  while(performance.now()-start<duration&&recorder.state==='recording'){const p=Math.min(1,(performance.now()-start)/duration);draw(p);progress(p);await new Promise(r=>setTimeout(r,42));}
  draw(1);if(recorder.state!=='inactive')recorder.stop();const blob=await done;
  if(!blob.size)throw Error('O navegador não produziu um arquivo de vídeo.');
  return blob;
 }finally{if(recorder?.state==='recording')recorder.stop();for(const track of stream.getTracks())track.stop();}
}
