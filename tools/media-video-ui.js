async function scaledJpeg(blob,maxSide){
 const url=URL.createObjectURL(blob);
 try{
  const image=new Image();
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('O navegador não conseguiu ler a foto.'));image.src=url;});
  const scale=Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.88));
  if(!jpeg)throw Error('Não foi possível preparar a foto.');
  return jpeg;
 }finally{URL.revokeObjectURL(url);}
}
async function reducedPhoto(sourceId,signal){
 const response=await fetchOk('/api/workspace/attachment/'+sourceId+'/image',{signal});
 return scaledJpeg(await response.blob(),510);
}
async function editReferenceImage(sourceId,prompt){
 const form=new FormData();
 form.set('reference_id',sourceId);form.set('prompt',prompt);
 form.set('aspect',/vertical|retrato/i.test(prompt)?'portrait':/horizontal|paisagem|panorama/i.test(prompt)?'landscape':/quadrad|1:1/i.test(prompt)?'square':'original');
 form.set('reference',await reducedPhoto(sourceId),'reference.jpg');
 return fetchOk('/api/workspace/image',{method:'POST',body:form});
}
async function prepareVideoFrame(sourceId,prompt,aspect,signal){
 const form=new FormData();form.set('source_id',sourceId);form.set('prompt',prompt.slice(0,1500));form.set('aspect',aspect);
 form.set('confirm_reference','true');form.set('reference',await reducedPhoto(sourceId,signal),'reference.jpg');
 const res=await fetch('/api/workspace/video/prepare',{method:'POST',body:form,signal});
 const data=await res.json();if(!res.ok||!/^[a-f0-9]{32}$/.test(data.id||''))throw Object.assign(Error(data.detail||'Não foi possível preparar a cena.'),{code:data.code||''});
 return data;
}

const SCENE_STATUS={
 checking_account:'Verificando a conta gratuita do Hugging Face…',
 planning:'Pesquisando e planejando os personagens…',
 composing_scene:'Criando uma cena original a partir das características visuais…',
 reviewing_scene:'Conferindo os personagens no quadro inicial…',
 scene_ready:'Cena inicial validada. Preparando a animação…',
 retry:'A primeira tentativa falhou. Ajustando a geração e tentando novamente…',
 upload:'Enviando a referência autorizada…',
 submit:'Enviando o pedido ao motor…',
 queue:'Pedido recebido. Abrindo a fila…',
 render:'Aguardando geração no provedor…',
 saving:'Registrando o vídeo na sua conta…'
};

async function videoResult(response,onStage){
 if(!response.headers.get('content-type')?.includes('application/x-ndjson')){
  return {ok:response.ok,data:await response.json()};
 }
 const reader=response.body.getReader(),decoder=new TextDecoder();
 let pending='';
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   pending+=decoder.decode(value,{stream:true});
   const lines=pending.split('\n');
   pending=lines.pop();
   for(const line of lines){
    if(!line.trim())continue;
    const event=JSON.parse(line);
    if(event.type==='stage'&&SCENE_STATUS[event.stage])onStage(SCENE_STATUS[event.stage],event.info);
    if(event.type==='result')return {ok:event.status>=200&&event.status<300,data:event.data};
   }
  }
  return {ok:false,data:{code:'FREE_VIDEO_INTERRUPTED',detail:'A conexão foi interrompida. Confira os vídeos recentes antes de enviar outro pedido.'}};
 }finally{
  void reader.cancel().catch(()=>{});
 }
}

const videoFilePath=/^\/api\/workspace\/video\/free\/[a-f0-9]{32}$/;
const ownedStatusPath=/^\/api\/workspace\/video\/owned\/[a-f0-9]{32}$/;

async function readOwnedVideo(statusUrl,signal){
 if(!ownedStatusPath.test(statusUrl))throw Error('Endereço do pedido inválido.');
 const response=await fetch(statusUrl,{cache:'no-store',signal});
 const data=await response.json();
 if(!response.ok)throw Error(data.detail||'Não consegui consultar a GPU da LIA.');
 if(!['queued','running','done'].includes(data.status))throw Error('Estado do pedido inválido.');
 return data;
}

const ownedStage=status=>status==='running'?'A GPU da LIA está gerando o vídeo…':'Pedido na fila da GPU da LIA…';

async function waitForOwnedVideo(statusUrl,onStage,signal){
 for(;;){
  const data=await readOwnedVideo(statusUrl,signal);
  if(data.status==='done')return data;
  onStage(ownedStage(data.status));
  await new Promise((resolve,reject)=>{
   const abort=()=>{clearTimeout(timer);reject(signal.reason);};
   const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},8000);
   signal.addEventListener('abort',abort,{once:true});
   if(signal.aborted){signal.removeEventListener('abort',abort);abort();}
  });
 }
}

