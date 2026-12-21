import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {createScreenShare,screenQuestion} from '../public/static/js/lia-screen.mjs';
import {currentPageQuestion} from '../public/static/js/lia-screen-intent.mjs';
function mock(){
 const track=new EventTarget();track.readyState='live';track.stop=()=>{track.readyState='ended';};track.getSettings=()=>({displaySurface:'browser'});
 const stream={getTracks:()=>[track],getVideoTracks:()=>[track]};
 let requests=0,options;
 const media={getDisplayMedia:async o=>{requests++;options=o;return stream;}};
 const video={readyState:4,videoWidth:1920,videoHeight:1080,async play(){},pause(){}};
 const doc={createElement:tag=>tag==='video'?video:{getContext:()=>({drawImage(){}}),toDataURL:()=> 'data:image/jpeg;base64,AAAA'}};
 const share=createScreenShare({media,doc});
 return {share,track,media,doc,video,requests:()=>requests,options:()=>options};
}
test('screen capture starts only after user request, no audio and explicit stop',async()=>{
 const x=mock();assert.equal(x.requests(),0);assert.throws(()=>x.share.frame());assert.equal(await x.share.start(),true);
 assert.equal(x.options().audio,false);assert.equal(x.options().monitorTypeSurfaces,'include');assert.equal(x.options().surfaceSwitching,'include');assert.equal(x.share.active(),true);assert.match(x.share.frame(),/^data:image\/jpeg/);
 x.share.stop();assert.equal(x.track.readyState,'ended');assert.throws(()=>x.share.frame());
});
test('native stop and canceled chooser revoke access',async()=>{
 const x=mock();await x.share.start();x.track.readyState='ended';x.track.dispatchEvent(new Event('ended'));assert.equal(x.share.active(),false);
 const y=mock();let choose;const pending=y.share.start({getDisplayMedia:()=>new Promise(r=>{choose=r;})});y.share.stop();choose({getTracks:()=>[y.track]});assert.equal(await pending,false);assert.equal(y.track.readyState,'ended');
});
test('only explicit visual requests trigger a capture, never ordinary chat',()=>{
 assert.equal(screenQuestion('LIA, olhe minha tela e explique o erro'),true);assert.equal(screenQuestion('Onde clico nessa aba?'),true);
 assert.equal(screenQuestion('Olá, tudo bem?'),false);assert.equal(screenQuestion('Não olhe minha tela'),false);assert.equal(screenQuestion('Crie um vídeo de futebol'),false);
});

test('current page questions work in natural Brazilian Portuguese, including speech transcription',()=>{
 for(const question of [
  'Você consegue ver em qual página eu estou?', 'Lia, em que página estou agora?',
  'Vc sabe em q pag eu to?', 'me fala em qual site estou', 'Qual site tô acessando?',
  'Que site é esse?', 'Qual o nome desse site?', 'Qual a URL dessa página?',
  'Que página é essa, Lia?', 'Tô em qual site?', 'Consegue entender a página que estou vendo?',
  'Que aba tá aberta?', 'qual página vc tá vendo?', 'Qual a janela ativa?',
  'Qual é o site que eu estou usando?', 'Você consegue ver o site que eu estou?',
  'Qual app está aberto?', 'Onde estou no navegador?', 'Agora mudei de aba, percebeu?'
 ]){
  assert.equal(currentPageQuestion(question),true,question);
  assert.equal(screenQuestion(question,{sharing:true}),true,question);
  assert.equal(screenQuestion(question,{sharing:false}),true,question);
 }
 assert.equal(screenQuestion('Lia, olha minha tela e traduza esse texto'),true);
});
test('text, privacy requests and ambiguous locations do not send the shared screen',()=>{
 for(const question of [
  'Qual site você recomenda?', 'Onde estou?', 'O que é uma página HTML?',
  'Como saber em qual página eu estou usando JavaScript?', 'Em qual página do livro está o capítulo?',
  'Qual app estou desenvolvendo?', 'Qual é a capital de Mato Grosso?',
  'Não quero que você veja minha tela. Qual site estou usando?',
  'Sem olhar minha tela, em qual página estou?', 'Não envie a tela. Que site é esse?',
  'Sem compartilhar minha tela, qual página está aberta?', 'Só por texto, qual site estou acessando?',
  'Não mostre minha tela, qual é o site atual?'
 ])assert.equal(screenQuestion(question,{sharing:true}),false,question);
});

