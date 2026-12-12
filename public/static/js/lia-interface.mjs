// Layout only: preserve the original chat/voice controls and private server history.
export function setupInterface(doc=document,win=window){
 const by=id=>doc.getElementById(id),body=doc.body,chat=by('chat');
 if(!body?.classList.contains('lia-interface')||!chat)return;
 const media=win.matchMedia('(max-width: 1024px), (max-width: 1366px) and (pointer: coarse)');
 const storage=(k,v)=>{try{if(v===undefined)return win.localStorage.getItem(k);win.localStorage.setItem(k,v);}catch{}};
 const toggle=(key,value,button)=>{body.dataset[key]=value?'open':'closed';by(button)?.setAttribute('aria-expanded',String(value));};
 const sidebar=v=>toggle('sidebar',v,'liaSidebarToggle'),avatar=v=>toggle('avatar',v,'liaAvatarToggle');
 const responsive=()=>{sidebar(!media.matches);avatar(!media.matches);};
 responsive();media.addEventListener('change',responsive);
 const theme=value=>{body.dataset.theme=value;by('liaThemeToggle').textContent=value==='dark'?'☀':'☾';by('liaThemeToggle').setAttribute('aria-pressed',String(value==='dark'));doc.querySelector('meta[name="theme-color"]')?.setAttribute('content',value==='dark'?'#17151f':'#faf9fc');};
 theme(storage('lia-interface-theme')==='dark'?'dark':'light');
 by('liaThemeToggle').onclick=()=>{const next=body.dataset.theme==='dark'?'light':'dark';theme(next);storage('lia-interface-theme',next);};
 by('liaSidebarToggle').onclick=()=>sidebar(body.dataset.sidebar!=='open');
 by('liaSidebarBackdrop').onclick=()=>sidebar(false);
 by('liaAvatarToggle').onclick=()=>avatar(body.dataset.avatar!=='open');
 by('liaAvatarClose').onclick=()=>{avatar(false);by('liaAvatarToggle').focus();};
 const floating=by('liaAutoFloat');floating.checked=storage('lia-interface-tab-pip')!=='false';floating.onchange=()=>storage('lia-interface-tab-pip',String(floating.checked));
 const viewport=win.visualViewport;
 const resize=()=>{if(!media.matches||!viewport||viewport.scale!==1){body.style.removeProperty('--lia-view-height');delete body.dataset.keyboard;return;}body.style.setProperty('--lia-view-height',Math.round(viewport.height)+'px');body.dataset.keyboard=(Math.max(win.innerHeight,doc.documentElement.clientHeight)-viewport.height>120)?'open':'closed';};
 resize();viewport?.addEventListener('resize',resize);media.addEventListener('change',resize);win.addEventListener('orientationchange',resize);
 const selector=by('liaThreadPicker'),start=by('liaGoChat'),notice=by('liaThreadNotice');
 const active=new URL(win.location.href).searchParams.get('chat')||'';
 const navigate=id=>{const url=new URL(win.location.href);if(id)url.searchParams.set('chat',id);else url.searchParams.delete('chat');win.location.assign(url);};
 const loadThreads=async()=>{
  try{
   const response=await fetch('/api/conversations',{cache:'no-store'});if(!response.ok)return;
   const {conversations}=await response.json();
   selector.replaceChildren(...conversations.map(item=>new Option(item.title,item.id,item.id===active,item.id===active)));
  }catch{notice.textContent='Não consegui carregar as conversas.';}
 };
 void loadThreads();win.addEventListener('lia-account-ready',loadThreads);
 selector.onchange=()=>navigate(selector.value);
 start.onclick=async()=>{
  start.disabled=true;
  try{const response=await fetch('/api/conversations',{method:'POST'});if(!response.ok)throw Error();navigate((await response.json()).id);}
  catch{notice.textContent='Não consegui abrir uma nova conversa.';start.disabled=false;}
 };
 by('liaClearHistory').onclick=()=>by('clearButton').click();
 by('liaOpenSettings').onclick=()=>{if(media.matches)sidebar(false);by('settingsButton').click();};
 const tools=by('advancedTools');
 by('liaOpenTools').onclick=()=>{tools.hidden=false;tools.open=true;if(media.matches)sidebar(false);by('liaCloseTools').focus();};
 by('liaCloseTools').onclick=()=>{tools.open=false;by('liaOpenTools').focus();};
 doc.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(tools.open){tools.open=false;return;}if(media.matches&&body.dataset.sidebar==='open')sidebar(false);else if(media.matches&&body.dataset.avatar==='open')avatar(false);});
 // Reuse the original welcome DOM (including original text and real suggestion handlers).
 const template=chat.querySelector('.welcome')?.cloneNode(true);
 let name='';
 const greeting=()=>{const h=by('liaGreeting');if(h)h.textContent=name?'Oi, '+name+'. Tudo pronto para começar?':'Olá! Tudo pronto para começar?';};
 const account=()=>{const text=doc.querySelector('.lia-account-indicator')?.textContent||'';name=text.startsWith('✓ ')?text.slice(2).trim().split(/\s+/)[0].slice(0,45):'';greeting();};
 win.addEventListener('lia-account-ready',account);account();
 doc.addEventListener('lia-conversation-cleared',()=>{if(template&&!chat.childElementCount){chat.append(template.cloneNode(true));greeting();}by('userInput').focus();});
 const recent=by('liaRecentList'),search=by('liaHistorySearch');
 function refresh(){
  const needle=search.value.trim().toLocaleLowerCase('pt-BR');
  const messages=Array.from(chat.querySelectorAll('.message.user')).reverse().slice(0,30);
  recent.replaceChildren();for(const msg of messages){const text=(msg.querySelector('.content')?.textContent||'').trim();if(!text||!text.toLocaleLowerCase('pt-BR').includes(needle))continue;const b=doc.createElement('button');b.type='button';b.textContent=text.replace(/\s+/g,' ').slice(0,90);b.title=text.slice(0,250);b.onclick=()=>{if(media.matches)sidebar(false);msg.scrollIntoView({block:'center',behavior:win.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});msg.setAttribute('tabindex','-1');msg.focus({preventScroll:true});};recent.append(b);}
  if(!recent.childElementCount){const p=doc.createElement('p');p.textContent=needle?'Nenhuma mensagem encontrada.':'Suas mensagens aparecem aqui.';recent.append(p);}
 }
 search.addEventListener('input',refresh);new MutationObserver(refresh).observe(chat,{childList:true});refresh();
 return {refresh};
}
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setupInterface());else setupInterface();}