function showRecentClip(wrap,date,url){
 if(!videoFilePath.test(url))throw Error('Endereço do vídeo inválido.');
 const video=document.createElement('video');video.controls=true;video.playsInline=true;video.preload='none';video.style.maxWidth='100%';video.src=url;
 const download=document.createElement('a');download.href=url;download.download='LIA_video.mp4';download.textContent='Baixar vídeo';
 video.addEventListener('error',()=>{date.textContent+=' · Vídeo indisponível no motor.';download.remove();},{once:true});
 wrap.append(video,download);
}

async function showRecentVideos(node){
 smartText(node,'Procurando vídeos recentes da sua conta…');
 try{
  const {videos}=await (await fetchOk('/api/workspace/video/recent')).json();
  if(!videos.length){smartText(node,'Sua conta ainda não tem pedidos de vídeo recentes.');return;}
  smartText(node,'Vídeos recentes · arquivos do motor; movimento e qualidade não verificados.');
  for(const item of videos){
   if(!videoFilePath.test(item.url)&&!ownedStatusPath.test(item.status_url))continue;
   const wrap=document.createElement('div');wrap.className='chat-result';
   const date=document.createElement('p'),label=new Date(item.created_at*1000).toLocaleString('pt-BR');
   date.textContent=label;wrap.append(date);
   if(item.status_url){
    const check=document.createElement('button');check.type='button';check.textContent='Consultar geração';
    check.onclick=async()=>{
     check.disabled=true;
     try{
      const result=await readOwnedVideo(item.status_url);
      if(result.status==='done'){showRecentClip(wrap,date,result.url);check.remove();date.textContent=label;}
      else date.textContent=label+' · '+ownedStage(result.status);
     }catch(error){date.textContent=label+' · '+error.message;}
     finally{check.disabled=false;}
    };
    wrap.append(check);
   }else showRecentClip(wrap,date,item.url);
   node.parentElement.append(wrap);
  }
 }catch(err){smartText(node,'Não consegui consultar os vídeos recentes. '+err.message);}
}
$('liaVideoRecent')?.addEventListener('click',()=>{
 void showRecentVideos(makeMessage('assistant','Procurando vídeos recentes…'));
});

function quotaVideoActions(node,error,{connect,retry,restore}){
 const controls=document.createElement('div');
 controls.className='chat-result';
 const note=document.createElement('p');
 if(Number.isFinite(error.requested_gpu_seconds)&&Number.isFinite(error.remaining_gpu_seconds)){
  note.textContent='A tarefa pediu '+error.requested_gpu_seconds+' s de GPU, e o provedor informou '+error.remaining_gpu_seconds+' s disponíveis.';
  controls.append(note);
 }
 const restoreButton=document.createElement('button');
 restoreButton.type='button';restoreButton.textContent='Reutilizar pedido';restoreButton.onclick=restore;
 controls.append(restoreButton);
 if(Number.isFinite(error.retry_after_seconds)&&error.retry_after_seconds>0){
  const until=Date.now()+error.retry_after_seconds*1000;
  const date=new Date(until).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
  const again=document.createElement(retry?'button':'p');
  again.textContent='O provedor indicou nova tentativa após '+date+'.';
  if(retry){
  again.type='button';
  again.onclick=()=>{if(Date.now()<until)return;controls.remove();retry();};
  again.disabled=true;
  const timer=setTimeout(()=>{again.disabled=false;again.textContent='Tentar novamente';},Math.max(0,until-Date.now()));
  window.addEventListener('pagehide',()=>clearTimeout(timer),{once:true});
  }
  controls.append(again);
 }
 if(connect){
  const button=document.createElement('button');
  button.type='button';button.textContent='Usar minha conta gratuita do Hugging Face';
  button.onclick=()=>{
   button.remove();
   const form=document.createElement('form');form.autocomplete='off';
   const steps=document.createElement('p');
   steps.textContent='Use uma chave Read da sua conta pessoal gratuita. A LIA usa a chave somente nesta tentativa.';
   const link=document.createElement('a');link.href='https://huggingface.co/settings/tokens';link.target='_blank';link.rel='noopener noreferrer';link.textContent='Abrir chaves do Hugging Face';
   const label=document.createElement('label');label.textContent='Chave de leitura ';
   const input=document.createElement('input');input.type='password';input.autocomplete='off';input.required=true;input.spellcheck=false;input.maxLength=203;input.pattern='hf_[A-Za-z0-9]{12,200}';
   label.append(input);
   const submit=document.createElement('button');submit.type='submit';submit.textContent='Conectar e gerar';
   form.append(steps,link,label,submit);
   form.onsubmit=event=>{
    event.preventDefault();
    if(!form.reportValidity())return;
    const credential=input.value.trim();
    input.value='';
    controls.remove();
    connect(credential);
   };
   controls.append(form);
   input.focus();
  };
  controls.append(button);
 }
 node.parentElement.append(controls);
}

