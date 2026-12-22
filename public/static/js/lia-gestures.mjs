// Webcam frames stay in this module. Only the pinned detector and runtime are fetched.
const CDN='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/';
const MODEL='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const digests={
 'vision_bundle.mjs':'de83c48ff329717a27aeb528d5ef5f47f077c628a5302dc483aca5b513e7464b',
 'wasm/vision_wasm_internal.js':'6f6b86509cf9e163ea1cfec7edc8cf53732699c04781e4c21c557c1ba402310e',
 'wasm/vision_wasm_internal.wasm':'cb3ec20026a9aecc2a81a93c25630ceb5389297ddb7a5f0bd61dd09cde606b9b',
 'wasm/vision_wasm_nosimd_internal.js':'9f8fc960e363f0fb2f42f7937b97ae9cf9a5630490f71031fa90caa9bb121938',
 'wasm/vision_wasm_nosimd_internal.wasm':'924274fcd5ac8985f6570a8573e7971b7bd2d580ba1b8f3beb0ba8f95db6347c',
 [MODEL]:'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'
};
async function asset(path,session,type){
 const {signal}=session.abort;
 const response=await fetch(path===MODEL?MODEL:CDN+path,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
 if(!response.ok)throw Error('download');
 const data=await response.arrayBuffer();
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
 if(sha!==digests[path]||signal.aborted)throw Error('integrity');
 if(!type)return new Uint8Array(data);
 const url=URL.createObjectURL(new Blob([data],{type}));
 session.urls.push(url);
 return url;
}
async function engine(session){
 const js='text/javascript';
 const {HandLandmarker,FilesetResolver}=await import(await asset('vision_bundle.mjs',session,js));
 const wasm='wasm/vision_wasm_'+(await FilesetResolver.isSimdSupported()?'':'nosimd_')+'internal';
 const [wasmLoaderPath,wasmBinaryPath,modelAssetBuffer]=await Promise.all([
  asset(wasm+'.js',session,js),asset(wasm+'.wasm',session,'application/wasm'),asset(MODEL,session)
 ]);
 return HandLandmarker.createFromOptions({wasmLoaderPath,wasmBinaryPath},{
  baseOptions:{modelAssetBuffer,delegate:'CPU'},runningMode:'VIDEO',numHands:1,
  minHandDetectionConfidence:.6,minHandPresenceConfidence:.6,minTrackingConfidence:.55
 });
}

const targets=[[.5,.46],[.72,.33],[.31,.58]];
const chains=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

// Separate the exercise from DOM events. A pinch can only score a target.
export function trainer(finger=false){
 let score=0,anchor=null,pressed=null,last=null;
 return (hand,width,height,now)=>{
  const unit=Math.min(width,height);
  const [x,y]=targets[score%targets.length];
  const target={x:x*width,y:y*height,radius:unit*.089};
  const gap=hand?.length===21?Math.max(distance(hand[0],hand[9]),distance(hand[5],hand[17])):0;
  if(!gap||gap<unit*.085||last!==null&&now-last>550){
   anchor=pressed=null;last=now;
   return {target,score,hint:'Mostre uma mão inteira, com os dedos para cima.'};
  }
  last=now;
  const tip=hand[8],pinch=distance(tip,hand[4])/gap;
  if(finger){
   const straight=i=>hand[i].y<hand[i-2].y-.12*gap&&distance(hand[0],hand[i])>distance(hand[0],hand[i-2]);
   const pointing=straight(8)&&![12,16,20].some(straight);
   const onTarget=pointing&&distance(tip,target)<=target.radius;
   if(!onTarget||!anchor||distance(tip,anchor)>.024*unit){
    pressed=onTarget?now:null;anchor=onTarget?tip:null;
   }
   const progress=pressed===null?0:Math.min(1,(now-pressed)/1100);
   if(progress===1){score++;pressed=anchor=null;}
   const hint=!pointing?'Levante só o indicador e dobre os outros dedos.':
    onTarget?'Mantenha o dedo parado até o círculo fechar.':'Leve a ponta do indicador até o círculo.';
   return {target,score,hint,anchor:pointing?tip:null,onTarget,progress,complete:score===targets.length};
  }
  let hit=false;
  if(pinch>=.43){
   if(pressed!==null){
    const duration=now-pressed;
    hit=duration>=65&&duration<520&&distance(anchor,target)<=target.radius;
    pressed=anchor=null;
    if(hit)score++;
   }
   if(!hit&&tip.y<hand[6].y-.12*gap)anchor=tip;
   else anchor=null;
  }else if(anchor&&pressed===null&&pinch<.26)pressed=now;
  const onTarget=!!anchor&&distance(anchor,target)<=target.radius;
  const hint=hit?'Acertou!':pressed!==null?'Solte a pinça.':onTarget?'Junte o indicador e o polegar e solte rápido.':'Leve a ponta do indicador até o círculo.';
  return {target,score,hint,anchor,onTarget,complete:score===targets.length};
 };
}

function paint(ctx,video,landmarks,exercise,now){
 const {width:w,height:h}=ctx.canvas,unit=Math.min(w,h);
 ctx.save();ctx.translate(w,0);ctx.scale(-1,1);ctx.drawImage(video,0,0,w,h);ctx.restore();
 const hand=landmarks?.map(p=>({x:(1-p.x)*w,y:p.y*h}));
 const result=exercise(hand,w,h,now);
 const ring=({x,y},r,color,solid=false)=>{
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
  if(solid){ctx.fillStyle=color;ctx.fill();}
  else{ctx.strokeStyle=color;ctx.stroke();}
 };
 if(hand){
  ctx.strokeStyle='#f6eeffb0';ctx.lineWidth=unit*.004;
  for(const chain of chains){
   ctx.beginPath();
   for(const i of chain)ctx.lineTo(hand[i].x,hand[i].y);
   ctx.stroke();
  }
  for(const pt of hand)ring(pt,unit*.007,'#d9cdff',true);
 }
 const {target,anchor,onTarget}=result;
 const color=onTarget?'#73ffcd':'#fff';
 ring(target,target.radius,'#382171a6',true);
 ctx.lineWidth=unit*.009;
 ring(target,target.radius,color);ring(target,target.radius*.46,color);
 if(result.progress){
  ctx.beginPath();ctx.arc(target.x,target.y,target.radius*1.22,-Math.PI/2,Math.PI*(2*result.progress-.5));
  ctx.lineWidth=unit*.015;ctx.strokeStyle='#73ffcd';ctx.stroke();
 }
 if(anchor){
  ring(anchor,unit*.022,'#281855',true);
  ring(anchor,unit*.013,'#73ffcd',true);
 }
 return result;
}

export function setupGestures(by,{floating,dialog}){
 const intro=by('gestureIntro'),stage=by('gestureStage'),canvas=by('gestureView'),video=by('gestureVideo');
 const button=by('gestureStart'),feedback=by('gestureStatus'),initial=feedback.textContent;
 const browse=by('gestureBrowse'),notice=by('gestureBrowseStatus');
 let live,finger=true,training=false;
 function choose(practice,oneFinger){
  stop();training=practice;finger=oneFinger;
  for(const [id,selected] of [['Sites',!training],['Train',training],['Finger',finger],['Pinch',!finger]]){
   by('gesture'+id).setAttribute('aria-pressed',String(selected));
  }
  by('gestureComputer').hidden=by('gestureCompanion').hidden=training;
  by('gestureMethod').hidden=by('gesturePractice').hidden=!training;
  by('gestureLabel').textContent=training?'Treino no navegador':'Controle por webcam';
  by('gestureTitle').innerHTML=training?'Mova a mão.<br>Acerte os alvos.':'Um dedo.<br>Várias abas.';
  by('gestureHint').textContent=!training?'Aponte para um link ou uma aba. Segure por 1,1 segundo até o círculo fechar.':
   finger?'Levante só o indicador e pare sobre cada círculo por 1,1 segundo.':'Aponte o indicador e faça uma pinça com o polegar para clicar.';
 }
 by('gestureSites').onclick=()=>choose(false,finger);
 by('gestureTrain').onclick=()=>choose(true,finger);
 by('gestureFinger').onclick=()=>choose(true,true);
 by('gesturePinch').onclick=()=>choose(true,false);
 if(!floating?.browse){
  browse.disabled=true;
  notice.textContent='Para acompanhar outros sites, use Chrome ou Edge no computador. O treino funciona sem a janela flutuante.';
 }else if(new URLSearchParams(location.search).get('acompanhar')==='1'){
  notice.textContent='Com o programa aberto, escolha Janela e selecione o navegador. Mantenha a aba da LIA aberta.';
 }
 browse.onclick=async()=>{
  stop();
  if(await floating.browse()){if(dialog.open)dialog.close();}
  else notice.textContent='Não consegui abrir a janela. Permita a janela flutuante ou tente novamente no Chrome ou Edge.';
 };
 function status(value){if(feedback.textContent!==value)feedback.textContent=value;}
 function stop(message=initial){
  const current=live;live=null;
  if(current){
   current.abort.abort();cancelAnimationFrame(current.frame);clearTimeout(current.timeout);
   current.stream?.getTracks().forEach(track=>track.stop());
   video.pause();video.srcObject=null;
   canvas.width=canvas.width;
   try{current.engine?.close();}catch{}
   current.urls.forEach(url=>URL.revokeObjectURL(url));
  }
  intro.hidden=false;stage.hidden=true;button.textContent='Treinar com a câmera';status(message);
 }
 function stopped(){stop('Treino encerrado. Câmera desligada.');}
 button.onclick=async()=>{
  if(live){stopped();return;}
  if(!navigator.mediaDevices?.getUserMedia||!window.crypto?.subtle){
   status('Use um navegador atualizado com câmera e acesso por HTTPS.');return;
  }
  const session=live={abort:new AbortController(),urls:[]};
  let problem='Não foi possível abrir a câmera. Confira a permissão e feche outros apps que usam a webcam.';
  try{
   button.textContent='Cancelar';status('Permita o uso da câmera para treinar.');
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
   if(live!==session){stream.getTracks().forEach(t=>t.stop());return;}
   session.stream=stream;
   stream.getVideoTracks()[0].onended=()=>{if(live===session)stop('Sinal da câmera interrompido.');};
   session.timeout=setTimeout(()=>{if(live===session)stop('O treino demorou para carregar. Confira a conexão e tente novamente.');},60000);
   video.srcObject=stream;await video.play();
   if(live!==session)return;
   problem='Não foi possível carregar o detector. Confira a conexão e o suporte a WebGL do navegador.';
   status('Carregando o detector local. A imagem fica neste aparelho.');
   const model=await engine(session);
   if(live!==session){model.close();return;}
   session.engine=model;
   clearTimeout(session.timeout);
   const ctx=canvas.getContext('2d',{alpha:false}),exercise=trainer(finger);
   intro.hidden=true;stage.hidden=false;
   button.textContent='Desligar câmera';by('gestureScore').textContent='0 de 3';
   let last=-1,stamp=-1,signal=performance.now();
   function update(now){
    if(live!==session)return;
    try{
     if(video.readyState>=2&&video.currentTime!==last&&now-stamp>=36){
      last=video.currentTime;stamp=signal=now;
      if(canvas.width!==video.videoWidth||canvas.height!==video.videoHeight){
       canvas.width=video.videoWidth;canvas.height=video.videoHeight;
      }
      const points=model.detectForVideo(video,now).landmarks[0];
      const result=paint(ctx,video,points,exercise,now);
      status(result.hint);
      const count=result.score+' de 3';
      if(by('gestureScore').textContent!==count)by('gestureScore').textContent=count;
      if(result.complete){stop('Você acertou os 3 alvos! Câmera desligada.');return;}
     }else if(now-signal>6000){stop('Sinal da câmera interrompido.');return;}
     session.frame=requestAnimationFrame(update);
    }catch{stop('Erro ao ler a mão. A câmera foi desligada.');}
   }
   session.frame=requestAnimationFrame(update);
  }catch(err){
   if(live===session)stop(err.name==='NotAllowedError'?'Acesso à câmera negado. Autorize a câmera nas permissões do site para treinar.':problem);
  }
 };
 by('gestureDownload').addEventListener('click',()=>{if(live)stopped();});
 window.addEventListener('pagehide',()=>{if(live)stopped();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&live)stopped();});
 return stop;
}