test('a background question reads only the authorized track and closes even discarded frames',async t=>{
 const x=mock(),old=globalThis.ImageCapture;
 t.after(()=>{if(old===undefined)delete globalThis.ImageCapture;else globalThis.ImageCapture=old;});
 let count=0,closed=0,drawn=0,release;
 globalThis.ImageCapture=class{
  constructor(track){assert.equal(track,x.track);}
  grabFrame(){
   count++;
   return new Promise(resolve=>{release=()=>resolve({width:320,height:180,close(){closed++;}});});
  }
 };
 x.doc.hidden=true;
 await x.share.start();
 x.doc.createElement=()=>({getContext:()=>({drawImage(bitmap){drawn++;assert.equal(bitmap.width,320);}}),toDataURL:()=> 'data:image/jpeg;base64,AAAA'});
 assert.equal(count,0);
 const frame=x.share.freshFrame();release();
 assert.match(await frame,/^data:image\/jpeg/);
 assert.deepEqual([count,closed,drawn,x.requests()],[1,1,1,1]);
 const aborted=x.share.freshFrame();x.share.stop();release();
 await assert.rejects(aborted,/Compartilhamento alterado/);
 assert.deepEqual([count,closed,drawn],[2,2,1]);
});
test('materialized interface connects explicit PiP permission and screen controls',()=>{
 const js=readFileSync('public/static/js/app.js','utf8'),pip=readFileSync('public/static/js/lia-floating.mjs','utf8');
 assert.match(js,/Ativar acompanhamento/);assert.match(js,/screenShare\.freshFrame\(\)/);assert.match(js,/Concluir acompanhamento/);assert.match(js,/\/api\/workspace\/screen\/ask/);assert.match(pip,/screenControls\.toggle/);assert.match(pip,/screenControls\?\.stop/);
});

test('explicit full-display permission is accepted and new questions capture current frames',async()=>{
 const x=mock();x.track.getSettings=()=>({displaySurface:'monitor'});
 x.video.requestVideoFrameCallback=cb=>{queueMicrotask(cb);return 1;};
 assert.equal(await x.share.start(),true);assert.match(await x.share.freshFrame(),/^data:image\/jpeg/);
 x.track.muted=true;assert.throws(()=>x.share.frame());
 x.track.muted=false;const pending=x.share.freshFrame();x.share.stop();await assert.rejects(pending,/Compartilhamento alterado/);
});

test('floating answer formatting preserves long text, headings, lists and treats markup as data',async()=>{
 const {answerBlocks,latestAnswer}=await import('../public/static/js/lia-floating-answer.mjs');
 const long='Uma resposta completa. '.repeat(120);
 const blocks=answerBlocks('### Resolução\n\n1. Primeiro passo\n2. Segundo passo\n\n'+long+'\n\n<script>alert(1)</script>');
 assert.equal(blocks[0].kind,'h');assert.equal(blocks[1].kind,'ol');assert.equal(blocks[2].number,'2');assert.equal(blocks[3].text,long);assert.equal(blocks[4].text,'<script>alert(1)</script>');
 const source={textContent:long};assert.equal(latestAnswer({querySelectorAll:()=>[{textContent:'antiga'},source]}).text,long);
});
test('popup uses full chat content and flexible scrollable response with expansion',()=>{
 const js=readFileSync('public/static/js/lia-floating.mjs','utf8'),app=readFileSync('public/static/js/app.js','utf8'),css=readFileSync('public/static/css/lia-floating.css','utf8');
 assert.match(js,/latestAnswer\(answerSource\)/);assert.match(app,/answerSource:dom.chat/);assert.match(js,/Expandir resposta/);
 assert.match(css,/\.lia-float-answer-text\{[^}]*overflow-y:auto/);assert.match(css,/data-expanded=true/);
 assert.doesNotMatch(app,/readout\(data.response.slice\(0,1200\)\)/);
});

