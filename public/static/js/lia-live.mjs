import {askGoogleLive} from './lia-google-live.mjs?v=24';

export async function takePhoto(video,stream){
 const track=stream.getVideoTracks()[0];
 const valid=()=>track?.readyState==='live'&&!track.muted&&video.srcObject===stream;
 if(!valid())throw Error('A câmera foi interrompida.');
 const decoded=await new Promise(resolve=>{
  let id,interval;
  const finish=value=>{clearTimeout(timeout);clearInterval(interval);video.cancelVideoFrameCallback?.(id);resolve(value);};
  const timeout=setTimeout(()=>finish(false),2200);
  if(video.requestVideoFrameCallback)id=video.requestVideoFrameCallback(()=>finish(true));
  else{
   const initial=video.getVideoPlaybackQuality?.().totalVideoFrames;
   interval=setInterval(()=>{if(video.getVideoPlaybackQuality?.().totalVideoFrames>initial)finish(true);},50);
  }
 });
 if(!decoded||!valid()||!video.videoWidth||!video.videoHeight)throw Error('Sem imagem nova. Tente novamente ou escolha uma foto.');
 const canvas=document.createElement('canvas');
 const ratio=Math.min(1,1440/Math.max(video.videoWidth,video.videoHeight));
 canvas.width=Math.round(video.videoWidth*ratio);canvas.height=Math.round(video.videoHeight*ratio);
 canvas.getContext('2d',{alpha:false}).drawImage(video,0,0,canvas.width,canvas.height);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));
 canvas.width=canvas.height=1;
 if(!blob)throw Error('Não consegui preparar a imagem.');
 return new File([blob],'camera.jpg',{type:'image/jpeg'});
}

