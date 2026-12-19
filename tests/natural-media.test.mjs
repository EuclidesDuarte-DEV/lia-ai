import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planTools} from '../src/orchestrator.mjs';
import {route} from '../src/worker.mjs';
import {normalizeVisualRequest,finishVisualQuestion} from '../public/static/js/lia-natural-media.mjs';
import {studioRequest} from '../public/static/js/lia-cinema.mjs';
import {automaticVideoOptions} from '../public/static/js/lia-video-project.mjs';

const image='a'.repeat(32);
const recent={image,imageRequest:'Foto de um gato',lastVisual:'image'};
const previous={video:'Vídeo de 3 segundos de um veleiro vermelho no lago',lastVisual:'video',confirmedClip:'b'.repeat(32),visualTurn:0};
async function decide(message,{prior=null,attachment=false,history=[],model}={}){
 const e={account:{id:'test',guest:true},DB:{prepare:()=>({bind:()=>({first:async()=>({value:JSON.stringify(prior)}),all:async()=>({results:history})})})}};
 if(model)e.AI={run:model};
 return planTools(e,{message,has_image:attachment},route(message,attachment),()=>Boolean(model));
}
const kinds=plan=>plan.steps?.map(step=>step.kind).join(',')||plan.action;
test('V61 Portuguese abbreviations, transpositions, speech and literal text reach the right tool',async()=>{
 const rows=[
 ['me fas um vdo d um cachoro corendo no parque','video',/cachorro correndo/],
 ['vc pode fzr um vd d uma tartaruga nadando','video',/tartaruga nadando/],
 ['fassa uma imgaem de um barco azul','image',/barco azul/],
 ['faiz uma imagen de um trator','image',/imagem de um trator/],
 ['qro uma ft d 2 gatinhos sem pessoas','image',/foto de 2 gatinhos sem pessoas/],
 ['faz um videozinho de um passarinho voano','video',/passarinho voando/],
 ['desenha um castelo na areia','image',/castelo na areia/],
 ['uma ft d uma casa azul','image',/casa azul/],
 ['faz uma foto escrito "vídeo novo"','image',/"vídeo novo"/],
 ['faz uma ft escrito “FT e VD”','image',/“FT e VD”/],
 ['quero uma imagem de uma tartaruga estilo animação','image',/tartaruga/],
 ['dá pra fazer uma fotinha da lua','image',/foto da lua/],
 ['n quero ft e sim um vd de um cachorro','video',/cachorro/]
 ];
 for(const [request,kind,part] of rows){
  const plan=await decide(request);
  assert.equal(kinds(plan),kind,request);
  assert.match(plan.steps?.[0].prompt||request,part,request);
 }
});
test('V61 no generation on questions, negative statements, summaries, measurements or technical references',async()=>{
 for(const message of ['cm eu crio um vd d um cachorro?', 'n qro vd so roteiro','qual vídeo devo criar?','faz uma legenda pra minha ft','quanto dá 6 ft em cm?','me conta da vida de um cachorro','quero comprar um carro','eu fiz uma foto do meu gato','Como faço uma foto em casa?', 'eu não quero que faça uma ft', 'minha foto ficou estranha','o que é um vídeo?', 'como converter arquivo IMG em ISO?', 'me explica como criar um vd']){
  assert.equal(kinds(await decide(message)),'chat',message);
 }
 for(const message of ['vc faz vd?','vc consegue fzr ft?'])assert.equal(kinds(await decide(message)),'capabilities',message);
 for(const text of ['Maria fez uma viagem a Recife','foto com a placa VD','faz uma foto do gato chamado VD','6 ft e 10 cm','uma foto escrito "corendo até a lua"','foto de @cachoro','foto de https://exemplo.org/ft'])assert.equal(normalizeVisualRequest(text),text);
});
test('V61 an incomplete idea asks once, without running tools, and a short reply completes it',async()=>{
 for(const message of ['qro uma ft bem realista pfv','me faz 1 vd pfv','cria um vd de 5s','quero uma foto sem texto','preciso de um vd realista','n quero foto, faz um vd de 3 segundos']){
  const start=await decide(message);
  assert.equal(start.action,'clarify',message);assert.ok(start.visualDraft);
  assert.equal(finishVisualQuestion(start,'gato'),start.draft+'gato');
  assert.equal(finishVisualQuestion(start,'cachoro'),start.draft+'cachorro');
  const reply=finishVisualQuestion(start,'um cachoro corendo no parque');
  assert.match(reply,/um cachorro correndo/);
  assert.equal(kinds(await decide(reply)),/foto/.test(start.draft)?'image':'video',message);
  for(const other of ['obrigado','um carro quebrou', 'como usar a câmera?', 'cancela', 'oi', 'novo assunto','um gato sumiu','Quero estudar física'])assert.equal(finishVisualQuestion(start,other),other);
 }
 for(const message of ['um gato andando de moto','gatinho no sofá','um gatinho fofo','um passarinho voano','me faz um lobo pulando','uma bola vermelha caindo','crie uma ft ou um vd de um carro','um vídeo de um gato ou uma imagem']){
  const start=await decide(message);
  assert.equal(start.action,'clarify',message);assert.ok(start.choice);
  for(const [type,kind] of [['vd','video'],['ft','image']])assert.equal(kinds(await decide(finishVisualQuestion(start,type))),kind,message);
 }
});
test('V61 subject, quantity, language and constraints survive a shared image and video brief',async()=>{
 for(const [message,expected] of [['faz uma ft e um vd de 2 gatos pretos sem gente','image,video'],['faz um vd e uma ft de 2 gatos pretos sem gente','video,image']]){
  const plan=await decide(message);assert.equal(kinds(plan),expected);
  assert.ok(plan.steps.every(step=>step.prompt.includes('2 gatos pretos sem gente')));
 }
 const plan=await decide('faz uma ft de um gato e um vd dele correndo');
 assert.equal(plan.steps.at(-1).fromImage,true);
});
test('V61 explicitly selected photo wins, edits are distinct from motion and do not invent a subject',async()=>{
 for(const [message,kind] of [['faz essa ft vira vd','video'],['da vida pra essa ft','video'],['faz ele se mecher','video'],['faz ela piscar','video'],['agr ela sorrino','edit'],['troca o fundo pra azul','edit'],['melhora pra mim','edit'],['oq tem nessa ft','chat']]){
  const plan=await decide(message,{prior:recent,attachment:true});
  assert.equal(kinds(plan),kind,message);
  assert.ok(!plan.steps?.[0].generatedSource);
 }
 for(const message of ['faz essa ft virar vd','faz um vídeo assim','faz ela se mexer','faz ele correndo','agr ele corendo','edita minha ft','quero uma foto da minha mãe'])assert.equal(kinds(await decide(message)),'clarify',message);
 const p=await decide('faz uma ft do meu cachorro');
 assert.equal(kinds(await decide(finishVisualQuestion(p,'só pelo texto'))),'image');
});
test('V61 generated outputs are scoped to recent results, never guessed from general text',async()=>{
 for(const [message,kind] of [['agr ele corendo','edit'],['faz a msm ft de dia','edit'],['mais realista','edit'],['agora em vd','video'],['transforma em vídeo','video'],['faz ela se mexer','video']]){
  const plan=await decide(message,{prior:recent});assert.equal(kinds(plan),kind,message);
  assert.equal(plan.steps[0].generatedSource,image);
 }
 for(const message of ['agora uma nova foto de uma flor','qual é a cor?','um vídeo de outros gatos','edita minha foto','anime a foto anexada','sem usar a foto faça um vídeo de barcos']){
  assert.ok(!(await decide(message,{prior:recent})).steps?.[0].generatedSource,message);
 }
 for(const message of ['agora com 5 segundos','e agr na vertical','faz ele pulando','agora uma foto dele']){
  const plan=await decide(message,{prior:previous});
  assert.match(plan.steps[0].prompt,/veleiro vermelho/);assert.doesNotMatch(plan.steps[0].prompt,/3 segundos/);
  assert.equal(kinds(plan),message.includes('foto')?'image':'video');
  if(message.includes('5 segundos'))assert.equal(automaticVideoOptions(plan.steps[0].prompt).seconds,5);
 }
 const secret={user:'tenho reunião com o cliente',assistant:'barco vermelho',id:9};
 const follow=await decide('agora ele correndo',{prior:recent,history:[secret]});assert.equal(follow.action,'clarify');
 assert.doesNotMatch(JSON.stringify(await decide('agora de noite',{prior:previous,history:[secret]})),/veleiro|cliente/);
 assert.equal((await decide('agora com 5 segundos',{prior:{...previous,video:'enviei um arquivo pessoal'}})).action,'clarify');
});
test('V61 model-only intent is just a clarification, with strict evidence from the current message',async()=>{
 const text='crie uma doninha de cachecol listrado';
 const model=async()=>({response:JSON.stringify({steps:[{kind:'scene',span:text}]})});
 const plan=await decide(text,{model});
 assert.equal(plan.action,'clarify');assert.equal(plan.choice,'uma doninha de cachecol listrado');
 assert.equal((await decide('crie uma receita de pão',{model})).action,'chat');
 assert.equal((await decide('qual o significado dessa palavra?',{model})).action,'chat');
});
test('V61 Studio uses the same spelling repairs without changing its camera settings',()=>{
 const plan=studioRequest({scene:'um cachoro corendo na areia',camera:'fixed',quality:'quality',duration:4,aspect:'portrait'});
 assert.match(plan.prompt,/cachorro correndo na areia/);
 assert.match(plan.prompt,/Câmera fixa/);
 assert.equal(plan.options.aspect,'portrait');assert.equal(plan.options.contextConsent,false);
});
test('V61 distinguishes framing from a body position',async()=>{
 const first=plan=>plan.steps?.[0]||plan;
 assert.equal(first(await decide('faz um vd em pé de uma flor')).aspect,'portrait');
 assert.equal(first(await decide('faz uma ft de um cachorro pro story')).aspect,'portrait');
 assert.equal(first(await decide('faz um vd deitado de um barco')).aspect,'landscape');
 assert.equal(first(await decide('faz um vd de um rapaz em pé na rua')).aspect,undefined);
 assert.equal((await decide('qro uma ft pra story')).action,'clarify');
});