// Sample actual decoded frames, never infer semantic success from movement alone.
async function sampleCreativeFrames(url,signal){
 const video=document.createElement('video');video.muted=true;video.playsInline=true;video.preload='auto';
 const event=name=>new Promise((resolve,reject)=>{
  let timer;const cleanup=()=>{clearTimeout(timer);video.removeEventListener(name,done);video.removeEventListener('error',fail);signal?.removeEventListener('abort',fail);};
  const done=()=>{cleanup();resolve();};const fail=()=>{cleanup();reject(Error('Quadro indisponível'));};
  video.addEventListener(name,done,{once:true});video.addEventListener('error',fail,{once:true});signal?.addEventListener('abort',fail,{once:true});timer=setTimeout(fail,8000);if(signal?.aborted)fail();
 });
 try{
  const loaded=event('loadeddata');video.src=url;video.load();await loaded;
  if(!Number.isFinite(video.duration)||video.duration<=0||!video.videoWidth||!video.videoHeight)throw Error('Vídeo inválido');
  // Adjacent pairs expose strides even when periodically spaced samples coincide.
  const scale=Math.min(1,336/Math.max(video.videoWidth,video.videoHeight));
  const w=Math.max(1,Math.round(video.videoWidth*scale)),h=Math.max(1,Math.round(video.videoHeight*scale));
  const canvas=document.createElement('canvas');canvas.width=2*w+4;canvas.height=3*(h+4);
  const ctx=canvas.getContext('2d',{alpha:false}),poses=new Set();
  let row=0;
  for(const fraction of [.06,.43,.82]){
   for(let column=0;column<2;column++){
    const at=video.duration*fraction+column*Math.min(.19,video.duration*.135);
    if(Math.abs(video.currentTime-at)>.01){const seek=event('seeked');video.currentTime=at;await seek;}
    ctx.drawImage(video,column*(w+4),row*(h+4),w,h);
    const pixels=ctx.getImageData(column*(w+4),row*(h+4),w,h).data;
    let hash=0;
    for(let i=0;i<pixels.length;i+=124)hash=(Math.imul(hash,31)+pixels[i])|0;
    poses.add(hash);
   }
   row++;
  }
  if(poses.size<3)throw Error('Quadros repetidos');
  for(const quality of [.73,.52,.36]){
   const strip=canvas.toDataURL('image/jpeg',quality);
   if(strip.length<=380000)return [strip];
  }
  throw Error('Sequência muito grande');
 }finally{video.removeAttribute('src');video.load();}
}
async function verifyCreativeClip(url,prompt,signal,source,verified){
 const clipId=/^\/api\/workspace\/video\/free\/([a-f0-9]{32})$/.exec(source)?.[1];
 try{
  const frames=await sampleCreativeFrames(url,signal);
  const response=await fetchOk('/api/workspace/creative/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt,frames,layout:'sequence6',clip_id:clipId,motion_verified:verified===true}),signal});
  const result=await response.json();
  return ['match','mismatch','unknown'].includes(result.verdict)?result:{verdict:'unknown'};
 }catch{return {verdict:'unknown'};}
}
async function createRequestedVideo(prompt,node,attachedReference=null,referencePermission=false,overrides={}){
 const casting=castDecision(prompt,{forceVideo:true});
 if(casting&&!overrides.castReviewed){
  if(casting.action==='cast')showCastPanel(node,casting,[],overrides);
  else{smartText(node,casting.question);if(casting.options)castChoices(node,casting);}
  return 'Aguardando confirmação do elenco.';
 }
 if(overrides.castReviewed&&(!attachedReference||!referencePermission||casting?.action!=='cast')){
  smartText(node,'Reabra o painel da cena e confira as imagens.');return 'Confirmação necessária.';
 }
 if(prompt.length>6000){smartText(node,'O pedido ultrapassa 6000 caracteres. Envie uma descrição menor para evitar perder instruções.');return 'Pedido muito longo.';}
 if(!attachedReference&&requiresAttachedPhoto(prompt)&&!overrides.allowTextOnly){smartText(node,'Anexe a fotografia antes de gerar este vídeo.');return 'Foto necessária.';}
 if(!attachedReference&&cameraOnlyRequest(prompt)){await createLocalClip(prompt,node);return 'Clipe de foto com movimento de câmera criado.';}
 smartText(node,'Verificando o motor de vídeo…');
 const status=await (await fetchOk('/api/workspace/video/status')).json();
 if(!status.generative){smartText(node,'Motor de vídeo gratuito indisponível. Nenhuma foto foi criada como substituto.');return 'Vídeo indisponível.';}

 let personalToken=overrides.hfToken||'';
 delete overrides.hfToken;
 const tokenHeader=()=>personalToken?{'x-lia-hf-token':personalToken}:{};
 const plan=automaticVideoOptions(prompt,{hasReference:Boolean(attachedReference)});
 const {style}=plan;let aspect=plan.aspect;const duration=overrides.duration??plan.seconds,quality=overrides.quality??plan.quality;
 let referenceId=plan.textOnly?null:attachedReference;
 if(overrides.castReviewed&&!referenceId){smartText(node,'A referência é obrigatória para este elenco.');return 'Referência necessária.';}
 let contextConsent=overrides.contextConsent===true;
 if(referenceId&&!referencePermission){
  smartText(node,'Para usar a foto no vídeo, autorize seu envio ao Space público do Hugging Face. Ela pode ficar temporariamente acessível fora da LIA. Use apenas fotos autorizadas e não sensíveis.');
  const wrap=document.createElement('div');wrap.className='chat-result';
  const choices=[['allow','Autorizar foto nesta sessão'],['text','Criar só pelo texto'],['cancel','Cancelar']];
  const choice=await new Promise(resolve=>{let done=false;for(const [value,title] of choices){const btn=document.createElement('button');btn.type='button';btn.textContent=title;btn.onclick=()=>{if(done)return;done=true;wrap.remove();resolve(value);};wrap.append(btn);}node.parentElement.append(wrap);});
  if(choice==='cancel'){smartText(node,'Geração cancelada.');return 'Vídeo cancelado.';}
  if(choice==='text')referenceId=null;
  else {referencePermission=true;const setting=$('liaVideoPhotoConsent');if(setting)setting.checked=true;}
 }
 if(referenceId&&!overrides.castReviewed&&!/\b(?:vertical|retrato|horizontal|paisagem|panorama|reels|stories|tiktok|quadrad[oa]|9:16|16:9|1:1)\b/i.test(prompt)){
  const photo=new Image();photo.src='/api/workspace/attachment/'+referenceId+'/image';
  try{await photo.decode();aspect=referenceAspect(photo.naturalWidth,photo.naturalHeight);}
  catch{throw Error('Não consegui ler as dimensões da foto para enquadrar o vídeo. Reutilize ou reenvie a imagem.');}
 }
 if(!referenceId&&!plan.textOnly&&!contextConsent&&overrides.contextConsent!==false){
  try{
   const info=await(await fetchOk('/api/workspace/creative/references',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt})})).json();
   if(info.count>0){
    if(referencePermission)contextConsent=true;
    else{
     smartText(node,'Encontrei '+info.count+' referência(s) desta conversa. Autorize o uso das características visuais e de uma nova cena sintética no provedor público de vídeo. As imagens originais serão analisadas na LIA, não editadas nem enviadas ao motor público de vídeo.');
     const choices=document.createElement('div');choices.className='chat-result';
     const choice=await new Promise(resolve=>{for(const [label,value] of [['Usar referências',true],['Somente texto',false],['Cancelar',null]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{choices.remove();resolve(value);};choices.append(b);}node.parentElement.append(choices);});
     if(choice===null){smartText(node,'Geração cancelada.');return 'Vídeo cancelado.';}contextConsent=choice;
    }
   }
  }catch{}
 }
 const prepareScene=!referenceId&&(overrides.semanticRetry===true||/\b(?:pesquis\w*|busque|procure|consulte|verifique)\b/i.test(prompt));
 const useOwned=status.owned_video===true&&!referenceId&&!personalToken&&!contextConsent&&!prepareScene;
 const continuity=!useOwned&&(plan.continuity||Boolean(referenceId)&&!plan.separateScenes);
 const notes=[];
 if(attachedReference&&!referenceId)notes.push('Criação apenas pelo texto; a foto não será enviada ao motor de vídeo.');
 if(plan.limited)notes.push('Duração ajustada ao limite de 120 segundos.');
 smartText(node,'Criando seu vídeo de '+duration.toLocaleString('pt-BR')+' s, '+(quality==='hd'?'qualidade ampliada':quality==='fast'?'modo rápido':'qualidade alta')+'. '+notes.join(' ')+' '+(useOwned?'GPU própria da LIA.':'Sujeito à cota da GPU pública.'));
 const scenes=splitScenes(duration),completed=[],controller=new AbortController();let failure='',storedBytes=0,sceneNotice='',lastFailureCode='',lastFailureData=null,activeQuality=quality,preparedFrame=null;
 const progress=document.createElement('div');progress.className='chat-result';const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancelar geração';cancel.onclick=()=>{cancel.disabled=true;controller.abort();};progress.append(cancel);node.parentElement.append(progress);
 const keep=blob=>{const url=URL.createObjectURL(blob);window.addEventListener('pagehide',()=>URL.revokeObjectURL(url),{once:true});return url;};
 const showClip=(url,number,format='mp4',final=false,usedReference=false,motionResult='unknown')=>{const media=document.createElement('div');media.className='chat-result';const video=document.createElement('video');video.src=url;video.controls=true;video.playsInline=true;video.preload='metadata';video.style.maxWidth='100%';video.style.height='auto';video.style.objectFit='contain';const a=document.createElement('a');a.href=url;a.download='LIA_video.mp4';if(format!=='mp4'||scenes.length>1)a.download='LIA_'+(final?'montagem':'cena_'+number)+'.'+format;a.textContent='Baixar '+(final?'montagem':scenes.length>1?'cena '+number:'vídeo')+' '+format.toUpperCase();const provenance=document.createElement('p');provenance.textContent='Gerado por IA · conteúdo sintético'+(usedReference?' · referência visual utilizada':'')+(final?' · montagem sem áudio':'');media.append(provenance,video,a);if(!final){const check=document.createElement('p');check.textContent='Verificação de movimento';media.append(check);check.textContent=motionResult==='low'?'Atenção: o clipe parece quase estático. Pode não representar a ação solicitada.':motionResult==='camera'?'Atenção: o movimento parece principalmente de câmera. Confira a ação antes de aceitar o resultado.':motionResult==='motion'?'Movimento detectado nos quadros. Rosto, identidade e execução da ação não foram verificados automaticamente.':'Prévia não verificada: não foi possível confirmar o movimento automaticamente.';}node.parentElement.append(media);return video;};
 try{
  if(referenceId&&needsOpeningFrame(prompt)&&!overrides.originalFrame){
   smartText(node,'Preparando a cena a partir da sua fotografia…');
   try{
    const frame=overrides.preparedFrame||await prepareVideoFrame(referenceId,prompt,aspect,controller.signal);
    referenceId=frame.id;preparedFrame=frame;
    const preview=document.createElement('details');preview.className='chat-result lia-opening-frame';const summary=document.createElement('summary');summary.textContent='Quadro inicial preparado por IA';const image=document.createElement('img');image.src='/api/workspace/attachment/'+referenceId+'/image';image.alt='Quadro inicial sintético';preview.append(summary,image);node.parentElement.append(preview);
    sceneNotice='Quadro preparado com referência; sem garantia de semelhança facial.';
   }catch(err){
    if(controller.signal.aborted){smartText(node,'Geração cancelada.');return 'Vídeo cancelado.';}
    // Never route around a content refusal, access restriction or uncertain in-flight request.
    if(err.code==='FRAME_NOT_REQUIRED'){preparedFrame=null;referenceId=attachedReference;sceneNotice='Foto original usada diretamente.';}
    else{
    if(!canContinueWithOriginalFrame(err.code)){smartText(node,'Não consegui preparar a cena: '+err.message);return 'Preparação de cena não concluída.';}
    const notice=document.createElement('p');notice.className='chat-result';
    notice.textContent='O preparo da cena está indisponível. A foto original continua disponível; a alteração visual solicitada não foi aplicada.';
    node.parentElement.append(notice);
    const choice=await new Promise(resolve=>{
     const wrap=document.createElement('div');wrap.className='chat-result';let done=false;
     const finish=value=>{if(done)return;done=true;wrap.remove();controller.signal.removeEventListener('abort',abort);resolve(value);};
     const abort=()=>finish(false);controller.signal.addEventListener('abort',abort,{once:true});
     for(const [title,value] of [['Gerar com a foto original',true],['Cancelar',false]]){const button=document.createElement('button');button.type='button';button.textContent=title;button.onclick=()=>finish(value);wrap.append(button);}node.parentElement.append(wrap);
    });
    if(!choice){smartText(node,'Geração cancelada.');return 'Vídeo cancelado.';}
    preparedFrame=null;referenceId=attachedReference;sceneNotice='Foto original utilizada; a alteração prévia não foi realizada.';
    }
   }
  }
  for(let index=0;index<scenes.length;index++){
   if(controller.signal.aborted){failure='Geração cancelada.';break;}
   const sceneLabel='Cena '+(index+1)+'/'+scenes.length+' ('+scenes[index]+' s). ';
   smartText(node,sceneLabel+'Preparando o pedido…');
   try{
    const signal=typeof AbortSignal.any==='function'?AbortSignal.any([controller.signal,AbortSignal.timeout(325000)]):controller.signal;
    const response=await fetch('/api/workspace/video/free',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/x-ndjson','x-lia-conversation':new URLSearchParams(location.search).get('chat')||'',...tokenHeader()},body:JSON.stringify({prompt:scenePrompt(prompt,index,scenes.length,style),scene_index:index,scene_count:scenes.length,confirm_external:!useOwned,...(overrides.castReviewed?{confirm_cast:true}:{}),prepare_scene:prepareScene,confirm_context_reference:contextConsent,allow_text_only:overrides.allowTextOnly===true||!!(attachedReference&&!referenceId),duration_seconds:scenes[index],quality:activeQuality,aspect,...(referenceId?{reference_id:referenceId,confirm_reference:true,reference_mode:index===0?(preparedFrame?'prepared':'auto'):'continuity'}:{})}),signal});
    const result=await videoResult(response,(stage,info)=>{
     smartText(node,sceneLabel+stage);
     const frameId=info?.opening_frame_id;
     if(typeof frameId==='string'&&/^[a-f0-9]{32}$/.test(frameId)){
      const wrap=document.createElement('details');wrap.className='chat-result lia-opening-frame';wrap.open=true;
      const title=document.createElement('summary');title.textContent='Cena inicial criada por IA · compatibilidade visual estimada';
      const img=document.createElement('img');img.alt='Quadro inicial sintético';img.src='/api/workspace/attachment/'+frameId+'/image';img.style.maxWidth='100%';
      wrap.append(title,img);node.parentElement.append(wrap);
     }
    });
    let data=result.data;
    if(!result.ok){lastFailureCode=data.code||'';lastFailureData=data;throw Error(data.detail||'Motor gratuito indisponível.');}
    lastFailureCode='';
    if(data.status==='queued'){
     cancel.textContent='Parar de acompanhar';
     data=await waitForOwnedVideo(data.status_url,stage=>smartText(node,sceneLabel+stage),controller.signal);
    }
    activeQuality=data.quality||activeQuality;
    const adapted=data.retried===true||activeQuality!==quality;
    if(adapted){
     const note=document.createElement('p');note.className='chat-result';
     note.textContent='Configuração adaptada por falha da GPU. Motor usado: '+data.provider+'.';
     node.parentElement.append(note);
    }
    if(data.status!=='done'||data.kind!=='generative_video'||!videoFilePath.test(data.url))throw Error('O provedor não devolveu vídeo válido.');
    if(referenceId&&data.reference_used!==true)throw Error('O motor não confirmou o uso da foto. O resultado não será apresentado como vídeo com referência.');
    if(data.reference_reason==='limited'||data.reference_reason==='unverified'){const notice=document.createElement('p');notice.className='chat-result';notice.textContent=data.reference_reason==='limited'?'Foto utilizada como quadro inicial. O enquadramento ou os elementos da ação podem estar incompletos; confira o resultado e use uma foto mais aberta se necessário.':'Foto utilizada; não foi possível verificar o enquadramento inicial.';node.parentElement.append(notice);}
    const readClip=async()=>{
     const response=await fetch(data.url,{signal:useOwned?controller.signal:signal,headers:tokenHeader()});
     if(!response.ok||!/^video\/mp4/i.test(response.headers.get('content-type')||''))throw Error('Não foi possível salvar a cena gerada.');
     const blob=await response.blob();
     if(!blob.size||blob.size>40000000)throw Error('Arquivo de cena inválido ou muito grande.');
     return blob;
    };
    // Download once and inspect the actual decoded frames before presenting a success.
    smartText(node,sceneLabel+'Conferindo se o vídeo tem movimento real…');
    const blob=await readClip();const url=keep(blob);
    const motionResult=await inspectVideoMotion(url);
    const assessment=videoMotionAssessment(motionResult,cameraOnlyRequest(prompt));
    if(controller.signal.aborted){URL.revokeObjectURL(url);throw Error('Geração cancelada.');}
    if(!assessment.accepted){
     URL.revokeObjectURL(url);lastFailureCode=assessment.code;
     throw Error('O motor retornou uma imagem quase parada ou só movimento de câmera. A LIA não vai apresentar esse resultado como a animação solicitada.');
    }
    smartText(node,sceneLabel+'Conferindo personagens, cenário e ação nos quadros…');
    const review=await verifyCreativeClip(url,scenePrompt(prompt,index,scenes.length,style),controller.signal,data.url,assessment.verified);
    if(controller.signal.aborted){URL.revokeObjectURL(url);throw Error('Geração cancelada.');}
    if(review.verdict==='mismatch'){
     URL.revokeObjectURL(url);lastFailureCode='VIDEO_SEMANTIC_MISMATCH';
     if(scenes.length===1&&!overrides.castReviewed&&!overrides.semanticRetry&&status.unlimited_internal===true&&!personalToken&&!controller.signal.aborted){
      smartText(node,'O vídeo não corresponde ao pedido. Corrigindo a cena e tentando mais uma vez dentro da cota disponível…');
      personalToken='';
      progress.remove();
      return await createRequestedVideo(prompt,node,attachedReference,referencePermission,{...overrides,semanticRetry:true,contextConsent,duration,quality,...(preparedFrame?{preparedFrame}:{})});
     }
     throw Error('O vídeo não corresponde ao pedido. '+(review.reason||'A cena foi rejeitada pela análise visual.'));
    }
    if(data.research_sources?.length)showImageReferences(node,{status:'found',sources:data.research_sources});
    if(data.context_reference_count){const info=document.createElement('p');info.className='chat-result';info.textContent=data.context_reference_count+' referências da conversa analisadas'+(data.synthetic_opening?' · quadro original criado a partir da descrição visual.':'.');node.parentElement.append(info);}
    if(scenes.length===1){
     const video=showClip(url,1,'mp4',false,data.reference_used===true,motionResult);
     const report=(seconds)=>smartText(node,(overrides.castReviewed?'Cena sintética · ':'')+(adapted?'Prévia adaptada · ':'')+(review.verdict==='match'&&assessment.verified?'Vídeo com compatibilidade visual estimada':'Prévia sem fidelidade confirmada')+(Number.isFinite(seconds)?' · '+seconds.toFixed(1).replace('.',',')+' s':'')+'. A verificação por IA é aproximada.');
     report(NaN);video.addEventListener('loadedmetadata',()=>report(video.duration),{once:true});video.addEventListener('error',()=>smartText(node,'O arquivo do motor não pôde ser reproduzido.'),{once:true});
     return review.verdict==='match'&&assessment.verified?'Vídeo produzido; compatibilidade visual estimada por IA.':'Prévia de vídeo; fidelidade não confirmada.';
    }
    if(!assessment.verified||review.verdict!=='match'){URL.revokeObjectURL(url);lastFailureCode='VIDEO_MOTION_UNVERIFIED';throw Error('Não foi possível verificar o movimento desta cena; ela não será incluída na montagem.');}
    completed.push(url);showClip(url,index+1,'mp4',false,data.reference_used===true,motionResult);storedBytes+=blob.size;if(storedBytes>160000000&&index<scenes.length-1){failure='Limite de memória da montagem atingido. Salve as cenas geradas.';break;}
    if(continuity&&index<scenes.length-1){smartText(node,'Preparando quadro final da cena '+(index+1)+' para dar continuidade…');const frame=await lastFrame(url,signal);const form=new FormData();form.set('file',frame,'lia-continuity.jpg');const up=await(await fetchOk('/api/workspace/upload',{method:'POST',body:form})).json();if(!/^[a-f0-9]{32}$/.test(up.id||'')||up.type!=='image')throw Error('Não foi possível registrar o quadro de continuidade.');referenceId=up.id;}
   }catch(err){failure=controller.signal.aborted?(useOwned?'Acompanhamento encerrado. A GPU pode continuar processando. Consulte os vídeos recentes.':'Geração cancelada. O provedor pode levar algum tempo para encerrar a etapa atual.'):err.message;break;}
  }
  if(!completed.length){
   const detail=failure||'Nenhuma cena concluída.';
   smartText(node,'Não consegui concluir o vídeo: '+detail);
   if(!controller.signal.aborted&&['FRAME_CONTENT','FREE_VIDEO_CONTENT','FRAME_PROVIDER_REJECTED'].includes(lastFailureCode)){
    const wrap=document.createElement('div');wrap.className='chat-result';
    const note=document.createElement('p');note.textContent='O provedor não informou qual elemento específico motivou a recusa. A LIA não repetirá automaticamente esse conteúdo. Você pode revisar o pedido ou testar uma cena diferente.';
    const button=document.createElement('button');button.type='button';button.textContent='Revisar pedido';
    button.onclick=()=>{dom.input.value=prompt;dom.input.dispatchEvent(new Event('input',{bubbles:true}));dom.input.focus();};
    wrap.append(note,button);node.parentElement.append(wrap);
   }
   if(!controller.signal.aborted&&!lastFailureCode.includes('QUOTA')&&!lastFailureCode.includes('AUTH')&&!lastFailureCode.includes('TIMEOUT')&&!lastFailureCode.includes('INTERRUPTED')&&!lastFailureCode.includes('NETWORK')&&['FREE_VIDEO_REJECTED','FREE_VIDEO_RESOURCE','FREE_VIDEO_INPUT','FREE_VIDEO_REFERENCE','VIDEO_REFERENCE_FRAMING','FREE_VIDEO_OFFLINE'].includes(lastFailureCode)){
    const wrap=document.createElement('div');wrap.className='chat-result';let busy=false;
    const choices=[['stable',activeQuality==='fast'?'Tentar novamente':'Tentar em modo estável'],...(attachedReference&&!overrides.castReviewed?[['text','Tentar sem a foto']]:[])];
    for(const [value,title] of choices){const btn=document.createElement('button');btn.type='button';btn.textContent=title;btn.onclick=()=>{if(busy)return;busy=true;wrap.remove();const next=makeMessage('assistant','Preparando nova tentativa…');void createRequestedVideo(prompt,next,value==='text'?null:attachedReference,overrides.castReviewed===true||$('liaVideoPhotoConsent')?.checked===true,{quality:value==='stable'?'fast':quality,duration,allowTextOnly:value==='text',...(value!=='text'&&preparedFrame?{preparedFrame}:{})}).catch(err=>smartText(next,'Não consegui concluir: '+err.message));};wrap.append(btn);}
    node.parentElement.append(wrap);
   }
   if(!controller.signal.aborted&&['VIDEO_INSUFFICIENT_MOTION','VIDEO_MOTION_UNVERIFIED','VIDEO_SEMANTIC_MISMATCH','CREATIVE_FRAME_MISMATCH','CREATIVE_FRAME_UNVERIFIED'].includes(lastFailureCode)){
    const note=document.createElement('p');note.className='chat-result';note.textContent=lastFailureCode.startsWith('CREATIVE_FRAME')?'A cena inicial não foi validada. Nenhuma GPU de vídeo foi acionada. Você pode tentar uma nova composição.':'A LIA rejeitou o resultado incompatível. Uma nova tentativa pode consumir a cota disponível.';
    const retry=document.createElement('button');retry.type='button';retry.textContent='Tentar nova animação';
    retry.onclick=()=>{retry.disabled=true;const next=makeMessage('assistant','Preparando nova animação…');void createRequestedVideo(prompt,next,attachedReference,referencePermission,{duration,quality,semanticRetry:true,contextConsent,originalFrame:overrides.originalFrame===true,...(preparedFrame?{preparedFrame}:{})}).catch(err=>smartText(next,err.message));};
    node.parentElement.append(note,retry);
   }
   if(!controller.signal.aborted&&/^(?:FREE_VIDEO_QUOTA|FREE_VIDEO_TOKEN_(?:INVALID|PLAN|CHECK))$/.test(lastFailureCode)){
    const restart=hfToken=>{
     const next=makeMessage('assistant','Preparando seu pedido novamente…');
     void createRequestedVideo(prompt,next,referenceId?attachedReference:null,referencePermission,{
      duration,quality,hfToken,allowTextOnly:!referenceId&&!!attachedReference,
      ...(preparedFrame?{preparedFrame}:{})
     }).catch(err=>smartText(next,'Não consegui concluir: '+err.message));
    };
    const canResumeWithoutKey=!personalToken;
    quotaVideoActions(node,lastFailureData||{},{
     connect:status.can_connect_free_account&&(lastFailureData?.quota_scope==='shared'||lastFailureCode.startsWith('FREE_VIDEO_TOKEN_'))?restart:null,
     retry:canResumeWithoutKey?()=>restart(''):null,
     restore:()=>{dom.input.value=prompt;dom.input.dispatchEvent(new Event('input',{bubbles:true}));dom.input.focus();}
    });
   }
   if(!controller.signal.aborted&&(!lastFailureCode||/NETWORK|TIMEOUT|INTERRUPTED/.test(lastFailureCode))){
    const button=document.createElement('button');
    button.type='button';button.textContent='Consultar vídeos recentes';
    button.onclick=()=>{button.remove();void showRecentVideos(makeMessage('assistant','Procurando vídeos recentes…'));};
    node.parentElement.append(button);
   }
   return 'Vídeo não concluído: '+detail;
  }
  if(completed.length>1){
   smartText(node,'Montando '+completed.length+' cenas no navegador. Mantenha esta aba visível…');
   try{const final=await joinVideoClips(completed,{signal:controller.signal,onProgress:(n,total)=>smartText(node,'Montando cena '+n+'/'+total+'…')});const video=showClip(keep(final.blob),0,final.format,true);const report=(seconds)=>smartText(node,(failure?'Montagem parcial: '+failure+' ':'Montagem concluída. ')+completed.length+'/'+scenes.length+' cenas'+(Number.isFinite(seconds)?' · '+seconds.toFixed(1)+' s':'')+'. Salve o arquivo antes de sair.');report(NaN);video.addEventListener('loadedmetadata',()=>report(video.duration),{once:true});}
   catch(err){smartText(node,'Cenas preservadas: '+completed.length+'/'+scenes.length+'. '+(failure?failure+' ':'')+'Montagem não concluída: '+err.message+' Baixe as cenas individualmente.');}
  }else smartText(node,'Uma cena concluída de '+scenes.length+'. '+failure+' Baixe a cena disponível.');
  return 'Projeto de vídeo: '+completed.length+'/'+scenes.length+' cenas concluídas.';
 }finally{personalToken='';progress.remove();}
}
