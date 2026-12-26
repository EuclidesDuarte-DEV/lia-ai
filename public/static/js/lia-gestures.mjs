import {gestureTabs} from './lia-gesture-tabs.mjs?v=76';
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
export function trainer(){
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
 if(anchor){
  ring(anchor,unit*.022,'#281855',true);
  ring(anchor,unit*.013,'#73ffcd',true);
 }
 return result;
}


export function mobilePointer(){
 let last=null,smoothed=null,pressed=false,pinchStart=0,locked=null,dragged=false,lastDragY=null;
 return (hand,now)=>{
  if(!hand||hand.length!==21||(last!==null&&now-last>700)){
   last=now;smoothed=null;pressed=false;pinchStart=0;locked=null;dragged=false;lastDragY=null;return null;
  }
  last=now;
  const tip=hand[8],scale=Math.max(distance(hand[0],hand[9]),distance(hand[5],hand[17]));
  if(scale<.055)return null;
  const x=Math.max(0,Math.min(1,(.95-tip.x)/.90)),y=Math.max(0,Math.min(1,(tip.y-.04)/.92));
  if(!smoothed)smoothed={x,y};
  smoothed.x=smoothed.x*.64+x*.36;smoothed.y=smoothed.y*.64+y*.36;
  const ratio=distance(tip,hand[4])/scale;
  const pinched=pressed?ratio<.72:ratio<.45;
  let click=false;
  if(pinched&&!pressed){pressed=true;pinchStart=now;locked={...smoothed};dragged=false;lastDragY=smoothed.y;}
  else if(!pinched&&pressed){click=!dragged&&now-pinchStart>=75&&now-pinchStart<=3500;pressed=false;pinchStart=0;}
  // Pinch + vertical hand movement scrolls; releasing a drag must never click.
  if(pressed&&now-pinchStart>=140&&Math.abs(smoothed.y-locked.y)>.095)dragged=true;
  const dragDelta=pressed&&dragged&&lastDragY!==null?smoothed.y-lastDragY:0;
  if(pressed)lastDragY=smoothed.y;
  const result={x:pressed||click?locked.x:smoothed.x,y:pressed||click?locked.y:smoothed.y,click,pinched:pressed,dragging:pressed&&dragged,dragDelta,progress:pressed?1:0};
  if(!pressed)locked=null;
  return result;
 };
}

// Prefer the visible control closest to the cursor, including when finger tracking jitters.
// Never guess a nearby button: an off-target gesture must not open another screen.
// Temporarily remove our top-layer overlays from hit-testing, so Safari can
// see controls below the camera preview. No nearest-button guessing.
// Resolve the real control under the cursor, including SVG icons and same-origin frames.
// Never search for a nearby button: only elements at the cursor position qualify.
export function gestureHitTarget(doc,x,y,depth=0){
 const overlays=[doc.getElementById('gestureMobileDock'),doc.getElementById('gestureMobilePointer')].filter(Boolean);
 const previous=overlays.map(el=>el.style.pointerEvents);
 overlays.forEach(el=>el.style.pointerEvents='none');
 let elements=[];
 try{elements=doc.elementsFromPoint(x,y);}catch{return null;}
 finally{overlays.forEach((el,i)=>el.style.pointerEvents=previous[i]);}
 const selector='button,a[href],input,select,textarea,label,summary,[role="button"],[role="tab"],[role="radio"],[role="menuitem"],[role="option"],[role="checkbox"],[role="switch"],[tabindex]:not([tabindex="-1"]),[data-action],[data-tab],[onclick]';
 for(const el of elements){
  if(el.closest?.('#gestureMobileDock,#gestureMobilePointer'))continue;
  if(el.tagName==='IFRAME'){
   if(depth>=3)return null;
   try{
    const inner=el.contentDocument;
    if(!inner||!inner.defaultView)return null;
    const rect=el.getBoundingClientRect();
    const localX=(x-rect.left-el.clientLeft)*inner.defaultView.innerWidth/el.clientWidth;
    const localY=(y-rect.top-el.clientTop)*inner.defaultView.innerHeight/el.clientHeight;
    return gestureHitTarget(inner,localX,localY,depth+1);
   }catch{return null;}
  }
  let node=el.closest?.(selector);
  if(!node&&el.getRootNode?.() instanceof ShadowRoot){
   const host=el.getRootNode().host;
   node=host?.closest?.(selector)||null;
  }
  if(node&&node.getClientRects().length&&!node.disabled&&node.getAttribute('aria-disabled')!=='true'&&!node.closest('[inert]'))return node;
 }
 return null;
}

