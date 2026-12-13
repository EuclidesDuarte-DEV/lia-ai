// Explicit, revocable capture. Frames remain local until an explicit visual question.
export function captureAvailability(media,doc=globalThis.document){
 if(typeof media?.getDisplayMedia!=='function')return {ok:false,code:'API_UNAVAILABLE',message:'Este navegador não oferece captura de tela. Para ver outros apps, use a LIA nativa instalada e autorize a captura pelo sistema. O vídeo flutuante não compartilha a tela.'};
 const policy=doc?.permissionsPolicy||doc?.featurePolicy;
 if(policy?.allowsFeature&&policy.features?.().includes('display-capture')&&!policy.allowsFeature('display-capture'))return {ok:false,code:'POLICY_BLOCKED',message:'A política desta página bloqueia a captura de tela. Abra a LIA diretamente no navegador.'};
 return {ok:true,code:'AVAILABLE',message:'A captura depende da autorização do sistema.'};
}
export function captureFailure(error){
 switch(error?.name){
 case 'NotAllowedError':return {code:'NOT_ALLOWED',message:'A tela não foi autorizada: permissão negada, cancelada ou bloqueada pelo navegador. Toque novamente para tentar.'};
 case 'InvalidStateError':return {code:'GESTURE_REQUIRED',message:'Volte à aba da LIA e toque no botão para conceder a permissão.'};
 case 'NotSupportedError':return {code:'NOT_SUPPORTED',message:'Este navegador não permite iniciar a captura de tela.'};
 case 'NotReadableError':return {code:'NOT_READABLE',message:'O sistema não disponibilizou a imagem da tela selecionada.'};
 case 'NotFoundError':return {code:'NO_SURFACE',message:'Nenhuma tela compartilhável foi encontrada.'};
 default:return {code:'CAPTURE_FAILED',message:'Não foi possível iniciar a captura. Tente autorizar novamente.'};
 }
}
export function screenQuestion(text,{sharing=true}={}){
 const s=String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(/\b(?:nao|nunca|sem)\s+(?:olhe|veja|analise|leia|observe|use|compartilhe)\b/.test(s))return false;
 if(/^(?:lia[, ]+)?(?:(?:voce )?(?:conseguiu )?(?:perceber|percebeu|viu) que (?:eu )?(?:mudei|troquei) de (?:aba|app|aplicativo|janela)|o que (?:voce )?esta vendo agora)\b/.test(s))return true;
 if(sharing&&/^(?:lia[, ]+)?(?:o que significa (?:esse|este) erro|(?:me )?ajud[ae] (?:a )?preencher (?:esse|este) formulario|(?:me )?explique (?:essa|esta) pagina)\b/.test(s))return true;
 if(sharing&&/^(?:lia[, ]+)?(?:onde (?:eu )?preciso clicar|o que (?:eu )?estou vendo agora|(?:me )?ajud[ae] (?:a |aqui )?preencher (?:este|esse) formulario|(?:me )?(?:explic[aer]+|analis[aer]+) (?:esse|este) (?:erro|codigo))\b/.test(s))return true;
 if(/^(?:lia[, ]+)?(?:onde (?:eu )?clic[oar]|o que (?:voce )?(?:esta vendo|ve|aparece|apareceu)|o que (?:eu )?faco agora|qual (?:e )?o proximo passo)\b/.test(s))return true;
 return /\b(?:tela|aba|janela|pagina)\b/.test(s)&&/\b(?:minha|essa|esta|nessa|nesta|aqui|outra|compartilhad[ao]|na tela|da tela|na aba|da aba)\b/.test(s)&&/\b(?:olh\w*|vej\w*|ver|analis\w*|lei[ao]|leia|observ\w*|mostr\w*|ajud\w*|explic\w*|o que|qual|como|onde|consegue|esta|tem)\b/.test(s);
}
export function createScreenShare({media=globalThis.navigator?.mediaDevices,doc=globalThis.document,notify=()=>{}}={}){
 let stream=null,video=null,generation=0,pending=false;
 const availability=()=>captureAvailability(media,doc);
 const supported=()=>availability().ok;
 const active=()=>!!stream?.getVideoTracks().some(t=>t.readyState==='live');
 function stop(){
  ++generation;pending=false;
  const old=stream;stream=null;
  if(video){video.pause();video.srcObject=null;video=null;}
  old?.getTracks().forEach(t=>t.stop());
  notify({active:false,pending:false,message:'Tela não compartilhada.'});
 }
 async function start(source=media,{simple=false,wholeDisplay=false}={}){
  if(active()||pending)return false;
  const capability=captureAvailability(source,doc);if(!capability.ok){notify({active:false,pending:false,...capability});return false;}
  const token=++generation;pending=true;
  notify({active:false,pending:true,message:wholeDisplay?'Autorize Tela inteira no seletor do sistema. Você pode encerrar a qualquer momento.':'Escolha Janela do navegador ou Tela inteira para acompanhar as mudanças. Compartilhe somente o necessário.'});
  try{
   const options=simple?{video:true,audio:false}:wholeDisplay?{video:{displaySurface:'monitor'},audio:false,monitorTypeSurfaces:'include'}:{video:{displaySurface:'window',frameRate:{ideal:5,max:10}},audio:false,preferCurrentTab:false,selfBrowserSurface:'exclude',monitorTypeSurfaces:'include',surfaceSwitching:'include'};
   const chosen=await source.getDisplayMedia(options);
   if(token!==generation){chosen.getTracks().forEach(t=>t.stop());return false;}
   stream=chosen;const track=stream.getVideoTracks()[0];
   if(!track||track.readyState!=='live')throw Error('Nenhuma aba selecionada.');
   const surface=track.getSettings?.().displaySurface||'unknown';
   if(wholeDisplay&&(surface==='browser'||surface==='window')){stop();notify({active:false,pending:false,code:surface==='browser'?'TAB_ONLY':'WINDOW_ONLY',message:surface==='browser'?'O navegador autorizou somente uma aba.':'O navegador autorizou somente uma janela.'});return false;}
   track.addEventListener('ended',()=>{if(token===generation)stop();},{once:true});
   const report=()=>{if(token!==generation)return;const actual=track.getSettings?.().displaySurface||'unknown';notify({active:true,pending:false,paused:track.muted,surface:actual,message:track.muted?'Captura pausada pelo sistema. A LIA não recebe imagens enquanto estiver pausada.':actual==='monitor'?'Tela inteira compartilhada. A LIA analisa somente quando você pergunta. Evite dados privados.':actual==='window'?'Janela autorizada. Somente esta janela é visível.':actual==='browser'?'Apenas uma aba autorizada.': 'Captura autorizada; o navegador não informa se abrange toda a tela.'});};
   track.addEventListener('mute',report);track.addEventListener('unmute',report);
   video=doc.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=stream;
   let playTimer;try{await Promise.race([video.play(),new Promise((_,reject)=>{playTimer=setTimeout(()=>reject(Object.assign(Error('Sem reprodução da captura'),{name:'NotReadableError'})),8000);})]);}finally{clearTimeout(playTimer);}if(token!==generation)return false;
   pending=false;report();return true;
  }catch(error){
   if(token!==generation)return false;
   stop();notify({active:false,pending:false,...captureFailure(error)});return false;
  }
 }
 function frame(){
  if(!active()||stream.getVideoTracks().some(t=>t.muted)||!video||video.readyState<2||!video.videoWidth||!video.videoHeight)throw Error('A tela não está disponível. Compartilhe uma aba e tente novamente.');
  const c=doc.createElement('canvas'),ratio=Math.min(1,1440/Math.max(video.videoWidth,video.videoHeight));
  c.width=Math.max(1,Math.round(video.videoWidth*ratio));c.height=Math.max(1,Math.round(video.videoHeight*ratio));
  const ctx=c.getContext('2d',{alpha:false});ctx.drawImage(video,0,0,c.width,c.height);
  let image=c.toDataURL('image/jpeg',0.82);
  if(image.length>380000){c.width=Math.max(1,Math.round(c.width*.7));c.height=Math.max(1,Math.round(c.height*.7));ctx.drawImage(video,0,0,c.width,c.height);image=c.toDataURL('image/jpeg',.65);}
  c.width=c.height=1;
  if(!image.startsWith('data:image/jpeg;base64,')||image.length>380000)throw Error('A captura excedeu o limite. Compartilhe uma janela menor.');
  return image;
 }
 async function freshFrame(){
  if(!active())throw Error('Compartilhamento encerrado.');
  const token=generation,source=video;
  // Require a newly decoded frame where supported. A suspended tab may not deliver one.
  if(typeof source?.requestVideoFrameCallback==='function'){
   const fresh=await new Promise(resolve=>{
    let handle,done=false;const finish=ok=>{if(done)return;done=true;clearTimeout(timer);if(handle!==undefined)source.cancelVideoFrameCallback?.(handle);resolve(ok);};
    const timer=setTimeout(()=>finish(false),1500);
    handle=source.requestVideoFrameCallback(()=>finish(true));
   });
   if(token!==generation||source!==video||!active())throw Error('Compartilhamento alterado. Faça a pergunta novamente.');
   if(!fresh)throw Error('O navegador não entregou uma imagem nova. Volte à LIA, verifique a permissão e tente novamente.');
  }else{
   const before=source?.getVideoPlaybackQuality?.().totalVideoFrames;
   if(!Number.isFinite(before))throw Error('O navegador não permite verificar se a imagem é atual. Envie um print.');
   const until=performance.now()+1500;
   while(source.getVideoPlaybackQuality().totalVideoFrames<=before){
    if(token!==generation||performance.now()>=until)throw Error('Nenhuma imagem nova disponível.');
    await new Promise(resolve=>setTimeout(resolve,60));
   }
  }
  if(token!==generation||source!==video||!active())throw Error('Compartilhamento alterado. Faça a pergunta novamente.');
  return frame();
 }
 return {supported,availability,active,start,stop,frame,freshFrame};
}

