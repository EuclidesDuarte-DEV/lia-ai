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

export function installCompanion({dom, state, away, screen, status, onStop, onSubmit, blocked, openOptions, pick, clearPrint, openVision}) {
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
   <div class="lia-grip" title="Arrastar conversa"><strong>LIA AI</strong><span role="status"></span></div>
   <button type="button" data-action="size" aria-label="Expandir conversa">⤢</button>
   <button type="button" data-action="min" aria-label="Minimizar conversa">−</button>
   <button type="button" data-action="close" aria-label="Encerrar acompanhamento">×</button>
  </header>
  <div class="lia-away" hidden>
   <button type="button" data-action="away">Flutuar fora da aba</button>
   <span role="status"></span>
  </div>
  <div class="lia-dock-face"></div>
  <div class="lia-dock-actions">
   <button type="button" data-action="mic">Falar</button>
   <button type="button" data-action="voice">Voz</button>
   <button type="button" data-action="stop">Interromper</button>
   <button type="button" data-action="more" aria-expanded="false">Opções</button>
  </div>
  <div class="lia-dock-tools" hidden>
   <button type="button" data-action="vision">Visão da LIA · câmera e imagens</button>
   <details><summary>LIA na Tela de Início</summary>
    <p>No iPhone, abra a LIA no Safari e toque em Compartilhar → Adicionar à Tela de Início. No Android, use Instalar ou Adicionar à tela inicial no menu do navegador.</p>
    <p>O ícone abre o chat compacto. Para levar o vídeo para fora, use a opção de flutuar e confirme se a janela abriu antes de sair. O sistema decide onde o vídeo pode ficar. Compartilhar a tela exige uma permissão separada.</p>
   </details>
   <button type="button" data-action="capture">Compartilhar tela</button>
   <button type="button" data-action="pick">Escolher print</button>
   <button type="button" data-action="options">Vídeo, Atalhos e outros recursos</button>
   <a target="_blank" rel="noopener noreferrer">Abrir conversa em outra janela</a>
   <p>Use tela dividida ou janelas lado a lado se o aparelho permitir. Em alguns celulares o navegador abre outra aba.</p>
   <button type="button" data-action="browse">Abrir site com a LIA</button>
   <a href="/static/lia-companion-r23.zip" download>Baixar extensão de teste (.zip)</a>
   <p>Em navegadores compatíveis, abra a extensão no outro site e escolha “Fixar chat nesta aba”. No iPhone, a extensão do Safari exige o app assinado.</p>
  </div>
  <div class="lia-dock-log" role="log" aria-live="polite" aria-label="Mensagens desta conversa"></div>
  <div class="lia-dock-notice" role="status"></div>
  <div class="lia-dock-print" hidden><img alt="Print escolhido para esta pergunta"><button type="button" data-action="clear">Remover print</button></div>
  <form>
   <textarea rows="1" aria-label="Mensagem para a LIA" placeholder="Fale ou digite…" maxlength="6000"></textarea>
   <button type="submit">Enviar</button>
  </form>`;
 const get = selector => panel.querySelector(selector);
 const button = name => get('[data-action="'+name+'"]');
 const tools=get('.lia-dock-tools'), log=get('.lia-dock-log'), notice=get('.lia-dock-notice');
 const field=get('textarea'), preview=get('.lia-dock-print'), face=get('.lia-dock-face');
 const restore=document.createElement('button');
 restore.type='button';restore.className='lia-dock-reopen';restore.hidden=true;
 const browsing=document.createElement('section');
 browsing.className='lia-browse';browsing.hidden=true;
 browsing.innerHTML=`<form><input type="url" aria-label="Endereço do site" placeholder="https://…" required><button>Abrir</button><button type="button">Fechar site</button></form>
  <p>Alguns sites bloqueiam esta visualização. O chat só recebe o que você enviar ou autorizar.</p>
  <button class="lia-new-tab" type="button">Abrir em outra aba</button>
  <iframe title="Página escolhida por você" sandbox="allow-scripts" referrerpolicy="no-referrer" allow="camera 'none'; microphone 'none'; display-capture 'none'; geolocation 'none'"></iframe>`;
 const page=browsing.querySelector('iframe');
 const fieldURL=browsing.querySelector('input');
 const pageURL=()=>{
  let url;
  try{url=new URL(fieldURL.value);}catch{}
  if(!url||url.protocol!=='https:'||url.username||url.password||url.origin===location.origin){
   browsing.querySelector('p').textContent='Use o endereço HTTPS de outro site, sem usuário ou senha.';return;
  }
  return url;
 };
 browsing.querySelector('.lia-new-tab').onclick=()=>{
  const url=pageURL();if(!url)return;
  if(away&&!away.active()&&!browsing.dataset.warned){
   show();notice.textContent='Para levar o vídeo, toque em Flutuar fora da aba. Depois, minimize e toque novamente em Abrir em outra aba.';
   browsing.querySelector('.lia-new-tab').textContent='Abrir mesmo sem vídeo';
   browsing.dataset.warned='true';
   return;
  }
  window.open(url.href,'_blank','noopener,noreferrer');
 };
 browsing.querySelector('form').onsubmit=event=>{
  event.preventDefault();
  const url=pageURL();if(!url)return;
  page.src=url.href;
  browsing.querySelector('p').textContent='Se o site bloquear a visualização, abra em outra aba. A LIA precisa de autorização para analisar a tela.';
  minimize();
 };
 function closeSite(){
  browsing.hidden=true;delete browsing.dataset.warned;browsing.querySelector('.lia-new-tab').textContent='Abrir em outra aba';page.removeAttribute('src');browsing.querySelector('input').value='';
 }
 browsing.querySelector('[type=button]').onclick=()=>{closeSite();show();};
 document.body.append(browsing,panel,restore);
 get('a').href=companionAddress(location.href);
 if(standalone)get('a').hidden=true;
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
  restore.setPointerCapture(e.pointerId);
  const rect=restore.getBoundingClientRect();
  chipDrag={id:e.pointerId,x:e.clientX,y:e.clientY,left:rect.left,top:rect.top};
 };
 restore.onpointermove=e=>{
  if(chipDrag?.id!==e.pointerId)return;
  const dx=e.clientX-chipDrag.x,dy=e.clientY-chipDrag.y;
  if(!dragged&&Math.hypot(dx,dy)<6)return;
  dragged=true;
  chipPosition={x:chipDrag.left+dx-(viewport?.offsetLeft||0),y:chipDrag.top+dy-(viewport?.offsetTop||0)};
  positionChip();
 };
 restore.onlostpointercapture=()=>{chipDrag=null;};
 restore.onclick=e=>{if(!dragged||e.detail===0)show();dragged=false;};
 function layout(){
  if(panel.hidden){positionChip();return;}
  const w=viewport?.width||innerWidth,h=viewport?.height||innerHeight;
  const left=viewport?.offsetLeft||0,top=viewport?.offsetTop||0;
  panel.style.setProperty('--dock-h',Math.floor(h)+'px');
  panel.style.setProperty('--dock-w',Math.floor(w)+'px');
  // Keep the original portrait beside the chat when the phone is horizontal.
  // visualViewport also shrinks for the on-screen keyboard.
  const side=w>=540&&w>=h*1.15&&h>=275&&(expanded||h<445);
  panel.dataset.side=String(side);
  panel.dataset.keyboard=String(h<285);
  panel.style.setProperty('--face-w',Math.round(Math.min(w*.31,(h-72)*.68,360))+'px');
  panel.dataset.short=String(h<445);
  panel.dataset.full=String(expanded);
  const dx=Math.max(0,w-panel.offsetWidth),dy=Math.max(0,h-panel.offsetHeight);
  panel.style.left=left+(expanded?0:Math.min(dx,Math.max(0,position?.x??dx-10)))+'px';
  panel.style.top=top+(expanded?0:Math.min(dy,Math.max(0,position?.y??dy-10)))+'px';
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
 function history(){
  if(panel.hidden)return;
  const follow=log.scrollHeight-log.clientHeight-log.scrollTop<42;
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
  if(!home)return;
  const current=status(), live=screen.active();
  if(away){
   const phase=away.phase(),outside=away.active();
   get('.lia-away').hidden=false;
   panel.dataset.away=phase;
   const control=button('away');
   control.disabled=phase==='opening';
   control.textContent=outside?'Recolher vídeo':phase==='opening'?'Abrindo…':phase==='manual'?'Voltar ao chat':phase==='retry'?'Tentar PiP de novo':away.available()?'Flutuar fora da aba':'Controles de vídeo';
   get('.lia-away span').textContent=outside?'PiP ativo. Arraste o vídeo para um canto. O teclado fica aqui.':
    phase==='opening'?'Aguardando o sistema…':phase==='manual'?'Use o ícone PiP do vídeo, se disponível.':
    phase==='retry'?'Janela não confirmada. Tente novamente ou use os controles em Opções.':
    away.available()?'Leve o vídeo para outras abas. O chat fica aqui.':'Procure o ícone PiP nos controles do navegador.';
   const native=portrait.querySelector('.lia-mobile-pip-source');
   if(native)native.controls=phase==='manual';
  }
  if(current.code && !live)notice.textContent=current.message;
  const label=live?(current.paused?'Captura pausada':({monitor:'Tela inteira ativa',window:'Uma janela ativa',browser:'Uma aba ativa'}[current.surface]||'Captura ativa')):'Sem captura';
  get('.lia-grip span').textContent=label;
  restore.textContent='LIA  ·  '+(state.recognitionRunning?'Microfone ligado · ':state.voiceWanted?'Conectando mic · ':'')+label;
  positionChip();
  panel.dataset.live=String(live&&!current.paused);
  button('capture').textContent=live||current.pending?'Parar captura':'Compartilhar tela';
  button('capture').hidden=!live&&!screen.supported();
  button('mic').textContent=state.recognitionRunning?'Desligar mic':state.voiceWanted?'Cancelar mic':'Falar';
  button('mic').setAttribute('aria-pressed',String(!!state.recognitionRunning));
  button('voice').textContent=voice.checked?'Voz ligada':'Voz desligada';
  button('voice').setAttribute('aria-pressed',String(voice.checked));
  button('stop').disabled=dom.stop.disabled&&!pending;
  get('[type=submit]').disabled=!!state.busy||pending;
  const print=pick.preview.getAttribute('src');
  preview.hidden=!print;
  if(print)get('.lia-dock-print img').src=print;
  else get('.lia-dock-print img').removeAttribute('src');
 }
 function setTools(on){
  tools.hidden=!on;
  if(on)field.blur();
  button('more').setAttribute('aria-expanded',String(on));
 }
 function show(){
  if(document.body.dataset.avatar==='open')document.getElementById('liaAvatarClose')?.click();
  if(!home){
   home=document.createComment('Local do avatar da LIA');
   portrait.before(home);face.append(portrait);
  }
  restore.hidden=true;panel.hidden=false;
  history();sync();layout();log.scrollTop=log.scrollHeight;
 }
 function minimize(){
  if(!home)return;
  field.blur();panel.hidden=true;restore.hidden=false;sync();
 }
 function close(){
  if(!home)return;
  // Tell WebKit to leave PiP before the source becomes hidden or changes parent.
  // The browser may finish the presentation transition asynchronously.
  try{onStop();}finally{
   panel.hidden=restore.hidden=true;closeSite();setTools(false);
   home.replaceWith(portrait);home=null;pending=false;field.value='';log.replaceChildren();
   notice.textContent='';preview.hidden=true;get('.lia-dock-print img').removeAttribute('src');
  }
  if(standalone){
   const address=new URL(location.href);address.searchParams.delete('companhia');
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
 button('browse').onclick=()=>{
  setTools(false);browsing.hidden=false;expanded=false;minimize();browsing.querySelector('input').focus();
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
 button('mic').onclick=()=>{notice.textContent='';dom.mic.click();sync();};
 button('stop').onclick=()=>{dom.stop.click();sync();};
 button('voice').onclick=()=>{voice.checked=!voice.checked;voice.dispatchEvent(new Event('change'));sync();};
 get('form').onsubmit=async event=>{
  event.preventDefault();const text=field.value.trim();
  if(!text||pending||state.busy)return;
  const reason=blocked(text);
  if(reason){notice.textContent=reason;return;}
  setTools(false);notice.textContent='';field.value='';pending=true;sync();
  try{await onSubmit(text);}
  catch(error){if(home)notice.textContent=error.message;}
  finally{pending=false;sync();}
 };
 const observer=new MutationObserver(()=>{history();sync();});
 observer.observe(dom.chat,{childList:true,subtree:true,characterData:true});
 observer.observe(dom.stop,{attributes:true,attributeFilter:['disabled']});
 observer.observe(dom.micLabel,{childList:true});
 observer.observe(pick.preview,{attributes:true,attributeFilter:['src']});
 const feedback=new MutationObserver(()=>{
  if(!home)return;
  const text=dom.readout.textContent;
  if(/microfone|reconhecimento|nenhuma imagem|não foi possível|não entregou|captura|sem permissão/i.test(text))notice.textContent=text;
 });
 feedback.observe(dom.readout,{childList:true,characterData:true,subtree:true});
 window.addEventListener('pagehide',close);
 if(standalone)requestAnimationFrame(show);
 return {show,close,sync,active:()=>!!home};
}
