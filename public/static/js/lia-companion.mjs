import {characterState,portraitPhoto} from './lia-character.mjs?v=66';
import {voiceGuide} from './lia-voice-guide.mjs?v=64';
import {createSites} from './lia-sites.mjs?v=25b';
import {clampPosition} from './lia-away.mjs?v=23';
// PermissionStatus can be unavailable on WebKit. Keep the recognition error
// callbacks in that case. Query without consuming the tap needed by start().
export function watchMicrophone(permissions, denied) {
 let stopped=false, status=null;
 const check=()=>{if(!stopped&&status?.state==='denied')denied();};
 void (async()=>{
  try {
   const current=await permissions?.query({name:'microphone'});
   if(stopped||!current)return;
   status=current;
   status.addEventListener?.('change',check);
   check();
  }catch{/* SpeechRecognition will report any unsupported permission. */}
 })();
 return ()=>{
  stopped=true;
  status?.removeEventListener?.('change',check);
  status=null;
 };
}

// The compact view uses the active chat's controls, animated portrait and authenticated requests.
export function companionAddress(address) {
 const url = new URL('/conversar', address);
 const thread = new URL(address).searchParams.get('chat');
 if (thread && /^[a-f0-9-]{36}$/i.test(thread)) url.searchParams.set('chat',thread);
 url.searchParams.set('companhia','1');
 return url.href;
}