// Mobile fallback: the user deliberately selects a screenshot; no capture permission or
// remote access is implied. Decode locally and send only after an explicit question.
export async function screenshotFrame(file,{doc=globalThis.document,urls=globalThis.URL,ImageType=globalThis.Image}={}){
 if(!file||!/^image\/(?:png|jpeg|webp|heic|heif)$/i.test(file.type)||file.size>20*1024*1024)throw Error('Escolha uma imagem de até 20 MB.');
 const url=urls.createObjectURL(file);
 try{
  const image=new ImageType();
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Não consegui abrir a imagem. Use um print PNG ou JPEG.'));image.src=url;});
  const width=image.naturalWidth,height=image.naturalHeight;
  if(!width||!height)throw Error('Imagem inválida.');
  const c=doc.createElement('canvas'),ctx=c.getContext('2d',{alpha:false});if(!ctx)throw Error('Não consegui preparar o print.');
  let scale=Math.min(1,1440/Math.max(width,height));
  for(let i=0;i<5;i++){
   c.width=Math.max(1,Math.round(width*scale));c.height=Math.max(1,Math.round(height*scale));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,0,0,c.width,c.height);
   const result=c.toDataURL('image/jpeg',i===0?.84:.72);
   if(result.startsWith('data:image/jpeg;base64,')&&result.length<=380000){c.width=c.height=1;return result;}
   scale*=.75;
  }
  c.width=c.height=1;throw Error('Print muito grande. Recorte a imagem e tente novamente.');
 }finally{urls.revokeObjectURL(url);}
}

