// Same-page browser surface: browser security prevents DOM access inside cross-origin frames.
export function safeGestureURL(value){
 try{
  const raw=value.trim();const url=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);
  if(url.protocol!=='https:'||url.username||url.password||!url.hostname.includes('.')||url.hostname==='localhost'||url.hostname.endsWith('.localhost'))return null;
  return url.href;
 }catch{return null;}
}
// Known sites that disallow third-party embedding. Do not imply their contents can be controlled.
export function blockedEmbedding(url){
 try{
  const host=new URL(url).hostname.toLowerCase();
  return ['google.com','youtube.com','instagram.com','facebook.com','whatsapp.com','x.com','twitter.com','github.com'].some(domain=>host===domain||host.endsWith('.'+domain));
 }catch{return false;}
}
export function gestureTabs(){
 const root=document.createElement('section');root.id='liaGestureTabs';root.hidden=true;
 root.innerHTML='<div class="lia-tabs-toolbar"><strong>Navegação por gestos</strong><button type="button" data-action="close">Fechar navegador</button></div><div class="lia-tabs-list"></div><div class="lia-tabs-toolbar"><input aria-label="Endereço HTTPS" placeholder="https://exemplo.com" inputmode="url"><button type="button" data-action="go">Ir</button><button type="button" data-action="new">Nova aba</button><button type="button" data-action="external">Abrir no Safari</button><button type="button" data-action="previous">◀ Aba</button><button type="button" data-action="next">Aba ▶</button><button type="button" data-action="back">Voltar</button><button type="button" data-action="forward">Avançar</button><button type="button" data-action="scrollUp">Rolar ↑</button><button type="button" data-action="scrollDown">Rolar ↓</button></div><p class="lia-tabs-note">Sites externos podem bloquear a incorporação. Se a página ficar branca, use Abrir no Safari; os gestos não continuarão ativos fora da LIA.</p><div class="lia-tabs-content"></div>';
 document.body.append(root);
 const list=root.querySelector('.lia-tabs-list'),content=root.querySelector('.lia-tabs-content'),input=root.querySelector('input');
 let tabs=[],active=-1;
 function render(){
  list.replaceChildren();
  tabs.forEach((tab,i)=>{
   const button=document.createElement('button');button.type='button';button.textContent='Aba '+(i+1);button.setAttribute('aria-current',String(i===active));
   button.onclick=()=>select(i);list.append(button);
   tab.frame.hidden=i!==active||!tab.url||blockedEmbedding(tab.url);tab.empty.hidden=i!==active||!!tab.url&&!blockedEmbedding(tab.url);tab.empty.textContent=tab.url&&blockedEmbedding(tab.url)?'Este site bloqueia a abertura dentro da LIA. Use “Abrir no Safari” para visitar a página. Os gestos da LIA não funcionam nas abas externas.':'Nova aba. Digite um endereço HTTPS e toque em Ir.';
  });
  input.value=tabs[active]?.url||'';
 }
 function select(i){if(i<0||i>=tabs.length)return;active=i;render();}
 function navigate(url){
  const safe=safeGestureURL(url);if(!safe)return false;
  if(active<0)newTab();
  const tab=tabs[active];tab.url=safe;tab.history=tab.history.slice(0,tab.index+1);tab.history.push(safe);tab.index=tab.history.length-1;
  if(!blockedEmbedding(safe))tab.frame.src=safe;else tab.frame.removeAttribute('src');render();return true;
 }
 function newTab(){
  if(tabs.length>=5)return;
  const empty=document.createElement('div');empty.className='lia-tabs-empty';empty.textContent='Nova aba. Digite um endereço HTTPS e toque em Ir. Se o site bloquear a visualização, use Abrir no Safari.';content.append(empty);
  const frame=document.createElement('iframe');frame.title='Site externo';frame.referrerPolicy='no-referrer';frame.setAttribute('sandbox','allow-forms allow-scripts allow-same-origin allow-popups');frame.hidden=true;
  content.append(frame);tabs.push({frame,empty,url:'',history:[],index:-1});select(tabs.length-1);
 }
 function history(delta){
  const tab=tabs[active];if(!tab)return;
  const next=tab.index+delta;if(next<0||next>=tab.history.length)return;
  tab.index=next;tab.url=tab.history[next];if(!blockedEmbedding(tab.url))tab.frame.src=tab.url;else tab.frame.removeAttribute('src');render();
 }
 root.addEventListener('click',e=>{
  const button=e.target.closest('button[data-action]');if(!button)return;
  switch(button.dataset.action){
   case 'close':root.hidden=true;break;
   case 'new':newTab();break;
   case 'external':{const url=tabs[active]?.url;if(url)window.open(url,'_blank','noopener,noreferrer');break;}
   case 'go':if(!navigate(input.value))input.setCustomValidity('Informe um endereço HTTPS válido.');else input.setCustomValidity('');input.reportValidity();break;
   case 'previous':select((active-1+tabs.length)%tabs.length);break;
   case 'next':select((active+1)%tabs.length);break;
   case 'back':history(-1);break;
   case 'forward':history(1);break;
   case 'scrollUp':content.scrollBy({top:-innerHeight*.6,behavior:'smooth'});break;
   case 'scrollDown':content.scrollBy({top:innerHeight*.6,behavior:'smooth'});break;
  }
 });
 input.addEventListener('keydown',e=>{if(e.key==='Enter')navigate(input.value);});
 return {open(){root.hidden=false;if(!tabs.length)newTab();},close(){root.hidden=true;},active(){return !root.hidden;}};
}
