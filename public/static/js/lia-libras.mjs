import {ABC,legacy,readiness,signReader,stabilizer,suggest,word,spelling,cuts} from './lia-libras-core.mjs?v=131';

const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const task='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const vocabulary='acontecer, aluno, amarelo, América, aproveitar, bala, banco, banheiro, barulho, cinco, conhecer, espelho, esquina, filho, maçã, medo, ruim, sapo, vacina e vontade';
const display=s=>({maca:'maçã',america:'América'}[s]||s);
async function detector(){
 const {HandLandmarker,FilesetResolver}=await import(base+'/vision_bundle.mjs');
 return HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(base+'/wasm'),{
  baseOptions:{modelAssetPath:task,delegate:'CPU'},runningMode:'VIDEO',numHands:2
 });
}
export function mountLibras(doc,win,triggers){
 const panel=doc.createElement('section'),body=doc.body;
 panel.id='liaSignPanel';panel.hidden=true;
 panel.className='lia-libras-panel';
 panel.setAttribute('aria-labelledby','sign-title');
 const palm='<svg aria-hidden="true" viewBox="0 0 52 68"><path d="M15 60C11 56 9 51 4 42C1 36 6 33 10 37L16 44L11 17C10 11 17 10 18 15L22 32L20 8C19 2 27 1 28 7L30 31L31 10C31 4 39 5 39 11L38 33L42 19C44 14 50 16 49 22L46 44Q45 59 37 64L19 64Z" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>';
 panel.innerHTML=`
 <header><strong id="sign-title">Libras <small>Experimental</small></strong>
 <button data-id="close">Voltar ao chat</button></header>
 <section data-id="capture">
  <div class="sign-indicator" data-id="indicator">
   <div class="sign-palms" aria-hidden="true">${palm}${palm}</div>
   <div><strong data-id="phase">Mostre as duas mãos</strong><p role="status" data-id="status"></p></div>
  </div>
  <div class="sign-row">
   <button class="primary" data-id="start" hidden>Ativar câmera</button>
   <button data-id="skip" hidden>Começar com uma mão</button>
   <button data-id="stop" hidden>Desligar câmera</button>
  </div>
  <button data-id="accept" hidden></button>
  <label>Rascunho para revisar<textarea data-id="draft" maxlength="500" rows="2" placeholder="Seus sinais aparecem aqui"></textarea></label>
  <div class="sign-row"><button data-id="space">Espaço</button><button data-id="undo">Apagar</button><button data-id="clear">Limpar</button>
   <button class="primary" data-id="use">Usar no chat</button></div>
  <details><summary>Como sinalizar e ajustar a leitura</summary>
   <label>Leitura <select data-id="mode"><option value="mixed">Automática</option><option value="az">Letras A–Z</option><option value="words">Palavras isoladas</option></select></label>
   <p data-id="guide"></p>
   <p>A análise é local. O detector é carregado de jsDelivr e Google Storage.</p>
   <div class="sign-row"><select data-id="letter" aria-label="Letra"></select><button data-id="add">Adicionar letra</button></div>
   <label>Modelo de sequência validado (.json)<input type="file" data-id="legacy" accept=".json"></label>
  </details>
  <button data-id="output">Ver resposta em Libras</button>
 </section>
 <section data-id="reply" hidden><button data-id="input">Voltar a sinalizar</button>
  <label>Resposta da LIA ou texto para exibir<textarea data-id="text" rows="3"></textarea></label>
  <button data-id="latest">Usar última resposta</button>
  <p>Para traduzir, o VLibras recebe o texto acima e usa seu próprio avatar. Revise o trecho antes de compartilhar. A tradução pode conter erros.</p>
  <button data-id="translate" class="primary">Compartilhar trecho com VLibras</button>
  <div data-id="translator"></div>
  <details><summary>Opcional · Soletrar com um vídeo local</summary>
   <p>Prévia dos seus cortes, sem tradução de frases. Algumas posições do vídeo são ambíguas, inclusive P e T. Confira as letras na legenda.</p>
   <label>Selecione LIA-AZ.mp4 ou o original A–Z de 78 s. O arquivo fica nesta aba.
   <input data-id="file" type="file" accept="video/mp4"></label>
   <video data-id="player" hidden muted playsinline></video>
   <output data-id="caption"></output>
   <p role="status" data-id="playstatus"></p>
   <div class="sign-row"><button class="primary" data-id="play" disabled>Soletrar</button><button data-id="cancel" disabled>Parar</button>
   <label>Velocidade <select data-id="speed"><option>1</option><option>1.5</option><option>2</option></select> ×</label></div>
   <label><input type="checkbox" disabled data-id="auto"> Soletrar novas respostas nesta aba</label>
  </details>
 </section>`;
 const main=doc.querySelector('.main'),portrait=doc.getElementById('portrait');
 const view=doc.createElement('div');
 view.className='sign-view';view.hidden=true;
 view.innerHTML='<video aria-label="Sua câmera" muted autoplay playsinline></video><canvas aria-hidden="true"></canvas><span>Você</span>';
 main.append(view,panel);
 const at=id=>panel.querySelector('[data-id="'+id+'"]');
 const status=msg=>{if(at('status').textContent!==msg)at('status').textContent=msg;};
 const draft=at('draft'),camera=view.querySelector('video'),mode=at('mode'),canvas=view.querySelector('canvas');
 const player=at('player'),text=at('text'),caption=at('caption');
 const layer=doc.createElement('div');layer.className='sign-layer';layer.hidden=true;
 layer.append(player,caption);portrait.append(layer);
 let edited=false;
 const write=s=>{draft.value=(draft.value+s).slice(0,500);};
 const clearSuggestion=()=>{at('accept').hidden=true;at('accept').onclick=null;};
 function offer(label){
  clearSuggestion();
  if(!label){status('Não reconheci com segurança. Tente novamente.');return;}
  at('accept').textContent='Adicionar “'+label+'”';
  at('accept').hidden=false;at('accept').scrollIntoView({block:'nearest'});
  at('accept').onclick=()=>{write((draft.value&&!draft.value.endsWith(' ')?' ':'')+label+' ');clearSuggestion();};
  status('Confira a sugestão antes de adicionar.');
 }
 let generation=0,stream,det,raf,custom,tracker,models,previous,frameTime,gate,reader,reading=false;
 function phase(title,count){
  if(at('phase').textContent!==title)at('phase').textContent=title;
  at('indicator').dataset.count=String(count);
 }
 function stop(){
  generation++;win.cancelAnimationFrame(raf);gate=null;tracker=null;custom?.({landmarks:[]});
  stream?.getTracks().forEach(t=>t.stop());stream=null;
  camera.srcObject=null;det?.close();det=null;models=null;reader=null;reading=false;
  view.hidden=at('skip').hidden=at('stop').hidden=true;
  canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  at('start').hidden=at('start').disabled=false;
  if(!panel.hidden)body.dataset.libras='idle';
  clearSuggestion();phase('Câmera desligada',0);status('Ative a câmera para voltar a sinalizar.');
 }
 function guide(){
  const az='Mantenha cada letra por um segundo e retire a mão para repetir. H, J, K, X e Z usam só a pose aproximada.';
  const words='Faça um sinal por vez em até 4 segundos. Tire as mãos do quadro entre sinais. Outros gestos podem ser confundidos. “Medo” e “ruim” têm poucos acertos. Vocabulário de 20 sinais — '+vocabulary+'.';
  at('guide').textContent=mode.value==='words'?words:mode.value==='az'?az:mode.value==='mixed'?az+' '+words:'Use o enquadramento do seu modelo.';
 }
 function resetReader(){
  tracker=stabilizer();
  if(custom)custom({landmarks:[]});
  reader=signReader({letter:hand=>mode.value==='words'?'':suggest(hand,models.az),
    recognizeWord:mode.value==='az'?null:frames=>word(frames,models.words)});
 }
 guide();mode.onchange=()=>{guide();if(models)resetReader();};
 const begin=()=>{
  if(!models||!det)return;
  reading=true;resetReader();at('skip').hidden=true;
  phase('Pode sinalizar',2);status('Uma letra ou palavra por vez. Retire as mãos do quadro entre palavras.');
 };
 at('skip').onclick=begin;
 function read(result,hands,now){
  if(!reading){
   const state=gate(hands,now);
   if(state==='waiting'||state==='holding'){
    phase('Mostre as duas mãos',hands.length);
    status(['Enquadre as mãos à frente do corpo.','Uma mão visível. Mostre a outra.','Mantenha as duas mãos visíveis…'][hands.length]);
    return;
   }
   if(state==='ready'){
    phase('Pode sinalizar',2);status('Faça o primeiro sinal e retire as mãos entre palavras.');
    at('skip').hidden=true;return;
   }
   begin();
  }
  if(mode.value==='custom'){
   const label=tracker(custom(result),now,hands.length>0);
   if(label){if(/^[A-Z]$/.test(label))write(label);else offer(label);}
   return;
  }
  const event=reader(hands,now);
  if(event.letter){write(event.letter);status('Letra sugerida · '+event.letter);}
  else if(event.word){
   const next=display(event.word);
   write((draft.value&&!draft.value.endsWith(' ')?' ':'')+next+' ');
   status('Palavra sugerida · '+next+'. Revise o rascunho.');
  }else if(event.uncertain)status('Sinal incerto. Tente de novo.');
  else if(event.candidate)status('Possível letra · '+event.candidate);
  else if(hands.length)status('Lendo o sinal…');
 }
 const paint=(result,w,h)=>{
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,w,h);ctx.fillStyle='#66ffe1';
  for(const hand of result.landmarks)for(const p of hand){
   ctx.beginPath();ctx.arc(p.x*w,p.y*h,Math.max(2,w/200),0,Math.PI*2);ctx.fill();
  }
 };
 function step(now){
  if(!stream||!det)return;
  if(now-previous>=95&&camera.readyState>=2&&camera.currentTime!==frameTime){
   previous=now;frameTime=camera.currentTime;
   try{
    const result=det.detectForVideo(camera,now),w=camera.videoWidth,h=camera.videoHeight;
    paint(result,w,h);
    const hands=result.landmarks.map(hand=>hand.map(p=>[p.x*w,p.y*h,p.z*w]));
    read(result,hands,now);
   }catch{stop();status('Falha ao analisar o sinal. Reinicie a câmera.');return;}
  }
  raf=win.requestAnimationFrame(step);
 }
 at('start').onclick=async()=>{
  if(stream||at('start').disabled||doc.hidden||panel.hidden)return;
  const id=++generation;
  at('start').hidden=at('start').disabled=true;at('stop').hidden=false;
  phase('Mostre as duas mãos',0);view.hidden=false;body.dataset.libras='capture';
  status('Solicitando acesso à câmera…');
  try{
   const device=await win.navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});
   if(id!==generation){device.getTracks().forEach(t=>t.stop());return;}
   stream=device;stream.getVideoTracks()[0].onended=()=>{if(id===generation)stop();};
   camera.srcObject=stream;
   await camera.play();if(id!==generation)return;
   status('Carregando o reconhecimento local…');
   const load=async name=>{
    const response=await win.fetch('/static/libras/'+name+'.json');
    if(!response.ok)throw Error();
    return response.json();
   };
   const [az,words]=await Promise.all([load('az'),load('words')]);
   if(id!==generation)return;
   const engine=await detector();
   if(id!==generation){engine.close();return;}
   models={az,words};det=engine;gate=readiness();reading=false;previous=-Infinity;frameTime=-1;
   at('skip').hidden=false;status('Enquadre as mãos à frente do corpo.');
   raf=win.requestAnimationFrame(step);
  }catch{
   if(id!==generation)return;
   const message=stream?'Não foi possível iniciar o modelo. Verifique a conexão e tente novamente.':'Câmera indisponível. Confira a permissão do navegador.';
   stop();status(message);
  }
 };
 at('stop').onclick=stop;
 at('legacy').onchange=async()=>{
  stop();const id=generation;
  try{
   const file=at('legacy').files[0];if(!file||file.size>15000000)throw Error();
   const parsed=JSON.parse(await file.text());if(id!==generation)return;
   custom=legacy(parsed);
   if(!mode.querySelector('[value=custom]'))mode.add(new win.Option('Modelo próprio','custom'));
   mode.value='custom';guide();status('Modelo próprio carregado.');
  }catch{if(id===generation)status('Modelo recusado. Verifique o formato e a validação.');}
 };
 for(const letter of ABC)at('letter').add(new win.Option(letter,letter));
 at('space').onclick=()=>write(' ');at('undo').onclick=()=>{draft.value=draft.value.slice(0,-1);};
 at('add').onclick=()=>write(at('letter').value);at('clear').onclick=()=>{draft.value='';clearSuggestion();};
 at('use').onclick=()=>{
  const input=doc.getElementById('userInput'),value=draft.value.trim();
  if(!value){status('Revise a mensagem primeiro.');return;}
  const next=[input.value.trimEnd(),value].filter(Boolean).join(' ');
  if(input.maxLength>0&&next.length>input.maxLength){status('O texto ultrapassa o limite do chat.');return;}
  input.value=next;input.dispatchEvent(new win.Event('input',{bubbles:true}));draft.value='';close();input.focus();
 };
 let url,table,version=0,playId=0,timer;
 const info=s=>{at('playstatus').textContent=s;};
 function cancel(){
  playId++;win.clearTimeout(timer);player.pause();player.hidden=layer.hidden=true;
  at('cancel').disabled=true;at('play').disabled=!table;caption.textContent='';
 }
 function release(){
  version++;cancel();table=null;
  at('auto').checked=false;at('auto').disabled=at('play').disabled=true;
  player.removeAttribute('src');player.load();
  if(url)win.URL.revokeObjectURL(url);url=null;
 }
 at('file').onchange=async()=>{
  release();const id=version;
  const file=at('file').files[0];
  if(!file)return;
  info('Conferindo o vídeo…');
  try{
   if(![45838580,4014408].includes(file.size))throw Error();
   const bytes=await win.crypto.subtle.digest('SHA-256',await file.arrayBuffer());
   if(version!==id)return;
   table=cuts(Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join(''));
   if(!table)throw Error();
   player.onerror=()=>{if(id===version){release();info('Este navegador não conseguiu abrir o vídeo.');}};
   url=win.URL.createObjectURL(file);player.src=url;player.preload='auto';player.load();
   at('auto').disabled=at('play').disabled=false;
   info('26 cortes carregados. Acentos são simplificados. Números e pontuação ficam apenas no texto.');
  }catch{if(id===version){at('file').value='';info('Use a montagem LIA-AZ.mp4 ou o vídeo original sem conversão.');}}
 };
 function play(){
  cancel();
  if(!table)return;
  translator.replaceChildren();const id=playId,s=spelling(text.value);
  if(!s){info('Digite uma palavra com letras de A a Z.');return;}
  const parts=s.split(' ');let position=0;
  const tokens=parts.flatMap((part,i)=>[...part].map(letter=>({letter,part,i})));
  at('cancel').disabled=false;at('play').disabled=true;
  const next=async()=>{
   if(id!==playId)return;
   if(position===tokens.length){cancel();info('Prévia concluída.');return;}
   const {letter,part,i}=tokens[position++], [begin,end]=table[letter];
   const speed=Number(at('speed').value);
   layer.hidden=player.hidden=false;
   player.muted=true;player.playbackRate=speed;
   caption.textContent=letter+' · '+part;
   info('Letra '+position+' de '+tokens.length+' · Palavra '+(i+1)+' de '+parts.length);
   try{
    player.currentTime=begin;
    await player.play();
    if(id!==playId)return;
    const started=win.performance.now();
    const check=()=>{
     if(id!==playId)return;
     if(win.performance.now()-started>10000){cancel();info('A reprodução travou. Tente novamente.');return;}
     if(!player.seeking&&(player.ended||player.currentTime>=end-0.045)){
      player.pause();
      const gap=tokens[position]?.i!==i;
      caption.textContent=gap?'·':letter+' · '+part;
      timer=win.setTimeout(next,gap?480:160);
     }else timer=win.setTimeout(check,16);
    };
    check();
   }catch{if(id===playId){cancel();info('Toque em Soletrar para tentar novamente.');}}
  };
  void next();
 }
 at('play').onclick=play;at('cancel').onclick=()=>{cancel();info('Prévia interrompida.');};
 text.oninput=()=>{edited=true;translator.replaceChildren();if(!at('cancel').disabled)at('cancel').click();};
 const latest=()=>Array.from(doc.querySelectorAll('#chat .message.assistant .content')).at(-1)?.textContent.trim()||'';
 at('latest').onclick=()=>{cancel();translator.replaceChildren();edited=false;text.value=latest();if(!text.value)info('A LIA ainda não respondeu nesta conversa.');};
 const translator=at('translator');
 at('translate').onclick=()=>{
  cancel();translator.replaceChildren();
  const chunk=text.value.trim();
  if(!chunk){translator.textContent='Digite ou selecione uma resposta primeiro.';return;}
  const frame=doc.createElement('iframe');
  frame.title='Tradução do trecho selecionado pelo VLibras';
  frame.setAttribute('sandbox','allow-scripts');
  frame.setAttribute('allow',"camera 'none'; microphone 'none'; geolocation 'none'");
  frame.referrerPolicy='no-referrer';
  // Opaque origin: the translation widget cannot inspect the chat or its storage.
  const excerpt=doc.createElement('p');excerpt.textContent=chunk;
  frame.srcdoc=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
   <meta name="referrer" content="no-referrer"><style>body{font:16px/1.45 system-ui;background:white;color:#202033;margin:10px}
   p{margin:0;padding:8px;max-height:74px;overflow:auto;overflow-wrap:anywhere;border-radius:8px;background:#edf3fc;cursor:pointer}</style></head>
   <body>${excerpt.outerHTML}<script src="https://vlibras.gov.br/app/vlibras-plugin.js"></script>
   <script>if(window.VLibras){new VLibras.Widget('https://vlibras.gov.br/app');window.VLibrasWidget?.open?.()}
   else document.body.append('VLibras indisponível. Tente novamente mais tarde.')</script></body></html>`;
  const tip=doc.createElement('p');
  tip.textContent='Aguarde o carregamento. Se aparecer o ícone azul, toque nele. Com o avatar aberto, toque no texto no quadro para traduzir.';
  const remove=doc.createElement('button');remove.textContent='Encerrar VLibras';
  remove.onclick=()=>translator.replaceChildren();
  translator.append(tip,remove,frame);frame.scrollIntoView({block:'nearest'});
 };
 let source;
 function switchView(output){
  translator.replaceChildren();
  if(output)stop();else cancel();
  at('capture').hidden=output;at('reply').hidden=!output;
  if(output&&!edited)text.value=latest();
  if(!output)void at('start').onclick();
  panel.scrollTop=0;
 }
 function open(output){
  panel.hidden=false;body.dataset.libras='idle';
  triggers.forEach(t=>t.setAttribute('aria-expanded','true'));
  switchView(output);at('close').focus({preventScroll:true});
 }
 function close(){
  if(panel.hidden)return;
  stop();cancel();translator.replaceChildren();panel.hidden=true;delete body.dataset.libras;
  triggers.forEach(t=>t.setAttribute('aria-expanded','false'));
  (source||triggers.find(t=>t.offsetWidth))?.focus({preventScroll:true});
 }
 at('input').onclick=()=>switchView(false);at('output').onclick=()=>switchView(true);
 at('close').onclick=close;
 doc.addEventListener('keydown',e=>{if(!panel.hidden&&e.key==='Escape')close();});
 doc.addEventListener('lia-sign-reply',e=>{
  if(at('auto').checked&&table&&panel.hidden&&!doc.hidden&&typeof e.detail==='string'){
   open(true);edited=false;text.value=e.detail;play();
  }
 });
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden&&!panel.hidden){stop();cancel();translator.replaceChildren();}});
 doc.addEventListener('lia-conversation-cleared',()=>{close();text.value=draft.value='';});
 win.addEventListener('pagehide',()=>{close();release();at('file').value='';});
 return {close,toggle(button){if(!panel.hidden)close();else{source=button;open(false);}}};
}
