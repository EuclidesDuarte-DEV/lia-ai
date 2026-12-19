import {ASTRA_MODEL,effortLevels,validEffort} from './lia-reasoning.mjs?v=58';

export function createChoice(storage){
 const key='lia-effort-v1';
 let effort='auto',external=null;
 try{const saved=storage?.getItem(key);if(validEffort(saved))effort=saved;}catch{}
 return {
  current:()=>({effort,provider:external||'lia'}),
  select(level,provider='lia'){
   if(!validEffort(level)||!['lia','astra','openai'].includes(provider))return;
   effort=level;
   external=provider==='lia'?null:provider;
   try{storage?.setItem(key,effort);}catch{}
  },
  clearExternal(){external=null;},
  take(typed=false){
   // Voice, screen, floating windows and automated sends cannot spend a grant.
   if(!typed||!external)return {provider:'lia',effort};
   const provider=external;external=null;
   return {provider,effort,confirm_external:true};
  }
 };
}
const providerName=provider=>provider==='astra'?'Astra':provider==='openai'?'OpenAI':'LIA AI';
export function describeReply(node,event){
 const label=node?.parentElement?.querySelector('.speaker');
 if(!label||!event?.model)return;
 const engine=event.model===ASTRA_MODEL?'GPT-6.3 Astra':event.model.startsWith('@cf/')?'LIA AI':event.model;
 const level=validEffort(event.effort)?' · '+effortLevels[event.effort][0]:'';
 label.textContent=engine+level;
 label.title=event.model+level;
}

export function setupReasoning(doc=document,win=window){
 let storage;
 try{storage=win.sessionStorage;}catch{}
 const choice=createChoice(storage);
 const identity=doc.querySelector('.topbar .identity');
 if(!identity||typeof win.HTMLDialogElement==='undefined')return choice;
 const make=(tag,cls,text)=>{
  const el=doc.createElement(tag);el.className=cls;
  if(text)el.textContent=text;
  if(tag==='button')el.type='button';
  return el;
 };
 const trigger=make('button','lia-effort-trigger');
 trigger.id='lia-reasoning-button';trigger.setAttribute('aria-haspopup','dialog');
 const name=make('strong',''),level=make('span','lia-level-label');
 const arrow=make('span','lia-level-arrow');arrow.setAttribute('aria-hidden','true');
 trigger.append(name,level,arrow);identity.replaceChildren(trigger);
 const dialog=make('dialog','lia-reasoning-dialog');dialog.id='lia-reasoning';
 dialog.setAttribute('aria-labelledby','lia-reasoning-title');
 trigger.setAttribute('aria-controls',dialog.id);
 const top=make('div','lia-reasoning-top');
 const title=make('h2','','Modelo e raciocínio');title.id='lia-reasoning-title';
 const close=make('button','lia-level-close','×');close.setAttribute('aria-label','Fechar');
 top.append(title,close);
 const engineLabel=make('label','lia-level-caption','Motor de conversa');
 const engine=make('select','lia-engine');engine.id='lia-provider-choice';engineLabel.htmlFor=engine.id;
 function option(id,text){
  const item=make('option','',text);item.value=id;engine.append(item);return item;
 }
 option('lia','LIA AI');
 const astra=option('astra','GPT-6.3 Astra · desativado');astra.disabled=true;
 const legacy=option('openai','OpenAI');legacy.hidden=legacy.disabled=true;
 const notice=make('p','lia-level-note');
 notice.setAttribute('role','status');
 const consent=make('a','lia-pref-link','Gerenciar autorização');consent.href='/neural';consent.hidden=true;
 const levels=make('fieldset','lia-levels');
 levels.append(make('legend','lia-level-caption','Nível de raciocínio'));
 const radios=new Map();
 for(const [value,[heading,hint]] of Object.entries(effortLevels)){
  const row=make('label','lia-level-row'),radio=make('input','');
  radio.type='radio';radio.name='lia-effort';radio.value=value;radio.setAttribute('aria-label',heading);
  const text=make('span','lia-level-info');
  text.append(make('strong','',heading),make('small','',hint));
  row.append(radio,text);levels.append(row);radios.set(value,radio);
 }
 const apply=make('button','lia-reasoning-apply');
 dialog.append(top,engineLabel,engine,notice,consent,levels,apply);doc.body.append(dialog);
 let prefs={},revision=0;
 const draw=()=>{
  const current=choice.current();
  name.textContent=providerName(current.provider);
  level.textContent=effortLevels[current.effort][0];
  trigger.dataset.external=String(current.provider!=='lia');
  trigger.setAttribute('aria-label','Modelo e raciocínio, '+name.textContent+', '+level.textContent);
  trigger.title=current.provider==='lia'?'Escolher o motor e o nível de raciocínio':'API paga para a próxima pergunta digitada';
 };
 const details=()=>{
  const paid=engine.value!=='lia';
  levels.hidden=engine.value==='openai';
  consent.hidden=!prefs.openai_configured||prefs.openai===true;
  notice.textContent=paid?'API paga. Só a próxima pergunta digitada será enviada à OpenAI, sem histórico, memória ou anexos. Ferramentas continuam na LIA.':
   prefs.astra_configured&&prefs.openai?'A LIA usa perfis próprios. Astra usa os níveis da API paga.':
   prefs.astra_configured?'Autorize a OpenAI no painel Neural para selecionar o Astra.':
   'A LIA usa perfis próprios. O Astra exige uma API paga e está desativado nesta conta.';
  apply.textContent=paid?'Autorizar uma pergunta paga':'Aplicar na LIA';
 };
 function applyPreferences(p){
  prefs=p;
  const allowed=p.openai_configured===true&&p.openai===true;
  astra.disabled=!(allowed&&p.astra_configured===true);
  astra.textContent=astra.disabled?'GPT-6.3 Astra · desativado':'GPT-6.3 Astra · API paga';
  legacy.disabled=legacy.hidden=!allowed||p.astra_configured===true;
  if(engine.selectedOptions[0]?.disabled)engine.value='lia';
  details();
 }
 trigger.onclick=async()=>{
  const ticket=++revision,current=choice.current();
  radios.get(current.effort).checked=true;engine.value=current.provider;details();
  dialog.showModal();
  try{
   const r=await win.fetch('/api/neural/preferences',{cache:'no-store'});
   const p=r.ok?await r.json():{};
   if(ticket===revision&&dialog.open)applyPreferences(p);
  }catch{if(ticket===revision&&dialog.open)applyPreferences({});}
 };
 engine.onchange=details;
 close.onclick=()=>dialog.close();
 apply.onclick=()=>{
  if(!engine.selectedOptions[0]||engine.selectedOptions[0].disabled)return;
  choice.select(levels.querySelector('input:checked').value,engine.value);
  draw();dialog.close();
 };
 const clear=()=>{revision++;choice.clearExternal();applyPreferences({});engine.value='lia';draw();if(dialog.open)dialog.close();};
 doc.addEventListener('lia-conversation-cleared',clear);
 for(const event of ['pagehide','lia-account-ready','popstate'])win.addEventListener(event,clear);
 draw();
 return {
  current:choice.current,
  take(typed){const request=choice.take(typed);draw();return request;}
 };
}
