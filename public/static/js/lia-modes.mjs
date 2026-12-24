import {setupProgramming} from './lia-code-ui.mjs?v=65';
import {guideSession} from './lia-guide-session.mjs?v=63';
import {speakLocal} from './lia-browser-voice.mjs?v=voice45-avatar1';
import {compareFPS,gamePlan,shotPlan,guidanceLevel} from './lia-guidance.mjs?v=63';
import {setupLocal,downloadLocal} from './lia-local-ui.mjs?v=63';

import {setupGestures} from './lia-gestures.mjs?v=101';

const modes=[
 ['programming','Programação','Crie ou revise código e teste um banco SQLite.','M8 6l-6 6 6 6m8-12 6 6-6 6M14 3l-4 18'],
 ['vision','Vision','Aprenda a usar um aplicativo com a tela compartilhada.','M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0'],
 ['gestures','Gestos','Controle o mouse do Windows com a mão e treine pela webcam.','M6 13V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-12 5l-4-6q-1-3 2-2l2 1Z'],
 ['studio','Studio','Transforme uma ideia em foto ou vídeo, plano a plano.','M3 9h18v11H3zM3 9 2 5l18-3 1 4zM7 5l3 3m3-4 3 3m-6 5 5 2.5-5 2.5z'],
 ['presence','Presença','Converse por voz com o avatar no seu ritmo.','M3 11v2m4-6v10m5-14v18m5-14v10m4-6v2'],
 ['gamer','Gamer','Treine estratégias e teste ajustes para o seu jogo.','M8 6h8q4 0 5 5l1 6q0 5-5-1H7q-5 6-5 1l1-6q1-5 5-5ZM6 11h4M8 9v4m7-1h.1M18 10h.1'],
 ['local','Autônoma','Organize arquivos e prepare código no dispositivo.','M2 6q0-2 2-2h5l2 3h9q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM10 11l-3 3 3 3m4-6 3 3-3 3'],
 ['adaptive','Adaptativa','Peça um exemplo ou aprenda um passo por vez.','M12 21 4 13C-3 4 8 0 12 7c4-7 15-3 8 6zM7 12h3l1-2 2 4 1-2h3']
];
const icon=path=>'<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
const launcher=icon('M3 4h7v7H3zM3 15h7v6H3zM14 15h7v6h-7zM17.5 2v9M13 6.5h9');
const adaptCopy={auto:'Diga “não entendi” para receber um exemplo. Se ainda estiver difícil, a LIA passa a orientar uma ação por vez. “Agora entendi” encerra a sequência.',example:'A LIA usa uma situação concreta para explicar a dúvida.',step:'A LIA explica uma ação, mostra como conferir o resultado e aguarda você dizer “feito”.',off:'A LIA segue seu pedido sem ajustar o ritmo automaticamente.'};

