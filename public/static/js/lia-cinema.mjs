import {normalizeVisualRequest} from './lia-natural-media.mjs?v=61';
import {requiresAttachedPhoto,cameraOnlyRequest} from './lia-video-project.mjs';

export const ideas=[
 {id:'floresta',title:'Na floresta',short:'Floresta',camera:'follow',text:'Uma raposa vermelha caminha da direita para a esquerda sobre um tronco coberto de musgo. A luz da manhã entra entre os pinheiros. Plano aberto de perfil, com a raposa inteira visível.'},
 {id:'oceano',title:'Mar aberto',short:'Oceano',camera:'fixed',text:'Uma onda verde-esmeralda cresce, quebra e espalha espuma branca sobre as rochas escuras. Vista aérea do mar ao amanhecer, com gotas iluminadas pelo sol.'},
 {id:'estrada',title:'Rota costeira',short:'Estrada',camera:'follow',text:'Um cupê amarelo clássico percorre uma curva na estrada à beira-mar ao pôr do sol. Vista traseira em três quartos, com o reflexo do céu deslizando pela lataria.'}
];
const cameraText={auto:'',fixed:'Câmera fixa.',follow:'A câmera acompanha o movimento suavemente.',push:'A câmera se aproxima lentamente durante a ação.'};
const namesCamera=text=>/\b(?:c[aâ]mera|zoom|dolly|travelling|tracking shot|plano fixo)\b/i.test(text);
export function studioRequest(data){
 const text=normalizeVisualRequest(data.scene,{scene:true});
 if(text.length<8||!/\p{L}/u.test(text))return {error:'Descreva o que aparece e o que acontece na cena.'};
 if(requiresAttachedPhoto(text)||cameraOnlyRequest(text))return {error:'Para animar uma foto, anexe a imagem e envie o pedido pelo chat.'};
 const duration=Number(data.duration);
 if(![2,3,4,5].includes(duration)||!['fast','quality','hd'].includes(data.quality)||!['portrait','landscape','square'].includes(data.aspect)||!Object.hasOwn(cameraText,data.camera))return {error:'Revise as opções da cena.'};
 const explicit=namesCamera(text);
 const prompt=[text,explicit?'':cameraText[data.camera]].filter(Boolean).join('\n');
 return {prompt,options:{quality:data.quality,duration,aspect:data.aspect,contextConsent:false,studioTextOnly:true}};
}
export function setupCinema(onCreate){
 const dialog=document.getElementById('liaCinema');
 const form=dialog.querySelector('form'),scene=form.elements.scene;
 const message=dialog.querySelector('[role="status"]'),poster=dialog.querySelector('[data-poster]');
 const cards=[...dialog.querySelectorAll('[data-idea]')];
 const launch=form.querySelector('[type="submit"]');
 let running=false;
 const update=()=>{
  dialog.querySelector('output').textContent=scene.value.length+' / '+scene.maxLength;
  message.textContent='';
  const explicit=namesCamera(scene.value);
  form.querySelector('[data-control="camera"]').disabled=explicit;
  dialog.querySelector('[data-camera-note]').hidden=!explicit;
  launch.disabled=running;
 };
 const choose=idea=>{
  poster.dataset.poster=idea.id;
  dialog.querySelector('[data-title]').textContent=idea.title;
  for(const card of cards)card.setAttribute('aria-pressed',String(card.dataset.idea===idea.id));
  scene.value=idea.text;
  form.elements.camera.value=idea.camera;
  update();
 };
 for(const card of cards)card.onclick=()=>choose(ideas.find(x=>x.id===card.dataset.idea));
 scene.oninput=()=>{for(const card of cards)card.setAttribute('aria-pressed','false');update();};
 function open(idea){
  if(dialog.open)return;
  if(document.body.dataset.sidebar==='open'&&matchMedia('(max-width:1024px), (max-width:1366px) and (pointer:coarse)').matches)document.getElementById('liaSidebarBackdrop').click();
  if(idea&&!scene.value)choose(idea);
  update();
  if(running)message.textContent='Já existe um vídeo em andamento. Acompanhe pelo chat.';
  dialog.showModal();
  dialog.scrollTop=0;
 }
 for(const button of document.querySelectorAll('[data-open-cinema]'))button.addEventListener('click',event=>{event.preventDefault();open();});
 dialog.querySelector('[data-dismiss]').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{
  if(/^#estudio(?:-|$)/.test(location.hash))history.replaceState(history.state,'',location.pathname+location.search);
 });
 form.onsubmit=async event=>{
  event.preventDefault();
  if(running)return;
  const request=studioRequest({camera:'auto',...Object.fromEntries(new FormData(form))});
  if(request.error){message.textContent=request.error;scene.focus();return;}
  running=true;launch.disabled=true;dialog.close();
  try{await onCreate(request.prompt,request.options);}
  finally{running=false;launch.disabled=false;message.textContent='';}
 };
 function fromLink(){
  const [,id]=location.hash.match(/^#estudio(?:-(floresta|oceano|estrada))?$/)||[];
  if(location.hash==='#estudio'||id)open(ideas.find(item=>item.id===id));
 }
 window.addEventListener('hashchange',fromLink);
 fromLink();
}