export function installVision({bar,screen,screenshotFrame,fetchOk,play,halt}){
 const dialog=document.createElement('dialog');
 dialog.id='lia-vision';dialog.setAttribute('aria-labelledby','lia-look-title');
 dialog.innerHTML=`
 <header><h2 id="lia-look-title">Visão da LIA</h2><button type="button" data-do="end" aria-label="Encerrar visão">Fechar</button></header>
 <p>Escolha o que mostrar. Confira a imagem e oculte senhas e dados pessoais antes de enviar.</p>
 <div class="look-row">
  <button type="button" data-do="camera">Abrir câmera</button>
  <button type="button" data-do="file">Foto ou print</button>
  <button type="button" data-do="screen" hidden>Tela autorizada</button>
  <input hidden type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif">
 </div>
 <video muted playsinline hidden></video><img hidden alt="Imagem que será enviada">
 <div class="look-row">
  <button type="button" data-do="freeze" hidden>Tirar foto</button>
  <button type="button" data-do="cancel" hidden>Cancelar</button>
 </div>
 <div role="status"></div>
 <form>
  <label>Pergunta<textarea rows="2" placeholder="O que você vê aqui?" maxlength="2000"></textarea></label>
  <label>Motor de visão
   <select><option value="lia">LIA · Workers AI</option><option disabled value="google">Gemini Live · indisponível</option></select>
  </label>
  <label hidden class="look-grant"><input type="checkbox"> Autorizo o envio desta imagem e pergunta ao Google. Na faixa gratuita, o Google pode usar o conteúdo para melhorar produtos.</label>
  <button type="submit" disabled>Analisar imagem</button>
 </form>
 <div class="look-answer" aria-live="polite"></div>
 <button type="button" data-do="play" hidden>Ouvir resposta</button>`;
 document.body.append(dialog);
 const find=s=>dialog.querySelector(s),action=name=>find('[data-do="'+name+'"]');
 const status=find('[role=status]'),video=find('video'),img=find('img'),file=find('[type=file]'),text=find('textarea');
 const answer=find('.look-answer'),engine=find('select'),agree=find('[type=checkbox]'),submit=find('[type=submit]');
 let session=0,epoch=0,stream,controller,preview,expiry,previous='',speaking=false,sessionURL;
 const note=msg=>{status.textContent=msg;};
 function stopCamera(){
  stream?.getTracks().forEach(track=>track.stop());stream=null;
  video.pause();video.srcObject=null;video.hidden=action('freeze').hidden=true;
 }
 function reset(){
  ++epoch;clearTimeout(expiry);controller?.abort();controller=null;stopCamera();
  if(speaking){halt();speaking=false;}
  preview=null;img.removeAttribute('src');img.hidden=action('cancel').hidden=true;
  agree.checked=false;submit.disabled=true;engine.disabled=false;
  note('Nenhuma imagem selecionada.');
 }
 function close(){
  ++session;reset();previous='';answer.textContent=text.value=file.value='';action('play').hidden=true;
  engine.value='lia';agree.parentElement.hidden=true;
  if(dialog.open)dialog.close();
 }
 function check(){
  submit.disabled=!preview||!text.value.trim()||!!controller||(engine.value==='google'&&!agree.checked);
 }
 function show(frame,source,id){
  if(id!==epoch||!dialog.open)return;
  stopCamera();
  preview={frame,source,until:Date.now()+60000};img.src=frame;img.hidden=false;
  note(({screen:'Captura da tela',camera:'Foto da câmera',print:'Imagem do dispositivo'})[source]+' · prévia por 1 minuto. Nada enviado.');
  action('cancel').hidden=false;action('cancel').textContent='Descartar';
  expiry=setTimeout(()=>{if(id===epoch){reset();note('Prévia expirada. Escolha outra imagem.');}},60000);check();
 }
 function begin(){
  reset();answer.textContent='';action('play').hidden=true;action('cancel').hidden=false;action('cancel').textContent='Cancelar';return epoch;
 }
 function failed(id,error){
  if(epoch!==id)return;
  reset();note(error.name==='NotAllowedError'?'Câmera sem permissão. Escolha uma foto ou libere nas configurações.':error.message||'Tente novamente.');
 }
 action('camera').onclick=async()=>{
  const id=begin();note('Aguardando a permissão da câmera…');
  try{
   const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280}}});
   if(id!==epoch||!dialog.open||document.hidden){s.getTracks().forEach(t=>t.stop());return;}
   stream=s;video.muted=true;video.hidden=false;video.srcObject=s;
   const track=s.getVideoTracks()[0];
   track.addEventListener('ended',()=>{if(s===stream)failed(id,Error('A autorização da câmera terminou.'));},{once:true});
   await video.play();
   if(id!==epoch)return;
   action('freeze').hidden=false;note('Câmera ligada · prévia local. Tire uma foto para desligá-la.');
  }catch(error){failed(id,error);}
 };
 action('freeze').onclick=async()=>{
  const id=epoch;action('freeze').hidden=true;
  try{
   const photo=await takePhoto(video,stream);
   if(id!==epoch)return;stopCamera();show(await screenshotFrame(photo),'camera',id);
  }catch(error){failed(id,error);}
 };
 action('screen').onclick=async()=>{
  const id=begin();
  try{show(await screen.freshFrame(),'screen',id);}catch(error){failed(id,error);}
 };
 action('file').onclick=()=>{reset();file.value='';file.click();};
 file.onchange=async()=>{
  if(!file.files[0]||!dialog.open)return;
  const id=begin();
  try{show(await screenshotFrame(file.files[0]),'print',id);}catch(error){failed(id,error);}
  file.value='';
 };
 action('end').onclick=close;action('cancel').onclick=reset;
 action('play').onclick=()=>{if(answer.textContent){speaking=true;play(answer.textContent);}};
 dialog.oncancel=event=>{event.preventDefault();close();};
 text.oninput=agree.onchange=check;
 engine.onchange=()=>{agree.checked=false;agree.parentElement.hidden=engine.value!=='google';previous='';check();};
 find('form').onsubmit=async event=>{
  event.preventDefault();check();if(submit.disabled)return;
  if(location.href!==sessionURL){close();return;}
  if(Date.now()>=preview.until||preview.source==='screen'&&!screen.active()){
   reset();note('A prévia expirou ou o compartilhamento acabou. Selecione outra imagem.');return;
  }
  const id=epoch,question=text.value.trim(),{frame,source}=preview,google=engine.value==='google';
  const consent=agree.checked;agree.checked=false;preview=null;clearTimeout(expiry);
  controller=new AbortController();const signal=controller.signal;
  const alarm=setTimeout(()=>{if(id===epoch){reset();note('Tempo de análise esgotado. Selecione uma nova imagem para tentar novamente.');}},90000);
  submit.disabled=engine.disabled=true;action('cancel').textContent='Interromper';
  answer.textContent='';action('play').hidden=true;note(google?'Consultando o Gemini Live…':'A LIA está analisando…');
  try{
   let reply;
   if(google)reply=await askGoogleLive({fetchOk,signal,frame,question,consent});
   else{
    const res=await fetchOk('/api/workspace/screen/ask',{method:'POST',signal,headers:{'Content-Type':'application/json'},
     body:JSON.stringify({question,frame,live_source:source,confirm_screen:true,monitor_region:true,previous_observation:previous})});
    reply=(await res.json()).response;
   }
   if(id!==epoch)return;
   if(location.href!==sessionURL){close();return;}
   if(!reply)throw Error('O motor não devolveu uma resposta.');
   reset();if(!google)previous=String(reply).slice(0,900);
   answer.textContent=reply;action('play').hidden=false;
   if(text.value.trim()===question)text.value='';
   note(google?'Gemini Live · sessão encerrada.':'LIA · escolha outra imagem para comparar. Fechar limpa o contexto visual.');
   answer.scrollIntoView({block:'nearest'});
  }catch(error){failed(id,error);}finally{clearTimeout(alarm);}
 };
 async function open(){
  close();sessionURL=location.href;
  action('screen').hidden=!screen.active();
  action('camera').hidden=!navigator.mediaDevices?.getUserMedia;
  const opt=engine.options[1];opt.disabled=true;opt.textContent='Gemini Live · indisponível';
  dialog.showModal();
  const id=session;
  try{
   const info=await (await fetchOk('/api/live/status')).json();
   if(id===session&&info.google_available){opt.disabled=false;opt.textContent='Google Gemini Live';}
  }catch{/* LIA remains available without Google. */}
 }
 const trigger=document.createElement('button');
 trigger.type='button';trigger.className='lia-companion-button';trigger.textContent='Visão da LIA';trigger.onclick=open;
 bar.append(trigger);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open)reset();});
 window.addEventListener('pagehide',close);window.addEventListener('popstate',close);
 return {open,close};
}
