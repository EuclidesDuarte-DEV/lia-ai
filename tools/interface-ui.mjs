// Re-layout the already validated assistant; no replacement of functional media or chat controls.
import {readFileSync,writeFileSync} from 'node:fs';
const file=new URL('../public/assistente.html',import.meta.url);
let h=readFileSync(file,'utf8');
function replace(a,b){if(!h.includes(a))throw Error('Interface hook missing: '+a);h=h.replace(a,b);}
replace('app.js?v=neural22','app.js?v=interface28-video48-voice45-plan1-ref1-consent2-focus50-avatar2');
// Keep the technical release in the health endpoint, not over the avatar.
if(!h.includes('V2.0 Neural 22'))throw Error('Avatar version hook missing');
h=h.replace(/<(span|div|small|p|b|strong)\b[^>]*>\s*V2\.0 Neural 22\s*<\/\1>/, '');
h=h.replace('V2.0 Neural 22','');
// Consolidate optional creation controls and privacy information in one closed disclosure.
const mediaSettings=h.match(/<details class="lia-video-permissions">[\s\S]*?<\/details>/);
const referenceSettings=h.match(/<label[^>]*>\s*<input id="liaReferenceSearch"[^>]*>[\s\S]*?<\/label>/);
if(!mediaSettings||!referenceSettings)throw Error('Creation privacy controls missing');
const footnote=h.match(/<p\b[^>]*class="[^"]*\bfootnote\b[^"]*"[^>]*>[\s\S]*?<\/p>/);
const combined=mediaSettings[0].replace('<summary>Vídeos: motor próprio e Hugging Face</summary>','<summary>Criação e privacidade</summary>').replace('</details>',referenceSettings[0].replace(/Pesquisar referências públicas antes de gerar imagens[^<]*/,'Pesquisar referências públicas para imagens. A LIA consulta a Wikipédia, Openverse e Wikimedia Commons; quando configurado, também o Tavily. Pedir pesquisa no chat ativa essa opção para o pedido atual. Não inclua dados privados.')+(footnote?footnote[0]:'')+'</details>');
h=h.replace(referenceSettings[0],'');
if(footnote)h=h.replace(footnote[0],'');
h=h.replace(mediaSettings[0],combined);
replace('<meta name="theme-color" content="#0b101b">','<meta name="theme-color" content="#faf9fc">');
replace('</head><body>','<link rel="stylesheet" href="/static/css/lia-interface.css?v=28-focus2-avatar2"><script type="module" src="/static/js/lia-interface.mjs?v=28-focus2-avatar2"></script></head><body class="lia-interface">');
replace('<div class="shell">', '<div class="shell"><aside class="lia-sidebar" id="liaSidebar" aria-label="Navegação"><div class="lia-brand"><span aria-hidden="true">✦</span><strong>LIA AI</strong></div><button type="button" class="lia-nav-main" id="liaGoChat">＋ Nova conversa</button><label class="lia-thread-label" for="liaThreadPicker">Conversas</label><select id="liaThreadPicker" aria-label="Selecionar conversa"><option value="">Conversa principal</option></select><small id="liaThreadNotice" role="status"></small><nav class="lia-nav"><a href="/" aria-label="Portal da LIA">⌂ <span>Portal</span></a><a href="/neural">◈ <span>Memória Neural</span></a><button type="button" id="liaOpenTools">▦ <span>Ferramentas</span></button><button type="button" id="liaOpenSettings">⚙ <span>Configurações</span></button></nav><div class="lia-recent"><h2>Nesta conversa</h2><label class="sr-only" for="liaHistorySearch">Buscar mensagens recentes</label><input id="liaHistorySearch" type="search" placeholder="Buscar mensagens…"><div id="liaRecentList" aria-label="Mensagens recentes"></div></div><div class="lia-sidebar-footer"><button type="button" id="liaClearHistory">Limpar histórico</button><small>Memória privada · LIA AI</small></div></aside><button type="button" id="liaSidebarBackdrop" aria-label="Fechar menu lateral"></button>');
replace('<div class="identity">','<button class="lia-icon" type="button" id="liaSidebarToggle" aria-label="Alternar menu lateral" aria-controls="liaSidebar" aria-expanded="true">☰</button><div class="identity">');
replace('<div class="top-actions">','<div class="top-actions"><button type="button" id="liaAvatarToggle" class="lia-icon" aria-controls="liaAvatarPanel" aria-expanded="true" title="Mostrar ou recolher a LIA">◉ <span>LIA</span></button><button type="button" id="liaThemeToggle" class="lia-icon" title="Alternar tema" aria-label="Alternar tema claro e escuro">☾</button>');
replace('<section class="studio" aria-label="Avatar LIA">','<section class="studio" id="liaAvatarPanel" aria-label="Avatar LIA"><div class="lia-panel-title"><strong><span>✦</span> LIA</strong><button type="button" id="liaAvatarClose" class="lia-icon" aria-label="Recolher avatar">−</button></div>');
replace('<h2>Olá, vamos conversar?</h2>','<h2 id="liaGreeting">Olá! Tudo pronto para começar?</h2>');
replace('Fale naturalmente: envie arquivos, peça imagens, vídeos, Word ou PDF. Os resultados aparecem aqui na conversa.','Converse, resolva problemas, crie conteúdos e transforme suas ideias em projetos.');
h=h.replace(/<p class="hint">[^<]*<\/p>/,'');
const a=h.indexOf('  <section class="studio"'),z=h.indexOf('  <details class="advanced-tools"',a),c=h.indexOf('  <section class="conversation"',a);
if(a<0||c<0||z<0||!(a<c&&c<z))throw Error('Original studio/conversation layout missing');
h=h.slice(0,a)+h.slice(c,z)+h.slice(a,c)+h.slice(z);
const suggestions=h.match(/<div class="chat-suggestions"[\s\S]*?<\/div>/);
if(!suggestions)throw Error('Original suggestion buttons missing');
h=h.replace(suggestions[0],'');
replace('</form>\n    ', '</form>\n    '+suggestions[0]+'\n    ');
replace('id="userInput" rows="2" maxlength="1500"','id="userInput" rows="2" maxlength="6000"');
h=h.replace(/(id="userInput"[^>]*placeholder=")[^"]*"/,'$1Pergunte algo para a LIA..."');
replace('id="liaFloatingButton"','id="liaFloatingButton"');
h=h.replace(/(<p id="liaFloatingNotice"[^>]*>)[\s\S]*?(<\/p>)/,'$1A abertura automática depende da permissão do navegador e de uma sessão de mídia ativa. Você também pode abrir manualmente.$2');
replace('<div class="readout" id="readout"','<label class="lia-auto-float"><input type="checkbox" id="liaAutoFloat"> Abrir janela flutuante ao trocar de aba</label><div class="readout" id="readout"');
replace('<section class="toolbox" aria-label="Ferramentas multimodais da LIA">','<section class="toolbox" aria-label="Ferramentas multimodais da LIA"><button class="lia-icon" id="liaCloseTools" type="button" aria-label="Fechar ferramentas">✕ Fechar</button>');
// Keep functional IDs, but collapse diagnostics into a compact settings popover.
const controlGroup=h.match(/<div class="studio-controls">([\s\S]*?)<\/div>\s*(<button[^>]*id="replayVoiceButton"[\s\S]*?<\/button>)/);
if(!controlGroup)throw Error('Avatar controls missing');
h=h.replace(controlGroup[0],'<div class="studio-controls" aria-label="Controles de voz">'+controlGroup[1]+controlGroup[2]+'</div>');
const extras=h.match(/(<button[^>]*id="liaFloatingButton"[\s\S]*?)(<details class="lia-voice-options" open><summary>Ajustes de voz e avatar<\/summary>)/);
if(!extras)throw Error('Avatar settings missing');
h=h.replace(extras[0],'<details class="lia-voice-options"><summary title="Ajustes de voz e avatar" aria-label="Ajustes de voz e avatar">⚙</summary><div class="lia-avatar-extra">'+extras[1]+'</div>');
h=h.replace('id="micButton" type="button"','id="micButton" type="button" title="Iniciar ou parar conversa por voz"').replace('id="stopButton" type="button"','id="stopButton" type="button" aria-label="Interromper fala" title="Interromper fala"').replace('id="replayVoiceButton" type="button"','id="replayVoiceButton" type="button" aria-label="Ouvir última resposta" title="Ouvir última resposta"');
writeFileSync(file,h);
const app=new URL('../public/static/js/app.js',import.meta.url);
let js=readFileSync(app,'utf8');
for(const [old,next] of [
 ["if(!state.voiceWanted)void floatingLia?.autoOpen();",""],
 ["if(dom.input.value.trim() && pendingUploads===0)void floatingLia?.autoOpen(dom.input.value);",""],
 ["makeMessage('assistant', 'Conversa reiniciada. Em que posso ajudar?');","document.dispatchEvent(new Event('lia-conversation-cleared'));"]
]){if(!js.includes(old))throw Error('Original event missing: '+old);js=js.replace(old,next);}
js=js.replace("lia-floating.mjs?v=13","lia-floating.mjs?v=28").replace("isVoiceActive:()=>state.voiceWanted,","isVoiceActive:()=>state.voiceWanted,autoEnabled:()=>$('liaAutoFloat')?.checked===true,");
// Voice 45: start warming independently of the first chat request.
js=js.replace("from './lia-browser-voice.mjs';","from './lia-browser-voice.mjs?v=voice45';");
if(!js.includes("lia-browser-voice.mjs?v=voice45"))throw Error('Voice cache hook missing');
const voiceWait="const item = await pending.request();";
if(!js.includes(voiceWait))throw Error('Voice queue hook missing');
js=js.replace(voiceWait,"label('Preparando áudio…','thinking'); const item = await pending.request();");
js=js.replace("Voz neural indisponível; tentando voz portuguesa do dispositivo.","Iniciando voz portuguesa do dispositivo enquanto a Dora está indisponível ou aquecendo.");
js+="\n// Warm the on-device voice once on page load, without speaking or requesting microphone permission.\nfunction warmVoice45(){if(!$('cloudVoiceToggle')?.checked)return;try{globalThis.speechSynthesis?.getVoices();void prepareKokoro().catch(()=>{});}catch{}}\nif(document.readyState==='complete')setTimeout(warmVoice45,0);else window.addEventListener('load',warmVoice45,{once:true});\n";
// Reserve estimated spoken seconds before any LIA playback, including replay.
const budgetHook="const request = () => voiceJob(phrase).then(job => ({ job })).catch(error => ({ error }));";
if(!js.includes(budgetHook))throw Error('Voice budget hook missing');
js=js.replace(budgetHook,"const request = () => reserveVoicePlayback(phrase).then(()=>voiceJob(phrase)).then(job => ({ job })).catch(error => ({ error }));");
const replayHook="void speakLocal(lastVoiceAnswer,controller.signal,()=>label('Voz local iniciada…','speaking')).catch(failed).finally(finish);";
if(!js.includes(replayHook))throw Error('Replay budget hook missing');
js=js.replace(replayHook,"void unlockAudio();void reserveVoicePlayback(lastVoiceAnswer).then(()=>speakLocal(lastVoiceAnswer,controller.signal,()=>label('Voz local iniciada…','speaking'))).catch(failed).finally(finish);");
js+="\nasync function reserveVoicePlayback(text){const seconds=Math.max(1,Math.ceil(String(text).trim().split(/\\s+/).length/2.2));for(let left=seconds;left>0;left-=120){const res=await fetch('/api/voice/budget',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({seconds:Math.min(left,120)})});if(!res.ok){const d=await res.json().catch(()=>({}));throw Error(d.detail||'Não foi possível reservar a cota de voz.');}}}\n";
// Inline informed photo sharing: normal send is the single explicit action, no extra dialog.
function consentEdit(a,b){if(!js.includes(a))throw Error('Inline consent hook missing: '+a);js=js.replace(a,b);}
consentEdit("async function sendMessage(input) {","async function sendMessage(input,inlineVideoGrant=null) {");
consentEdit("const referencePermission=$('liaVideoPhotoConsent')?.checked===true;","const referencePermission=$('liaVideoPhotoConsent')?.checked===true||Boolean(inlineVideoGrant&&inlineVideoGrant.id===imageIdAtSend&&inlineVideoGrant.prompt===typed&&referenceVideoRequest(typed,!!imageIdAtSend));");
consentEdit("void sendMessage(dom.input.value); });","void sendMessage(dom.input.value,readInlineVideoGrant()); });");
consentEdit("function refreshChips() {","function refreshChips() {\\n  syncInlineVideoNotice();".replace('\\n','\n'));
consentEdit("lastVisualId=d.reference_id;if(!state.history.length)","lastVisualId=d.reference_id;syncInlineVideoNotice();if(!state.history.length)");
consentEdit("dom.input.value = ''; state.busy = true;","dom.input.value = ''; syncInlineVideoNotice(); state.busy = true;");
js=js.replaceAll("dom.input.value='';","dom.input.value='';syncInlineVideoNotice();");
js=js.replace(/dom\.input\.value = '';(?! syncInlineVideoNotice\(\);)/g,"dom.input.value = ''; syncInlineVideoNotice();");
js+=`
function inlineVideoTarget(){
 const prompt=String(dom.input.value||'').trim();
 if(!prompt||pendingUploads>0||automaticVideoOptions(prompt).textOnly)return null;
 const id=selectedImageId||(!selectedFileIds.length&&usesPreviousPhoto(prompt)?lastVisualId:null);
 return id&&referenceVideoRequest(prompt,true)?{id,prompt}:null;
}
function syncInlineVideoNotice(){
 const notice=document.getElementById('liaInlineVideoNotice');
 if(!notice)return;
 const target=inlineVideoTarget(),visible=!!target&&$('liaVideoPhotoConsent')?.checked!==true;
 notice.hidden=!visible;notice.style.display=visible?'block':'none';
 notice.dataset.reference=visible?target.id:'';
 notice.dataset.prompt=visible?target.prompt:'';
 const button=$('sendButton');if(button){button.title=visible?'Enviar foto ao provedor público e gerar vídeo':'Enviar mensagem';button.setAttribute('aria-label',button.title);}
}
function readInlineVideoGrant(){
 const notice=document.getElementById('liaInlineVideoNotice'),target=inlineVideoTarget();
 // Only grant if the matching disclosure was visible before this explicit form submission.
 if(!notice||notice.hidden||!target||notice.dataset.reference!==target.id||notice.dataset.prompt!==target.prompt)return null;
 return target;
}
const inlineVideoNotice=document.createElement('p');
inlineVideoNotice.id='liaInlineVideoNotice';inlineVideoNotice.hidden=true;inlineVideoNotice.setAttribute('role','status');
inlineVideoNotice.style.cssText='display:none;margin:4px 12px 6px;font-size:12px;line-height:1.45;color:inherit;opacity:.86';
inlineVideoNotice.textContent='Ao enviar este pedido, você autoriza enviar a foto ao Space público do Hugging Face para gerar o vídeo. Ela pode ficar temporariamente acessível fora da LIA. Use apenas fotos autorizadas e não sensíveis.';
dom.composer.before(inlineVideoNotice);
dom.input.addEventListener('input',syncInlineVideoNotice);
$('liaVideoPhotoConsent')?.addEventListener('change',syncInlineVideoNotice);
// Upload completion re-enables Send after attachment chips are refreshed.
const inlineSendButton=$('sendButton');
if(inlineSendButton&&typeof MutationObserver==='function')new MutationObserver(syncInlineVideoNotice).observe(inlineSendButton,{attributes:true,attributeFilter:['disabled']});
syncInlineVideoNotice();
`;
const hook='async function fetchOk(url, init = {}) {';
if(!js.includes(hook)||!js.includes("fetch('/api/history')"))throw Error('Conversation transport missing');
js=js.replace(hook,hook+`
  const thread=new URLSearchParams(location.search).get('chat');
  if(thread&&String(url).startsWith('/api/')){const headers=new Headers(init.headers);headers.set('x-lia-conversation',thread);init={...init,headers};}`);
js=js.replace("fetch('/api/history')","fetchOk('/api/history')");
js=js.replace("if ((imageIntent || imageIdAtSend ||", "if ((imageIntent || imageIdAtSend || (!docsAtSend.length&&/^(?:qual|quais|quem|quanto|quando|onde|o que)\\b/i.test(message)&&/hoje|atual|nesta semana|mais recente/i.test(message)) ||");
js=js.replace("headers:{'Content-Type':'application/json',Accept:'application/x-ndjson',...tokenHeader()}","headers:{'Content-Type':'application/json',Accept:'application/x-ndjson','x-lia-conversation':new URLSearchParams(location.search).get('chat')||'',...tokenHeader()}");
writeFileSync(app,js);
