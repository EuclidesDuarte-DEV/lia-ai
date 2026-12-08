// Native PiP shares the existing conversation, avatar and voice. No new recording.
export function setupFloatingLia({button,notice,portrait,voiceButton,isVoiceActive=()=>false,micLabel,stopButton,onMic,onStop,onClose,onSend,readout}){
 if(!button||!notice||!portrait)return;
 const api=window.documentPictureInPicture;
 let pip=null,opening=false,allowAutomatic=false;
 const tell=t=>{notice.textContent=t;};
 if(!api?.requestWindow){button.disabled=true;tell('Janela flutuante disponível no Chrome ou Edge compatível para computador.');return;}
 const parent=portrait.parentNode,next=portrait.nextSibling,marker=document.createComment('lia-floating-avatar');
 function restore(){if(marker.parentNode)marker.replaceWith(portrait);else if(portrait.parentNode!==parent)parent.insertBefore(portrait,next?.parentNode===parent?next:null);}
 function closeSession(){const old=pip;pip=null;allowAutomatic=false;restore();if(old){button.textContent='Abrir LIA flutuante';button.setAttribute('aria-pressed','false');onClose();tell('Janela fechada. Microfone e reprodução interrompidos.');}}
 async function openFloating(focus=false){
  if(pip&&!pip.closed){if(focus)pip.focus();return;}if(opening)return;opening=true;
  try{
   const win=await api.requestWindow({width:350,height:480,disallowReturnToOpener:true});pip=win;
   const d=win.document;d.title='LIA AI — Conversa flutuante';d.documentElement.lang='pt-BR';
   for(const link of document.querySelectorAll('link[rel="stylesheet"]')){const css=d.createElement('link');css.rel='stylesheet';css.href=link.href;d.head.append(css);}
   const style=d.createElement('link');style.rel='stylesheet';style.href=new URL('/static/css/lia-floating.css',location.origin).href;d.head.append(style);d.body.className='lia-floating';
   const root=d.createElement('main');root.className='lia-float-root';
   const head=d.createElement('header');head.className='lia-float-head';
   const title=d.createElement('strong');title.textContent='LIA AI';
   const close=d.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Fechar LIA flutuante');
   close.addEventListener('click',()=>win.close());head.append(title,close);
   const buttons=d.createElement('div');buttons.className='lia-float-buttons';
   const mic=d.createElement('button');mic.type='button';mic.addEventListener('click',onMic);
   const stop=d.createElement('button');stop.type='button';stop.textContent='Interromper';stop.addEventListener('click',onStop);buttons.append(mic,stop);
   const feedback=d.createElement('p');feedback.className='lia-float-feedback';feedback.setAttribute('role','status');
   const form=d.createElement('form');form.className='lia-float-form';
   const input=d.createElement('input');input.type='text';input.maxLength=1500;input.placeholder='Fale ou digite…';input.setAttribute('aria-label','Mensagem para a LIA');
   const send=d.createElement('button');send.type='submit';send.textContent='Enviar';form.append(input,send);
   form.addEventListener('submit',ev=>{ev.preventDefault();const text=input.value.trim();if(text&&onSend(text)!==false)input.value='';});
   const sync=()=>{mic.textContent=micLabel.textContent;stop.disabled=stopButton.disabled;feedback.textContent=readout.textContent;};
   const observer=new MutationObserver(sync);
   win.addEventListener('pagehide',()=>{observer.disconnect();closeSession();},{once:true});
   observer.observe(micLabel,{childList:true,subtree:true,characterData:true});
   observer.observe(stopButton,{attributes:true,attributeFilter:['disabled']});
   observer.observe(readout,{childList:true,subtree:true,characterData:true});
   portrait.before(marker);root.append(head,portrait,buttons,feedback,form);d.body.append(root);
   sync();button.textContent='LIA flutuante aberta';button.setAttribute('aria-pressed','true');
   tell('A LIA está flutuante. Troque de aba normalmente. Feche pelo X para encerrar a escuta.');
  }catch(error){if(pip){try{pip.close();}catch{}closeSession();}tell('Não foi possível abrir a janela flutuante. Confira as permissões do navegador e clique novamente.');}
  finally{opening=false;}
 }
 // A direct click opens a persistent manual PiP; no user-activation trick or fake audio.
 button.addEventListener('click',()=>{allowAutomatic=true;void openFloating(true);});
 // Open during the same trusted gesture that starts voice. The existing microphone
 // listener still controls the real recognition lifecycle and permissions.
 voiceButton?.addEventListener('click',()=>{
  if(isVoiceActive()){allowAutomatic=false;return;}
  allowAutomatic=true;void openFloating(false);
 },{capture:true});
 // Native automatic PiP is only requested by the browser when media/capture is
 // eligible and the user has granted automatic PiP permission.
 try{navigator.mediaSession?.setActionHandler('enterpictureinpicture',()=>{
  if(allowAutomatic&&isVoiceActive()&&!pip&&!opening)void openFloating(false);
 });}catch{}
 window.addEventListener('pagehide',()=>{if(pip){try{pip.close();}catch{}closeSession();}},{once:true});
}
