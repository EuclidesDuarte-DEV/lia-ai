import {ABC,legacy,stabilizer,suggest,word,spelling,cuts} from './lia-libras-core.mjs';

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
export function mountLibras(doc,win,trigger){
 const panel=doc.createElement('dialog');
 panel.className='lia-libras-panel';
 panel.setAttribute('aria-labelledby','sign-title');
 // Static template. No replies, filenames or camera data are interpolated.
 panel.innerHTML=`
 <header><strong id="sign-title">LIA em Libras <small>Experimental</small></strong>
 <button type="button" data-id="close">Fechar</button></header>
 <div class="sign-row">
  <button data-id="input">Sinalizar</button><button data-id="output">Ver resposta</button>
 </div>
 <section data-id="capture">
  <label>O que vou sinalizar
   <select data-id="mode"><option value="az">Letras A–Z</option><option value="words">Palavras isoladas</option></select>
  </label>
  <p data-id="guide"></p>
  <div class="sign-view" data-id="view" hidden><video data-id="camera" muted autoplay playsinline></video><canvas aria-hidden="true"></canvas></div>
  <div class="sign-row">
   <button class="primary" data-id="start">Ativar câmera</button>
   <button data-id="sample" hidden>Capturar sinal</button><button data-id="stop" hidden>Desligar câmera</button>
  </div>
  <p role="status" data-id="status">A análise é local. O detector é carregado de jsDelivr e Google Storage.</p>
  <button data-id="accept" hidden></button>
  <label>Rascunho para revisar<textarea data-id="draft" maxlength="500" rows="2" placeholder="Suas sugestões aparecem aqui"></textarea></label>
  <div class="sign-row"><button data-id="space">Espaço</button><button data-id="undo">Apagar última</button><button data-id="clear">Limpar</button>
   <button class="primary" data-id="use">Usar no chat</button></div>
  <details><summary>Soletração manual e modelo próprio</summary>
   <div class="sign-row"><select data-id="letter" aria-label="Letra"></select><button data-id="add">Adicionar letra</button></div>
   <label>Modelo de sequência validado (.json)<input type="file" data-id="legacy" accept=".json"></label>
  </details>
 </section>
 <section data-id="reply" hidden>
  <label>Resposta da LIA ou texto para exibir<textarea data-id="text" rows="3"></textarea></label>
  <button data-id="latest">Usar última resposta</button>
  <p>Para traduzir, o VLibras recebe o texto acima e usa seu próprio avatar. Revise o trecho antes de compartilhar. A tradução pode conter erros.</p>
  <button data-id="translate" class="primary">Compartilhar trecho com VLibras</button>
  <div data-id="translator"></div>
  <details open><summary>Soletrar com o vídeo da LIA</summary>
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
 doc.body.append(panel);
 const at=id=>panel.querySelector('[data-id="'+id+'"]');
 const status=msg=>{at('status').textContent=msg;};
 const draft=at('draft'),camera=at('camera'),mode=at('mode'),canvas=panel.querySelector('canvas');
 const player=at('player'),text=at('text');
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
 let generation=0,stream,det,raf,recording,custom,tracker,model,previous,frameTime;
 function stop(){
  generation++;win.cancelAnimationFrame(raf);recording=null;
  stream?.getTracks().forEach(t=>t.stop());stream=null;
  camera.srcObject=null;det?.close();det=null;model=null;
  at('view').hidden=at('sample').hidden=at('stop').hidden=true;
  at('start').hidden=at('start').disabled=mode.disabled=false;
  at('sample').disabled=false;clearSuggestion();status('Câmera desligada.');
 }
 function guide(){
  at('guide').textContent=mode.value==='words'?
   'Comece com as mãos abaixadas e faça um sinal em 4 segundos. Mantenha o tronco e as mãos visíveis. Os resultados variam, especialmente para “medo” e “ruim”. Outros sinais podem ser confundidos. Vocabulário de 20 sinais — '+vocabulary+'.':
   mode.value==='az'?'Mostre uma mão por vez. Mantenha cada letra por cerca de um segundo e retire a mão para repetir. H, J, K, X e Z usam só a pose aproximada. Revise cada sugestão.':'Use o mesmo enquadramento do seu modelo de sequência.';
 }
 guide();mode.onchange=guide;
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
    if(mode.value==='words'){
     if(recording){
      recording.frames.push(hands);
      const left=4000-(now-recording.start);
      if(left>0)status('Sinalize agora · '+Math.ceil(left/1000)+' s');
      else{
       const label=word(recording.frames,model);
       recording=null;at('sample').disabled=false;offer(display(label));
      }
     }
    }else{
     const label=mode.value==='custom'?custom(result):hands.length===1?suggest(hands[0],model):'';
     const accepted=tracker(label,now,hands.length>0);
     if(accepted){
      if(/^[A-Z]$/.test(accepted))write(accepted);else offer(accepted);
     }
     if(at('accept').hidden){
      const next=label?'Sugestão · '+label:!hands.length?'Mostre uma mão à câmera.':hands.length>1?'Mostre apenas uma mão.':'Sinal incerto. Ajuste a posição da mão.';
      if(next!==at('status').textContent)status(next);
     }
    }
   }catch{stop();status('Falha ao analisar o sinal. Reinicie a câmera.');return;}
  }
  raf=win.requestAnimationFrame(step);
 }
 at('sample').onclick=()=>{
  if(!det||recording)return;
  clearSuggestion();recording={frames:[],start:win.performance.now()};at('sample').disabled=true;status('Sinalize agora · 4 s');
 };
 at('start').onclick=async()=>{
  if(stream||at('start').disabled)return;
  const id=++generation;
  at('start').disabled=mode.disabled=true;at('stop').hidden=false;
  status('Solicitando acesso à câmera…');
  try{
   const device=await win.navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});
   if(id!==generation){device.getTracks().forEach(t=>t.stop());return;}
   stream=device;stream.getVideoTracks()[0].onended=()=>{if(id===generation)stop();};
   camera.srcObject=stream;at('view').hidden=false;
   await camera.play();if(id!==generation)return;
   status('Carregando o reconhecimento local…');
   if(mode.value!=='custom'){
    const response=await win.fetch('/static/libras/'+mode.value+'.json');
    if(!response.ok)throw Error();
    const data=await response.json();if(id!==generation)return;
    model=data;
   }else custom({landmarks:[]});
   const engine=await detector();
   if(id!==generation){engine.close();return;}
   det=engine;tracker=stabilizer();previous=-Infinity;frameTime=-1;
   at('sample').hidden=mode.value!=='words';at('start').hidden=true;at('view').scrollIntoView({block:'start'});
   status(mode.value==='words'?'Toque em Capturar sinal para começar.':'Mostre uma mão à câmera.');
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
  playId++;win.clearTimeout(timer);player.pause();player.hidden=true;
  at('cancel').disabled=true;at('play').disabled=!table;at('caption').textContent='';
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
   player.hidden=false;
   if(position===1){
    player.closest('details').open=true;
    win.requestAnimationFrame(()=>at('caption').scrollIntoView({block:'center'}));
   }
   player.muted=true;player.playbackRate=speed;
   at('caption').textContent=letter+' · '+part;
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
      at('caption').textContent=gap?'·':letter+' · '+part;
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
 function switchView(output){
  translator.replaceChildren();
  if(output)stop();else cancel();
  at('capture').hidden=output;at('reply').hidden=!output;
  at('input').setAttribute('aria-pressed',String(!output));at('output').setAttribute('aria-pressed',String(output));
  if(output&&!edited)text.value=latest();
  panel.scrollTop=0;
 }
 function open(output){
  switchView(output);if(!panel.open)panel.showModal();panel.scrollTop=0;trigger.setAttribute('aria-expanded','true');
 }
 function close(){
  stop();cancel();translator.replaceChildren();panel.close();trigger.setAttribute('aria-expanded','false');
 }
 at('input').onclick=()=>switchView(false);at('output').onclick=()=>switchView(true);
 at('close').onclick=close;panel.oncancel=e=>{e.preventDefault();close();};
 trigger.onclick=()=>open(false);
 doc.addEventListener('lia-sign-reply',e=>{
  if(at('auto').checked&&table&&!panel.open&&!doc.hidden&&typeof e.detail==='string'){
   open(true);edited=false;text.value=e.detail;play();
  }
 });
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden){stop();cancel();translator.replaceChildren();}});
 doc.addEventListener('lia-conversation-cleared',()=>{close();text.value=draft.value='';});
 win.addEventListener('pagehide',()=>{close();release();at('file').value='';});
}
