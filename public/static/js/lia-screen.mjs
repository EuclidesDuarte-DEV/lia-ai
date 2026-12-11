// Explicit, revocable capture. Frames remain local until an explicit visual question.
export function screenQuestion(text){
 const s=String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(/\b(?:nao|nunca|sem)\s+(?:olhe|veja|analise|leia|observe|use|compartilhe)\b/.test(s))return false;
 return /\b(?:tela|aba|janela|pagina)\b/.test(s)&&/\b(?:minha|essa|esta|nessa|nesta|aqui|outra|compartilhad[ao]|na tela|da tela|na aba|da aba)\b/.test(s)&&/\b(?:olh\w*|vej\w*|ver|analis\w*|lei[ao]|leia|observ\w*|mostr\w*|ajud\w*|explic\w*|o que|qual|como|onde|consegue|esta|tem)\b/.test(s);
}
export function createScreenShare({media=globalThis.navigator?.mediaDevices,doc=globalThis.document,notify=()=>{}}={}){
 let stream=null,video=null,generation=0,pending=false;
 const supported=()=>typeof media?.getDisplayMedia==='function';
 const active=()=>!!stream?.getVideoTracks().some(t=>t.readyState==='live');
 function stop(){
  ++generation;pending=false;
  const old=stream;stream=null;
  if(video){video.pause();video.srcObject=null;video=null;}
  old?.getTracks().forEach(t=>t.stop());
  notify({active:false,pending:false,message:'Tela não compartilhada.'});
 }
 async function start(source=media){
  if(active()||pending)return false;
  if(typeof source?.getDisplayMedia!=='function'){notify({active:false,message:'Compartilhamento indisponível neste navegador. Use Chrome ou Edge no computador.'});return false;}
  const token=++generation;pending=true;
  notify({active:false,pending:true,message:'Escolha a aba ou janela na permissão do navegador.'});
  try{
   const chosen=await source.getDisplayMedia({video:{frameRate:{ideal:5,max:10}},audio:false,preferCurrentTab:false,selfBrowserSurface:'exclude',monitorTypeSurfaces:'exclude'});
   if(token!==generation){chosen.getTracks().forEach(t=>t.stop());return false;}
   stream=chosen;const track=stream.getVideoTracks()[0];
   if(!track||track.readyState!=='live')throw Error('Nenhuma aba selecionada.');
   if(track.getSettings?.().displaySurface==='monitor')throw Error('Escolha somente uma aba ou janela.');
   track.addEventListener('ended',()=>{if(token===generation)stop();},{once:true});
   video=doc.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=stream;
   await video.play();if(token!==generation)return false;
   pending=false;notify({active:true,pending:false,message:'Tela compartilhada. A IA recebe uma captura somente quando você pede análise. Evite senhas e dados privados.'});return true;
  }catch(error){
   if(token!==generation)return false;
   stop();notify({active:false,pending:false,message:error?.name==='NotAllowedError'?'Compartilhamento não autorizado ou cancelado.':'Não foi possível compartilhar. Escolha uma aba ou janela.'});return false;
  }
 }
 function frame(){
  if(!active()||!video||video.readyState<2||!video.videoWidth||!video.videoHeight)throw Error('A tela não está disponível. Compartilhe uma aba e tente novamente.');
  const c=doc.createElement('canvas'),ratio=Math.min(1,1440/Math.max(video.videoWidth,video.videoHeight));
  c.width=Math.max(1,Math.round(video.videoWidth*ratio));c.height=Math.max(1,Math.round(video.videoHeight*ratio));
  const ctx=c.getContext('2d',{alpha:false});ctx.drawImage(video,0,0,c.width,c.height);
  let image=c.toDataURL('image/jpeg',0.82);
  if(image.length>380000){c.width=Math.max(1,Math.round(c.width*.7));c.height=Math.max(1,Math.round(c.height*.7));ctx.drawImage(video,0,0,c.width,c.height);image=c.toDataURL('image/jpeg',.65);}
  c.width=c.height=1;
  if(!image.startsWith('data:image/jpeg;base64,')||image.length>380000)throw Error('A captura excedeu o limite. Compartilhe uma janela menor.');
  return image;
 }
 return {supported,active,start,stop,frame};
}