export function installCompanion({dom, state, avatar, away, floating, onChange, shortcutOptions, stopVoice, askFrame, screen, status, onStop, onSubmit, blocked, openOptions, pick, clearPrint, openVision}) {
 const standalone = new URL(location.href).searchParams.get('companhia') === '1';
 const portrait = document.getElementById('portrait');
 const voice = document.getElementById('cloudVoiceToggle');
 const viewport = window.visualViewport;
 const panel = document.createElement('section');
 panel.className = 'lia-dock';panel.id='liaDock';
 panel.setAttribute('aria-label','Conversa flutuante com a LIA');
 panel.hidden = true;
 panel.innerHTML = `
  <header>
   <div class="lia-grip" title="Arrastar conversa"><strong>LIA</strong><span role="status"></span></div>
   <button type="button" data-action="sites" aria-label="Navegar com chat" title="Navegar com chat"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg></button>
   <button type="button" data-action="size" aria-label="Expandir conversa">⤢</button>
   <button type="button" data-action="min" aria-label="Minimizar conversa">−</button>
   <button type="button" data-action="close" aria-label="Encerrar acompanhamento">×</button>
  </header>
  <div class="lia-dock-face">
   <button type="button" data-action="write" aria-label="Escrever para a LIA"></button>
   <span class="lia-face-state"></span>
   <button type="button" data-action="explain" hidden>Voz + tela</button>
  </div>
  <div class="lia-dock-actions">
   <button type="button" data-action="mic">Falar</button>
   <button type="button" data-action="voice">Voz</button>
   <button type="button" data-action="stop">Interromper</button>
   <button type="button" data-action="more" aria-expanded="false">Opções</button>
  </div>
  <div class="lia-dock-tools" hidden>
   <button type="button" data-action="style">Mostrar retrato inteiro</button>
   <div class="lia-voice-guide">
    <p>Escolha Tela inteira para mudar de aplicativo. Diga “LIA” e a pergunta para enviar sua fala em texto e uma imagem atual da tela escolhida. Evite dados privados. O navegador pode processar a voz online e pausar a escuta em outras abas. Diga “LIA, encerrar” para desligar o microfone e a captura.</p>
    <button type="button" data-action="guide">Autorizar voz com tela</button>
   </div>
   <div class="lia-listen-only" hidden>
    <p>Este navegador não oferece captura da tela. Com a voz ativa, diga “LIA” e a pergunta para enviar só o texto. O navegador pode processar a voz online e suspender a escuta ao mudar de app. Diga “LIA, encerrar” para parar.</p>
    <button type="button" data-action="listen">Ativar só a voz</button>
   </div>
   <div class="lia-iphone">
    <div class="lia-native-voice" hidden>
     <p>Se tiver o app de teste da LIA instalado, autorize a transmissão e toque em Falar em outros apps → Ligar voz com tela.</p>
     <a>Abrir app LIA instalado</a>
    </div>
    <button type="button" data-action="shortcuts">Digitar fora do navegador no iPhone</button>
    <div class="lia-shortcuts"></div>
   </div>
   <button type="button" data-action="browse">Navegar com chat</button>
   <button type="button" data-action="vision">Visão da LIA · câmera e imagens</button>
   <details><summary>LIA na Tela de Início</summary>
    <p>No iPhone, abra a LIA no Safari e toque em Compartilhar → Adicionar à Tela de Início. No Android, use Instalar ou Adicionar à tela inicial no menu do navegador.</p>
    <p>O ícone abre a conversa com o avatar, teclado e voz. Para usar a LIA em outros apps, confira a opção de digitar pelo Atalhos.</p>
   </details>
   <button type="button" data-action="capture">Compartilhar tela</button>
   <button type="button" data-action="pick">Escolher print</button>
   <button type="button" data-action="options">Vídeo, Atalhos e outros recursos</button>
   <a target="_blank" rel="noopener noreferrer">Abrir conversa em outra janela</a>
   <p>Use tela dividida ou janelas lado a lado se o aparelho permitir. Em alguns celulares o navegador abre outra aba.</p>
   <div class="lia-away" hidden>
    <button type="button" data-action="away">Vídeo PiP opcional</button>
    <span role="status"></span>
   </div>
   <a href="/static/lia-companion-r23.zip" download>Baixar extensão de teste (.zip)</a>
   <p>Em navegadores compatíveis, abra a extensão no outro site e escolha “Fixar chat nesta aba”. No iPhone, a extensão do Safari exige o app assinado.</p>
  </div>
  <div class="lia-dock-log" role="log" aria-live="polite" aria-label="Mensagens desta conversa"></div>
  <div class="lia-dock-notice" role="status"></div>
  <div class="lia-dock-print" hidden><img alt="Print escolhido para esta pergunta"><button type="button" data-action="clear">Remover print</button></div>
  <form>
   <button type="button" data-action="attach" aria-label="Anexar print para a LIA"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11 11 20a6 6 0 0 1-8-8l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8"/></svg></button>
   <textarea rows="1" enterkeyhint="enter"  aria-label="Mensagem para a LIA" placeholder="Escreva para a LIA…" maxlength="6000"></textarea>
   <button type="submit">Enviar</button>
  </form>`;
 const get = selector => panel.querySelector(selector);
 const button = name => get('[data-action="'+name+'"]');
 const tools=get('.lia-dock-tools'), log=get('.lia-dock-log'), notice=get('.lia-dock-notice');
 const field=get('textarea'), preview=get('.lia-dock-print'), face=get('.lia-dock-face');
 const character=characterState(face);
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 motion.addEventListener('change',()=>{if(home)display();});
 const write=button('write'),faceState=get('.lia-face-state');
 let original=false;
 function display(){
  const useOriginal=original||away?.phase()==='manual';
  panel.dataset.original=String(useOriginal);
  if(home)avatar.useCharacter(character,panel.hidden||motion.matches&&away?.phase()!=='manual');
  button('style').textContent=original?'Aproximar rosto':'Mostrar retrato inteiro';
 }
 const restore=document.createElement('button');
 restore.type='button';restore.className='lia-dock-reopen';restore.hidden=true;
 const bubble=portraitPhoto(document,portrait),chipText=document.createElement('span');
 restore.append(bubble,chipText);restore.setAttribute('aria-label','Retomar conversa com a LIA');
 const guide=voiceGuide({share:screen,status,ask:askFrame,
  chat:text=>{
   const reason=blocked(text);
   if(reason){notice.textContent=reason;return;}
   return onSubmit(text);
  },
  startMic:()=>{if(!state.voiceWanted)dom.mic.click();},
  stopMic:()=>{if(state.voiceWanted)stopVoice();},
  canSend:()=>(!!home||floating?.isOpen())&&!pending&&!state.busy&&!blocked('')&&!pick.preview.getAttribute('src'),
  note:text=>{notice.textContent=text;if(!home)dom.readout.textContent=text;},changed:()=>{sync();floating?.refresh?.();}});
 const sites=createSites({
  onClose:()=>{delete panel.dataset.sites;position=null;show();},
  onUse:()=>{expanded=false;show();},
  external:url=>window.open(url,'_blank','noopener,noreferrer')
 });
 function closeSite(){sites.close();delete panel.dataset.sites;}
 document.body.append(sites.host,panel,restore);
 const other=get('a[target=_blank]');other.href=companionAddress(location.href);
 if(standalone)other.hidden=true;
 const shortcutHome=document.createComment('Atalhos do iPhone');
 const onIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const native=get('.lia-native-voice a');
 const updateLink=()=>{
  const id=new URL(location.href).searchParams.get('chat');
  native.href='liaai://acompanhar?voz=1'+(id&&/^[a-f0-9-]{36}$/i.test(id)?'&chat='+encodeURIComponent(id):'');
 };
 updateLink();native.addEventListener('click',updateLink);
 get('.lia-native-voice').hidden=!onIOS;
 get('.lia-iphone').hidden=!shortcutOptions&&!onIOS;
 button('shortcuts').hidden=!shortcutOptions;
 function releaseShortcuts(){
  if(!shortcutHome.isConnected)return;
  shortcutOptions.open=false;shortcutHome.replaceWith(shortcutOptions);
 }
 button('shortcuts').onclick=()=>{
  if(shortcutHome.isConnected){releaseShortcuts();return;}
  shortcutOptions.before(shortcutHome);get('.lia-shortcuts').append(shortcutOptions);
  shortcutOptions.open=true;shortcutOptions.scrollIntoView({block:'nearest'});
 };
 function resizeField(){
  field.style.height='auto';
  field.style.height=Math.min(94,Math.max(38,field.scrollHeight))+'px';
 }
 function prepareTyping(){
  setTools(false);
  if(away&&(away.active()||['opening','manual'].includes(away.phase())))void away.stop();
 }
 function typeHere(){
  if(document.activeElement!==field)field.focus({preventScroll:true});
  else prepareTyping();
 }
 write.onclick=typeHere;
 field.onfocus=()=>{panel.dataset.typing='true';prepareTyping();layout();};
 field.onblur=()=>{delete panel.dataset.typing;layout();};
 field.oninput=resizeField;
 field.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey&&(e.ctrlKey||e.metaKey)){
   e.preventDefault();get('form').requestSubmit();
  }
 };
 button('style').onclick=()=>{original=!original;display();setTools(false);layout();};
 button('attach').onclick=()=>button('pick').click();
 button('explain').onclick=()=>{
  setTools(true);
  const details=get(screen.supported()||screen.active()?'.lia-voice-guide':get('.lia-listen-only').hidden?'.lia-native-voice':'.lia-listen-only');
  details.scrollIntoView({block:'nearest'});
 };
 function startGuide(voiceOnly){
  if(!guide.busy()&&state.voiceWanted){notice.textContent='Desligue o microfone simples antes de iniciar a voz com tela.';return;}
  notice.textContent='';setTools(false);void guide.start(undefined,voiceOnly);
 }
 button('guide').onclick=()=>startGuide(false);
 button('listen').onclick=()=>startGuide(true);

 let home=null, expanded=standalone, dragging=null, position=null, pending=false;
 let chipPosition=null,chipDrag=null,dragged=false;
 function positionChip(){
  if(restore.hidden||!chipPosition)return;
  const at=clampPosition(chipPosition,viewport||{width:innerWidth,height:innerHeight},restore.getBoundingClientRect());
  Object.assign(restore.style,{right:'auto',bottom:'auto',left:at.left+'px',top:at.top+'px'});
 }
 restore.onpointerdown=e=>{
  if(e.button!==0)return;
  dragged=false;
  const rect=restore.getBoundingClientRect();
  chipDrag={id:e.pointerId,x:e.clientX,y:e.clientY,left:rect.left,top:rect.top};
 };
 restore.onpointermove=e=>{
  if(chipDrag?.id!==e.pointerId)return;
  const dx=e.clientX-chipDrag.x,dy=e.clientY-chipDrag.y;
  if(!dragged&&Math.hypot(dx,dy)<6)return;
  if(!dragged)restore.setPointerCapture(e.pointerId);
  dragged=true;
  chipPosition={x:chipDrag.left+dx-(viewport?.offsetLeft||0),y:chipDrag.top+dy-(viewport?.offsetTop||0)};
  positionChip();
 };
 restore.onpointerup=restore.onpointercancel=restore.onlostpointercapture=()=>{chipDrag=null;};
 restore.onpointerleave=()=>{if(!dragged)chipDrag=null;};
 restore.onclick=e=>{
  if(!dragged||e.detail===0){
   show();
   if(field.value)typeHere();
  }
  dragged=false;
 };
 function layout(){
  if(panel.hidden){positionChip();return;}
  const w=viewport?.width||innerWidth,h=viewport?.height||innerHeight;
  const left=viewport?.offsetLeft||0,top=viewport?.offsetTop||0;
  panel.style.setProperty('--dock-h',Math.floor(h)+'px');
  panel.style.setProperty('--dock-w',Math.floor(w)+'px');
  // Keep the original portrait beside the chat when the phone is horizontal.
  // visualViewport also shrinks for the on-screen keyboard.
  const side=(!sites.active()||expanded)&&w>=540&&w>=h*1.15&&h>=275&&(expanded||h<445);
  panel.dataset.side=String(side);
  panel.dataset.keyboard=String(h<285);
  panel.style.setProperty('--face-w',Math.round(Math.min(w*.31,(h-72)*.68,360))+'px');
  panel.dataset.short=String(h<445);
  panel.dataset.compact=String(!side&&(h<445||sites.active()&&!expanded||document.activeElement===field&&h<590));
  if(panel.hidden)return;
  panel.dataset.full=String(expanded);
  const edge=sites.active()?(h>=292?106:0):0;
  const dx=Math.max(0,w-panel.offsetWidth),dy=Math.max(0,h-panel.offsetHeight);
  panel.style.left=left+(expanded?0:Math.min(dx,Math.max(0,position?.x??dx-10)))+'px';
  panel.style.top=top+(expanded?0:Math.min(dy,Math.max(edge,position?.y??dy-10)))+'px';
  button('size').setAttribute('aria-label',expanded?'Reduzir conversa':'Expandir conversa');
 }
 const grip=get('.lia-grip');
 grip.onpointerdown=event=>{
  if(expanded||event.button!==0)return;
  grip.setPointerCapture(event.pointerId);
  const rect=panel.getBoundingClientRect();
  dragging={id:event.pointerId,dx:event.clientX-rect.left,dy:event.clientY-rect.top};
 };
 grip.onpointermove=event=>{
  if(event.pointerId!==dragging?.id)return;
  position={x:event.clientX-dragging.dx-(viewport?.offsetLeft||0),y:event.clientY-dragging.dy-(viewport?.offsetTop||0)};
  layout();
 };
 grip.onlostpointercapture=()=>{dragging=null;};
 window.addEventListener('resize',layout);
 viewport?.addEventListener('resize',layout);viewport?.addEventListener('scroll',layout);
 // A keyboard or orientation change can shrink the log after the DOM
 // mutation that put the answer in view. Respect manual reading position.
 let followLast=true;
 const atBottom=()=>log.scrollHeight-log.clientHeight-log.scrollTop<42;
 log.addEventListener('scroll',()=>{if(!panel.hidden&&log.clientHeight)followLast=atBottom();},{passive:true});
 if(typeof ResizeObserver==='function'){
  new ResizeObserver(()=>{
   if(followLast&&!panel.hidden&&log.clientHeight)log.scrollTop=log.scrollHeight;
  }).observe(log);
 }
 function history(){
  if(panel.hidden)return;
  const follow=followLast||atBottom();
  const messages=Array.from(dom.chat.querySelectorAll('article.message')).slice(-60);
  if(!messages.length){log.textContent='Como posso ajudar?';return;}
  if(log.firstChild?.nodeType===Node.TEXT_NODE)log.replaceChildren();
  while(log.childElementCount>messages.length)log.lastChild.remove();
  messages.forEach((message,index)=>{
   const row=log.children[index]||log.appendChild(document.createElement('p'));
   row.className=message.classList.contains('user')?'mine':'reply';
   const text=message.querySelector('.content')?.textContent||'';
   if(row.textContent!==text)row.textContent=text;
  });
  if(follow)log.scrollTop=log.scrollHeight;
 }
 function sync(){
  guide.check();
  if(!home)return;
  display();
  const current=status(), live=screen.active();
  if(away){
   const phase=away.phase(),outside=away.active();
   get('.lia-away').hidden=false;
   panel.dataset.away=phase;
   const control=button('away');
   control.disabled=phase==='opening';
   control.textContent=outside?'Recolher vídeo':phase==='opening'?'Abrindo…':phase==='manual'?'Voltar ao avatar':phase==='retry'?'Tentar PiP de novo':'Vídeo PiP opcional';
   get('.lia-away span').textContent=phase==='retry'?'O sistema não confirmou o PiP.':'O PiP do iPhone exibe somente vídeo. Para escrever, toque no avatar do chat.';
   const native=portrait.querySelector('.lia-mobile-pip-source');
   if(native)native.controls=phase==='manual';
  }
  if(current.code && !live)notice.textContent=current.message;
  const label=live?(current.paused?'Captura pausada':({monitor:'Tela inteira ativa',window:'Uma janela ativa',browser:'Uma aba ativa'}[current.surface]||'Captura ativa')):'Sem captura';
  const mood=character.node.dataset.mood;
  const activity=state.recognitionRunning&&!state.busy&&mood!=='speaking'?'Ouvindo':mood==='speaking'?'Falando':state.busy||pending||state.phase==='thinking'?'Pensando':state.voiceWanted?'Conectando…':'Pronta para conversar';
  get('.lia-grip span').textContent=guide.current()?(guide.voiceOnly()?'Só voz · sem tela':'Voz e tela ativas'):live?label:activity;
  faceState.textContent=guide.current()?'Diga “LIA” e a pergunta':document.activeElement===field?'Escrevendo…':activity;
  get('.lia-voice-guide').hidden=!screen.supported()&&!live;
  const canHear=!!(window.SpeechRecognition||window.webkitSpeechRecognition);
  get('.lia-listen-only').hidden=screen.supported()||live||!canHear;
  button('listen').textContent=guide.busy()?'Encerrar voz':'Ativar só a voz';
  button('explain').hidden=guide.busy()||(!screen.supported()&&!live&&!onIOS&&!canHear);
  button('guide').textContent=guide.busy()?'Encerrar voz com tela':'Autorizar voz com tela';
  button('sites').hidden=sites.active();
  chipText.textContent=live?'Tela ativa':state.voiceWanted?'Microfone':'LIA';
  positionChip();
  panel.dataset.live=String(live&&!current.paused);
  button('capture').textContent=live||current.pending?'Parar captura':'Compartilhar tela';
  button('capture').hidden=!live&&!screen.supported();
  button('mic').textContent=guide.busy()?'Encerrar':state.recognitionRunning?'Desligar mic':state.voiceWanted?'Cancelar mic':'Falar';
  button('mic').setAttribute('aria-pressed',String(!!state.recognitionRunning));
  button('voice').textContent=voice.checked?'Voz ligada':'Voz desligada';
  button('voice').setAttribute('aria-pressed',String(voice.checked));
  button('stop').disabled=dom.stop.disabled&&!pending;
  get('[type=submit]').disabled=!!state.busy||pending;
  button('attach').disabled=guide.busy();
  button('pick').disabled=guide.busy();
  const print=pick.preview.getAttribute('src');
  preview.hidden=!print;
  if(print)get('.lia-dock-print img').src=print;
  else get('.lia-dock-print img').removeAttribute('src');
 }
 function setTools(on){
  tools.hidden=!on;
  if(on)field.blur();else releaseShortcuts();
  button('more').setAttribute('aria-expanded',String(on));
 }
 function show(){
  if(document.body.dataset.avatar==='open')document.getElementById('liaAvatarClose')?.click();
  if(!home){
   home=document.createComment('Local do avatar da LIA');
   portrait.before(home);face.append(portrait);
   if(!field.value&&dom.input.value&&!blocked(dom.input.value)){
    field.value=dom.input.value;dom.input.value='';dom.input.dispatchEvent(new Event('input',{bubbles:true}));
   }
  }
  restore.hidden=true;panel.hidden=false;
  followLast=true;history();sync();layout();resizeField();log.scrollTop=log.scrollHeight;onChange();
 }
 function minimize(){
  if(!home)return;
  field.blur();setTools(false);panel.hidden=true;restore.hidden=false;sync();onChange();
 }
 function close(){
  if(!home)return;
  // Tell WebKit to leave PiP before the source becomes hidden or changes parent.
  // The browser may finish the presentation transition asynchronously.
  guide.end();
  if(field.value&&!dom.input.value){
   dom.input.value=field.value;field.value='';dom.input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  try{onStop();}finally{
   panel.hidden=restore.hidden=true;closeSite();setTools(false);
   home.replaceWith(portrait);home=null;pending=false;avatar.useCharacter(null);onChange();log.replaceChildren();
   notice.textContent='';preview.hidden=true;get('.lia-dock-print img').removeAttribute('src');
  }
  if(standalone){
   const address=new URL(location.href);address.searchParams.delete('companhia');address.searchParams.delete('navegar');
   window.history.replaceState(null,'',address);
  }
 }
 button('away').onclick=()=>{
  if(!away)return;
  if(away.active()||away.phase()==='manual')void away.stop();
  else away.open();
 };
 button('min').onclick=minimize;button('close').onclick=close;
 button('more').onclick=()=>setTools(tools.hidden);
 button('size').onclick=()=>{expanded=!expanded;layout();};
 button('sites').onclick=button('browse').onclick=openSites;
 function openSites(){
  setTools(false);expanded=false;position=null;
  // The system window can cover our controls. Return its original video
  // before browsing here. Never request capture or mic for this transition.
  if(away && (away.active()||['opening','manual'].includes(away.phase())))void away.stop();
  panel.dataset.sites='true';sites.open();layout();log.scrollTop=log.scrollHeight;
 };
 button('vision').onclick=()=>{setTools(false);openVision();};
 button('options').onclick=()=>{setTools(false);minimize();closeSite();openOptions();};
 button('capture').onclick=async()=>{
  if(screen.active()||status().pending)screen.stop();
  else if(await screen.start(navigator.mediaDevices,{simple:true}))setTools(false);
  sync();
 };
 button('pick').onclick=()=>{setTools(false);pick.input.click();};
 button('clear').onclick=()=>{clearPrint();sync();};
 button('mic').onclick=()=>{
  if(guide.busy()){guide.end();return;}
  notice.textContent='';dom.mic.click();sync();
 };
 button('stop').onclick=()=>{dom.stop.click();sync();};
 button('voice').onclick=()=>{voice.checked=!voice.checked;voice.dispatchEvent(new Event('change'));sync();};
 get('form').onsubmit=async event=>{
  event.preventDefault();const text=field.value.trim();
  if(!text||pending||state.busy)return;
  const reason=blocked(text);
  if(reason){notice.textContent=reason;return;}
  setTools(false);notice.textContent='';field.value='';resizeField();pending=true;sync();
  try{await onSubmit(text);}
  catch(error){if(home){notice.textContent=error.message;if(!field.value)field.value=text;resizeField();}}
  finally{pending=false;sync();}
 };
 const observer=new MutationObserver(()=>{history();sync();});
 observer.observe(dom.chat,{childList:true,subtree:true,characterData:true});
 observer.observe(dom.stop,{attributes:true,attributeFilter:['disabled']});
 observer.observe(dom.micLabel,{childList:true});
 observer.observe(dom.state,{childList:true,characterData:true,subtree:true});
 observer.observe(character.node,{attributes:true,attributeFilter:['data-mood']});
 observer.observe(pick.preview,{attributes:true,attributeFilter:['src']});
 const feedback=new MutationObserver(()=>{
  if(!home)return;
  const text=dom.readout.textContent;
  if(/microfone|reconhecimento|nenhuma imagem|não foi possível|não entregou|captura|sem permissão/i.test(text))notice.textContent=text;
 });
 feedback.observe(dom.readout,{childList:true,characterData:true,subtree:true});
 window.addEventListener('pagehide',()=>{guide.end();close();});
 if(standalone)requestAnimationFrame(()=>{
  show();
  // Never load a destination passed in a link. Only the user chooses a site.
  if(new URL(location.href).searchParams.get('navegar')==='1')openSites();
 });
 document.addEventListener('lia-conversation-cleared',()=>{field.value='';if(home)close();});
 document.addEventListener('visibilitychange',()=>{
  if(!home)return;
  if(document.hidden&&!guide.current()&&!away?.active()&&state.voiceWanted)stopVoice();
  if(!document.hidden){if(away?.active())void away.stop();sync();layout();}
 });
 function spoken(phrase){
  if(guide.busy())return guide.spoken(phrase);
  if(!home)return;
  if(/^(?:lia[, ]+)?(?:encerrar|parar conversa|desligar microfone)[.! ]*$/i.test(phrase)){stopVoice();return false;}
  const reason=blocked(phrase);
  if(reason){notice.textContent=reason;return false;}
  return ()=>onSubmit(phrase);
 }
 const guideFromWindow=media=>{
  if(!floating?.isOpen()||(!guide.busy()&&state.voiceWanted))return;
  void guide.start(media);
 };
 return {show,close,sync,spoken,guideFromWindow,guiding:guide.busy,micOff:guide.micOff,
  active:()=>!!home||guide.busy(),visible:()=>!panel.hidden};
}