// On phones, the screen grant and video PiP require independent user gestures.
// A video-only window never counts as a capture grant.
export function mobileCompanionPhase({starting=false,live=false,pipSupported=false,pipActive=false}={}){
 if(starting)return 'authorizing';
 if(!live)return 'authorize';
 if(pipSupported&&!pipActive)return 'finish';
 return 'stop';
}
// Mobile video-only PiP: feature detection, never pretends to capture the display.
export function mobileAvatarPiP(video,doc=globalThis.document){
 const webkit=()=>{try{return typeof video?.webkitSetPresentationMode==='function'&&!!video.webkitSupportsPresentationMode?.('picture-in-picture');}catch{return false;}};
 const supported=()=>Boolean(video&&(webkit()||doc?.pictureInPictureEnabled&&typeof video.requestPictureInPicture==='function'));
 const active=()=>Boolean(video&&(video.webkitPresentationMode==='picture-in-picture'||doc?.pictureInPictureElement===video));
 async function stop(){
  if(video?.webkitPresentationMode==='picture-in-picture')video.webkitSetPresentationMode('inline');
  else if(doc?.pictureInPictureElement===video)await doc.exitPictureInPicture();
  video?.pause?.();return false;
 }
 async function start(){
  if(!supported())throw Error('Mini-janela de vídeo indisponível neste navegador.');
  if(active())return true;
  if(webkit()){
   // Initiate both operations in the same trusted click; do not await before opening PiP.
   const playing=video.play();
   try{video.webkitSetPresentationMode('picture-in-picture');}catch(error){void Promise.resolve(playing).catch(()=>{});video.pause?.();throw error;}
   void Promise.resolve(playing).catch(()=>{});return true;
  }
  // Both calls start during the tap. Awaiting play first can lose activation.
  const playing=Promise.resolve(video.play()).catch(()=>{});
  try{await video.requestPictureInPicture();}catch(error){video.pause?.();throw error;}
  void playing;return true;
 }
 async function toggle(){return active()?stop():start();}
 return {supported,active,start,stop,toggle};
}

// Experimental system media controls. Explicit opt-in; only while the avatar PiP is active.
// Accepted handlers are not proof that iOS exposes the corresponding controls.
export function companionMediaControls({session=globalThis.navigator?.mediaSession,isActive=()=>false,onVoice=()=>{},onReplay=()=>{},onStatus=()=>{}}={}){
 const registered=new Set();let enabled=false;
 const actions={togglemicrophone:onVoice,nexttrack:onVoice,previoustrack:onReplay};
 function detach(){for(const action of registered){try{session?.setActionHandler(action,null);}catch{}}registered.clear();}
 function refresh(){
  detach();
  if(!enabled||!isActive()||typeof session?.setActionHandler!=='function')return [];
  for(const [action,callback] of Object.entries(actions)){
   try{session.setActionHandler(action,()=>{if(enabled&&isActive()&&registered.has(action)){onStatus('Comando de mídia recebido: '+(action==='previoustrack'?'ouvir resposta':'alternar microfone'));callback();}});registered.add(action);}catch{}
  }
  return [...registered];
 }
 function setEnabled(value){enabled=!!value;return refresh();}
 function stop(){enabled=false;detach();}
 return {refresh,setEnabled,stop};
}
