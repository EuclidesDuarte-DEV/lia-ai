import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('assistant starts with voice enabled and never waits for audio to show text',()=>{const html=readFileSync(new URL('../public/assistente.html',import.meta.url),'utf8');const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');assert.match(html,/id="cloudVoiceToggle" checked/);assert.ok(js.includes("voiceJob(phrase)"));assert.ok(js.includes("updateMessage(answer, result)"));assert.ok(js.includes("await speakLocal"));});


test('floating LIA requests native window before audio and leaves original avatar intact',()=>{
 const html=readFileSync(new URL('../public/assistente.html',import.meta.url),'utf8');
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 const pip=readFileSync(new URL('../public/static/js/lia-floating.mjs',import.meta.url),'utf8');
 assert.match(html,/id="liaFloatingButton"/);assert.match(html,/app.js\?v=interface23/);
 assert.match(js,/if\(!state\.voiceWanted&&\$\('liaAutoFloat'\)\?\.checked\)void floatingLia\?\.autoOpen\(\); void unlockAudio\(\); toggleMicrophone\(\)/);
 assert.match(js,/dom\.composer\.addEventListener\('submit', e => \{ e\.preventDefault\(\); if\(\$\('liaAutoFloat'\)\?\.checked && dom\.input\.value\.trim\(\) && pendingUploads===0\)void floatingLia\?\.autoOpen\(dom\.input\.value\)/);
 assert.match(js,/onClose:\(\)=>\{disableMicrophone\(\);abortCurrent\(\);\}/);
 assert.match(pip,/api\.requestWindow\(/);assert.match(pip,/win\.addEventListener\('pagehide'/);
 assert.match(pip,/root\.append\(head,image,state/);assert.doesNotMatch(pip,/portrait\.before|root\.append\(head,portrait/);
 assert.match(pip,/close\.onclick=\(\)=>\{win\.close\(\);finish\(\);\}/);
 assert.doesNotMatch(pip,/getUserMedia|window\.open|visibilitychange/);
});
test('floating native window lifecycle preserves original portrait and closes once',async()=>{
 const {setupFloatingLia}=await import('../public/static/js/lia-floating.mjs');
 const prior={};for(const k of ['window','location','MutationObserver'])prior[k]=globalThis[k];
 const mk=tag=>({tag,textContent:'',children:[],attrs:{},append(...nodes){this.children.push(...nodes)},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,v){this[k]=v}});
 let closeCount=0,requests=0,sent='';const doc={title:'',documentElement:{},head:mk('head'),body:mk('body'),createElement:mk};
 const pip={document:doc,closed:false,addEventListener(k,v){this[k]=v},close(){this.closed=true;this.pagehide?.()}};
 globalThis.window={documentPictureInPicture:{requestWindow(){requests++;return Promise.resolve(pip)}},addEventListener(){}};
 globalThis.location={origin:'https://lia-ai.example.test'};globalThis.MutationObserver=class{observe(){}disconnect(){}};
 try{
  const button=mk('button'),notice=mk('p'),portrait={querySelector(){return {src:'https://lia-ai.example.test/face.jpg'}}};
  const f=setupFloatingLia({button,notice,portrait,micLabel:mk('span'),stopButton:mk('button'),readout:mk('p'),stateLabel:mk('p'),onMic(){},onStop(){},onClose(){closeCount++},onSend(t){sent=t;return true}});
  assert.equal(await f.autoOpen('   '),false);assert.equal(requests,0);
  const opened=f.autoOpen('Olá LIA');assert.equal(requests,1);assert.equal(await opened,true);assert.equal(f.isOpen(),true);assert.equal(await f.open(),true);assert.equal(requests,1);
  const root=doc.body.children[0];assert.equal(root.children[1].src,'https://lia-ai.example.test/face.jpg');assert.equal(button.attrs['aria-pressed'],'true');
  const form=root.children.at(-1);form.children[0].value='Olá';form.onsubmit({preventDefault(){}});assert.equal(sent,'Olá');
  root.children[0].children[1].onclick();assert.equal(closeCount,1);assert.equal(f.isOpen(),false);assert.equal(button.attrs['aria-pressed'],'false');assert.equal(await f.autoOpen('Outra mensagem'),false);assert.equal(requests,1);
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
 assert.match(js,/await createRequestedVideo\(message,result\)/);
 assert.match(js,/fetch\('\/api\/workspace\/video\/free'/);
 assert.match(js,/if\(!status\.generative\)/);
 assert.match(js,/confirm_external:true/);assert.match(js,/a\.download='LIA_video.mp4'/);assert.doesNotMatch(js,/Experimentar Wan 2\.2/);
 assert.match(js,/data\.kind!=='generative_video'/);
 assert.doesNotMatch(js,/await createLocalClip\(message,result\)/);
});

test('video UI exposes a duration selector and real metadata duration',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(js,/videoDurationRequest\(prompt\)/);assert.match(js,/duration_seconds:duration/);assert.match(js,/field\.max='8\.5'/);assert.match(js,/loadedmetadata/);
});

test('studio video UI allows high texture or fast mode and aspect ratio',()=>{
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 assert.match(js,/Alta · textura aprimorada/);assert.match(js,/duration_seconds:duration,quality,aspect/);
});
