// V57 | The browser only executes the allowlisted operations below. Each
// completed step keeps its own result, including on quota or network errors.
function offerDownloads(node,files){
 for(const file of files||[]){
  if(!/^\/api\/workspace\/output\/[a-f0-9]{32}\.[a-z0-9]+$/.test(file.download_url))continue;
  appendResult(node,file.download_url,'document',file.filename);
 }
}
async function useGeneratedPhoto(url){
 if(!/^\/api\/workspace\/image\/[a-f0-9]{32}\/file$/.test(url))throw Error('Imagem indisponível nesta conversa.');
 const response=await fetchOk(url),blob=await response.blob(),form=new FormData();
 let photo=blob;
 if(blob.size>1200000)photo=await scaledJpeg(blob,1280);
 if(photo.size>1200000)throw Error('A imagem é grande demais para o próximo passo. A original continua disponível.');
 form.set('file',photo,photo.type==='image/png'?'referencia.png':'referencia.jpg');
 return (await (await fetchOk('/api/workspace/upload',{method:'POST',body:form})).json());
}
function reuseGenerated(node,url){
 const btn=document.createElement('button');
 btn.className='lia-reuse-photo';btn.type='button';btn.textContent='Usar esta imagem';
 btn.onclick=async()=>{
  if(pendingUploads||selectedImageId){toolText('composerUploadStatus','Envie ou remova a foto selecionada antes de trocar.');return;}
  btn.disabled=true;
  try{
   const f=await useGeneratedPhoto(url);
   if(selectedImageId)throw Error('Já há outra foto selecionada.');
   lastVisualId=selectedImageId=f.id;currentPhotoUrl=url;fileRecords.set(f.id,f);
   const pic=document.createElement('img');pic.src=url;pic.alt='Imagem reutilizada';
   $('photoPreview').replaceChildren(pic);refreshChips();dom.input.focus();
  }catch(e){toolText('composerUploadStatus',e.message)}finally{btn.disabled=false;}
 };
 node.parentElement.append(btn);
}
function showSources(node,sources){
 const wrap=document.createElement('div');wrap.className='chat-result lia-research-sources';
 for(const [i,x] of sources.entries()){
  try{
   const u=new URL(x.url);if(u.protocol!=='https:'||u.username||u.password)continue;
   const a=document.createElement('a');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';
   a.textContent='['+(i+1)+'] '+(x.title||u.hostname);wrap.append(a,document.createElement('br'));
  }catch{}
 }
 node.parentElement.append(wrap);
}
function exportGroups(formats){
 const groups=new Map();
 for(const f of formats){
  const type=['docx','pdf','txt','md'].includes(f)?'report':['xlsx','csv'].includes(f)?'table':f;
  if(!groups.has(type))groups.set(type,[]);
  groups.get(type).push(f);
 }
 return Array.from(groups.values());
}
async function runWorkflow(plan,message,docs,photo,names,consent,extra=[]){
 abortCurrent();
 const turn=state.activeTurn,thread=location.search,controller=new AbortController();
 state.controller=controller;
 const stale=()=>controller.signal.aborted||state.activeTurn!==turn||location.search!==thread;
 const post=async(path,data)=> (await fetchOk('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:controller.signal})).json();
 state.history.push({role:'user',content:message});
 makeSentMessage(message+(names.length?'\n📎 '+names.join(', '):''),photo);
 for(const ref of extra)makeSentMessage('Referência adicional',ref);
 dom.input.value='';syncInlineVideoNotice();avatar.setMode('thinking');
 selectedFileIds=selectedFileIds.filter(x=>!docs.includes(x));refreshChips();
 const output=[],note=txt=>{output.push(txt);return makeMessage('assistant',txt)};
 let sources=null,observation='',imageUrl='',imagePrompt='',missingAnalysis=false,unavailable=plan.searchSkipped;
 if(unavailable)note('A pesquisa foi separada dos dados privados. Vou seguir com as etapas disponíveis sem consultar os anexos na internet.');
 try{
  for(const step of plan.steps){
   if(stale())break;
   const node=makeMessage('assistant','');
   const update=t=>{if(!stale())smartText(node,t)};
   try{
    if(step.kind==='research'){
     unavailable=true;update('Pesquisando “'+step.query+'”…');
     const data=await post('assistant/research',{question:step.query});
     if(stale())break;
     sources=data.evidence_id;unavailable=!sources;
     update(data.answer+(data.disclaimer?'\n\n'+data.disclaimer:''));
     if(data.sources?.length)showSources(node,data.sources);
    }else if(step.kind==='analyze'){
     missingAnalysis=true;update('Lendo a referência visual…');
     const d=await post('workspace/vision',{file_id:photo,reference_ids:extra,panel:await comparisonPanel([...extra,photo],controller.signal),question:'Descreva apenas o que é visível e relevante para este pedido, sem prometer gerar arquivos. '+message.slice(0,2200)});
     if(typeof d.response!=='string'||!d.response.trim())throw Error('Não foi possível ler a foto.');
     observation=d.response;missingAnalysis=false;update(observation);
    }else if(step.kind==='image'||step.kind==='edit'){
     const edit=step.kind==='edit';
     update(edit?'Editando a foto…':'Preparando a composição…');
     imagePrompt=step.prompt;
     const data=edit?await (await editReferenceImage(photo,imagePrompt,extra)).json():
      await post('workspace/image',{prompt:imagePrompt,quality:'realista',aspect:step.aspect,reference_ids:step.reference?[photo,...extra]:[],research_references:referenceOption()});
     if(stale())break;
     const done=data.status==='done'?data:await waitForJob('image',data.job_id,node);
     imageUrl=done.image_url;
     if(!imageUrl)throw Error('A imagem não foi entregue.');
     update((edit?'Foto editada com IA.':'Imagem gerada com IA.')+(data.verification?.verdict==='match'?' Compatibilidade estimada pela análise visual.':' Fidelidade ainda não confirmada.'));
     appendResult(node,imageUrl,'image',done.filename||'LIA.jpg');showImageReferences(node,data.references);
    }else if(step.kind==='video'){
     let ref=photo;
     if(step.fromImage){
      if(!imageUrl)throw Error('O vídeo dependia da nova imagem, que não ficou pronta.');
      update('Preparando a imagem criada para o vídeo…');
      ref=(await useGeneratedPhoto(imageUrl)).id;
     }
     if(extra.length&&!step.fromImage)throw Error('Para animar várias fotos, primeiro peça uma composição única. Nenhuma foto foi enviada ao motor externo.');
     if(stale())break;
     if(step.continuation)note('Vou usar a descrição anterior para uma nova cena. A continuidade exata entre os quadros não é garantida.');
     const motion=step.fromImage?(imagePrompt+'\n'+step.prompt).slice(0,6000):step.prompt;
     await createRequestedVideo(motion,node,ref,!!(ref&&ref===photo&&consent&&motion===message),{aspect:step.aspect});
    }else if(step.kind==='document'){
     if(missingAnalysis)throw Error('Faltou a leitura da foto para montar o arquivo. Reenvie a imagem.');
     let first=true;
     const groups=exportGroups(step.formats);
     for(const [format,...also] of groups){
      if(stale())break;
      const out=first?node:makeMessage('assistant','');first=false;
      smartText(out,'Preparando '+[format,...also].join(' e ').toUpperCase()+'…');
      try{
       const data=await post('workspace/document',{request:message,format,also,previous:step.previous,reuseResearch:step.reuseResearch,justFormat:step.justFormat,sourceTurn:groups.length===1?step.sourceTurn:undefined,source_ids:docs,sources,unavailable,observation});
       if(stale())break;
       smartText(out,(unavailable?'Rascunho sem pesquisa verificada · ':'')+data.title+(data.exact_conversion?' · Sem reescrita por IA':''));
       offerDownloads(out,data.files||[data]);publishTurn();
      }catch(e){smartText(out,format.toUpperCase()+' não concluído. '+e.message);}
     }
    }
   }catch(e){if(!stale())update('Etapa não concluída. '+e.message);}
   if(node.textContent)output.push(node.textContent);
  }
 }finally{
  if(!stale()){
   state.controller=null;state.history.push({role:'assistant',content:output.join('\n').slice(0,2400)});
   avatar.setMode(state.phase);dom.chat.scrollTop=dom.chat.scrollHeight;
  }
 }
}

// Parse a narrow Markdown subset with DOM nodes. No raw HTML or executable URLs.
function renderRichAnswer(node,text){
 const fragment=document.createDocumentFragment(),pieces=[];
 function inline(parent,raw){
  for(const token of raw.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\(https:\/\/[^()\s]+\))/g)){
   const link=token.match(/^\[([^\]\n]+)\]\((https:\/\/[^()\s]+)\)$/);
   if(link){
    try{const u=new URL(link[2]);if(!u.username&&!u.password){const a=document.createElement('a');a.href=u.href;a.rel='noopener noreferrer';a.target='_blank';a.textContent=link[1];parent.append(a);continue;}}catch{}
   }
   const mark=token.startsWith('**')&&token.endsWith('**')?2:token.startsWith('`')&&token.endsWith('`')?1:0;
   if(!mark){parent.append(token);continue;}
   const el=document.createElement(mark===2?'strong':'code');el.textContent=token.slice(mark,-mark);parent.append(el);
  }
 }
 const lines=text.split('\n');
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(/^\s*```/.test(line)){
   const source=[];
   while(++i<lines.length&&!/^\s*```\s*$/.test(lines[i]))source.push(lines[i]);
   codeBlock(fragment,line.trim().slice(3),source.join('\n'),i<lines.length,pieces,data=>modes.editCode(data));
  }else if(line.includes('|')&&/^\s*\|?\s*:?-{3,}:?\s*\|[\s|:-]+$/.test(lines[i+1]||'')){
   const table=document.createElement('table'),wrap=document.createElement('span');wrap.className='lia-table';
   const row=(s,tag)=>{const tr=document.createElement('tr');for(const cell of s.trim().replace(/^\||\|$/g,'').split('|')){const el=document.createElement(tag);inline(el,cell.trim());tr.append(el);}table.append(tr);};
   row(line,'th');i++;
   while(lines[i+1]?.includes('|'))row(lines[++i],'td');
   wrap.append(table);fragment.append(wrap);
  }else if(/^#{1,6}\s+/.test(line)){
   const h=document.createElement('strong');inline(h,line.replace(/^#+\s+/,''));fragment.append(h);
  }else inline(fragment,line);
  if(i<lines.length-1)fragment.append('\n');
 }
 codeBundle(fragment,pieces);
 node.replaceChildren(fragment);
}

