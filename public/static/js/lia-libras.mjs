import {recover,cues,portuguese} from './lia-motion.mjs?v=135';
import {ABC,legacy,readiness,signReader,stabilizer,suggest,extendedWord,phraseReader,spelling,cuts} from './lia-libras-core.mjs?v=133';
import {vocabulary as createVocabulary} from './lia-sign-practice.mjs?v=133';

const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const task='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const vocabulary='oi, adeus, máquina, aprendizado, ajudar, amor, carro, computador, conversar, dançar, leite, mãe, outubro, pessoa, professor, surdo, vermelho, acontecer, aluno, amarelo, América, aproveitar, bala, banco, banheiro, barulho, cinco, conhecer, espelho, esquina, filho, maçã, medo, ruim, sapo, vacina e vontade';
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
  <label class="sign-check"><input type="checkbox" checked data-id="context"> Ler rosto e corpo neste aparelho</label>
  <small data-id="contextStatus"></small>
  <button data-id="accept" hidden></button>
  <section class="sign-result" hidden data-id="answer"><strong>LIA</strong> <span data-id="message"></span>
   <button data-id="replay">Repetir</button><button data-id="interrupt">Parar</button></section>
  <label>Frase para revisar<textarea data-id="draft" maxlength="500" rows="2" placeholder="Seus sinais aparecem aqui"></textarea></label>
  <button type="button" hidden data-id="rewrite"></button>
  <div class="sign-row"><button data-id="space">Espaço</button><button data-id="undo">Apagar</button><button data-id="clear">Limpar</button>
   <button class="primary" data-id="send">Enviar à LIA</button></div>
  <label class="sign-check"><input type="checkbox" data-id="handsfree"> Enviar sugestões após 2 s sem mãos na imagem</label>
  <button data-id="abort" hidden>Cancelar envio</button>
  <details data-id="practice"><summary>Ensinar um sinal à LIA</summary>
   <p>Mostre o mesmo sinal três vezes. Retire as mãos entre as repetições. O modelo fica só nesta aba até recarregar. Use o modo Meus sinais para gestos parecidos com letras.</p>
   <div class="sign-row"><input type="text" maxlength="40" data-id="name" placeholder="Palavra ou expressão" aria-label="Palavra ou expressão"><button data-id="learn">Começar</button><button data-id="forget">Esquecer sinais</button></div>
   <p data-id="learned"></p>
  </details>
  <details><summary>Como sinalizar e ajustar a leitura</summary>
   <label>Leitura <select data-id="mode"><option value="phrase">Frases com pausas</option><option value="mixed">Letras e palavras</option><option value="az">Letras A–Z</option><option value="words">Palavras isoladas</option><option value="personal">Meus sinais</option></select></label>
   <p data-id="guide"></p>
   <p>A análise é local. O detector é carregado de jsDelivr e Google Storage.</p>
   <div class="sign-row"><select data-id="letter" aria-label="Letra"></select><button data-id="add">Adicionar letra</button></div>
   <button data-id="use">Copiar rascunho para o chat</button>
   <label>Modelo de sequência validado (.json)<input type="file" data-id="legacy" accept=".json"></label>
  </details>
  <button data-id="output">Ver resposta em Libras</button>
 </section>
 <section data-id="reply" hidden><button data-id="input">Voltar a sinalizar</button>
  <label>Resposta da LIA ou texto para exibir<textarea data-id="text" rows="3"></textarea></label>
  <button data-id="latest">Usar última resposta</button>
  <p>A própria LIA soletra o texto com os gestos A–Z. Confira a legenda. Algumas poses, como P e T, ainda precisam de revisão. Acentos são simplificados e números ficam no texto.</p>
   <video data-id="player" hidden muted playsinline preload="none" aria-label="LIA soletrando"></video>
   <output data-id="caption"></output>
   <p role="status" data-id="playstatus"></p>
   <div class="sign-row"><button class="primary" data-id="play" disabled>Soletrar</button><button data-id="cancel" disabled>Parar</button>
   <label>Velocidade <select data-id="speed"><option>1</option><option>1.5</option><option selected>2</option></select> ×</label></div>
   <label><input type="checkbox" data-id="auto"> Também soletrar respostas do chat de texto nesta aba</label>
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
 let edited=false,sending=false,autoPending=false,absentAt=null,turnId=0;
 const known=createVocabulary();
 let contextVersion=0,pose,face,posePoints,poseTime,lastFace,signal=cues(),hint='',hintAt=0;
 function forgetHint(){
  hint='';signal=cues();at('rewrite').hidden=true;at('rewrite').onclick=null;
 }
 function review(){
  const original=draft.value;
  const proposal=portuguese(original,hint);
  at('rewrite').hidden=!proposal;
  if(!proposal)return;
  at('rewrite').textContent='Usar “'+proposal+'”';
  at('rewrite').onclick=()=>{
   if(draft.value===original&&!sending){draft.value=proposal;disarm();forgetHint();}
  };
 }
 function releaseContext(){
  contextVersion++;pose?.close();face?.close();pose=face=posePoints=null;
  poseTime=lastFace=-Infinity;forgetHint();at('contextStatus').textContent='';
 }
 async function loadContext(){
  releaseContext();
  if(!det||!at('context').checked)return;
  const version=contextVersion,notice=at('contextStatus');
  notice.textContent='Carregando leitura corporal e facial…';
  try{
   const vision=await import(base+'/vision_bundle.mjs');
   const runtime=await vision.FilesetResolver.forVisionTasks(base+'/wasm');
   for(const kind of ['pose','face']){
    if(version!==contextVersion)return;
    const body=kind==='pose',name=kind+'_landmarker'+(body?'_lite':'');
    const factory=body?vision.PoseLandmarker:vision.FaceLandmarker;
    if(!factory)continue;
    try{
     const engine=await factory.createFromOptions(runtime,{
      baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/'+kind+'_landmarker/'+name+'/float16/1/'+name+'.task',delegate:'CPU'},
      runningMode:'VIDEO',...(body?{numPoses:1}:{numFaces:1,outputFaceBlendshapes:true})
     });
     if(version!==contextVersion){engine.close();return;}
     if(body)pose=engine;else face=engine;
    }catch{/* Continue with whichever detectors loaded. */}
   }
  }catch{/* Hand recognition remains available offline after initial load. */}
  if(version===contextVersion)notice.textContent=pose&&face?'Enquadre rosto, ombros e mãos. Revise as sugestões.':pose?'Rosto indisponível. Lendo corpo e mãos.':face?'Corpo indisponível. Lendo rosto e mãos.':'Somente mãos disponíveis.';
 }
 at('context').onchange=()=>void loadContext();
 function observe(hands,now,w,h){
  if(!reading||sending||!layer.hidden||mode.value!=='phrase'||known.active())return;
  if(pose&&now-poseTime>=180){
   poseTime=now;
   try{
    const points=pose.detectForVideo(camera,now).landmarks[0];
    const list=points&&[0,11,12,13,14].map(i=>points[i]);
    posePoints=list?.every(p=>p&&(p.visibility??1)>.45)?list.map(p=>[p.x*w,p.y*h]):null;
   }catch{pose.close();pose=posePoints=null;at('contextStatus').textContent='Leitura corporal indisponível.';}
  }
  if(posePoints&&now-poseTime<350)hands.pose=posePoints;
  if(face&&now-lastFace>=165){
   lastFace=now;
   try{
    const cue=signal(face.detectForVideo(camera,now),now);
    if(cue&&(hands.length||draft.value.trim())){
     hint=cue;hintAt=now;disarm();at('handsfree').checked=false;
     at('contextStatus').textContent=cue==='question'?'É uma pergunta? Revise a pontuação.':'Possível negação. Confira o sentido da frase.';
     review();
    }
   }catch{face.close();face=null;at('contextStatus').textContent='Leitura facial indisponível.';}
  }
  if(hint&&now-hintAt>3500&&!draft.value.trim())forgetHint();
 }

 function disarm(){
  autoPending=false;absentAt=null;at('abort').hidden=true;
 }
 draft.addEventListener('input',()=>{disarm();forgetHint();});
 at('handsfree').onchange=disarm;
 at('abort').onclick=()=>{disarm();status('Envio cancelado. Confira o rascunho.');};
 function arm(){
  if(at('handsfree').checked&&draft.value.trim()){
   autoPending=true;absentAt=null;at('abort').hidden=false;
  }
 }
 function pause(hands,now){
  if(!autoPending||!at('handsfree').checked||sending)return;
  if(hands.length){absentAt=null;return;}
  absentAt??=now;
  const delay=2000-(now-absentAt);
  if(delay>0)status('Envio em '+Math.ceil(delay/1000)+' s. Mostre a mão para pausar.');
  else void send();
 }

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
  releaseContext();generation++;win.cancelAnimationFrame(raf);disarm();known.cancel();at('learn').textContent='Começar';gate=null;tracker=null;custom?.({landmarks:[]});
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
  const words='Faça um sinal por vez em até 4 segundos. Tire as mãos do quadro entre sinais. Outros gestos podem ser confundidos. “Medo” e “ruim” têm poucos acertos. Vocabulário de 37 sinais — '+vocabulary+'.';
  at('guide').textContent=mode.value==='phrase'?'Sinalize uma palavra de cada vez. Pare por um segundo entre elas ou retire as mãos por meio segundo. Confira a frase antes de enviar. Para soletrar, selecione Letras A–Z. Sinais experimentais — '+vocabulary+'.':mode.value==='personal'?'Use os sinais ensinados nesta aba e retire as mãos entre eles.':mode.value==='words'?words:mode.value==='az'?az:mode.value==='mixed'?az+' '+words:'Use o enquadramento do seu modelo.';
 }
 function resetReader(){
  tracker=stabilizer();
  if(custom)custom({landmarks:[]});
  const training=known.active(),personal=mode.value==='personal';
  const phrases=mode.value==='phrase'&&!training;
  const createReader=phrases?phraseReader:signReader;
  reader=createReader({
   detectOi:!training&&!personal&&mode.value!=='az',
   onlyWords:phrases||training||personal||mode.value==='words',
   letter:hand=>training||personal?'':suggest(hand,models.az),
   recognizeWord:frames=>{
    if(training){
     const message=known.capture(frames);
     at('learned').textContent=message;
     if(!known.active()){
      at('learn').textContent='Começar';resetReader();
     }
     return '';
    }
    if(mode.value==='az')return '';
    const learned=known.recognize(frames);
    if(learned)return learned;
    return personal?'':recover(frames,models.motion,extendedWord(frames,models.words,models.extra));
   }
  });
 }
 at('learn').onclick=()=>{
  disarm();
  if(known.active()){known.cancel();at('learn').textContent='Começar';at('learned').textContent='Treino cancelado.';resetReader();return;}
  if(!reading||!models){at('learned').textContent='Ative a câmera e aguarde “Pode sinalizar”.';return;}
  try{known.begin(at('name').value);}catch(e){at('learned').textContent=e.message;return;}
  mode.value='phrase';guide();resetReader();at('learn').textContent='Cancelar treino';
  at('learned').textContent='Faça o sinal e retire as mãos por meio segundo.';
 };
 at('forget').onclick=()=>{
  known.clear();disarm();at('learned').textContent='Sinais pessoais apagados.';at('learn').textContent='Começar';
  if(models)resetReader();
 };
 guide();mode.onchange=()=>{forgetHint();disarm();known.cancel();at('learn').textContent='Começar';guide();if(models)resetReader();};
 const begin=()=>{
  if(!models||!det)return;
  reading=true;resetReader();at('skip').hidden=true;
  phase('Pode sinalizar',2);status(mode.value==='phrase'?'Faça uma pausa de 1 segundo entre os sinais.':'Retire as mãos do quadro entre palavras.');
 };
 at('skip').onclick=begin;
 function read(result,hands,now){
  if(sending||!layer.hidden)return;
  if(!reading){
   const state=gate(hands,now);
   if(state==='waiting'||state==='holding'){
    phase('Mostre as duas mãos',hands.length);
    status(['Enquadre as mãos à frente do corpo.','Uma mão visível. Mostre a outra.','Mantenha as duas mãos visíveis…'][hands.length]);
    return;
   }
   if(state==='ready'){
    phase('Pode sinalizar',2);status(mode.value==='phrase'?'Faça o primeiro sinal. Pause 1 segundo entre palavras.':'Faça o primeiro sinal e retire as mãos entre palavras.');
    at('skip').hidden=true;return;
   }
   begin();
  }
  if(mode.value==='custom'){
   const label=tracker(custom(result),now,hands.length>0);
   if(label){if(/^[A-Z]$/.test(label))write(label);else offer(label);}
   return;
  }
  const training=known.active();
  const event=reader(hands,now);
  if(training){status(at('learned').textContent);return;}

  if(event.letter){write(event.letter);status('Letra sugerida · '+event.letter);}
  else if(event.word){
   const next=display(event.word);
   write((draft.value&&!draft.value.endsWith(' ')?' ':'')+next+' ');
   status('Palavra sugerida · '+next+'. Revise o rascunho.');
  }else if(event.uncertain){
   disarm();at('handsfree').checked=false;
   status('Sinal incerto. Revise a frase. Envio automático desligado.');
  }
  else if(event.candidate)status('Possível letra · '+event.candidate);
  else if(hands.length)status('Lendo o sinal…');
  if(event.letter||event.word){arm();if(mode.value==='phrase')review();}
  if(event.greeting)status('Reconheci “oi”. Confira o rascunho.');
  pause(hands,now);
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
    observe(hands,now,w,h);read(result,hands,now);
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
    const response=await win.fetch('/static/libras/'+name+'.json?v=135');
    if(!response.ok)throw Error();
    return response.json();
   };
   const [az,words,extra,motion]=await Promise.all([load('az'),load('words'),load('extra133'),load('motion134').catch(()=>null)]);
   if(id!==generation)return;
   const engine=await detector();
   if(id!==generation){engine.close();return;}
   models={az,words,extra,motion};det=engine;gate=readiness();reading=false;previous=-Infinity;frameTime=-1;
   void loadContext();at('skip').hidden=false;status('Enquadre as mãos à frente do corpo.');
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
 for(const id of ['clear','undo','add','space'])at(id).addEventListener('click',()=>{disarm();forgetHint();});
 at('space').onclick=()=>write(' ');at('undo').onclick=()=>{draft.value=draft.value.slice(0,-1);};
 at('add').onclick=()=>write(at('letter').value);at('clear').onclick=()=>{draft.value='';clearSuggestion();};
 at('use').onclick=()=>{
  const input=doc.getElementById('userInput'),value=draft.value.trim();
  if(!value){status('Revise a mensagem primeiro.');return;}
  const next=[input.value.trimEnd(),value].filter(Boolean).join(' ');
  if(input.maxLength>0&&next.length>input.maxLength){status('O texto ultrapassa o limite do chat.');return;}
  input.value=next;input.dispatchEvent(new win.Event('input',{bubbles:true}));draft.value='';close();input.focus();
 };
 const table=cuts('f2df903a311e73b4634b801982115cb966c9573710a495af3645d7a9a9c874d0');
 let playId=0,timer;
 let media;
 function clips(){
  media??=win.fetch('/static/libras/lia-az-v132.mp4').then(async response=>{
   if(!response.ok)throw Error('Vídeo indisponível');
   return win.URL.createObjectURL(await response.blob());
  }).catch(error=>{media=null;throw error;});
  return media;
 }
 at('play').disabled=false;
 at('interrupt').onclick=()=>at('cancel').click();
 at('replay').onclick=()=>{text.value=at('message').textContent;play();};
 at('send').onclick=()=>void send();
 async function send(){
  if(sending||panel.hidden||doc.hidden)return;
  disarm();
  const value=draft.value.trim();
  if(!value){status('Sinalize ou digite uma mensagem primeiro.');return;}
  if(known.active()){status('Termine o treino antes de enviar.');return;}
  const id=++turnId;
  sending=at('send').disabled=draft.readOnly=true;
  status('A LIA está respondendo…');
  let response;
  try{
   doc.dispatchEvent(new win.CustomEvent('lia-sign-submit',{detail:{text:value,receive:promise=>{response=promise;}}}));
   if(!response)throw Error('Chat indisponível. Aguarde e tente de novo.');
   const reply=await response;
   if(id!==turnId)return;
   if(draft.value.trim()===value){draft.value='';forgetHint();}
   text.value=reply;edited=false;
   at('answer').hidden=false;at('message').textContent=reply;
   if(!panel.hidden&&!doc.hidden){
    status('A LIA está soletrando a resposta.');
    panel.scrollTop=0;play();
   }
  }catch(error){
   if(id===turnId)status(error.message||'Falha no envio. Seu rascunho foi mantido.');
  }finally{
   sending=at('send').disabled=draft.readOnly=false;
   if(models&&id===turnId)resetReader();
  }
 }

 const info=s=>{at('playstatus').textContent=s;if(!at('capture').hidden)status(s);};
 function cancel(){
  playId++;win.clearTimeout(timer);player.pause();player.hidden=layer.hidden=true;
  at('interrupt').hidden=true;at('cancel').disabled=true;at('play').disabled=!table;caption.textContent='';
 }
 player.onerror=()=>{cancel();info('Não consegui abrir os gestos. A resposta continua disponível em texto.');};
 function play(){
  cancel();
  if(!table)return;
  disarm();const id=playId,s=spelling(text.value);
  if(!s){info('Digite uma palavra com letras de A a Z.');return;}
  const parts=s.split(' ');let position=0;
  const tokens=parts.flatMap((part,i)=>[...part].map(letter=>({letter,part,i})));
  at('interrupt').hidden=false;at('cancel').disabled=false;at('play').disabled=true;
  const next=async()=>{
   if(id!==playId)return;
   if(position===tokens.length){cancel();info(reading?'Pode sinalizar de novo.':'Soletração concluída.');return;}
   const {letter,part,i}=tokens[position++], [begin,end]=table[letter];
   const speed=Number(at('speed').value);
   layer.hidden=player.hidden=false;
   player.muted=true;
   const duration=Math.min(end-begin,'HJZ'.includes(letter)?2.4:1.1);
   const start=begin+(end-begin-duration)/2;
   const finish=start+duration;
   caption.textContent=letter+' · '+part;
   info('Letra '+position+' de '+tokens.length+' · Palavra '+(i+1)+' de '+parts.length);
   try{
    if(!player.readyState){
     const url=await clips();
     if(id!==playId)return;
     player.src=url;
     await new Promise((resolve,reject)=>{
      const done=event=>{
       win.clearTimeout(timeout);
       player.removeEventListener('loadedmetadata',done);
       player.removeEventListener('error',done);
       if(event?.type==='loadedmetadata')resolve();else reject(Error('Vídeo indisponível'));
      };
      const timeout=win.setTimeout(done,12000);
      player.addEventListener('loadedmetadata',done);
      player.addEventListener('error',done);
      player.load();
     });
     if(id!==playId)return;
    }
    player.playbackRate=speed;player.currentTime=start;
    await player.play();
    if(id!==playId)return;
    const started=win.performance.now();
    const check=()=>{
     if(id!==playId)return;
     if(win.performance.now()-started>10000){cancel();info('A reprodução travou. Tente novamente.');return;}
     if(!player.seeking&&(player.ended||player.currentTime>=finish-0.045)){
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
 text.oninput=()=>{edited=true;if(!at('cancel').disabled)at('cancel').click();};
 const latest=()=>Array.from(doc.querySelectorAll('#chat .message.assistant .content')).at(-1)?.textContent.trim()||'';
 at('latest').onclick=()=>{cancel();edited=false;text.value=latest();if(!text.value)info('A LIA ainda não respondeu nesta conversa.');};
 let source;
 function switchView(output){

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
  at('handsfree').checked=false;stop();cancel();panel.hidden=true;delete body.dataset.libras;
  triggers.forEach(t=>t.setAttribute('aria-expanded','false'));
  (source||triggers.find(t=>t.offsetWidth))?.focus({preventScroll:true});
 }
 at('input').onclick=()=>switchView(false);at('output').onclick=()=>switchView(true);
 at('close').onclick=close;
 doc.addEventListener('keydown',e=>{if(!panel.hidden&&e.key==='Escape')close();});
 doc.addEventListener('lia-sign-reply',e=>{
  if(at('auto').checked&&panel.hidden&&!doc.hidden&&typeof e.detail==='string'){
   open(true);edited=false;text.value=e.detail;play();
  }
 });
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden&&!panel.hidden){stop();cancel();}});
 doc.addEventListener('lia-conversation-cleared',()=>{turnId++;close();known.clear();at('answer').hidden=true;at('message').textContent='';text.value=draft.value=at('name').value=at('learned').textContent='';});
 win.addEventListener('pagehide',()=>{close();known.clear();});
 return {close,toggle(button){if(!panel.hidden)close();else{source=button;open(false);}}};
}
