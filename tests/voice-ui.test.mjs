import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('assistant starts with voice enabled and never waits for audio to show text',()=>{const html=readFileSync(new URL('../public/assistente.html',import.meta.url),'utf8');const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');assert.match(html,/id="cloudVoiceToggle" checked/);assert.ok(js.includes("voiceJob(phrase)"));assert.ok(js.includes("updateMessage(answer, result)"));assert.ok(js.includes("await speakLocal"));});


test('floating LIA requests native window before audio and leaves original avatar intact',()=>{
 const html=readFileSync(new URL('../public/assistente.html',import.meta.url),'utf8');
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 const pip=readFileSync(new URL('../public/static/js/lia-floating.mjs',import.meta.url),'utf8');
 assert.match(html,/id="liaFloatingButton"/);assert.match(html,/app.js\?v=interface28/);
 assert.match(js,/void unlockAudio\(\); toggleMicrophone\(\)/);assert.doesNotMatch(js,/floatingLia\?\.autoOpen/);
 assert.match(js,/dom\.composer\.addEventListener\('submit', e => \{ e\.preventDefault\(\);/);assert.match(pip,/setActionHandler\('enterpictureinpicture'/);
 assert.match(js,/onClose:\(\)=>\{disableMicrophone\(\);abortCurrent\(\);\}/);
 assert.match(pip,/api\.requestWindow\(/);assert.match(pip,/win\.addEventListener\('pagehide'/);
 assert.match(pip,/root\.append\(head,stage,state/);assert.doesNotMatch(pip,/portrait\.before|root\.append\(head,portrait/);
 assert.match(pip,/close\.onclick=\(\)=>\{finish\(true\);win\.close\(\);\}/);
 assert.doesNotMatch(pip,/getUserMedia|window\.open/);assert.match(pip,/details\.reason==='contentoccluded'/);assert.match(pip,/visibilitychange/);
});
test('floating native window lifecycle preserves original portrait and closes once',async()=>{
 const {setupFloatingLia}=await import('../public/static/js/lia-floating.mjs');
 const prior={};for(const k of ['window','location','MutationObserver'])prior[k]=globalThis[k];
 const mk=tag=>({tag,textContent:'',children:[],attrs:{},append(...nodes){this.children.push(...nodes)},setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]},dataset:{},addEventListener(k,v){this[k]=v}});
 let closeCount=0,requests=0,sent='';const doc={title:'',documentElement:{},head:mk('head'),body:mk('body'),createElement:mk};
 const pip={document:doc,closed:false,addEventListener(k,v){this[k]=v},close(){this.closed=true;this.pagehide?.()}};
 globalThis.window={document:{visibilityState:'visible'},documentPictureInPicture:{requestWindow(){requests++;return Promise.resolve(pip)}},addEventListener(){}};
 globalThis.location={origin:'https://lia-ai.example.test'};globalThis.MutationObserver=class{observe(){}disconnect(){}};
 try{
  const button=mk('button'),notice=mk('p'),portrait={querySelector(){return {src:'https://lia-ai.example.test/face.jpg'}}};
  const f=setupFloatingLia({button,notice,portrait,micLabel:mk('span'),stopButton:mk('button'),readout:mk('p'),stateLabel:mk('p'),onMic(){},onStop(){},onClose(){closeCount++},onSend(t){sent=t;return true}});
  assert.equal(await f.onTabSwitch(),false);assert.equal(await f.onTabSwitch({reason:'other'}),false);assert.equal(requests,0);
  const opened=f.onTabSwitch({reason:'contentoccluded'});globalThis.window.document.visibilityState='hidden';assert.equal(requests,1);assert.equal(await opened,true);assert.equal(f.isOpen(),true);assert.equal(await f.open(),true);assert.equal(requests,1);
  const root=doc.body.children[0];assert.equal(root.children[1].children[0].src,'https://lia-ai.example.test/face.jpg');assert.equal(button.attrs['aria-pressed'],'true');
  const form=root.children.at(-1);form.children[0].value='Olá';form.onsubmit({preventDefault(){}});assert.equal(sent,'Olá');
  root.children[0].children[1].onclick();assert.equal(closeCount,1);assert.equal(f.isOpen(),false);assert.equal(button.attrs['aria-pressed'],'false');assert.equal(await f.onTabSwitch(),false);assert.equal(requests,1);
 }finally{for(const k of Object.keys(prior)){if(prior[k]===undefined)delete globalThis[k];else globalThis[k]=prior[k]}}
});
test('unsupported browser leaves the existing conversation untouched',async()=>{
 const {setupFloatingLia}=await import('../public/static/js/lia-floating.mjs');
 const original=globalThis.window;globalThis.window={};
 try{const button={disabled:false},notice={};assert.equal(setupFloatingLia({button,notice,portrait:{}}),null);assert.equal(button.disabled,true);assert.match(notice.textContent,/Chrome ou Edge/);}
 finally{if(original===undefined)delete globalThis.window;else globalThis.window=original;}
});

test('video requests use actual video endpoint rather than automatic still-image fallback',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(js,/await createRequestedVideo\(subjectPlan\.prompt,result,imageIdAtSend,referencePermission,\{aspect:decision\.aspect\}\)/);
 assert.match(js,/fetch\('\/api\/workspace\/video\/free'/);
 assert.match(js,/if\(!status\.generative\)/);
 assert.match(js,/confirm_external:!useOwned/);assert.match(js,/a\.download='LIA_video.mp4'/);assert.doesNotMatch(js,/Experimentar Wan 2\.2/);
 assert.match(js,/data\.kind!=='generative_video'/);
 assert.doesNotMatch(js,/await createLocalClip\(message,result\)/);
});

test('video UI derives options directly from the prompt, without the old generation form',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(js,/automaticVideoOptions\(prompt,\{hasReference:Boolean\(attachedReference\)\}\)/);assert.match(js,/duration_seconds:scenes\[index\],quality:activeQuality,aspect/);assert.match(js,/loadedmetadata/);
 assert.doesNotMatch(js,/yes\.textContent='Gerar vídeo gratuito'/);assert.doesNotMatch(js,/field\.max=String\(MAX_PROJECT_SECONDS\)/);
});

test('native PiP callback respects settings, resets a dismissed session and preserves voice on tab return',async()=>{
 const {setupFloatingLia}=await import('../public/static/js/lia-floating.mjs');
 const old={window:globalThis.window,location:globalThis.location,MutationObserver:globalThis.MutationObserver};
 const mk=tag=>({tag,textContent:'',children:[],attrs:{},append(...nodes){this.children.push(...nodes)},setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]},dataset:{},addEventListener(k,v){this[k]=v}});
 const setting=mk('input');setting.checked=true;let requests=0,stopped=0;const store=new Map([['lia-floating-dismissed-v25','1']]);
 const host={visibilityState:'hidden',getElementById:()=>setting,addEventListener(k,v){this[k]=v}};
 globalThis.window={document:host,sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},documentPictureInPicture:{requestWindow(){requests++;const doc={documentElement:{},head:mk('head'),body:mk('body'),createElement:mk};return Promise.resolve({document:doc,closed:false,addEventListener(k,v){this[k]=v},close(){this.closed=true;this.pagehide?.()}})}},addEventListener(){}};
 globalThis.location={origin:'https://lia-ai.example.test'};globalThis.MutationObserver=class{observe(){}disconnect(){}};
 try{
 const f=setupFloatingLia({button:mk('button'),notice:mk('p'),portrait:{querySelector:()=>({src:'https://lia-ai.example.test/face.jpg'})},autoEnabled:()=>setting.checked,micLabel:mk('span'),stopButton:mk('button'),readout:mk('p'),stateLabel:mk('p'),onMic(){},onStop(){},onClose(){stopped++},onSend(){}});
 assert.equal(await f.onTabSwitch({reason:'contentoccluded'}),false);assert.equal(requests,0);
 setting.checked=false;setting.change();assert.equal(await f.onTabSwitch({reason:'contentoccluded'}),false);
 setting.checked=true;setting.change();assert.equal(await f.onTabSwitch({reason:'contentoccluded'}),true);assert.equal(requests,1);
 host.visibilityState='visible';host.visibilitychange();assert.equal(f.isOpen(),false);assert.equal(stopped,0);
 assert.equal(await f.onTabSwitch(),false);assert.equal(requests,1);
 host.visibilityState='hidden';assert.equal(await f.onTabSwitch({reason:'contentoccluded'}),true);assert.equal(requests,2);
 }finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
});

test('reference video asks authorization only when needed and labels synthetic media',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8'),h=readFileSync(new URL('../public/assistente.html',import.meta.url),'utf8');
 assert.match(js,/referenceId&&!referencePermission/);assert.match(js,/Space público do Hugging Face/);assert.match(js,/confirm_reference:true/);assert.match(js,/conteúdo sintético/);
 assert.match(h,/id="liaVideoPhotoConsent" type="checkbox"/);assert.doesNotMatch(h,/id="liaVideoPhotoConsent"[^>]*checked/);
});

test('attached image is routed to video before OCR; multi-scene preserves clips and explicit consent',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(js,/referenceVideoRequest\(message,!!imageIdAtSend\)/);assert.doesNotMatch(js,/imageIdAtSend && \(action === 'image' \|\| action === 'video'/);
 assert.match(js,/referenceId&&!referencePermission/);assert.match(js,/referenceId=plan\.textOnly\?null:attachedReference/);assert.match(js,/joinVideoClips\(completed/);assert.match(js,/lastFrame\(url,signal\)/);assert.match(js,/completed\.push\(url\)/);
});

test('video 31 keeps full media framing, automatic recomposition and motion QA',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(js,/cameraOnlyRequest\(prompt\)/);assert.match(js,/Criar só pelo texto/);
 assert.match(js,/reference_reason==='limited'/);assert.match(js,/referenceId&&data.reference_used!==true/);assert.match(js,/await inspectVideoMotion\(url\)/);assert.match(js,/objectFit='contain'/);
 assert.match(js,/identidade e execução da ação não foram verificados/);
});

test('sent image is detached locally without deleting the server file before generation',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 const start=js.indexOf('function detachSentImage(id)'),end=js.indexOf('function allSelectedIds()',start);
 assert.ok(start>=0&&end>start);const block=js.slice(start,end);
 assert.match(block,/selectedImageId=null/);assert.match(block,/URL\.revokeObjectURL/);assert.match(block,/refreshChips\(\)/);assert.doesNotMatch(block,/DELETE|fetch/);
 assert.match(js,/detachSentImage\(imageIdAtSend\)/);assert.match(js,/createRequestedVideo\(subjectPlan\.prompt,result,imageIdAtSend,referencePermission,\{aspect:decision\.aspect\}\)/);
});

test('video 32 retries only a confirmed failure, shows reduced settings and offers manual recovery',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(js,/A primeira tentativa falhou/);assert.match(js,/data\.retried===true/);
 assert.match(js,/Configuração adaptada por falha da GPU/);assert.match(js,/Tentar em modo estável/);assert.match(js,/Tentar sem a foto/);
 assert.match(js,/lastFailureCode.includes\('QUOTA'\)/);
});

