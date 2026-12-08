import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('assistant starts with voice enabled and never waits for audio to show text',()=>{const html=readFileSync(new URL('../public/assistente.html',import.meta.url),'utf8');const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');assert.match(html,/id="cloudVoiceToggle" checked/);assert.ok(js.includes("voiceJob(phrase)"));assert.ok(js.includes("updateMessage(answer, result)"));assert.ok(js.includes("await speakLocal"));});

test('floating LIA uses user-activated native PiP, existing avatar and closes voice',()=>{
 const html=readFileSync(new URL('../public/assistente.html',import.meta.url),'utf8');
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 const pip=readFileSync(new URL('../public/static/js/lia-floating.mjs',import.meta.url),'utf8');
 assert.match(html,/id="liaFloatingButton"/);assert.match(html,/app.js\?v=floating11/);
 assert.match(js,/onClose:\(\)=>\{disableMicrophone\(\);abortCurrent\(\);\}/);
 assert.match(pip,/button\.addEventListener\('click',\(\)=>/);assert.match(pip,/voiceButton\?\.addEventListener\('click'/);assert.match(pip,/capture:true/);assert.match(pip,/setActionHandler\('enterpictureinpicture'/);assert.match(js,/voiceButton:dom\.mic,isVoiceActive:\(\)=>state\.voiceWanted/);assert.match(pip,/allowAutomatic=false;restore\(\)/);
 assert.match(pip,/api\.requestWindow\(/);assert.match(pip,/win\.addEventListener\('pagehide'/);
 assert.match(pip,/root\.append\(head,portrait/);assert.match(pip,/marker\.replaceWith\(portrait\)/);
 assert.match(pip,/close\.addEventListener\('click',\(\)=>win\.close\(\)\)/);
 assert.doesNotMatch(pip,/getUserMedia|window\.open|visibilitychange/);
});

test('unsupported browser leaves the conversation and microphone untouched',async()=>{
 const {setupFloatingLia}=await import('../public/static/js/lia-floating.mjs');
 const original=globalThis.window;globalThis.window={};
 try{const button={disabled:false},notice={};setupFloatingLia({button,notice,portrait:{}});assert.equal(button.disabled,true);assert.match(notice.textContent,/Chrome ou Edge/);}
 finally{if(original===undefined)delete globalThis.window;else globalThis.window=original;}
});
