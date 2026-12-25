// Layout only: preserve the original chat/voice controls and private server history.

const premiumIcons={"menu":"<path d=\"M4 6h16M4 12h16M4 18h16\"/>","plus":"<path d=\"M12 5v14M5 12h14\"/>","home":"<path d=\"m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z\"/>","brain":"<path d=\"M12 5a3 3 0 0 0-5-2 4 4 0 0 0-4 6 4 4 0 0 0 0 7 4 4 0 0 0 5 5 4 4 0 0 0 4-3V5Zm0 0a3 3 0 0 1 5-2 4 4 0 0 1 4 6 4 4 0 0 1 0 7 4 4 0 0 1-5 5 4 4 0 0 1-4-3M7 8l2 2m-4 6 4-2m8-6-2 2m4 6-4-2\"/>","grid":"<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"/>","settings":"<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3\"/>","video":"<rect x=\"3\" y=\"5\" width=\"13\" height=\"14\" rx=\"3\"/><path d=\"m16 10 5-3v10l-5-3\"/>","minus":"<path d=\"M5 12h14\"/>","image":"<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"3\"/><circle cx=\"8.5\" cy=\"8\" r=\"1.5\"/><path d=\"m3 17 5-5 4 4 4-5 5 6\"/>","globe":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z\"/>","file":"<path d=\"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8m-8 4h6\"/>","clip":"<path d=\"m21 11-9 9a6 6 0 0 1-8-8l10-10a4 4 0 0 1 6 6L10 18a2 2 0 0 1-3-3l9-9\"/>","arrow":"<path d=\"M12 19V5m-7 7 7-7 7 7\"/>","chat":"<path d=\"M21 11a9 9 0 0 1-9 9 10 10 0 0 1-4-1l-5 2 2-5a9 9 0 1 1 16-5Z\"/>","sparkle":"<path d=\"M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10Z\"/>","trash":"<path d=\"M3 6h18M8 6V3h8v3M5 6l1 15h12l1-15M10 10v7m4-7v7\"/>"};
function premiumIcon(doc,name){
 const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.7');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.classList.add('lia-premium-icon');
 // The markup comes exclusively from the static icon dictionary above.
 svg.innerHTML=premiumIcons[name]||premiumIcons.sparkle;return svg;
}
function iconize(doc,element,name,label){
 if(!element)return;
 if(label)element.setAttribute('aria-label',label);
 const children=label?[]:Array.from(element.children).filter(x=>x.tagName==='SPAN');
 element.replaceChildren(premiumIcon(doc,name),...children);
 if(label&&element.matches('.lia-nav-main,.lia-sidebar-footer button,.chat-suggestions button')){const span=doc.createElement('span');span.textContent=label;element.append(span);}
}
function premiumChrome(doc,win){
 const by=id=>doc.getElementById(id);
 iconize(doc,by('liaSidebarToggle'),'menu','Alternar menu lateral');
 iconize(doc,by('liaGoChat'),'plus','Nova conversa');
 iconize(doc,doc.querySelector('.lia-nav a[href="/"]'),'home');
 iconize(doc,doc.querySelector('.lia-nav a[href="/neural"]'),'brain');
 iconize(doc,by('liaOpenTools'),'grid');
 iconize(doc,by('liaOpenSettings'),'settings');
 iconize(doc,by('liaAvatarToggle'),'video');
 iconize(doc,by('liaAvatarClose'),'minus','Recolher avatar');
 iconize(doc,by('liaClearHistory'),'trash','Limpar histórico');
 iconize(doc,by('attachButton'),'clip','Anexar arquivo');
 iconize(doc,by('sendButton'),'arrow','Enviar mensagem');
 iconize(doc,by('settingsButton'),'settings','Configurações');
 iconize(doc,doc.querySelector('.studio .lia-voice-options summary'),'settings','Ajustes de voz e avatar');
 const brand=doc.querySelector('.lia-brand span');if(brand){brand.replaceChildren(premiumIcon(doc,'sparkle'));}
 const mic=by('micButton');if(mic)mic.setAttribute('aria-label','Iniciar ou parar conversa por voz');
 for(const button of doc.querySelectorAll('.chat-suggestions button')){
  const label=button.textContent.trim(),key=/imagem|foto/i.test(label)?'image':/vídeo/i.test(label)?'video':/pesquis/i.test(label)?'globe':/anexo/i.test(label)?'clip':'file';
  iconize(doc,button,key,label);
 }
 const footer=doc.querySelector('.lia-sidebar-footer');
 const profile=doc.createElement('button');profile.type='button';profile.className='lia-premium-profile';profile.setAttribute('aria-label','Gerenciar conta');
 const avatar=doc.createElement('span');avatar.className='lia-profile-initial';avatar.textContent='L';
 const details=doc.createElement('span');details.className='lia-profile-details';
 const accountName=doc.createElement('strong'),planName=doc.createElement('small');accountName.textContent='Sua conta';planName.textContent='Entrar na LIA';
 details.append(accountName,planName);profile.append(avatar,details);profile.onclick=()=>doc.querySelector('.lia-account-indicator')?.click();footer?.append(profile);
 const badge=doc.createElement('span');badge.className='lia-premium-plan';badge.textContent='PREMIUM';badge.hidden=true;doc.querySelector('.lia-brand')?.append(badge);
 const refresh=async()=>{try{const response=await win.fetch('/api/access/status',{cache:'no-store'});if(!response.ok)return;const s=await response.json();const isPremium=s.authenticated===true&&!s.guest&&s.plan?.tier==='premium';badge.hidden=!isPremium;doc.body.dataset.liaPlan=isPremium?'premium':s.guest?'visitor':'free';accountName.textContent=s.name||'Sua conta';avatar.textContent=(s.name||'L').slice(0,1).toUpperCase();planName.textContent=isPremium?'Premium · sem cotas internas':s.guest?'Visitante · entrar':s.authenticated?'Plano gratuito':'Entrar na LIA';profile.title=isPremium?'Sem limites diários internos. Cotas externas e disponibilidade dos provedores continuam aplicáveis.':'Gerenciar acesso à LIA';}catch{}};
 win.addEventListener('lia-account-ready',refresh);void refresh();
 return {refresh};
}