test('V61.1 gives uncomplicated motion a subject-first shot without changing deliberate choices',async()=>{
 const {visualPrompt}=await import('../src/media-quality.mjs');
 const question=await decide('me fas 1 vd de 5s');
 const text=finishVisualQuestion(question,'um cachoro corendo no parque');
 const answer=await decide(text);
 assert.equal(kinds(answer),'video');
 const shot=visualPrompt(answer.steps?.[0]?.prompt||text,'video','A person standing in a city');
 assert.match(shot,/^One dog runs forward in a park/);
 assert.match(shot,/push-off/);
 assert.doesNotMatch(shot,/person|city/);
 assert.ok(shot.length<550);
 for(const [sentence,match] of [['um cavalo correndo na praia',/hooves in frame/],['uma arara voando no céu',/macaw flies forward in the sky/],['um golfinho nadando no mar',/dolphin swims forward in the sea/]]){
  assert.match(visualPrompt(sentence,'video'),match);
 }
 for(const s of ['dois cães correndo','um cachorro correndo na praia sem pessoas','um gato andando no parque em aquarela','um gato voando','um cachorro correndo. Câmera fixa.','um cachorro correndo ao lado de um gato']){
  assert.ok(visualPrompt(s,'video').startsWith(s),s);
 }
 assert.ok(visualPrompt('um gato andando','image').startsWith('um gato andando'));
 const result=await decide('agora com 5 segundos',{prior:{...previous,confirmedClip:undefined}});
 assert.doesNotMatch(JSON.stringify(result),/veleiro/);
});