test('video 33 displays sent image inside user message and refuses silent reference loss',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(js,/function makeSentMessage\(text,imageId\)/);assert.match(js,/content\.parentElement\.append\(photo\)/);
 assert.match(js,/photo\.src='\/api\/workspace\/attachment\/'\+imageId\+'\/image'/);assert.match(js,/makeSentMessage\(message \+/);
 assert.doesNotMatch(js,/reference_reason==='recomposed'/);assert.match(js,/Prévia adaptada/);
});

test('video 34 prepares reference scene before generation and preserves consent',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(js,/function prepareVideoFrame/);assert.match(js,/scaledJpeg\(await response.blob\(\),510\)/);assert.match(js,/maxSide\/Math.max/);assert.match(js,/fetch\('\/api\/workspace\/video\/prepare'/);assert.match(js,/form.set\('confirm_reference','true'\)/);assert.match(js,/preparedFrame\?'prepared':'auto'/);assert.match(js,/Quadro inicial preparado por IA/);
});

test('video 35 blocks failed attachments and permits private chat photo reuse',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(js,/failedAttachmentFiles=all\.slice\(cursor\)/);assert.match(js,/if\(failedAttachmentFiles\.length\)/);
 assert.match(js,/!activePhoto&&requiresAttachedPhoto\(typed\)/);assert.match(js,/Reenviar anexo/);assert.match(js,/Descartar anexo/);
 assert.match(js,/Reutilizar foto/);assert.match(js,/selectedImageId=imageId/);
});

