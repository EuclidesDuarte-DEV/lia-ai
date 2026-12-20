// Per-message assignment. No face matching, web fetching or historical selection.
let pendingCastInfo=null;
import {castDecision,continueCast} from './lia-cast.mjs?v=62';
function castElement(tag,cls='',text=''){
 const item=document.createElement(tag);item.className=cls;item.textContent=text;return item;
}
function castButton(label,fn,cls=''){
 const b=castElement('button',cls,label);b.type='button';b.onclick=fn;return b;
}
function castDraft(value,previous=''){
 if(dom.input.value.trim()&&dom.input.value.trim()!==previous.trim()){
  toolText('composerUploadStatus','Envie ou limpe o rascunho atual para trocar de pedido.');return false;
 }
 dom.input.value=value;dom.input.dispatchEvent(new Event('input',{bubbles:true}));dom.input.focus();return true;
}
function castChoices(node,decision){
 const options=castElement('div','lia-cast-actions');
 for(const item of decision.options||[])options.append(castButton(item.name,()=>{
  if(castDraft(item.draft,decision.draft))options.remove();
 }));
 node.parentElement.append(options);dom.chat.scrollTop=dom.chat.scrollHeight;
}
function showCastPanel(node,decision,selected=[],overrides={}){
 const {cast,prompt,original}=decision;
 const options=automaticVideoOptions(prompt,{hasReference:true});
 const aspect=overrides.aspect||options.aspect,duration=overrides.duration??options.seconds;
 if(duration>8.5){
  smartText(node,'Para conferir todas as referências, faça uma cena de até 8,5 segundos por vez.');castDraft(prompt);return;
 }
 const thread=location.search,controller=new AbortController();
 const panel=castElement('section','lia-cast'),rows=castElement('div','lia-cast-list');
 panel.setAttribute('aria-label','Elenco da cena');
 const title=castElement('div','lia-cast-title');
 title.append(castElement('strong','','Elenco da cena'),castElement('span','',duration.toLocaleString('pt-BR')+' s · '+({portrait:'9:16',landscape:'16:9',square:'1:1'}[aspect]||'16:9')));
 const hint=castElement('p','','Escolha uma imagem de referência para cada nome. Confira a ordem e use apenas imagens autorizadas.');
 const status=castElement('p','lia-cast-status');status.setAttribute('role','status');
 const actions=castElement('div','lia-cast-actions');
 const assets=cast.map((_,i)=>({id:selected[i]||'',file:null,preview:''}));
 let busy=false;
 const alive=()=>panel.isConnected&&thread===location.search&&!controller.signal.aborted;
 const release=()=>{for(const a of assets)if(a.preview)URL.revokeObjectURL(a.preview);};
 const close=()=>{controller.abort();release();panel.remove();};
 const scroll=()=>{requestAnimationFrame(()=>{
  if(!alive())return;
  panel.scrollIntoView({block:panel.offsetHeight>dom.chat.clientHeight?'start':'nearest',behavior:'instant'});
 });};
 const prepare=castButton(cast.length===1?'Conferir imagem':'Preparar prévia',()=>void compose(),'primary');
 const cancel=castButton('Cancelar',()=>{close();smartText(node,'Criação cancelada.');});
 function refresh(){
  rows.replaceChildren();
  cast.forEach(({name,context},i)=>{
   const a=assets[i],row=castElement('div','lia-cast-row');
   const slot=castElement('div','lia-cast-slot',String(i+1).padStart(2,'0'));
   if(a.preview||a.id){
    const img=castElement('img');img.alt='Referência de '+name;img.src=a.preview||'/api/workspace/attachment/'+a.id+'/image';slot.replaceChildren(img);
   }
   const label=castElement('div','lia-cast-name');
   label.append(castElement('strong','',name),castElement('small','',context));
   const file=castElement('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.hidden=true;
   file.setAttribute('aria-label','Arquivo de '+name);
   file.onchange=()=>{
    const next=file.files?.[0];if(!next||busy)return;
    if(!/^image\/(?:jpeg|png|webp)$/.test(next.type)||next.size>12*1024*1024){status.textContent='Use JPG, PNG ou WebP com até 12 MB.';return;}
    if(a.preview)URL.revokeObjectURL(a.preview);
    Object.assign(a,{file:next,id:'',preview:URL.createObjectURL(next)});
    status.textContent='';refresh();
   };
   const pick=castButton(a.file||a.id?'Trocar':'Anexar',()=>file.click());
   pick.setAttribute('aria-label',pick.textContent+' imagem de '+name);pick.disabled=busy;
   row.append(slot,label,file,pick);rows.append(row);
  });
  prepare.disabled=busy||assets.some(a=>!a.id&&!a.file);
  if(swap)swap.disabled=busy;
 }
 const swap=cast.length>1?castButton(cast.length===2?'Inverter fotos':'Girar ordem das fotos',()=>{assets.unshift(assets.pop());refresh();}):null;
 const originalButton=castButton('Criar com personagens originais',()=>{if(castDraft(original)){close();smartText(node,'Adaptei a ideia para personagens originais. Revise a descrição antes de enviar.');}},'lia-cast-original');
 function edit(){
  busy=false;refresh();actions.replaceChildren(prepare,cancel);
  hint.textContent='Associe uma imagem diferente a cada nome. Ao preparar a prévia, você confirma a ordem e a autorização de uso.';
  status.textContent='';
  panel.replaceChildren(title,hint,rows,...(swap?[swap]:[]),status,actions,originalButton);
  if(selected.length>cast.length)status.textContent='Só as imagens visíveis neste painel serão usadas.';
  scroll();
 }
 async function compose(){
  if(busy||!alive())return;
  busy=true;refresh();originalButton.disabled=true;
  status.textContent=cast.length===1?'Preparando sua referência…':'Preparando uma cena com as referências selecionadas…';
  const signal=controller.signal;
  try{
   const ids=[];
   for(const asset of assets){
    if(!alive())return;
    const source=asset.file||await(await fetchOk('/api/workspace/attachment/'+asset.id+'/image',{signal})).blob();
    const form=new FormData();let jpeg=await scaledJpeg(source,496);
    if(jpeg.size>250000)jpeg=await scaledJpeg(source,392);
    if(!alive())return;
    form.set('file',jpeg,'elenco.jpg');
    const res=await(await fetchOk('/api/workspace/upload',{method:'POST',body:form,signal})).json();
    if(!/^[a-f0-9]{32}$/.test(res.id||'')||res.type!=='image')throw Error('Falha ao preparar uma das imagens.');
    if(ids.includes(res.id))throw Error('Use uma imagem diferente para cada participante.');
    ids.push(res.id);
   }
   if(!alive())return;
   const request={prompt,reference_ids:ids,names:cast.map(a=>a.name),aspect,confirm_sources:true};
   const result=await(await fetchOk('/api/workspace/video/cast',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request),signal})).json();
   if(!alive())return;
   if(!/^[a-f0-9]{32}$/.test(result.id||'')||result.video_started!==false)throw Error('Prévia indisponível.');
   const image=castElement('img','lia-cast-frame');image.alt='Quadro inicial da cena';
   image.src='/api/workspace/attachment/'+result.id+'/image';
   await image.decode();
   if(!alive())return;
   hint.textContent='Confira se a cena mostra '+cast.map(a=>a.name).join(' e ')+'. A semelhança pode variar.';
   status.textContent='Ao autorizar, o quadro acima e a descrição vão para o Space público do Hugging Face e podem ficar acessíveis temporariamente. O vídeo será sintético.';
   const start=castButton('Autorizar e gerar vídeo',async()=>{
    if(!alive()||start.disabled)return;
    start.disabled=true;close();
    const resultNode=makeMessage('assistant','Iniciando o vídeo com as referências aprovadas…');
    try{await createRequestedVideo(prompt,resultNode,result.id,true,{...overrides,aspect,duration,castReviewed:true,originalFrame:true,contextConsent:false});}
    catch(e){smartText(resultNode,'Não consegui concluir o vídeo. '+e.message);}
   },'primary');
   actions.replaceChildren(start,castButton('Revisar fotos',()=>{originalButton.disabled=false;edit();}),cancel);
   panel.replaceChildren(title,hint,image,status,actions);scroll();
  }catch(e){
   if(!alive())return;
   busy=false;originalButton.disabled=false;refresh();status.textContent=e.message;scroll();
  }
 }
 smartText(node,'Confira quem vai aparecer no vídeo.');
 node.parentElement.append(panel);edit();
}