// Numbered panels keep upload order even on endpoints that attend to one
// image per message. Original references remain separate for editing.
async function comparisonPanel(ids,signal){
 if(ids.length<2)return undefined;
 if(ids.length>3||ids.some(id=>!/^[a-f0-9]{32}$/.test(id)))throw Error('Confira as fotos selecionadas.');
 const canvas=document.createElement('canvas'),w=ids.length===2?520:380,h=480;
 canvas.width=w*ids.length;canvas.height=h;
 const ctx=canvas.getContext('2d',{alpha:false});
 ctx.fillStyle='#191828';ctx.fillRect(0,0,canvas.width,h);
 ctx.font='bold 21px sans-serif';ctx.fillStyle='white';
 for(const [i,id] of ids.entries()){
  const r=await fetchOk('/api/workspace/attachment/'+id+'/image',{signal});
  const u=URL.createObjectURL(await r.blob());
  try{
   const img=new Image();img.src=u;await img.decode();
   const s=Math.min((w-8)/img.naturalWidth,(h-44)/img.naturalHeight);
   const width=img.naturalWidth*s,height=img.naturalHeight*s;
   ctx.fillText(String(i+1),i*w+14,26);
   ctx.drawImage(img,i*w+(w-width)/2,34+(h-34-height)/2,width,height);
  }finally{URL.revokeObjectURL(u)}
 }
 for(const q of [.82,.58,.39]){
  const panel=canvas.toDataURL('image/jpeg',q);
  if(panel.length<=380000)return panel;
 }
 throw Error('As fotos não couberam no painel de comparação. Envie imagens menores.');
}
