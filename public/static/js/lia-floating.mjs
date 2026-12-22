import {floatingCharacter,portraitPhoto} from './lia-character.mjs?v=66';
import {latestAnswer,renderAnswer} from './lia-floating-answer.mjs?v=1';
export function navigationHint(info){
 if(info.pending)return 'Escolha Janela para acompanhar as abas do navegador.';
 if(!info.active)return info.code?info.message:'Escolha Janela para acompanhar as abas ou Tela inteira para mudar de aplicativo.';
 if(info.paused)return 'Captura pausada. Retome o compartilhamento para perguntar.';
 if(info.surface==='browser')return 'Só esta aba. Para acompanhar outras abas, troque para Janela.';
 if(info.surface==='window')return 'Janela compartilhada. Troque de aba nela e pergunte sobre a página.';
 if(info.surface==='monitor')return 'Tela inteira compartilhada. Evite dados privados e notificações.';
 return 'Confira a área compartilhada no navegador. Uma aba não acompanha as demais.';
}
// Native auto-PiP on tab switch, subject to browser eligibility and permission.
export function setupFloatingLia({button,notice,portrait,isVoiceActive=()=>false,autoEnabled=()=>true,micLabel,stopButton,onMic,onStop,onClose,onSend,readout,stateLabel,screenControls=null,answerSource=null}){
 if(!button||!notice||!portrait)return null;
 const api=window.documentPictureInPicture;
 let releaseAvatar=null,refresh=null,navigating=false;
 let pip=null,opening=false,observer=null,closed=true,automatic=false,dismissed=false;
 const autoSetting=window.document?.getElementById?.('liaAutoFloat');
 // A user's dismissal persists for this tab, including reloads, until explicit reopening.
 try{dismissed=window.sessionStorage?.getItem('lia-floating-dismissed-v25')==='1';}catch{}
 function rememberDismissal(value){dismissed=value;try{if(value)window.sessionStorage?.setItem('lia-floating-dismissed-v25','1');else window.sessionStorage?.removeItem('lia-floating-dismissed-v25');}catch{}}
 const tell=t=>{notice.textContent=t;};
 const waiting='Troque de aba com a opção automática ativada. O navegador precisa autorizar Picture-in-Picture. Se não abrir sozinho, use Ativar acompanhamento.';
 if(!api?.requestWindow){button.disabled=true;tell('Janela flutuante indisponível neste navegador. Use Chrome ou Edge para computador.');return null;}
 function finish(explicit=false,returned=false){if(closed)return;const returning=automatic&&!explicit&&(returned||window.document?.visibilityState==='visible');closed=true;automatic=false;navigating=false;pip=null;refresh=null;releaseAvatar?.();releaseAvatar=null;observer?.disconnect();observer=null;button.textContent='Abrir LIA flutuante';button.setAttribute('aria-pressed','false');if(!returning){rememberDismissal(true);screenControls?.stop();onClose();tell('Janela fechada. Escuta e áudio interrompidos.');}else tell('Você voltou à aba da LIA. A conversa continua.');}
 function openFloating(fromTab=false){
  if(pip&&!pip.closed)return Promise.resolve(true);if(opening)return Promise.resolve(false);opening=true;automatic=fromTab;
  let request;
  try{request=api.requestWindow({width:420,height:560});}catch(error){opening=false;automatic=false;tell('Falha ao abrir janela: '+error.name+'. Clique em Abrir LIA flutuante.');return Promise.resolve(false);}
  return Promise.resolve(request).then(win=>{
   pip=win;closed=false;
   win.addEventListener('pagehide',()=>finish(),{once:true});
   const d=win.document;d.title='LIA AI — Flutuante';d.documentElement.lang='pt-BR';
   // Some PiP surfaces cannot load resources from about:blank. Copy from
   // the opener into the destination realm, with a link fallback for old engines.
   async function sheet(name){
    const href=new URL('/static/css/lia-'+name+'.css?v=69',location.origin).href;
    try{
     if(!win.CSSStyleSheet||!('adoptedStyleSheets' in d))throw Error();
     const res=await fetch(href,{mode:'same-origin'});
     if(!res.ok)throw Error();
     const source=await res.text();
     if(win!==pip)return;
     const style=new win.CSSStyleSheet();style.replaceSync(source);
     d.adoptedStyleSheets=[...d.adoptedStyleSheets,style];
    }catch{
     if(win!==pip)return;
     const css=d.createElement('link');css.rel='stylesheet';css.href=href;d.head.append(css);
    }
   }
   void sheet('floating');d.body.className='lia-floating';
   const make=(tag,text,cls)=>{const el=d.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el;};
   const root=make('main','','lia-float-root'),head=make('header','','lia-float-head');
   const close=make('button','×');close.type='button';close.setAttribute('aria-label','Fechar LIA flutuante');close.onclick=()=>{finish(true);win.close();};head.append(make('strong','LIA AI'),close);
   const stage=make('div','','lia-float-stage');
   if(screenControls?.character){
    const avatar=floatingCharacter(d,portrait);
    stage.append(avatar.node);
    releaseAvatar=screenControls.character(avatar);
   }else{
    const image=portraitPhoto(d,portrait);
    image.className='lia-float-avatar';stage.append(image);
   }
   const state=make('p','','lia-float-state');state.setAttribute('role','status');
   const controls=make('div','','lia-float-buttons'),mic=make('button'),stop=make('button','Interromper');mic.type=stop.type='button';mic.onclick=onMic;stop.onclick=onStop;controls.append(mic,stop);
   const feedback=make('section','','lia-float-feedback');feedback.setAttribute('aria-label','Resposta da LIA');feedback.setAttribute('tabindex','0');
   const responseTitle=make('div','Resposta da LIA','lia-float-answer-title'),responseText=make('div','','lia-float-answer-text');responseText.setAttribute('tabindex','0');feedback.append(responseTitle,responseText);
   const expand=make('button','Expandir resposta','lia-float-expand');expand.type='button';expand.setAttribute('aria-pressed','false');expand.onclick=()=>{const active=expand.getAttribute('aria-pressed')!=='true';expand.setAttribute('aria-pressed',String(active));expand.textContent=active?'Mostrar avatar':'Expandir resposta';root.dataset.expanded=String(active);};
   let lastSource=null,lastText='';
   const form=make('form','','lia-float-form'),input=make('input'),send=make('button','Enviar');input.placeholder='Fale ou digite…';input.maxLength=1500;input.setAttribute('aria-label','Mensagem para a LIA');send.type='submit';form.append(input,send);form.onsubmit=ev=>{ev.preventDefault();const text=input.value.trim();if(text&&onSend(text)!==false)input.value='';};
   const screenPanel=screenControls?make('div','','lia-float-screen'):null;
   let guideButton,consent,renderNavigation;
   if(screenPanel){
    const share=make('button','Ativar acompanhamento'),status=make('p');
    share.type='button';status.setAttribute('role','status');share.onclick=()=>screenControls.toggle(win.navigator?.mediaDevices);
    screenControls.bind(share,status);screenPanel.append(share,status);
    if(screenControls.status){
     const actions=make('div','','lia-float-sites');
     const identify=make('button','Em que página estou?','lia-site-identify');
     const change=make('button','Trocar janela','lia-site-change');
     identify.type=change.type='button';
     identify.title='Enviar uma imagem atual da área compartilhada para a LIA';
     identify.onclick=()=>{
      const info=screenControls.status();
      if(info.active&&!info.paused&&!info.pending)screenControls.ask('Em que página eu estou?');
     };
     change.onclick=()=>{
      const info=screenControls.status();
      if(!info.active||info.pending)return;
      // End the previous grant first. Cancellation never restores a stale source.
      screenControls.stop();
      screenControls.toggle(win.navigator?.mediaDevices);
     };
     actions.append(identify,change);screenPanel.append(actions);
     renderNavigation=()=>{
      const info=screenControls.status();
      const show=navigating||info.surface==='browser';
      root.dataset.sites=String(show);
      actions.hidden=!show||!info.active||info.pending;
      identify.disabled=!!info.paused;
      if(!show)return;
      if(!info.pending&&!info.active)share.textContent='Escolher janela';
      status.textContent=navigationHint(info);
      change.textContent=info.surface==='browser'?'Escolher janela':'Trocar área';
     };
    }
    if(screenControls.guide){
     guideButton=make('button','Voz + tela','lia-float-guide');
     guideButton.type='button';controls.append(guideButton);
     consent=make('div','','lia-float-consent');consent.hidden=true;
     const accept=make('button','Autorizar voz com tela');
     accept.type='button';
     consent.append(make('p','Diga “LIA” e a pergunta para enviar o texto e uma imagem atual da área compartilhada. Evite dados privados. O navegador pode processar a voz online. Diga “LIA, encerrar” para parar.'),accept);
     screenPanel.append(consent);
     guideButton.onclick=()=>{
      if(screenControls.guiding()){screenControls.guide();return;}
      consent.hidden=!consent.hidden;
     };
     accept.onclick=()=>{consent.hidden=true;screenControls.guide(win.navigator?.mediaDevices);};
     mic.onclick=()=>{consent.hidden=true;if(screenControls.guiding())screenControls.guide();else onMic();};
    }
    form.onsubmit=ev=>{ev.preventDefault();const text=input.value.trim();if(!text)return;
     const sent=onSend(text);
     if(sent!==false)input.value='';
    };
   }
   const sync=()=>{
    renderNavigation?.();
    if(guideButton){
     const guiding=screenControls.guiding();
     guideButton.disabled=!guiding&&isVoiceActive();
     guideButton.textContent=guiding?'Encerrar voz e tela':'Voz + tela';
     if(guiding||isVoiceActive())consent.hidden=true;
    }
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
    if(screenControls){input.placeholder=screenControls.active()?'Pergunte sobre a tela…':'Fale ou digite…';send.title=screenControls.active()?'Enviar mensagem. Peça para ver a tela para incluir uma captura.':'Enviar mensagem';}
    state.textContent=screenControls?.guiding?.()?'Voz + tela · diga “LIA” e a pergunta':stateLabel?.textContent||'LIA pronta';
   };
   observer=new MutationObserver(sync);for(const el of [micLabel,readout,stateLabel].filter(Boolean))observer.observe(el,{childList:true,subtree:true,characterData:true});observer.observe(stopButton,{attributes:true,attributeFilter:['disabled']});if(answerSource)observer.observe(answerSource,{childList:true,subtree:true,characterData:true});
   refresh=sync;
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
 function browse(){
  navigating=true;automatic=false;rememberDismissal(false);
  return openFloating(false).then(ok=>{if(ok)refresh?.();else navigating=false;return ok;});
 }
 return {refresh:()=>refresh?.(),browse,open:()=>{rememberDismissal(false);return openFloating(false);},close:()=>{if(pip){const win=pip;finish(true);win.close();}},onTabSwitch,isOpen:()=>!!pip&&!pip.closed};
}
