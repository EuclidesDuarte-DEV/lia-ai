import {readFileSync,writeFileSync} from 'node:fs';
const file='public/static/js/app.js',page='public/assistente.html';
let js=readFileSync(file,'utf8'),html=readFileSync(page,'utf8');
const replace=(a,b)=>{
 const after=js.replace(a,()=>b);
 if(js===after)throw Error('Missing V57 hook '+String(a).slice(0,60));
 js=after;
};
// A successful visitor response omits owner-only voice and avatar diagnostics.
replace('state.neuralReady = d.avatar.musetalk_ready;', `if (!d.brain) throw Error('Estado do motor indisponível');
    d.avatar ??= {musetalk_ready:false,musetalk_diagnostic:'Não informado',lip_sync:'Não informado'};
    d.tts ??= {kokoro_installed:false};
    state.neuralReady = d.avatar.musetalk_ready === true;`);
replace("dom.status.lastChild.textContent = ' Motor desconectado';", "dom.status.classList.remove('online'); dom.status.lastChild.textContent = ' Motor desconectado';");
const suffixes='xlsx|pptx|csv|json|html?|py|js|ts|css|java|cpp|sql|xml|yaml|yml|log|c|go|rs|php|jsx|tsx';
html=html.replaceAll('.pdf,.docx,.txt,.md,','.pdf,.docx,.txt,.md,.'+suffixes.replace('html?','html|htm').split('|').join(',.')+',')
 .replace('creative56','creative59').replace('premium-r2','premium-r2-v57').replace('<option value="csv">CSV (.csv)</option>','<option value="csv">CSV (.csv)</option>'+['pptx','txt','md','json','html','py','js','css','sql'].map(ext=>'<option value="'+ext+'">'+(ext==='pptx'?'PowerPoint':ext.toUpperCase())+' (.'+ext+')</option>').join(''));
replace('pdf|docx|txt|md|jpe?g|png|webp','pdf|docx|txt|md|jpe?g|png|webp|'+suffixes);
replace('let selectedImageId = null;','let selectedImageId = null;\nlet referencePhotos=[];');
replace('return [...selectedFileIds, ...(selectedImageId','return [...selectedFileIds,...referencePhotos, ...(selectedImageId');
replace('3 documentos e 1 foto por conversa','4 anexos, até 3 fotos ou 3 documentos');
replace('if (allSelectedIds().length >= 4)',"if(referencePhotos.length>=2&&selectedImageId&&/\\.(?:jpe?g|webp|png)$/i.test(file.name))throw Error('Envie até três fotos de cada vez.');\n  if (allSelectedIds().length >= 4)");
replace("file.type === 'image' && currentPhotoUrl","file.type === 'image'");
replace("thumb.src = currentPhotoUrl;","thumb.src = id===selectedImageId&&currentPhotoUrl?currentPhotoUrl:'/api/workspace/attachment/'+id+'/image';");
replace('fileRecords.delete(selectedImageId);','if(!referencePhotos.includes(selectedImageId))referencePhotos.push(selectedImageId);');
replace("selectedImageId = res.id;","referencePhotos=referencePhotos.filter(id=>id!==res.id);selectedImageId = res.id;");
replace('fileRecords.delete(id); refreshChips();',`referencePhotos=referencePhotos.filter(x=>x!==id);
        if(!selectedImageId&&referencePhotos.length){
         selectedImageId=referencePhotos.pop();currentPhotoUrl='/api/workspace/attachment/'+selectedImageId+'/image';
        }
        fileRecords.delete(id); refreshChips();`);