// Require a stable, exact target for a dwell click; never click the nearest unrelated button.
// Short hover activation on the exact element under the finger. One click per visit.
export function gestureDwell(duration=650){
 let target=null,start=0,activated=false;
 return (node,now,allow=true)=>{
  if(!allow||!node){target=null;start=0;activated=false;return {click:false,progress:0};}
  if(node!==target){target=node;start=now;activated=false;return {click:false,progress:0};}
  if(activated)return {click:false,progress:1};
  const progress=Math.min(1,(now-start)/duration);
  if(progress>=1){activated=true;return {click:true,progress:1};}
  return {click:false,progress};
 };
}

export function setupGestures(by){
 const intro=by('gestureIntro'),stage=by('gestureStage'),canvas=by('gestureView'),video=by('gestureVideo');
 const button=by('gestureStart'),feedback=by('gestureStatus'),initial=feedback.textContent;
 const mobileButton=by('gestureMobileStart'),pointer=by('gestureMobilePointer'),exit=by('gestureMobileExit');
 const modal=by('liaModes'),originalCanvasParent=canvas.parentNode;
 const tabs=gestureTabs();
 by('gestureOpenTabs').onclick=()=>{tabs.open();if(modal.open)modal.close();};
 const dock=document.createElement('div');dock.id='gestureMobileDock';dock.hidden=true;
 dock.setAttribute('popover','manual');
 const label=document.createElement('span');label.textContent='LIA Gestos · câmera ativa';dock.append(label);
 const diagnostic=document.createElement('span');diagnostic.id='gestureClickDiagnostic';diagnostic.setAttribute('aria-live','polite');diagnostic.textContent='Aponte para um botão';dock.append(diagnostic);
 const end=document.createElement('button');end.type='button';end.textContent='Encerrar gestos';dock.append(end);
 document.body.append(dock);
 if(pointer){pointer.setAttribute('popover','manual');document.body.append(pointer);}
 // A modal dialog occupies the browser top layer; fixed overlays in body are hidden behind it.
 // Keep gesture UI inside the currently open modal, and restore it on close.
 let lastTopDialog=null;
 function syncGestureLayer(){
  if(!mobile||!live)return;
  // Reparent BEFORE showing popovers: moving an open popover closes it.
  if(dock.parentNode!==document.body)document.body.append(dock);
  if(pointer&&pointer.parentNode!==document.body)document.body.append(pointer);
  const dialogs=[...document.querySelectorAll('dialog[open]')];
  const topDialog=dialogs.at(-1)||null;
  // A dialog opened after the cursor becomes a new top-layer entry.
  // Reopen the overlays only when the active dialog changes, not every video frame.
  if(topDialog!==lastTopDialog){
   for(const el of [dock,pointer]){
    try{if(el?.matches(':popover-open'))el.hidePopover();}catch{}
   }
   lastTopDialog=topDialog;
  }
  for(const el of [dock,pointer]){
   try{if(el&&!el.matches(':popover-open'))el.showPopover();}catch{}
  }
 }
 const dialogObserver=new MutationObserver(()=>queueMicrotask(syncGestureLayer));
 dialogObserver.observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['open']});
 document.addEventListener('click',()=>queueMicrotask(syncGestureLayer),true);
 let mobile=false;
 let live;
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
  intro.hidden=false;stage.hidden=true;button.textContent='Treinar com a câmera';
  if(pointer)pointer.hidden=true;
  try{if(dock.matches(':popover-open'))dock.hidePopover();}catch{}
  try{if(pointer?.matches(':popover-open'))pointer.hidePopover();}catch{}
  dock.hidden=true;originalCanvasParent.append(canvas);tabs.close();
  if(dock.parentNode!==document.body)document.body.append(dock);
  if(pointer&&pointer.parentNode!==document.body)document.body.append(pointer);
  if(exit)exit.hidden=true;
  mobile=false;lastTopDialog=null;status(message);
 }
 function stopped(){stop('Treino encerrado. Câmera desligada.');}
 end.onclick=()=>stop('Gestos encerrados. Câmera desligada.');
 if(exit)exit.onclick=end.onclick;
 if(mobileButton)mobileButton.onclick=()=>{if(live){stop();return;}mobile=true;button.click();};
 // Desktop browsers use the same in-page virtual cursor as mobile.
 // Native Windows-wide mouse control remains in the separate local desktop app.
 const desktopButton=document.createElement('button');
 desktopButton.type='button';
 desktopButton.id='gestureDesktopStart';
 desktopButton.textContent='Controlar a LIA com gestos no computador';
 desktopButton.setAttribute('aria-label','Ativar controle da LIA pela webcam no computador');
 button.insertAdjacentElement('afterend',desktopButton);
 desktopButton.onclick=()=>{if(live){stop();return;}mobile=true;button.click();};
 // Windows-wide control requires a user-installed local protocol handler.
 // A web page cannot silently install software or control other browser tabs.
 const nativePanel=document.createElement('section');
 nativePanel.id='gestureNativeWindows';
 nativePanel.setAttribute('aria-label','Controle de gestos em todo o Windows');
 const nativeStart=document.createElement('button');
 nativeStart.type='button';
 nativeStart.textContent='Ativar gestos em todo o Windows';
 const nativeHelp=document.createElement('p');
 nativeHelp.textContent='Controle outras abas e aplicativos com a câmera do Windows. Clique para iniciar.';
 const nativeSetup=document.createElement('details');
 const nativeSetupTitle=document.createElement('summary');
 nativeSetupTitle.textContent='Ajuda com a instalação';
 const nativeInstructions=document.createElement('p');
 nativeInstructions.textContent='Feche a câmera e o controlador antigo antes de reinstalar. O instalador baixa a versão mais recente e substitui a integração anterior. O Windows pode solicitar confirmação.';
 const nativeDownload=document.createElement('a');
 nativeDownload.href='/static/Instalar-LIA-Gestos-Windows.cmd';
 nativeDownload.download='Instalar-LIA-Gestos-Windows.cmd';
 nativeDownload.textContent='Remover versão antiga e instalar a nova';
 nativeSetup.append(nativeSetupTitle,nativeInstructions);
 const reinstall=document.createElement('div');reinstall.className='lia-gesture-reinstall';
 const reinstallTitle=document.createElement('strong');reinstallTitle.textContent='Atualizar controlador com a bolinha';
 const reinstallDescription=document.createElement('p');reinstallDescription.textContent='Substitua a integração antiga pela versão atualizada. Feche o controlador antes de instalar.';
 reinstall.append(reinstallTitle,reinstallDescription,nativeDownload);
 const nativeFeedback=document.createElement('p');
 nativeFeedback.setAttribute('role','status');
 nativeFeedback.hidden=true;
 nativePanel.append(nativeStart,nativeHelp,reinstall,nativeFeedback,nativeSetup);
 desktopButton.insertAdjacentElement('afterend',nativePanel);
 const isWindows=/Windows NT/i.test(navigator.userAgent);
 nativePanel.hidden=!isWindows;
 nativeStart.onclick=()=>{
  if(!isWindows)return;
  if(live)stop('Câmera web desligada para iniciar o controlador Windows.');
  nativeFeedback.hidden=false;
  nativeFeedback.textContent='Solicitando abertura da LIA Gestos ao Windows. Confirme a janela do navegador, se aparecer. Se não abrir, expanda Configurar uma única vez.';
  status('A LIA solicitou ao Windows a abertura do controlador local.');
  // Direct protocol navigation in the click handler preserves browser user activation.
  // Browsers do not expose a reliable installed-handler check.
  window.location.assign('lia-gestos://iniciar');
 };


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
   const ctx=canvas.getContext('2d',{alpha:false}),exercise=trainer(),control=mobilePointer();
   intro.hidden=true;stage.hidden=false;
   if(mobile){dock.insertBefore(canvas,end);dock.hidden=false;if(exit)exit.hidden=false;modal?.close();syncGestureLayer();}
   button.textContent='Desligar câmera';by('gestureScore').textContent='0 de 3';
   let last=-1,stamp=-1,signal=performance.now(),lastScroll=0,pinchTarget=null;
   const dwell=gestureDwell();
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
      if(mobile&&pointer){
       const position=control(points,now);
       pointer.hidden=!position;
       if(!position)pinchTarget=null;
       if(position){
        syncGestureLayer();
        const px=position.x*innerWidth,py=position.y*innerHeight;
        pointer.style.left=px+'px';pointer.style.top=py+'px';
        pointer.style.setProperty('--progress',Math.round(position.progress*100)+'%');
        const target=document.elementFromPoint(px,py);
        // Move the page in the opposite direction to the pinched hand, like touch dragging.
        // Edge scrolling remains available with an open hand.
        const edgeScroll=!position.pinched&&(position.y>.80||position.y<.20)&&now-lastScroll>=85;
        const dragScroll=position.dragging&&Math.abs(position.dragDelta)>.001;
        if(dragScroll)pinchTarget=null;
        if(edgeScroll||dragScroll){
         const direction=edgeScroll?(position.y>.80?1:-1):Math.sign(-position.dragDelta);
         const intensity=edgeScroll?(direction>0?(position.y-.80)/.20:(.20-position.y)/.20):1;
         const amount=dragScroll?Math.round(-position.dragDelta*innerHeight*1.35):direction*Math.round(14+34*Math.min(1,intensity));
         const activeFrame=document.querySelector('#liaGestureTabs:not([hidden]) .lia-tabs-content iframe:not([hidden])');
         let scrolled=false;
         if(activeFrame){
          try{
           const inner=activeFrame.contentDocument;
           const view=activeFrame.contentWindow;
           const root=inner?.scrollingElement;
           if(root&&view&&root.scrollHeight>root.clientHeight+8){
            const before=root.scrollTop;
            view.scrollBy(0,amount);
            scrolled=before!==root.scrollTop;
           }
          }catch{/* Cross-origin sites cannot be scrolled through DOM access. */}
         }
         if(!scrolled){
          const activeDialog=[...document.querySelectorAll('dialog[open]')].at(-1);
          const tabsContent=document.querySelector('#liaGestureTabs:not([hidden]) .lia-tabs-content');
          const candidates=[activeDialog,tabsContent,...document.querySelectorAll('.mode-body'),document.scrollingElement].filter(Boolean);
          const scrollable=candidates.find(el=>{
           const style=getComputedStyle(el);
           const canMove=amount>0?el.scrollTop+el.clientHeight<el.scrollHeight-4:el.scrollTop>4;
           return canMove&&style.overflowY!=='hidden'&&style.display!=='none';
          });
          if(scrollable){scrollable.scrollBy({top:amount,behavior:'instant'});scrolled=true;}
         }
         if(scrolled){
          diagnostic.textContent=dragScroll?'Rolando com pinça ↕':direction>0?'Rolagem automática ↓':'Rolagem automática ↑';
          lastScroll=now;
         }
        }
        const clickable=gestureHitTarget(document,px,py);
        if(position.pinched&&!position.dragging&&(pinchTarget===null||pinchTarget===false)&&clickable)pinchTarget=clickable;
        // The pinch hold, not the legacy dwell timer, owns the progress ring.
        pointer.style.setProperty('--progress',Math.round(position.progress*100)+'%');
        if(now-lastScroll>350)diagnostic.textContent=position.pinched?(pinchTarget?'Solte a pinça para clicar':'Pinça ativa sem botão. Solte e aponte novamente.'):(clickable?'Alvo: '+(clickable.textContent||clickable.getAttribute('aria-label')||clickable.tagName).trim().slice(0,26):'Mova o cursor para um botão antes de fechar a pinça.');
        pointer.style.borderColor=(pinchTarget||clickable)?'#37ff91':'#ffba66';
        if(position.click){
         const actionable=pinchTarget&&pinchTarget.isConnected?pinchTarget:clickable;
         pinchTarget=null;
         if(actionable&&!actionable.disabled){actionable.click();diagnostic.textContent='Acionado: '+(actionable.textContent||actionable.getAttribute('aria-label')||actionable.tagName).trim().slice(0,25);}
         else diagnostic.textContent=target?.closest('iframe')?'Site externo: controle por gesto indisponível':'Pinça detectada, mas sem botão sob o cursor';
        }
        if(!position.pinched&&!position.click)pinchTarget=null;
       }else diagnostic.textContent='Mostre o indicador à câmera';
       status('Gestos ativos: pinça curta para clicar; pinça e movimento para rolar; indicador nas bordas para rolagem automática.');
      }else status(result.hint);
      const count=result.score+' de 3';
      if(by('gestureScore').textContent!==count)by('gestureScore').textContent=count;
      if(result.complete&&!mobile){stop('Você acertou os 3 alvos! Câmera desligada.');return;}
     }else if(now-signal>6000){stop('Sinal da câmera interrompido.');return;}
     session.frame=requestAnimationFrame(update);
    }catch{stop('Erro ao ler a mão. A câmera foi desligada.');}
   }
   session.frame=requestAnimationFrame(update);
  }catch(err){
   if(live===session)stop(err.name==='NotAllowedError'?'Acesso à câmera negado. Autorize a câmera nas permissões do site para treinar.':problem);
  }
 };
 const windows=by('gestureWindowsOnly');
 if(windows&&!/Windows NT/i.test(navigator.userAgent))windows.hidden=true;
 by('gestureDownload').addEventListener('click',()=>{if(live)stopped();});
 window.addEventListener('pagehide',()=>{if(live)stopped();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&live)stopped();});
 stop.backgroundActive=()=>mobile&&!!live;
 return stop;
}