test('mobile screenshot is converted locally and blob URL is revoked',async()=>{
 const {screenshotFrame}=await import('../public/static/js/lia-screen.mjs');
 let revoked=0,draws=0;const canvas={getContext:()=>({fillRect(){},drawImage(){draws++;}}),toDataURL:()=> 'data:image/jpeg;base64,AAAA'};
 class ImageType{naturalWidth=1170;naturalHeight=2532;set src(value){this.onload();}}
 const env={doc:{createElement:()=>canvas},urls:{createObjectURL:()=> 'blob:local',revokeObjectURL:()=>revoked++},ImageType};
 const frame=await screenshotFrame({type:'image/png',size:1024},env);assert.equal(frame,'data:image/jpeg;base64,AAAA');assert.equal(draws,1);assert.equal(revoked,1);
 await assert.rejects(screenshotFrame({type:'text/html',size:100},env),/Escolha uma imagem/);
});
test('unsupported mobile browsers get screenshot fallback without implying live sharing',()=>{
 const js=readFileSync('public/static/js/app.js','utf8');const css=readFileSync('public/static/css/lia-interface.css','utf8');
 assert.match(js,/Analisar print da tela/);assert.match(js,/Não é compartilhamento ao vivo/);assert.match(js,/askSharedScreen\(String\(input\).trim\(\),mobileScreenshot\)/);
 assert.match(js,/if\(manualFrame\)clearMobileScreenshot/);assert.match(js,/frame,confirm_screen:true/);assert.match(css,/lia-mobile-screen\[hidden\]/);
});

test('mobile video PiP requests a supported presentation mode without screen capture',async()=>{
 const {mobileAvatarPiP}=await import('../public/static/js/lia-screen.mjs');
 const video={webkitPresentationMode:'inline',webkitSupportsPresentationMode:()=>true,webkitSetPresentationMode(mode){this.webkitPresentationMode=mode;},play:async()=>{}};
 const pip=mobileAvatarPiP(video,{});assert.equal(pip.supported(),true);assert.equal(await pip.toggle(),true);assert.equal(video.webkitPresentationMode,'picture-in-picture');assert.equal(await pip.toggle(),false);
 await assert.rejects(mobileAvatarPiP({},{}).toggle(),/indisponível/);
});

test('mobile companion uses the same real avatar and voice controls, with readable answers and explicit optional video PiP',()=>{
 const js=readFileSync('public/static/js/app.js','utf8'),css=readFileSync('public/static/css/lia-interface.css','utf8');
 assert.match(js,/Ativar acompanhamento/);assert.match(js,/panel\.classList\.add\('lia-mobile-companion'\)/);
 assert.match(js,/panel\.append\(response,tools,form\)/);assert.match(js,/latestAnswer\(dom.chat\)/);
 assert.match(js,/void sendMessage\(text\)/);assert.match(js,/Abrir avatar flutuante/);
 assert.match(css,/lia-mobile-companion\[data-expanded=true\] \.portrait/);assert.match(css,/data-keyboard=open\] \.lia-mobile-companion \.portrait/);
 assert.doesNotMatch(js,/mobileTools\.append\(avatarVideo,miniButton,miniStatus\)/);
});