replace('const docsAtSend = [...selectedFileIds];','const extraPhotos=imageIdAtSend?[...referencePhotos]:[];\n  const docsAtSend = [...selectedFileIds];');
replace('if(!activePhoto&&requiresAttachedPhoto(typed))',"if(!activePhoto&&requiresAttachedPhoto(typed)&&!/(?:crie|gere|faça|cria|faz|create).*?(?:imagem|foto|image).*?(?:anim|v[ií]deo|transform)/is.test(typed))");
replace('detachSentImage(imageIdAtSend);','if(extraPhotos.length)referencePhotos=[];\n  detachSentImage(imageIdAtSend);');
replace(/    if \(\(imageIntent \|\| imageIdAtSend[^\n]*await tryChatTool[^\n]*/,`    if(!/^(?:oi|olá|ola|boa noite|bom dia|ok|obrigad[oa]|[0-9 .+*/()-]+)[.! ]*$/i.test(message)||imageIdAtSend||docsAtSend.length){
     if(await tryChatTool(toolMessage,docsAtSend,imageIdAtSend,fileNames,referencePermission,extraPhotos))return;
    }`);
replace('fileNames,referencePermission=false) {','fileNames,referencePermission=false,extraPhotos=[]) {\n  const routeTurn=state.activeTurn;');
replace('message,has_image:Boolean(imageIdAtSend)','protocol:57,extra_photos:extraPhotos.length,message,has_image:Boolean(imageIdAtSend)');
replace(/  \} catch \(_\) \{ if\(!referenceVideoRequest\(message[^\n]*\n  if\(referenceVideoRequest\(message[^\n]*\n  else if\(imageIdAtSend&&referenceEditRequest[^\n]*/,`  } catch (error) {
    if(!referenceVideoRequest(message,!!imageIdAtSend)&&!imageIdAtSend&&!docsAtSend.length&&!/\\b(?:pdf|word|xlsx|planilha|pptx|arquivo|documento|video|vídeo|foto|imagem|relatório|pesquise|slides)\\b/i.test(message))return false;
    if(imageIdAtSend&&!selectedImageId){
     selectedImageId=imageIdAtSend;currentPhotoUrl='/api/workspace/attachment/'+imageIdAtSend+'/image';
     fileRecords.set(imageIdAtSend,{id:imageIdAtSend,name:'Foto',type:'image'});referencePhotos=extraPhotos;refreshChips();
    }
    makeMessage('assistant','Não consegui verificar as ferramentas. Seu pedido continua no campo de envio. '+error.message);return true;
  }
  if(routeTurn!==state.activeTurn)return true;
  if(decision.action==='clarify'){
   if(imageIdAtSend&&!selectedImageId){
    selectedImageId=imageIdAtSend;referencePhotos=extraPhotos;
    currentPhotoUrl='/api/workspace/attachment/'+imageIdAtSend+'/image';
    if(!fileRecords.has(imageIdAtSend))fileRecords.set(imageIdAtSend,{id:imageIdAtSend,name:'Foto',type:'image'});
    refreshChips();
   }
   makeSentMessage(message,imageIdAtSend);makeMessage('assistant',decision.question);
   if(dom.input.value.trim()===message.trim()){
    dom.input.value=decision.draft||'';dom.input.dispatchEvent(new Event('input'));dom.input.focus();
   }
   return true;
  }
  if(decision.action==='workflow'){
   await runWorkflow(decision,message,docsAtSend,imageIdAtSend,fileNames,referencePermission,extraPhotos);return true;
  }
  if(extraPhotos.length)return false;`);
replace('makeSentMessage((typed || message)',"for(const [index,id] of extraPhotos.entries())makeSentMessage('Referência '+(index+1),id);\n  makeSentMessage((typed || message)");
replace('file_id:imageIdAtSend,\n          question:',"file_id:imageIdAtSend,reference_ids:extraPhotos,panel:await comparisonPanel([...extraPhotos,imageIdAtSend],controller.signal),\n          question:");
replace('wrap.append(a); holder.append(wrap); dom.chat.scrollTop','wrap.append(a); holder.append(wrap); if(kind==="image")reuseGenerated(node,url); dom.chat.scrollTop');
replace('async function editReferenceImage(sourceId,prompt){','async function editReferenceImage(sourceId,prompt,extra=[]){');
replace("form.set('reference_id',sourceId);form.set('prompt',prompt);","for(const id of extra)form.append('reference_ids',id);\n form.set('reference_id',sourceId);form.set('prompt',prompt);");
replace('updateMessage(answer, complete);publishTurn();','renderRichAnswer(answer,complete);publishTurn();document.dispatchEvent(new CustomEvent("lia-sign-reply",{detail:complete}));');
replace('updateMessage(answer, complete); // texto integral','renderRichAnswer(answer,complete); // texto integral');
replace("makeMessage('assistant',t.assistant);state.history.push", "const previous=makeMessage('assistant',t.assistant);renderRichAnswer(previous,t.assistant);if(d.generated_image&&t.assistant.startsWith('Imagem gerada com IA.')&&t.id===d.turns.filter(x=>x.assistant.startsWith('Imagem gerada com IA.')).at(-1)?.id)appendResult(previous,'/api/workspace/image/'+d.generated_image+'/file','image','LIA.jpg');if(d.outputs?.length&&t.assistant.startsWith('Documento gerado em ')&&t.id===d.turns.filter(x=>x.assistant.startsWith('Documento gerado em ')).at(-1)?.id)offerDownloads(previous,d.outputs);state.history.push");
// Apply after the media transformation. The earlier provider hook accidentally
// attached the selection to /assistant/route, leaving /chat on the default model.
js="import {setupReasoning,describeReply} from './lia-provider-choice.mjs?v=58';\nconst reasoningChoice=setupReasoning();\n"+js;
replace('async function sendMessage(input,inlineVideoGrant=null) {','async function sendMessage(input,inlineVideoGrant=null,chatOptions=reasoningChoice.take(false)) {');
replace('sendMessage(dom.input.value,readInlineVideoGrant())','sendMessage(dom.input.value,readInlineVideoGrant(),reasoningChoice.take(true))');
replace('const hasImage = Boolean(activePhoto);',`if(chatOptions.provider!=='lia'&&(activePhoto||selectedFileIds.length)){
   makeMessage('assistant','O motor externo recebe apenas texto. Seus anexos continuam selecionados. Envie de novo para usar a LIA.');
   return;
  }
  const hasImage = Boolean(activePhoto);`);
replace('  const context = state.history.slice(-8);','');
replace('JSON.stringify({ message, visual_reading:visualReading||undefined, history: context, file_ids: docsAtSend })',
 `JSON.stringify(chatOptions.provider==='lia'
  ? {...chatOptions,message,visual_reading:visualReading||undefined,file_ids:docsAtSend}
  : {...chatOptions,message})`);
replace("if (event.type === 'status') {", "if (event.type === 'status') {\n          describeReply(answer,event);");
replace("const answer = makeMessage('assistant', 'Conectando à IA na nuvem…');",
 "const answer = makeMessage('assistant',chatOptions.provider==='astra'?'Consultando GPT-6.3 Astra…':'Conectando à IA na nuvem…');");
replace("aspect:/(paisagem|panorama|horizontal|quadrad)/i.test(message)?'quadrado':'retrato'",'aspect:decision.aspect');
replace('createRequestedVideo(subjectPlan.prompt,result,imageIdAtSend,referencePermission)', 'createRequestedVideo(subjectPlan.prompt,result,imageIdAtSend,referencePermission,{aspect:decision.aspect})');
replace('let aspect=plan.aspect;', 'let aspect=overrides.aspect||plan.aspect;');
js+='\n'+readFileSync('tools/workflow-client.js','utf8');
// Keep a clarification in the current page only. The next message consumes it.
// The tool router, not the last text typed in the composer, owns visual context.
replace("let lastImageRequest='',lastVisualId=null;", "import {normalizeVisualRequest,finishVisualQuestion} from './lia-natural-media.mjs?v=61';\nlet pendingVisual=null,lastVisualId=null,hasGeneratedPhoto=false;");
replace("lastImageRequest=''; lastVisualId=null;", "pendingVisual=null; pendingCastInfo=null; lastVisualId=null; hasGeneratedPhoto=false;");
replace("const useMemory=!selectedFileIds.length&&usesPreviousPhoto(typed);",String.raw`const understood=normalizeVisualRequest(typed,{attached:!!sentSelection});
  const useMemory=!selectedFileIds.length&&usesPreviousPhoto(understood);`);
replace('const activePhoto=automaticVideoOptions(typed).textOnly?', 'const activePhoto=automaticVideoOptions(understood).textOnly?');
replace('if(!activePhoto&&requiresAttachedPhoto(typed)&&','if(!activePhoto&&requiresAttachedPhoto(typed)&&!hasGeneratedPhoto&&');
replace("if(!lastVisualId&&/^[a-f0-9]{32}$/.test(d.reference_id||''))lastVisualId=d.reference_id;", "hasGeneratedPhoto=Boolean(d.generated_image);if(!lastVisualId&&d.last_visual!=='image'&&/^[a-f0-9]{32}$/.test(d.reference_id||''))lastVisualId=d.reference_id;");
replace('function appendResult(node, url, kind, filename) {','function appendResult(node, url, kind, filename, restoring=false) {');
replace("appendResult(previous,'/api/workspace/image/'+d.generated_image+'/file','image','LIA.jpg')","appendResult(previous,'/api/workspace/image/'+d.generated_image+'/file','image','LIA.jpg',true)");
replace('if(kind==="image")reuseGenerated(node,url);', 'if(kind==="image"){hasGeneratedPhoto=true;if(!restoring&&!selectedImageId)lastVisualId=null;reuseGenerated(node,url);}');
replace(/const expandedImage = [\s\S]*?lastImageRequest='';/,String.raw`const toolMessage=(!hasImage&&!hasDocuments&&pendingVisual?.thread===location.search)
    ?finishVisualQuestion(pendingVisual,message):message;
    pendingVisual=null;
    dom.chat.querySelectorAll('.lia-scene-options').forEach(el=>el.remove());`);
replace("makeSentMessage(message,imageIdAtSend);makeMessage('assistant',decision.question);",String.raw`makeSentMessage(message,imageIdAtSend);
   const answer=makeMessage('assistant',decision.question);
   if(!imageIdAtSend&&!docsAtSend.length&&(decision.choice||decision.visualDraft||decision.personal)){
    pendingVisual={choice:decision.choice,draft:decision.draft,personal:decision.personal,thread:location.search};
    if(decision.choice){
     const row=document.createElement('div');row.className='lia-scene-options';
     for(const [kind,label] of [['foto','Foto'],['vídeo','Vídeo']]){
      const button=document.createElement('button');button.type='button';button.textContent=label;
      button.onclick=()=>{
       if(!pendingVisual||pendingVisual.thread!==location.search)return;
       if(dom.input.value.trim()&&dom.input.value.trim()!==message.trim()){
        answer.textContent='Seu rascunho está no campo de mensagem. Envie ou limpe o texto para escolher.';return;
       }
       dom.input.value=finishVisualQuestion(pendingVisual,kind);
       pendingVisual=null;row.remove();dom.input.dispatchEvent(new Event('input',{bubbles:true}));dom.input.focus();
      };
      row.append(button);
     }
     answer.parentElement.append(row);dom.chat.scrollTop=dom.chat.scrollHeight;
    }
   }`);
replace("   await runWorkflow(decision,message,docsAtSend,imageIdAtSend,fileNames,referencePermission,extraPhotos);return true;",String.raw`   const generated=decision.steps?.length===1&&decision.steps[0].generatedSource;
   if(generated&&!imageIdAtSend&&!docsAtSend.length&&/^[a-f0-9]{32}$/.test(generated)){
    // Load only the output resolved by the Worker. A generated image also
    // needs fresh permission before video can send it to a public provider.
    let photo;
    try{photo=await useGeneratedPhoto('/api/workspace/image/'+generated+'/file');}
    catch{makeMessage('assistant','Não consegui recuperar a imagem desta conversa. Use “Usar esta imagem” ou anexe o arquivo.');return true;}
    if(routeTurn!==state.activeTurn)return true;
    if(!/^[a-f0-9]{32}$/.test(photo.id||'')){makeMessage('assistant','A imagem anterior não está disponível. Anexe a foto novamente.');return true;}
    await runWorkflow(decision,message,[],photo.id,[],false,[]);return true;
   }
   await runWorkflow(decision,message,docsAtSend,imageIdAtSend,fileNames,referencePermission,extraPhotos);return true;`);
replace("const edit=step.kind==='edit';", "const edit=step.kind==='edit';if(step.fromDescription)note('Vou usar a descrição da cena anterior. A aparência pode variar.');");
replace('if(!referenceVideoRequest(message,!!imageIdAtSend)&&!imageIdAtSend', 'if(normalizeVisualRequest(message)===message&&!referenceVideoRequest(message,!!imageIdAtSend)&&!imageIdAtSend');

js+='\n'+readFileSync('tools/cast-ui.js','utf8');
replace('tryChatTool(toolMessage,docsAtSend,imageIdAtSend,fileNames,referencePermission,extraPhotos)', 'tryChatTool(toolMessage,docsAtSend,imageIdAtSend,fileNames,referencePermission,extraPhotos,!!sentSelection)');
replace('fileNames,referencePermission=false,extraPhotos=[]) {','fileNames,referencePermission=false,extraPhotos=[],explicitSelection=false) {');
replace("    const r = await fetchOk('/api/assistant/route',", "    if(!docsAtSend.length&&pendingCastInfo?.thread===location.search)decision=continueCast(pendingCastInfo.cast,message);pendingCastInfo=null;\n    if(!decision){const r = await fetchOk('/api/assistant/route',");
replace("    decision = await r.json();", "    decision = await r.json();}");
replace("  if(decision.action==='clarify'){",String.raw`  if(decision.action==='cast'||decision.action==='cast-info'){
   makeSentMessage(message);
   const reply=makeMessage('assistant',decision.answer||'Preparando o elenco…');
   if(decision.action==='cast-info')pendingCastInfo={thread:location.search,cast:decision.cast};
   if(dom.input.value.trim()===message.trim()){dom.input.value='';dom.input.dispatchEvent(new Event('input',{bubbles:true}));}
   if(decision.action==='cast')showCastPanel(reply,decision,explicitSelection?[...extraPhotos,imageIdAtSend].filter(Boolean):[]);
   else if(explicitSelection&&imageIdAtSend&&!selectedImageId){selectedImageId=imageIdAtSend;referencePhotos=extraPhotos;currentPhotoUrl='/api/workspace/attachment/'+imageIdAtSend+'/image';refreshChips();}
   return true;
  }
  if(decision.action==='clarify'){`);
replace("const answer=makeMessage('assistant',decision.question);","const answer=makeMessage('assistant',decision.question);if(decision.options)castChoices(answer,decision);");

writeFileSync(file,js);
writeFileSync(page,html);

import {appendFileSync} from 'node:fs';
appendFileSync(file,readFileSync('tools/libras-chat.js','utf8'));