export function setupInterface(doc=document,win=window){
 const by=id=>doc.getElementById(id),body=doc.body,chat=by('chat');
 if(!body?.classList.contains('lia-interface')||!chat)return;
 premiumChrome(doc,win);
 // V122: opt-in Libras capture inside the existing conversation.
 // Camera frames never leave this component; do not invent sign recognition.
 const librasButton=doc.createElement('button');librasButton.type='button';
 librasButton.className='lia-libras-trigger';librasButton.textContent='🤟 Libras';
 librasButton.setAttribute('aria-expanded','false');
 const librasPanel=doc.createElement('section');librasPanel.className='lia-libras-panel';
 librasPanel.hidden=true;librasPanel.setAttribute('aria-label','LIA Libras experimental');
 const librasTitle=doc.createElement('strong');librasTitle.textContent='LIA Libras · experimental';
 const librasHelp=doc.createElement('p');librasHelp.textContent='A câmera detecta mãos, mas ainda não identifica letras ou frases automaticamente. Você pode montar palavras por soletração manual A–Z e confirmar a mensagem antes de enviá-la. Isso não é tradução de Libras.';
 const librasVideo=doc.createElement('video');librasVideo.autoplay=true;librasVideo.muted=true;librasVideo.playsInline=true;librasVideo.setAttribute('aria-label','Prévia da câmera para Libras');
 const librasText=doc.createElement('textarea');librasText.placeholder='Digite ou confirme aqui a mensagem em português';librasText.setAttribute('aria-label','Mensagem confirmada');
 const librasStart=doc.createElement('button');librasStart.type='button';librasStart.textContent='Ativar câmera';
 const librasStop=doc.createElement('button');librasStop.type='button';librasStop.textContent='Desligar câmera';
 const librasSend=doc.createElement('button');librasSend.type='button';librasSend.textContent='Usar mensagem no chat';
 const spellingRow=doc.createElement('div');spellingRow.className='lia-libras-spelling';
 const spellingLabel=doc.createElement('label');spellingLabel.textContent='Soletração manual (A–Z): ';const spellingSelect=doc.createElement('select');spellingSelect.setAttribute('aria-label','Adicionar letra confirmada');spellingSelect.append(new Option('Escolha a letra',''),...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ',x=>new Option(x,x)));
 const spellingAdd=doc.createElement('button');spellingAdd.type='button';spellingAdd.textContent='Adicionar letra';
 const spellingSpace=doc.createElement('button');spellingSpace.type='button';spellingSpace.textContent='Espaço';
 const spellingUndo=doc.createElement('button');spellingUndo.type='button';spellingUndo.textContent='Apagar última';
 const spellingClear=doc.createElement('button');spellingClear.type='button';spellingClear.textContent='Limpar';
 spellingLabel.append(spellingSelect);spellingRow.append(spellingLabel,spellingAdd,spellingSpace,spellingUndo,spellingClear);
 const updateSpelling=(next)=>{librasText.value=next.slice(0,500);librasText.dispatchEvent(new Event('input',{bubbles:true}));};
 spellingAdd.onclick=()=>{if(spellingSelect.value)updateSpelling(librasText.value+spellingSelect.value);};
 spellingSpace.onclick=()=>updateSpelling(librasText.value+' ');
 spellingUndo.onclick=()=>updateSpelling(librasText.value.slice(0,-1));
 spellingClear.onclick=()=>updateSpelling('');
 const librasStatus=doc.createElement('p');librasStatus.setAttribute('role','status');
 librasPanel.append(librasTitle,librasHelp,librasVideo,spellingRow,librasText,librasStart,librasStop,librasSend,librasStatus);
 let librasStream=null,librasDetector=null,librasFrame=0,librasLast=0;
 let librasModel=null,librasFrames=[],librasCandidate='',librasCandidateCount=0,librasCooldown=0;
 const librasModelInput=doc.createElement('input');librasModelInput.type='file';librasModelInput.accept='.json,application/json';librasModelInput.setAttribute('aria-label','Carregar modelo experimental validado');
 const librasModelHint=doc.createElement('p');librasModelHint.textContent='Carregue um modelo de sinais isolados validado. Sem modelo, nenhuma letra será reconhecida automaticamente.';
 librasPanel.append(librasModelInput,librasModelHint);
 const vectorize=(frames)=>{const sampled=Array.from({length:16},(_,i)=>frames[Math.round(i*(frames.length-1)/15)]);const output=[];for(const frame of sampled){for(const hand of [frame.slice(0,21),frame.slice(21,42)]){const wrist=hand[0],palm=hand[9];const scale=Math.max(.001,Math.hypot(...palm.map((v,j)=>v-wrist[j])));for(const point of hand)for(let j=0;j<3;j++)output.push(Math.round((point[j]-wrist[j])/scale*1e5)/1e5);}}return output;};
 const inferLibras=()=>{if(!librasModel||librasFrames.length<16)return;const vector=vectorize(librasFrames);let first={distance:Infinity,label:''},second=Infinity;for(const example of librasModel.examples){let distance=0;for(let i=0;i<vector.length;i++){const delta=vector[i]-example.vector[i];distance+=delta*delta;}if(distance<first.distance){second=first.distance;first={distance,label:example.label};}else if(distance<second)second=distance;}const threshold=librasModel.max_distance;const separation=librasModel.min_separation;const confident=first.distance<=threshold&&(second-first.distance)>=separation;if(!confident){librasCandidate='';librasCandidateCount=0;return;}if(first.label===librasCandidate)librasCandidateCount++;else{librasCandidate=first.label;librasCandidateCount=1;}if(librasCandidateCount>=3&&performance.now()>librasCooldown){librasModelHint.textContent='Sinal sugerido: '+first.label+' (confirme antes de enviar)';if(/^[A-Z]$/.test(first.label))updateSpelling(librasText.value+first.label);librasCooldown=performance.now()+2500;librasCandidateCount=0;}};
 librasModelInput.onchange=async()=>{librasModel=null;try{const file=librasModelInput.files?.[0];if(!file||file.size>15000000)throw Error('Arquivo ausente ou muito grande');const model=JSON.parse(await file.text());if(model.schema!=='lia-libras-sequence-v1'||model.approved_for_live_inference!==true||!Array.isArray(model.examples)||model.examples.length<2||!Number.isFinite(model.max_distance)||model.max_distance<=0||!Number.isFinite(model.min_separation)||model.min_separation<0||model.examples.some(e=>typeof e.label!=='string'||e.label.length>32||!Array.isArray(e.vector)||e.vector.length!==2016||e.vector.some(v=>!Number.isFinite(v))))throw Error('Modelo não validado ou incompatível');librasModel=model;librasModelHint.textContent='Modelo experimental carregado. Sugestões exigem confirmação.';}catch(e){librasModelHint.textContent='Modelo recusado: '+e.message;}};
 const librasCanvas=doc.createElement('canvas');librasCanvas.className='lia-libras-landmarks';librasCanvas.setAttribute('aria-label','Pontos das mãos detectadas');librasVideo.after(librasCanvas);
 const drawLibras=async(now)=>{if(!librasStream||!librasDetector)return;if(now-librasLast>120&&librasVideo.readyState>=2){librasLast=now;try{const result=librasDetector.detectForVideo(librasVideo,now);
 if(librasModel){const hands=[Array.from({length:21},()=>[0,0,0]),Array.from({length:21},()=>[0,0,0])];for(let h=0;h<Math.min(2,result.landmarks?.length||0);h++){const side=result.handednesses?.[h]?.[0]?.categoryName==='Right'?1:0;hands[side]=result.landmarks[h].map(p=>[p.x,p.y,p.z]);}if(result.landmarks?.length){librasFrames.push(hands.flat());if(librasFrames.length>16)librasFrames.shift();if(librasFrames.length===16)inferLibras();}else{librasFrames=[];librasCandidate='';librasCandidateCount=0;}}
 const width=librasVideo.videoWidth,height=librasVideo.videoHeight;if(width&&height){librasCanvas.width=width;librasCanvas.height=height;const ctx=librasCanvas.getContext('2d');ctx.clearRect(0,0,width,height);ctx.fillStyle='#7b4be8';for(const hand of result.landmarks||[])for(const point of hand){ctx.beginPath();ctx.arc(point.x*width,point.y*height,5,0,Math.PI*2);ctx.fill()}librasStatus.textContent=(result.landmarks?.length||0)+' mão(s) detectada(s). Ainda não há modelo validado para interpretar frases.';}}catch{librasStatus.textContent='Falha ao analisar mãos. Tente reiniciar a câmera.';}}librasFrame=win.requestAnimationFrame(drawLibras)};
 const stopLibras=()=>{win.cancelAnimationFrame(librasFrame);librasFrame=0;librasDetector?.close();librasDetector=null;librasFrames=[];librasCandidate='';librasCandidateCount=0;librasStream?.getTracks().forEach(t=>t.stop());librasStream=null;librasVideo.srcObject=null;librasStatus.textContent='Câmera desligada.';};
 librasStart.onclick=async()=>{if(librasStream)return;try{librasStream=await win.navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});librasVideo.srcObject=librasStream;librasStatus.textContent='Preparando detector de mãos…';try{const {HandLandmarker,FilesetResolver}=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/+esm');const vision=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm');librasDetector=await HandLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',delegate:'CPU'},runningMode:'VIDEO',numHands:2});if(librasStream)librasFrame=win.requestAnimationFrame(drawLibras);else librasDetector.close();}catch{librasStatus.textContent='Não foi possível carregar o detector de mãos. A câmera continua disponível para conferência manual.';}}catch{librasStatus.textContent='Permissão da câmera negada ou câmera indisponível.';}};
 librasStop.onclick=stopLibras;
 librasButton.onclick=()=>{librasPanel.hidden=!librasPanel.hidden;librasButton.setAttribute('aria-expanded',String(!librasPanel.hidden));if(librasPanel.hidden)stopLibras();};
 librasSend.onclick=()=>{const value=librasText.value.trim();if(!value){librasStatus.textContent='Confirme uma mensagem primeiro.';return;}const input=by('userInput');if(!input)return;input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();librasStatus.textContent='Mensagem pronta. Revise e pressione Enviar.';};
 win.addEventListener('pagehide',stopLibras);
 const librasAnchor=doc.querySelector('.chat-suggestions')||by('userInput')?.closest('.composer');
 if(librasAnchor){librasAnchor.after(librasPanel);librasAnchor.before(librasButton);}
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
 const mobilePreview=doc.createElement('button');
 mobilePreview.type='button';mobilePreview.className='lia-mobile-preview';mobilePreview.setAttribute('aria-label','Abrir videochamada com a LIA');mobilePreview.setAttribute('aria-controls','liaAvatarPanel');
 const previewImage=doc.createElement('img');previewImage.src='/static/img/lia-lovable-poster.jpg';previewImage.alt='';previewImage.decoding='async';
 const previewCopy=doc.createElement('span');previewCopy.className='lia-mobile-preview-copy';
 const previewTitle=doc.createElement('strong');previewTitle.textContent='LIA';
 const previewSubtitle=doc.createElement('small');previewSubtitle.textContent='Abrir videochamada';
 previewCopy.append(previewTitle,previewSubtitle);mobilePreview.append(previewImage,previewCopy,premiumIcon(doc,'video'));
 chat.before(mobilePreview);
 const openVideo=()=>{if(media.matches)body.dataset.premiumVideo='open';avatar(true);};
 mobilePreview.onclick=openVideo;
 by('liaAvatarToggle').onclick=()=>{if(body.dataset.avatar==='open'){delete body.dataset.premiumVideo;avatar(false);}else openVideo();};
 by('liaAvatarClose').onclick=()=>{delete body.dataset.premiumVideo;avatar(false);by('liaAvatarToggle').focus();};
 const returnChat=doc.createElement('button');returnChat.type='button';returnChat.className='lia-return-chat';
 returnChat.append(premiumIcon(doc,'chat'),doc.createTextNode('Voltar ao chat'));returnChat.onclick=()=>by('liaAvatarClose').click();
 by('liaAvatarPanel')?.querySelector('.lia-panel-title')?.append(returnChat);
 const resetVideo=()=>{if(body.dataset.avatar!=='open'||!media.matches)delete body.dataset.premiumVideo;};
 new MutationObserver(resetVideo).observe(body,{attributes:true,attributeFilter:['data-avatar']});media.addEventListener('change',resetVideo);
 const floating=by('liaAutoFloat');floating.checked=storage('lia-interface-tab-pip')!=='false';floating.onchange=()=>storage('lia-interface-tab-pip',String(floating.checked));
 const viewport=win.visualViewport;
 const resize=()=>{if(!media.matches||!viewport||viewport.scale!==1){body.style.removeProperty('--lia-view-height');delete body.dataset.keyboard;return;}body.style.setProperty('--lia-view-height',Math.round(viewport.height)+'px');body.dataset.keyboard=(Math.max(win.innerHeight,doc.documentElement.clientHeight)-viewport.height>120)?'open':'closed';};
 resize();viewport?.addEventListener('resize',resize);media.addEventListener('change',resize);win.addEventListener('orientationchange',resize);
 const selector=by('liaThreadPicker'),start=by('liaGoChat'),notice=by('liaThreadNotice');
 const active=new URL(win.location.href).searchParams.get('chat')||'';
 const threadList=doc.createElement('div');threadList.className='lia-thread-list';threadList.setAttribute('aria-label','Conversas recentes');selector.after(threadList);
 const navigate=id=>{const url=new URL(win.location.href);if(id)url.searchParams.set('chat',id);else url.searchParams.delete('chat');win.location.assign(url);};
 const loadThreads=async()=>{
  try{
   const response=await fetch('/api/conversations',{cache:'no-store'});if(!response.ok)return;
   const {conversations}=await response.json();
   selector.replaceChildren(...conversations.map(item=>new Option(item.title,item.id,item.id===active,item.id===active)));
   threadList.replaceChildren();
   for(const item of conversations){const b=doc.createElement('button');b.type='button';b.append(premiumIcon(doc,'chat'));const t=doc.createElement('span');t.textContent=item.title;b.append(t);b.title=item.title;const selected=item.id===selector.value;if(selected)b.setAttribute('aria-current','page');b.onclick=()=>navigate(item.id);threadList.append(b);}
   selector.classList.toggle('lia-thread-fallback',conversations.length>0);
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
 doc.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(tools.open){tools.open=false;return;}if(media.matches&&body.dataset.sidebar==='open')sidebar(false);else if(media.matches&&body.dataset.avatar==='open')by('liaAvatarClose').click();});
 // Reuse the original welcome DOM (including original text and real suggestion handlers).
 const template=chat.querySelector('.welcome')?.cloneNode(true);
 let name='';
 const greeting=()=>{const h=by('liaGreeting');if(h)h.textContent=name?'Olá, '+name+'.':'Olá!';};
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