test('voice45 uses an installed Portuguese voice immediately during cold neural preparation',async()=>{
 const saved={Worker:globalThis.Worker,speechSynthesis:globalThis.speechSynthesis};let instance;
 try{
  globalThis.Worker=class{constructor(){instance=this;}postMessage(){}terminate(){}};
  globalThis.speechSynthesis={getVoices:()=>[{localService:true,lang:'pt-BR'}]};
  const voice=await import('../public/static/js/lia-browser-voice.mjs?test=voice45');
  const result=await voice.voiceJob('Olá! Tudo bem?');
  assert.equal(result.fallback,true);assert.equal(result.phrase,'Olá! Tudo bem?');assert.match(result.detail,/aquecendo/);
  assert.equal(voice.isPrepared(),false);assert.ok(instance);
  instance.onerror();await Promise.resolve();
 }finally{for(const [k,v] of Object.entries(saved)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
});
test('voice45 browser uses new voice assets and warms before the first message',()=>{
 const html=readFileSync(new URL('../public/assistente.html',import.meta.url),'utf8'),js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(html,/app\.js\?v=interface28-video48-voice45/);assert.match(js,/lia-browser-voice\.mjs\?v=voice45/);assert.match(js,/warmVoice45/);assert.match(js,/addEventListener\('load',warmVoice45/);
});

test('photo video consent is disclosed inline before send, scoped to the exact photo and prompt',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8'),html=readFileSync(new URL('../public/assistente.html',import.meta.url),'utf8');
 assert.match(html,/ref1-consent2/);
 assert.match(js,/Ao enviar este pedido, você autoriza enviar a foto ao Space público do Hugging Face/);
 assert.match(js,/sendMessage\(dom\.input\.value,readInlineVideoGrant\(\),reasoningChoice\.take\(true\)\)/);
 assert.match(js,/inlineVideoGrant.id===imageIdAtSend&&inlineVideoGrant.prompt===typed/);
 assert.match(js,/notice.hidden\|\|!target\|\|notice.dataset.reference!==target.id\|\|notice.dataset.prompt!==target.prompt/);
 assert.match(js,/automaticVideoOptions\(prompt\).textOnly/);
 assert.match(js,/referenceId&&!referencePermission/);
 assert.doesNotMatch(html,/id="liaVideoPhotoConsent"[^>]*checked/);
});

test('video44 separates reference animation from explicit image editing and preserves provider restrictions',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(js,/referenceId&&needsOpeningFrame\(prompt\)&&!overrides.originalFrame/);
 assert.doesNotMatch(js,/style==='sports'\|\|/);
 assert.match(js,/if\(!canContinueWithOriginalFrame\(err.code\)\)/);
 assert.match(js,/Gerar com a foto original/);
 assert.match(js,/referenceId=attachedReference/);
});

test('video45 checks decoded motion before showing or joining a generated video',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 const gate=js.indexOf('const assessment=videoMotionAssessment(motionResult,cameraOnlyRequest(prompt));');
 const accept=js.indexOf("if(scenes.length===1){",gate);
 assert.ok(gate>=0&&accept>gate);
 assert.match(js.slice(gate,accept),/if\(!assessment.accepted\)/);
 assert.match(js,/Prévia sem fidelidade confirmada/);
 assert.match(js,/if\(!assessment\.verified\|\|review\.verdict!=='match'\).*VIDEO_MOTION_UNVERIFIED/);
 assert.match(js,/Tentar nova animação/);
});

test('video47 treats unnecessary image preparation as a direct animation without retrying a moderation refusal',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(js,/lia-video-project\.mjs\?v=56-semantic/);
 assert.match(js,/if\(err.code==='FRAME_NOT_REQUIRED'\)\{preparedFrame=null;referenceId=attachedReference/);
 assert.match(js,/if\(!canContinueWithOriginalFrame\(err.code\)\)/);
});

test('creative video verifies decoded frames before displaying a successful result',()=>{
 const app=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(app,/await verifyCreativeClip\(url,scenePrompt/);
 assert.match(app,/review\.verdict==='mismatch'/);
 assert.match(app,/!overrides\.semanticRetry/);
 assert.match(app,/confirm_context_reference:contextConsent/);
});
