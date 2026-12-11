import {latestAnswer,renderAnswer} from './lia-floating-answer.mjs?v=1';
// Native auto-PiP on tab switch, subject to browser eligibility and permission.
export function setupFloatingLia({button,notice,portrait,isVoiceActive=()=>false,autoEnabled=()=>true,micLabel,stopButton,onMic,onStop,onClose,onSend,readout,stateLabel,screenControls=null,answerSource=null}){
 if(!button||!notice||!portrait)return null;
 const api=window.documentPictureInPicture;
 let releaseAvatar=null;
 let pip=null,opening=false,observer=null,closed=true,automatic=false,dismissed=false;
 const autoSetting=window.document?.getElementById?.('liaAutoFloat');
 // A user's dismissal persists for this tab, including reloads, until explicit reopening.
 try{dismissed=window.sessionStorage?.getItem('lia-floating-dismissed-v25')==='1';}catch{}
 function rememberDismissal(value){dismissed=value;try{if(value)window.sessionStorage?.setItem('lia-floating-dismissed-v25','1');else window.sessionStorage?.removeItem('lia-floating-dismissed-v25');}catch{}}
 const tell=t=>{notice.textContent=t;};
 const waiting='Troque de aba com a opção automática ativada. O navegador precisa autorizar Picture-in-Picture. Se não abrir sozinho, use Ativar acompanhamento.';
 if(!api?.requestWindow){button.disabled=true;tell('Janela flutuante indisponível neste navegador. Use Chrome ou Edge para computador.');return null;}
 function finish(explicit=false,returned=false){if(closed)return;const returning=automatic&&!explicit&&(returned||window.document?.visibilityState==='visible');closed=true;automatic=false;pip=null;releaseAvatar?.();releaseAvatar=null;observer?.disconnect();observer=null;button.textContent='Abrir LIA flutuante';button.setAttribute('aria-pressed','false');if(!returning){rememberDismissal(true);screenControls?.stop();onClose();tell('Janela fechada. Escuta e áudio interrompidos.');}else tell('Você voltou à aba da LIA. A conversa continua.');}
 function openFloating(fromTab=false){
  if(pip&&!pip.closed)return Promise.resolve(true);if(opening)return Promise.resolve(false);opening=true;automatic=fromTab;
  let request;
  try{request=api.requestWindow({width:420,height:560});}catch(error){opening=false;automatic=false;tell('Falha ao abrir janela: '+error.name+'. Clique em Abrir LIA flutuante.');return Promise.resolve(false);}
  return Promise.resolve(request).then(win=>{
   pip=win;closed=false;
   win.addEventListener('pagehide',()=>finish(),{once:true});
   const d=win.document;d.title='LIA AI — Flutuante';d.documentElement.lang='pt-BR';
   const css=d.createElement('link');css.rel='stylesheet';css.href=new URL('/static/css/lia-floating.css?v=reading3',location.origin).href;d.head.append(css);d.body.className='lia-floating';
   const make=(tag,text,cls)=>{const el=d.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el;};
   const root=make('main','','lia-float-root'),head=make('header','','lia-float-head');
   const close=make('button','×');close.type='button';close.setAttribute('aria-label','Fechar LIA flutuante');close.onclick=()=>{finish(true);win.close();};head.append(make('strong','LIA AI'),close);
   const image=make('img','','lia-float-avatar');image.src=portrait.querySelector('img.poster')?.src||new URL('/static/img/lia-lovable-poster.jpg',location.origin).href;image.alt='Avatar original da LIA';
   const stage=make('div','','lia-float-stage');
   stage.append(image);
   const clips=new Map();
   let visibleSource='';
   function syncAvatar(){
    const source=portrait.dataset?.avatarSrc || '';
    if(source===visibleSource)return;
    visibleSource=source;
    for(const clip of clips.values()){clip.hidden=true;clip.pause();}
    if(!source)return;
    let clip=clips.get(source);
    if(!clip){
     clip=make('video','','lia-float-clip');clip.muted=true;clip.playsInline=true;
     clip.setAttribute('aria-hidden','true');clip.hidden=true;
     clips.set(source,clip);stage.append(clip);clip.src=source;
    }
    clip.loop=portrait.dataset.avatarState!=='neural';
    const primary=portrait.querySelector('video.is-visible');
    const matchTime=()=>{if(primary?.currentSrc===clip.currentSrc && Number.isFinite(primary.currentTime))clip.currentTime=primary.currentTime;};
    if(clip.readyState>=1)matchTime();else clip.addEventListener('loadedmetadata',matchTime,{once:true});
    clip.play().then(()=>{if(visibleSource===source)clip.hidden=false;}).catch(()=>{});
   }
   releaseAvatar=()=>{visibleSource='';for(const clip of clips.values()){clip.pause();clip.removeAttribute('src');clip.load();}clips.clear();};
   const state=make('p','','lia-float-state');state.setAttribute('role','status');
   const controls=make('div','','lia-float-buttons'),mic=make('button'),stop=make('button','Interromper');mic.type=stop.type='button';mic.onclick=onMic;stop.onclick=onStop;controls.append(mic,stop);
   const feedback=make('section','','lia-float-feedback');feedback.setAttribute('aria-label','Resposta da LIA');feedback.setAttribute('tabindex','0');
   const responseTitle=make('div','Resposta da LIA','lia-float-answer-title'),responseText=make('div','','lia-float-answer-text');responseText.setAttribute('tabindex','0');feedback.append(responseTitle,responseText);
   const expand=make('button','Expandir resposta','lia-float-expand');expand.type='button';expand.setAttribute('aria-pressed','false');expand.onclick=()=>{const active=expand.getAttribute('aria-pressed')!=='true';expand.setAttribute('aria-pressed',String(active));expand.textContent=active?'Mostrar avatar':'Expandir resposta';root.dataset.expanded=String(active);};
   let lastSource=null,lastText='';
   const form=make('form','','lia-float-form'),input=make('input'),send=make('button','Enviar');input.placeholder='Fale ou digite…';input.maxLength=1500;input.setAttribute('aria-label','Mensagem para a LIA');send.type='submit';form.append(input,send);form.onsubmit=ev=>{ev.preventDefault();const text=input.value.trim();if(text&&onSend(text)!==false)input.value='';};
   const screenPanel=screenControls?make('div','','lia-float-screen'):null;
   if(screenPanel){
    const share=make('button','Ativar acompanhamento'),status=make('p');
    share.type='button';status.setAttribute('role','status');share.onclick=()=>screenControls.toggle(win.navigator?.mediaDevices);
    screenControls.bind(share,status);screenPanel.append(share,status);
    form.onsubmit=ev=>{ev.preventDefault();const text=input.value.trim();if(!text)return;
     const sent=screenControls.active()?screenControls.ask(text):onSend(text);
     if(sent!==false)input.value='';
    };
   }
   const sync=()=>{
    syncAvatar();
    mic.textContent=/iniciar conversa|iniciar escuta/i.test(micLabel.textContent)?'Conversar':micLabel.textContent;
    stop.disabled=stopButton.disabled;
    const answer=latestAnswer(answerSource),info=readout.textContent||'';
    const technical=/Modelo\s+.*(?:primeiro texto|primeira voz)|@cf\/.*(?:primeiro texto|primeira voz)/i.test(info);
    const value=answer?.text||(!technical?info:'');
    if(value!==lastText||answer?.source!==lastSource){
     const same=answer?.source===lastSource,top=responseText.scrollTop||0;
     if(typeof d.createDocumentFragment==='function')renderAnswer(d,responseText,value);
     else responseText.textContent=value;
     responseText.scrollTop=same?top:0;
     lastText=value;lastSource=answer?.source;
    }
    feedback.hidden=!value;
    root.dataset.reading=String(!!answer?.text);
    expand.hidden=!answer?.text;
    if(screenControls){input.placeholder=screenControls.active()?'Pergunte sobre a tela…':'Fale ou digite…';send.title=screenControls.active()?'Enviar pergunta e captura autorizada':'Enviar mensagem';}
    state.textContent=stateLabel?.textContent||'LIA pronta';
   };
   observer=new MutationObserver(sync);for(const el of [micLabel,readout,stateLabel].filter(Boolean))observer.observe(el,{childList:true,subtree:true,characterData:true});observer.observe(stopButton,{attributes:true,attributeFilter:['disabled']});if(answerSource)observer.observe(answerSource,{childList:true,subtree:true,characterData:true});
   observer.observe(portrait,{attributes:true,attributeFilter:['data-avatar-src']});
   root.append(head,stage,state,controls,feedback);feedback.append(expand);if(screenPanel)root.append(screenPanel);root.append(form);d.body.append(root);sync();button.textContent='LIA flutuante aberta';button.setAttribute('aria-pressed','true');tell('Janela aberta. Troque de aba normalmente. Feche pelo X para encerrar a escuta.');return true;
  }).catch(error=>{automatic=false;if(pip){try{pip.close();}catch{}finish();}tell('Não foi possível abrir a janela: '+(error?.name||'erro')+'. Clique em Abrir LIA flutuante.');return false;}).finally(()=>{opening=false;});
 }
 // Browser calls this only when it grants a native PiP activation.
 // Never call requestWindow from submit, a timer, or a synthetic visibility event.
 function onTabSwitch(details={}){
  // Chrome's reason is authoritative; visibility can lag the action callback.
  if(details.reason==='useraction'){rememberDismissal(false);return openFloating(false);}
  const leaving=details.reason==='contentoccluded'||(!details.reason&&window.document?.visibilityState==='hidden');
  if(!leaving||!autoEnabled()||dismissed||pip||opening)return Promise.resolve(false);
  return openFloating(true);
 }
 button.addEventListener('click',()=>{rememberDismissal(false);void openFloating(false);});
 try{if(!navigator.mediaSession?.setActionHandler)throw Error('unsupported');navigator.mediaSession.setActionHandler('enterpictureinpicture',details=>{void onTabSwitch(details);});tell(dismissed?'A abertura automática foi pausada. Desmarque e marque novamente a opção para reativar.':waiting);}catch{tell('Seu navegador não disponibilizou a abertura automática. Use Abrir LIA flutuante.');}
 autoSetting?.addEventListener('change',()=>{if(autoSetting.checked){rememberDismissal(false);tell(waiting);}else tell('Abertura automática desativada. A abertura manual continua disponível.');});
 window.document?.addEventListener?.('visibilitychange',()=>{if(window.document.visibilityState==='visible'&&automatic&&pip){const win=pip;finish(false,true);win.close();}});
 window.addEventListener('pagehide',()=>{if(pip){try{pip.close();}catch{}finish();}},{once:true});
 return {open:()=>{rememberDismissal(false);return openFloating(false);},close:()=>{if(pip){const win=pip;finish(true);win.close();}},onTabSwitch,isOpen:()=>!!pip&&!pip.closed};
}