export function installModes({dom,state,screenBar,share,status,watch,request,screenshotFrame,micOff,blocked,avatar,uploadFiles}){
 const by=id=>document.getElementById(id);
 const dialog=by('liaModes'),find=selector=>dialog.querySelector(selector),menu=find('[data-menu]'),back=find('[data-back]');
 const stopGestures=setupGestures(by);
 const resetLocal=setupLocal(by),problem=by('modeProblem');
 const button=(label,css)=>{
  const b=document.createElement('button');b.type='button';b.textContent=label;b.className=css;return b;
 };
 let pane='',guidance='auto',presence=false,previousPause='',previousVoice=false;
 const openers=[];
 for(const [target,label] of [[screenBar,'Modos'],[document.querySelector('.lia-nav'),'Modos da LIA']]){
  const open=button('','lia-mode-open lia-companion-button');
  open.innerHTML=launcher+'<span>'+label+'</span>';open.setAttribute('aria-haspopup','dialog');
  open.setAttribute('aria-label','Abrir modos da LIA');target.prepend(open);openers.push(open);
  open.onclick=()=>{
   if(document.body.dataset.sidebar==='open'&&matchMedia('(max-width:1024px), (max-width:1366px) and (pointer:coarse)').matches)by('liaSidebarBackdrop')?.click();
   show('');dialog.showModal();by('modeTitle').focus();
  };
 }
 const bar=document.createElement('div');bar.id='liaModeStatus';bar.hidden=true;dom.composer.before(bar);
 const guidanceText=button('','mode-guide-text'),end=button('Parar guia',''),dismiss=button('Fechar dica',''),endVoice=button('Parar voz','');
 guidanceText.setAttribute('aria-live','polite');
 bar.append(guidanceText,end,dismiss,endVoice);
 let guideMessage='',narration;
 function silence(){narration?.abort();narration=null;}
 function readGuide(text){
  if(!by('guideRead').checked||state.busy||state.voiceWanted)return;
  silence();
  const voice=narration=new AbortController();
  speakLocal(text,voice.signal).catch(()=>{
   if(voice===narration&&!voice.signal.aborted){
    by('guideState').textContent+=' Voz local indisponível.';
    guideMessage+=' Voz local indisponível.';refresh();
   }
  }).finally(()=>{if(voice===narration)narration=null;});
 }
 dom.mic.addEventListener('click',silence,true);
 dom.composer.addEventListener('submit',silence,true);
 function refresh(){
  guidanceText.hidden=!guideMessage;guidanceText.textContent=guideMessage;
  end.hidden=!guide.live();dismiss.hidden=guide.live()||!guideMessage;
  endVoice.hidden=!presence;bar.hidden=!presence&&!guideMessage;
  by('presenceStart').textContent=state.voiceWanted?'Encerrar microfone':'Conversar com microfone';
  by('presenceInfo').textContent=state.voiceWanted?'Microfone ativado ou aguardando permissão.':
   window.SpeechRecognition||window.webkitSpeechRecognition?'':'O navegador não reconhece voz. Você pode ver o avatar e escrever no chat.';
 }
 function present(which){
  if(!dialog.open)dialog.showModal();
  show(which);
 }
 guidanceText.onclick=()=>present('vision');
 dismiss.onclick=()=>{silence();guideMessage='';by('guideResult').textContent='';by('guideResult').hidden=true;refresh();};
 const guide=guideSession({
  share,status,request,thread:()=>location.search,level:()=>guidance,
  notify(event){
   const busy=event.state!=='idle',review=event.state==='preview';
   screenBar.classList.toggle('lia-guiding',busy);
   by('guideGoal').disabled=by('guideShare').disabled=by('guideFile').disabled=busy;
   by('guideState').textContent=event.message;
   const img=by('guidePreview');
   if(review)img.src=event.frame;else img.removeAttribute('src');
   img.hidden=by('guideConfirm').hidden=!review;
   if(review){by('guideRead').checked=by('guideAuto').checked=false;by('guideAuto').parentElement.hidden=event.print;}
   by('guideEnd').hidden=!busy;
   by('guideResult').textContent=event.answer||'';by('guideResult').hidden=!event.answer;
   guideMessage=event.state==='active'||(!busy&&!dialog.open)?(event.answer?event.answer+' · ':'')+event.message:'';
   if(!busy&&event.answer)guideMessage=event.answer+' · '+event.message;
   refresh();
   if(event.fresh)readGuide(event.answer);
   else if(!busy||event.state==='preparing')silence();
  }
 });
 function support(){
  by('guideShare').hidden=!share.supported()&&!share.active();
  by('guideShare').textContent=share.active()?'Ver prévia da tela':'Escolher tela';
  by('guideSupport').textContent=share.active()?'O guia usará a captura já ativa. Encerrar o guia mantém esse compartilhamento anterior.':
   share.supported()?'Escolha apenas a janela necessária. O guia encerra a captura que iniciar.':'Neste dispositivo, escolha um print e peça uma orientação por vez.';
 }
 const preview=async print=>{
  problem.textContent='';
  if(watch()){problem.textContent='Pare o acompanhamento de mudanças anterior antes de iniciar o guia.';return;}
  try{await guide.preview({goal:by('guideGoal').value,print});}
  catch(e){problem.textContent=e.message;}
  support();
 };
 by('guideShare').onclick=()=>void preview();
 by('guideFile').onclick=()=>{if(!by('guideGoal').value.trim()){problem.textContent='Diga o que você quer fazer.';return;}by('guidePrint').click();};
 by('guidePrint').onchange=event=>{
  const file=event.target.files[0];event.target.value='';
  if(file)void preview(()=>screenshotFrame(file));
 };
 by('guideAuthorize').onclick=()=>{
  if(!guide.busy()||guide.live())return;
  const auto=by('guideAuto').checked;
  void guide.authorize(auto);
  if(auto&&guide.live())dialog.close();
 };
 by('guideEnd').onclick=end.onclick=()=>{guide.stop();support();};
 const programming=setupProgramming({by,dialog,dom,blocked,uploadFiles,open(){
  show('programming');
  if(!dialog.open)dialog.showModal();
  by('modeTitle').focus();
 }});
 function leaving(){
  if(pane==='gestures'&&!stopGestures.backgroundActive())stopGestures();
  if(pane==='programming')programming.stop();
  if(pane==='local')resetLocal();
  if(pane==='vision'&&!guide.live()){
   guide.stop();
   if(!by('guideResult').textContent)guideMessage='';
   refresh();
  }
 }
 function show(key){
  leaving();pane=key;
  problem.textContent='';menu.hidden=!!key;back.hidden=!key;
  by('modeTitle').textContent=key?'LIA '+modes.find(m=>m[0]===key)[1]:'Modos da LIA';
  for(const section of dialog.querySelectorAll('[data-pane]'))section.hidden=section.dataset.pane!==key;
  if(key==='adaptive'){by('adaptChoice').value=guidance;adaptInfo();}
  if(key==='vision')support();
  if(key==='presence')refresh();
  find('.mode-body').scrollTop=0;
  if(dialog.open)by('modeTitle').focus();
 }
 for(const [key,name,description,path] of modes){
  const card=button('','mode-tile');card.dataset.mode=key;
  card.innerHTML='<i>'+icon(path)+'</i><div><strong>'+name+'</strong><span>'+description+'</span></div>';
  card.onclick=()=>show(key);menu.append(card);
 }
 back.onclick=()=>show('');find('[data-close]').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{if(!dialog.open){leaving();pane='';}});
 dialog.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
 function draft(text){
  if(dom.input.value.trim()){problem.textContent='Você já tem um rascunho no chat. Guarde ou envie antes de preparar outro.';return;}
  if(blocked()){problem.textContent='Retire os anexos atuais antes de preparar o pedido.';return;}
  dialog.close();dom.input.value=text;dom.input.dispatchEvent(new Event('input',{bubbles:true}));dom.input.focus();
 }
 function attempt(handler){
  return ()=>{problem.textContent='';try{handler();}catch(e){problem.textContent=e.message;}};
 }
 const game=()=>{
  const plan=gamePlan(by('gameName').value,by('gameFocus').value,by('gameRig').value,by('gameProblem').value);
  if(by('gameFocus').value==='fps'&&by('gameDelta').textContent){
   plan.goal+=' '+by('gameDelta').textContent;plan.prompt+=' '+by('gameDelta').textContent;
  }
  return plan;
 };
 const compare=()=>{by('gameDelta').textContent=compareFPS(by('gameBefore').value,by('gameAfter').value);};
 by('gameBefore').oninput=by('gameAfter').oninput=compare;
 for(const id of ['gameName','gameFocus','gameProblem','gameRig'])by(id).oninput=()=>{
  if(id==='gameName'){by('gameBefore').value=by('gameAfter').value='';compare();}
  by('gameBenchmark').hidden=by('gameFocus').value!=='fps';
  problem.textContent='';by('gameTip').hidden=!by('gameName').value.trim();
  if(!by('gameTip').hidden)by('gameTip').textContent=game().tip;
 };
 by('gameChat').onclick=attempt(()=>draft(game().prompt));
 by('gameGuide').onclick=attempt(()=>{
  if(guide.busy())throw Error('Encerre o guia atual antes de mudar o objetivo.');
  by('guideGoal').value=game().goal;show('vision');
 });
 let plan;
 const scene=by('studioDraft'),shot=by('studioShot');
 function saveShot(){if(plan)plan[plan.chosen]=scene.value.trim();}
 function currentShot(){plan.chosen=shot.value;scene.value=plan[plan.chosen];}
 shot.onchange=()=>{saveShot();currentShot();};
 for(const id of ['studioIdea','studioRatio','studioLook'])by(id).oninput=()=>{by('studioBoard').hidden=true;};
 by('buildShots').onclick=attempt(()=>{
  const {base,shots}=shotPlan(by('studioIdea').value,by('studioLook').value,by('studioRatio').value);
  plan={base,...shots};shot.value='base';currentShot();by('studioBoard').hidden=false;
  by('studioBoard').scrollIntoView({block:'nearest'});
 });
 function description(){if(!scene.value.trim())throw Error('Revise a descrição.');return scene.value.trim();}
 by('studioSave').onclick=attempt(()=>{
  description();saveShot();
  const text=['Direção visual',plan.base,'1. Abertura',plan[0],'2. Ação',plan[1],'3. Encerramento',plan[2]].join('\n\n');
  downloadLocal(new Blob([text],{type:'text/plain;charset=utf-8'}),'LIA-roteiro.txt');
 });
 by('studioPhoto').onclick=attempt(()=>draft('Crie uma foto. '+description()));
 by('studioVideo').onclick=attempt(()=>{
  const text=description(),form=by('liaCinema').querySelector('form');
  if(form.elements.scene.value.trim()&&form.elements.scene.value!==text&&!window.confirm('Substituir o rascunho atual do estúdio pela nova cena?'))return;
  form.elements.scene.value=text;form.elements.scene.dispatchEvent(new Event('input'));
  form.elements.aspect.value=/vertical|9:16/i.test(text)?'portrait':/horizontal|16:9/i.test(text)?'landscape':/quadrad[oa]|1:1/i.test(text)?'square':by('studioRatio').value;
  form.elements.camera.value='auto';
  dialog.close();document.querySelector('[data-open-cinema]').click();
 });
 function adaptInfo(){by('adaptNote').textContent=adaptCopy[by('adaptChoice').value];}
 by('adaptChoice').onchange=adaptInfo;
 function setLevel(){
  guidance=by('adaptChoice').value;
  for(const launch of openers)launch.dataset.adapt=guidance;
 }
 by('adaptApply').onclick=()=>{setLevel();dialog.close();dom.input.focus();};
 by('adaptAgain').onclick=()=>{setLevel();draft('Não entendi. Pode explicar de outro jeito?');};
 function showAvatar(){dialog.close();if(document.body.dataset.avatar!=='open')by('liaAvatarToggle').click();}
 function stopPresence(){
  if(!presence)return;
  presence=false;avatar.expressive=false;
  dom.pause.value=previousPause;dom.pause.dispatchEvent(new Event('input'));
  by('cloudVoiceToggle').checked=previousVoice;
  refresh();
 }
 by('presenceShow').onclick=showAvatar;
 by('presenceStart').onclick=()=>{
  if(state.voiceWanted){micOff();refresh();return;}
  if(!(window.SpeechRecognition||window.webkitSpeechRecognition)){refresh();return;}
  if(blocked()||state.busy){problem.textContent='Conclua o envio atual e retire os anexos antes de conversar.';return;}
  previousPause=dom.pause.value;previousVoice=by('cloudVoiceToggle').checked;
  dom.pause.value=by('presencePace').value;dom.pause.dispatchEvent(new Event('input'));
  presence=true;avatar.expressive=true;
  showAvatar();dom.mic.click();refresh();
 };
 endVoice.onclick=micOff;
 const stopIfHidden=()=>{if(document.hidden&&presence)micOff();};
 document.addEventListener('visibilitychange',stopIfHidden);
 function reset(){
  if(presence)micOff();
  stopGestures();guide.stop();dismiss.click();resetLocal();programming.reset();guidance='auto';
  if(dialog.open)dialog.close();
 }
 window.addEventListener('pagehide',reset);
 document.addEventListener('lia-conversation-cleared',reset);
 refresh();
 if(new URLSearchParams(location.search).get('modo')==='gestos')present('gestures');
 return {
  editCode:programming.edit,
  screen:next=>{guide.onStatus(next);if(!guide.busy())support();},micOff:stopPresence,
  turnTaking:()=>presence&&by('presenceTurns').checked,
  voiceCommand(text){
   if(!presence)return false;
   if(/^(?:lia[, ]+)?(?:parar conversa|encerrar conversa|desligar (?:o )?microfone)[.! ]*$/i.test(text.trim())||blocked()){
    micOff();return true;
   }
   return false;
  },
  options:()=>({guidance,presence}),
  mark(answer,message){
   const history=state.history.slice(0,-1).filter(x=>x.role==='user').map(x=>({user:x.content}));
   const mode=guidanceLevel(message,history,guidance);
   if(mode!=='off')answer.parentElement.dataset.guidance=mode==='step'?'Um passo por vez':'Exemplo prático';
  }
 };
}