test('mobile assistance uses explicit video PiP start and stop, not a live screen grant',async()=>{
 const {mobileAvatarPiP}=await import('../public/static/js/lia-screen.mjs');
 let played=0,paused=0;
 const video={webkitPresentationMode:'inline',webkitSupportsPresentationMode:()=>true,webkitSetPresentationMode(mode){this.webkitPresentationMode=mode;},play:async()=>{played++;},pause:()=>{paused++;}};
 const mini=mobileAvatarPiP(video,{});assert.equal(mini.active(),false);assert.equal(await mini.start(),true);assert.equal(await mini.start(),true);assert.equal(played,1);
 assert.equal(await mini.stop(),false);assert.equal(mini.active(),false);assert.equal(paused,1);
 const js=readFileSync('public/static/js/app.js','utf8'),css=readFileSync('public/static/css/lia-interface.css','utf8');
 assert.match(js,/mini\.toggle\(\)\.then\(syncMini\)/);
 assert.match(js,/Avatar flutuante: somente vídeo\. Não concede visão de tela/);
 assert.match(js,/Avatar com respostas: texto somente para leitura\. Não concede visão de tela/);
 assert.match(js,/launcher\.dataset\.active=String\(live\)/);
 assert.match(js,/tools\.open=false;syncMode\(\)/);
 assert.match(css,/lia-mobile-options:not\(\[open\]\) > :not\(summary\)/);
 assert.match(css,/--lia-compact-height:min\(410px,64dvh/);
});

test('mobile screen capture uses simple browser permission options only when available',async()=>{
 const x=mock();assert.equal(await x.share.start(x.media,{simple:true}),true);
 assert.deepEqual(x.options(),{video:true,audio:false});assert.equal(x.share.active(),true);x.share.stop();
 const js=readFileSync('public/static/js/app.js','utf8');
 assert.match(js,/if\(!floatingLia\)\{\s*const panel=/);
 assert.match(js,/const capturePromise=screenShare\.start\(navigator\.mediaDevices,\{wholeDisplay:true,simple\}\);dock\.show\(\)/);
 assert.match(js,/const live=screenShare\.active\(\)/);
});

test('capture permission reports unavailable, blocked and rejected separately from avatar video',async()=>{
 const {captureAvailability,captureFailure,createScreenShare}=await import('../public/static/js/lia-screen.mjs');
 assert.equal(captureAvailability({}).code,'API_UNAVAILABLE');
 assert.equal(captureAvailability({getDisplayMedia(){}},{permissionsPolicy:{features:()=>['display-capture'],allowsFeature:()=>false}}).code,'POLICY_BLOCKED');
 assert.equal(captureFailure({name:'InvalidStateError'}).code,'GESTURE_REQUIRED');
 const statuses=[];const share=createScreenShare({media:{getDisplayMedia:async()=>{throw Object.assign(Error('denied'),{name:'NotAllowedError'});}},doc:{},notify:s=>statuses.push(s)});
 assert.equal(await share.start(),false);assert.equal(share.active(),false);assert.equal(statuses.at(-1).code,'NOT_ALLOWED');
 const js=readFileSync('public/static/js/app.js','utf8');assert.match(js,/launcher\.setAttribute\('aria-pressed',String\(live\)\)/);
 assert.match(js,/if\(!screenShare\.supported\(\)\)\{\s*if\(mini\?\.active\(\)\)/);
});

test('mobile prefers the whole display but cannot silently turn one tab into full-screen permission',async()=>{
 const x=mock();assert.equal(await x.share.start(x.media,{wholeDisplay:true}),false);
 assert.deepEqual(x.options(),{video:{displaySurface:'monitor'},audio:false,monitorTypeSurfaces:'include'});
 assert.equal(x.track.readyState,'ended');assert.equal(x.share.active(),false);
 const y=mock();y.track.getSettings=()=>({displaySurface:'monitor'});
 assert.equal(await y.share.start(y.media,{wholeDisplay:true}),true);assert.equal(y.share.active(),true);
 y.track.muted=true;y.track.dispatchEvent(new Event('mute'));assert.throws(()=>y.share.frame());
 y.share.stop();
 const z=mock();z.track.getSettings=()=>({displaySurface:'window'});assert.equal(await z.share.start(z.media,{wholeDisplay:true}),false);assert.equal(z.track.readyState,'ended');assert.equal(z.share.active(),false);
});

test('basic mobile chooser retains whole-display scope validation and never invokes capture without API',async()=>{
 const x=mock();assert.equal(await x.share.start(x.media,{wholeDisplay:true,simple:true}),false);
 assert.deepEqual(x.options(),{video:true,audio:false});assert.equal(x.track.readyState,'ended');
 const y=mock();y.track.getSettings=()=>({displaySurface:'monitor'});assert.equal(await y.share.start(y.media,{wholeDisplay:true,simple:true}),true);y.share.stop();
 const statuses=[];const unsupported=createScreenShare({media:{},doc:{},notify:s=>statuses.push(s)});
 assert.equal(await unsupported.start(),false);assert.equal(statuses.at(-1).code,'API_UNAVAILABLE');assert.equal(unsupported.active(),false);
 const js=readFileSync('public/static/js/app.js','utf8');assert.match(js,/Compartilhar tela inteira/);assert.match(js,/Tentar preferência de tela inteira/);
});

test('mobile web companion requires capture first and a separate gesture for video PiP',async()=>{
 const {mobileCompanionPhase}=await import('../public/static/js/lia-screen.mjs');
 assert.equal(mobileCompanionPhase({pipActive:true}),'authorize');
 assert.equal(mobileCompanionPhase({starting:true}),'authorizing');
 assert.equal(mobileCompanionPhase({live:true,pipSupported:true}),'finish');
 assert.equal(mobileCompanionPhase({live:true,pipSupported:true,pipActive:true}),'stop');
 assert.equal(mobileCompanionPhase({live:true}),'stop');
 const js=readFileSync('public/static/js/app.js','utf8');
 assert.match(js,/launcher\.onclick=\(\)=>requestMobileCapture\(true\)/);
 assert.match(js,/if\(screenShare\.active\(\)\)\{\s*if\(mini\?\.supported\(\)&&!mini\.active\(\)\)/);
 assert.match(js,/stopButton\.onclick=\(\)=>void stopMobileCapture\(\)/);
});

 test('fresh screen requests never reuse a stale decoded frame after background suspension',async()=>{const x=mock();x.track.getSettings=()=>({displaySurface:'monitor'});await x.share.start();x.video.requestVideoFrameCallback=()=>1;x.video.cancelVideoFrameCallback=()=>{};await assert.rejects(x.share.freshFrame(),/não entregou uma imagem nova/);x.video.requestVideoFrameCallback=cb=>{queueMicrotask(cb);return 2;};assert.match(await x.share.freshFrame(),/^data:image\/jpeg/);x.share.stop();});

test('fallback rejects unverified frames and recognizes short visual requests',async()=>{
 const x=mock();await x.share.start();
 await assert.rejects(x.share.freshFrame(),/verificar/);x.share.stop();
 for(const q of ['LIA, onde preciso clicar?', 'me ajuda a preencher esse formulário','o que estou vendo agora?'])assert.equal(screenQuestion(q),true);
});

test('generic code questions without capture remain in chat',()=>{
 assert.equal(screenQuestion('LIA, explica esse erro do meu código',{sharing:false}),false);
 assert.equal(screenQuestion('LIA, explica esse erro do meu código',{sharing:true}),true);
 assert.equal(screenQuestion('LIA, olha minha tela',{sharing:false}),true);
});

test('experimental PiP media controls require opt-in, active PiP and explicit system action',async()=>{
 const {companionMediaControls}=await import('../public/static/js/lia-screen.mjs');
 const handlers=new Map();let active=false,voice=0,replay=0;
 const session={setActionHandler:(key,value)=>{if(key==='togglemicrophone')throw Error('unsupported');handlers.set(key,value);}};
 const c=companionMediaControls({session,isActive:()=>active,onVoice:()=>voice++,onReplay:()=>replay++});
 assert.deepEqual(c.setEnabled(true),[]);active=true;assert.deepEqual(c.refresh(),['nexttrack','previoustrack']);
 assert.equal(voice,0);handlers.get('nexttrack')();handlers.get('previoustrack')();assert.equal(voice,1);assert.equal(replay,1);
 const stale=handlers.get('nexttrack');active=false;stale();assert.equal(voice,1);c.refresh();assert.equal(handlers.get('nexttrack'),null);
 active=true;c.refresh();c.stop();stale();assert.equal(voice,1);assert.equal(handlers.get('previoustrack'),null);
});

test('continuous full display watch requires known monitor grant and detects visual changes',async()=>{
 const {watchScopeAllowed,screenChanged,WATCH_INTERVAL,SEND_INTERVAL,SESSION_LIMIT}=await import('../public/static/js/lia-screen-watch.mjs');
 assert.equal(watchScopeAllowed('full',{active:true,surface:'monitor'}),true);
 for(const surface of ['browser','window','unknown',undefined])assert.equal(watchScopeAllowed('full',{active:true,surface}),false);
 assert.equal(watchScopeAllowed('full',{active:true,surface:'monitor',paused:true}),false);
 assert.equal(watchScopeAllowed('center',{active:true,surface:'browser'}),true);
 const a=new Uint8ClampedArray(4096).fill(20),b=new Uint8ClampedArray(4096).fill(21),c=new Uint8ClampedArray(4096).fill(100);
 assert.equal(screenChanged(null,a),true);assert.equal(screenChanged(a,b),false);assert.equal(screenChanged(a,c),true);
 assert.equal(WATCH_INTERVAL,5000);assert.equal(SEND_INTERVAL,30000);assert.equal(SESSION_LIMIT,600000);
});

test('experimental video chat wraps responses without exposing interactive HTML',async()=>{
 const {wrapPiPText}=await import('../public/static/js/lia-pip-conversation.mjs');
 const measure=s=>s.length;
 assert.deepEqual(wrapPiPText('**Olá** mundo',measure,8),['Olá','mundo']);
 const lines=wrapPiPText('um dois tres quatro cinco seis sete',measure,8,2);
 assert.equal(lines.length,2);assert.ok(lines[1].endsWith('…'));assert.ok(lines.every(x=>x.length<=8));
 assert.ok(wrapPiPText('abcdefghijklmnop',measure,5,5).every(x=>x.length<=5));
 const js=readFileSync('public/static/js/app.js','utf8');assert.match(js,/Preparar avatar com respostas/);assert.match(js,/composedPiP\.supported/);
});

test('universal compatibility routes by runtime APIs instead of user agent labels',async()=>{
 const {universalCapabilities,universalSummary}=await import('../public/static/js/lia-universal.mjs');
 const canvas={captureStream(){}};
 const profile=(win,nav,video,enabled=true)=>universalCapabilities({win,nav,video,doc:{pictureInPictureEnabled:enabled,createElement:()=>canvas}});
 const desktop=profile({documentPictureInPicture:{requestWindow(){}}},{mediaDevices:{getDisplayMedia(){}}},{});
 assert.equal(desktop.mode,'interactive');assert.equal(desktop.capture,true);
 const ios=profile({webkitSpeechRecognition:function(){}},{},{srcObject:null,webkitSetPresentationMode(){},webkitSupportsPresentationMode:()=>true});
 assert.equal(ios.mode,'video');assert.equal(ios.composedVideo,true);assert.equal(ios.capture,false);assert.equal(ios.speech,true);
 const android=profile({}, {mediaDevices:{getUserMedia(){}}},{srcObject:null,requestPictureInPicture(){}});
 assert.equal(android.mode,'video');assert.equal(android.microphone,true);assert.equal(android.capture,false);
 const restricted=profile({}, {},{requestPictureInPicture(){},webkitSupportsPresentationMode(){throw Error('blocked');},webkitSetPresentationMode(){}},false);
 assert.equal(restricted.mode,'inline');assert.equal(restricted.composedVideo,false);assert.match(universalSummary(restricted).join(' '),/print autorizado/);
 const js=readFileSync('public/static/js/app.js','utf8');assert.match(js,/Compatibilidade neste dispositivo/);assert.match(js,/avatarVideo.controls=!supported/);
});

test('R22 compact conversation keeps only the selected conversation in the new URL',async()=>{
 const {companionAddress}=await import('../public/static/js/lia-companion.mjs');
 const id='e9459874-5892-4dc2-a341-6e35b63430cc';
 assert.equal(companionAddress('https://lia.example/conversar?chat='+id+'&private=abc#ignored'),'https://lia.example/conversar?chat='+id+'&companhia=1');
 assert.equal(companionAddress('https://lia.example/conversar?chat=invalid'),'https://lia.example/conversar?companhia=1');
 for(const text of ['Me ajude a preencher esse formulário.','O que significa esse erro?', 'Você conseguiu perceber que mudei de aplicativo?', 'Me explique essa página.']){
  assert.equal(screenQuestion(text,{sharing:true}),true);
 }
 assert.equal(screenQuestion('Não analise minha tela agora.'),false);
});

test('microphone reacts to denial, revocation and cleanup without waiting for speech errors',async()=>{
 const {watchMicrophone}=await import('../public/static/js/lia-companion.mjs');
 const status=new EventTarget();status.state='denied';
 let count=0;
 const query=async({name})=>{assert.equal(name,'microphone');return status;};
 const close=watchMicrophone({query},()=>++count);
 await Promise.resolve();assert.equal(count,1);close();
 status.state='granted';
 const stop=watchMicrophone({query},()=>++count);await Promise.resolve();assert.equal(count,1);
 status.state='denied';status.dispatchEvent(new Event('change'));assert.equal(count,2);
 stop();status.dispatchEvent(new Event('change'));assert.equal(count,2);
 const closePending=watchMicrophone({query},()=>++count);
 closePending();await Promise.resolve();assert.equal(count,2);
 watchMicrophone(undefined,()=>++count)();
});

test('R23 requests actual external presentation during the tap and only confirms a live element',async()=>{
 const {outsideTab}=await import('../public/static/js/lia-away.mjs');
 const {mobileAvatarPiP}=await import('../public/static/js/lia-screen.mjs');
 const doc=new EventTarget();doc.pictureInPictureEnabled=true;
 let play=0,requests=0,events=0,exits=0;
 const video=Object.assign(new EventTarget(),{play(){play++;return Promise.resolve();},pause(){},requestPictureInPicture(){requests++;return Promise.resolve();}});
 doc.exitPictureInPicture=async()=>{doc.pictureInPictureElement=null;video.dispatchEvent(new Event('leavepictureinpicture'));};
 const away=outsideTab({video,pip:mobileAvatarPiP(video,doc),doc,changed:()=>events++,onExit:()=>exits++});
 away.open();away.open();
 assert.deepEqual([play,requests,away.phase()],[1,1,'opening']);
 await Promise.resolve();assert.equal(away.active(),false);
 doc.pictureInPictureElement=video;video.dispatchEvent(new Event('enterpictureinpicture'));
 assert.equal(away.phase(),'outside');assert.ok(events>1);
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
 assert.equal(away.active(),true);
 await away.stop();assert.equal(away.active(),false);assert.equal(exits,1);
 assert.equal(away.phase(),'inline');
});

test('R23 ignores a late PiP grant after closing and allows a fresh user activation',async()=>{
 const {outsideTab}=await import('../public/static/js/lia-away.mjs');
 const video=new EventTarget();video.pause=()=>{};
 let done,live=false,stops=0;
 const pip={active:()=>live,supported:()=>true,start:()=>new Promise(resolve=>{done=resolve;}),stop:async()=>{live=false;stops++;}};
 const away=outsideTab({video,pip,doc:new EventTarget()});
 away.open();await away.stop();live=true;done();await Promise.resolve();
 assert.equal(away.active(),false);assert.equal(stops,2);
 away.open();live=true;done();await Promise.resolve();
 assert.equal(away.phase(),'outside');await away.stop();
});

test('R23 keeps a movable minimized chat in the visual viewport',async()=>{
 const {clampPosition}=await import('../public/static/js/lia-away.mjs');
 const view={width:375,height:240,offsetTop:22,offsetLeft:4};
 assert.deepEqual(clampPosition({x:666,y:444},view,{width:160,height:45}),{top:217,left:219});
 assert.deepEqual(clampPosition({x:-50,y:-12},view,{width:160,height:45}),{top:22,left:4});
});

test('R23 denied or unconfirmed PiP keeps the page chat available',async()=>{
 const {outsideTab}=await import('../public/static/js/lia-away.mjs');
 const video=new EventTarget();video.pause=()=>{};video.play=()=>Promise.resolve();
 for(const launch of [async()=>{throw Error('NotAllowedError');},async()=>true]){
  const pip={active:()=>false,supported:()=>true,start:launch,stop:async()=>{}};
  const away=outsideTab({video,pip,doc:new EventTarget(),delay:12});
  away.open();await new Promise(resolve=>setTimeout(resolve,25));assert.equal(away.phase(),'retry');assert.equal(away.active(),false);
  await away.stop();
 }
});
