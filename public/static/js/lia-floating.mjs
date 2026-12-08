// Open persistent native PiP during a trusted click, before microphone/audio work.
export function setupFloatingLia({button,notice,portrait,isVoiceActive=()=>false,micLabel,stopButton,onMic,onStop,onClose,onSend,readout,stateLabel}){
 if(!button||!notice||!portrait)return null;
 const api=window.documentPictureInPicture;
 let pip=null,opening=false,observer=null,closed=true,armed=false,autoAttempted=false,dismissed=false;
 // A user's dismissal persists for this tab, including reloads, until explicit reopening.
 try{dismissed=window.sessionStorage?.getItem('lia-floating-dismissed')==='1';}catch{}
 function rememberDismissal(value){dismissed=value;try{if(value)window.sessionStorage?.setItem('lia-floating-dismissed','1');else window.sessionStorage?.removeItem('lia-floating-dismissed');}catch{}}
 const tell=t=>{notice.textContent=t;};
 if(!api?.requestWindow){button.disabled=true;tell('Janela flutuante indisponível neste navegador. Use Chrome ou Edge para computador.');return null;}
 function finish(){if(closed)return;closed=true;armed=false;rememberDismissal(true);pip=null;observer?.disconnect();observer=null;button.textContent='Abrir LIA flutuante';button.setAttribute('aria-pressed','false');onClose();tell('Janela fechada. Escuta e áudio interrompidos.');}
 function openFloating(){
  if(pip&&!pip.closed)return Promise.resolve(true);if(opening)return Promise.resolve(false);opening=true;armed=true;
  let request;
  try{request=api.requestWindow({width:340,height:420});}catch(error){opening=false;armed=false;tell('Falha ao abrir janela: '+error.name+'. Clique em Abrir LIA flutuante.');return Promise.resolve(false);}
  return Promise.resolve(request).then(win=>{
   pip=win;closed=false;
   win.addEventListener('pagehide',finish,{once:true});
   const d=win.document;d.title='LIA AI — Flutuante';d.documentElement.lang='pt-BR';
   const css=d.createElement('link');css.rel='stylesheet';css.href=new URL('/static/css/lia-floating.css?v=12',location.origin).href;d.head.append(css);d.body.className='lia-floating';
   const make=(tag,text,cls)=>{const el=d.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el;};
   const root=make('main','','lia-float-root'),head=make('header','','lia-float-head');
   const close=make('button','×');close.type='button';close.setAttribute('aria-label','Fechar LIA flutuante');close.onclick=()=>{win.close();finish();};head.append(make('strong','LIA AI'),close);
   const image=make('img','','lia-float-avatar');image.src=portrait.querySelector('img.poster')?.src||new URL('/static/img/lia-lovable-poster.jpg',location.origin).href;image.alt='Avatar original da LIA';
   const state=make('p','','lia-float-state');state.setAttribute('role','status');
   const controls=make('div','','lia-float-buttons'),mic=make('button'),stop=make('button','Interromper');mic.type=stop.type='button';mic.onclick=onMic;stop.onclick=onStop;controls.append(mic,stop);
   const feedback=make('p','','lia-float-feedback');feedback.setAttribute('aria-live','polite');
   const form=make('form','','lia-float-form'),input=make('input'),send=make('button','Enviar');input.placeholder='Fale ou digite…';input.maxLength=1500;input.setAttribute('aria-label','Mensagem para a LIA');send.type='submit';form.append(input,send);form.onsubmit=ev=>{ev.preventDefault();const text=input.value.trim();if(text&&onSend(text)!==false)input.value='';};
   const sync=()=>{mic.textContent=micLabel.textContent;stop.disabled=stopButton.disabled;feedback.textContent=readout.textContent;state.textContent=stateLabel?.textContent||'LIA pronta';};
   observer=new MutationObserver(sync);for(const el of [micLabel,readout,stateLabel].filter(Boolean))observer.observe(el,{childList:true,subtree:true,characterData:true});observer.observe(stopButton,{attributes:true,attributeFilter:['disabled']});
   root.append(head,image,state,controls,feedback,form);d.body.append(root);sync();button.textContent='LIA flutuante aberta';button.setAttribute('aria-pressed','true');tell('Janela aberta. Troque de aba normalmente. Feche pelo X para encerrar a escuta.');return true;
  }).catch(error=>{armed=false;if(pip){try{pip.close();}catch{}finish();}tell('Não foi possível abrir a janela: '+(error?.name||'erro')+'. Clique em Abrir LIA flutuante.');return false;}).finally(()=>{opening=false;});
 }
 function autoOpen(message){
  if(typeof message==='string'&&!message.trim())return Promise.resolve(false);
  if(dismissed||autoAttempted||opening)return Promise.resolve(false);
  autoAttempted=true;return openFloating();
 }
 button.addEventListener('click',()=>{rememberDismissal(false);void openFloating();});
 // Native media controls only. No extra capture or fake audio.
 try{navigator.mediaSession?.setActionHandler('enterpictureinpicture',()=>{if(armed&&isVoiceActive()&&!pip&&!opening)void openFloating();});}catch{}
 window.addEventListener('pagehide',()=>{if(pip){try{pip.close();}catch{}finish();}},{once:true});
 return {open:openFloating,autoOpen,isOpen:()=>!!pip&&!pip.closed};
}
