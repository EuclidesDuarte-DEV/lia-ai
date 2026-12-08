import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('assistant starts with voice enabled and never waits for audio to show text',()=>{const html=readFileSync(new URL('../public/assistente.html',import.meta.url),'utf8');const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');assert.match(html,/id="cloudVoiceToggle" checked/);assert.ok(js.includes("voiceJob(phrase)"));assert.ok(js.includes("updateMessage(answer, result)"));assert.ok(js.includes("await speakLocal"));});

test('floating LIA uses user-activated native PiP, existing avatar and closes voice',()=>{
 const html=readFileSync(new URL('../public/assistente.html',import.meta.url),'utf8');
 const js=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 const pip=readFileSync(new URL('../public/static/js/lia-floating.mjs',import.meta.url),'utf8');
 assert.match(html,/id="liaFloatingButton"/);assert.match(html,/app.js\?v=floating10/);
 assert.match(js,/onClose:\(\)=>\{disableMicrophone\(\);abortCurrent\(\);\}/);
 assert.match(pip,/button\.addEventListener\('click',async/);
 assert.match(pip,/api\.requestWindow\(/);assert.match(pip,/win\.addEventListener\('pagehide'/);
 assert.match(pip,/root\.append\(head,portrait/);assert.match(pip,/marker\.replaceWith\(portrait\)/);
 assert.match(pip,/close\.addEventListener\('click',\(\)=>win\.close\(\)\)/);
 assert.doesNotMatch(pip,/getUserMedia|window\.open|visibilitychange/);
});
