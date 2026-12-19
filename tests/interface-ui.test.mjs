import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const load=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Interface 28 reuses all original interactive IDs and avatar assets without duplication',()=>{
 const h=load('public/assistente.html');
 for(const id of ['composer','userInput','chat','attachButton','chatFileInput','sendButton','portrait','clipA','clipB','neuralVideo','micButton','stopButton','stateLabel','replayVoiceButton','liaFloatingButton','cloudVoiceToggle','advancedTools','liaCapabilitiesButton','settingsButton','clearButton','liaReferenceSearch','liaSidebar','liaAvatarPanel','liaThemeToggle','liaHistorySearch','liaRecentList','liaAutoFloat'])assert.equal((h.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
 assert.match(h,/src="\/static\/img\/lia-lovable-poster.jpg"/);assert.ok(h.indexOf('class="conversation"')<h.indexOf('class="studio"'));
 assert.ok(h.indexOf('</form>')<h.indexOf('class="chat-suggestions"'));assert.match(h,/lia-interface.css\?v=28/);assert.match(h,/app.js\?v=interface28/);
 assert.match(h,/maxlength="6000"/);
});
test('Interface 28 sidebar uses actual chat DOM and clear history confirmation; layout and themes are responsive',()=>{
 const js=load('public/static/js/lia-interface.mjs'),app=load('public/static/js/app.js'),css=load('public/static/css/lia-interface.css');
 assert.match(js,/querySelectorAll\('\.message\.user'\)/);assert.match(js,/msg\.scrollIntoView/);assert.match(js,/by\('clearButton'\)\.click/);assert.match(app,/confirm\('Apagar o histórico da LIA/);
 assert.match(js,/lia-conversation-cleared/);assert.match(js,/template\.cloneNode\(true\)/);assert.match(js,/media\.addEventListener\('change'/);assert.match(css,/max-width:880px/);assert.match(css,/data-theme=dark/);assert.match(css,/data-avatar=closed/);assert.match(app,/liaAutoFloat'\)\?\.checked/);assert.doesNotMatch(app,/floatingLia\?\.autoOpen/);assert.match(css,/object-fit:contain!important/);assert.match(css,/\.lia-voice-options\[open\]/);
});

test('Clean chat keeps creation privacy controls collapsed and removes technical avatar labels',()=>{
 const h=load('public/assistente.html');
 const panel=h.match(/<details class="lia-video-permissions">[\s\S]*?<\/details>/)?.[0];
 assert.ok(panel);assert.match(panel,/<summary>Criação e privacidade<\/summary>/);
 assert.match(panel,/id="liaReferenceSearch" type="checkbox"/);
 assert.match(panel,/id="liaVideoPhotoConsent" type="checkbox"/);
 assert.match(panel,/Hugging Face/);assert.match(panel,/Openverse e Wikimedia Commons/);
 assert.doesNotMatch(h,/V2\.0 Interface 28 · Vídeo 43|V2\.0 Neural 22/);
 assert.doesNotMatch(h,/<summary>Vídeos: motor próprio e Hugging Face<\/summary>/);
});

test('guest client does not require login before visitor bootstrap and serves a fresh script',()=>{
 const h=load('public/assistente.html'),js=load('public/portal-assets/lia-access.js');
 assert.match(h,/lia-access\.js\?v=guest-auto-r2/);
 assert.match(js,/function blocked\(\)\{if\(!session\.authenticated&&session\.requires_account===true&&!session\.guest_available\)/);
 assert.match(js,/call\('\/api\/access\/guest',\{method:'POST'\}\)/);
 assert.doesNotMatch(js,/if\(!session\.authenticated&&session\.remaining===0\)\{openModal/);
});

test('responsive focus50 supports landscape tablets, visual viewport resizing and unboxed chat',()=>{
 const css=load('public/static/css/lia-interface.css'),js=load('public/static/js/lia-interface.mjs'),html=load('public/assistente.html');
 assert.match(css,/max-width:1366px.*pointer:coarse/);
 assert.match(css,/\.lia-interface \.conversation\{min-width:0!important;min-height:0!important;border-radius:0!important/);
 assert.match(js,/removeProperty\('--lia-view-height'\)/);
 assert.match(html,/28-focus2/);
});

test('Premium R1 uses local vector icons, real conversation navigation and server-derived plan',()=>{const js=load('public/static/js/lia-interface.mjs'),css=load('public/static/css/lia-interface.css'),h=load('public/assistente.html');assert.match(h,/premium-r2/);assert.match(js,/createElementNS/);assert.match(js,/s\.plan\?\.tier==='premium'/);assert.match(js,/s\.authenticated===true&&!s\.guest/);assert.match(js,/b\.onclick=\(\)=>navigate\(item\.id\)/);assert.match(css,/lia-premium-profile/);assert.match(css,/prefers-reduced-motion/);});

test('Premium R2 integrates real screen controls with the composer and preserves explicit mobile video mode',()=>{
 const h=load('public/assistente.html'),app=load('public/static/js/app.js'),js=load('public/static/js/lia-interface.mjs'),css=load('public/static/css/lia-interface.css');
 assert.match(h,/premium-r2/);assert.ok(app.includes('dom.composer.after(screenBar)'));assert.ok(app.includes('technicalDetails.append(technicalTitle,universalStatus)'));assert.ok(app.includes('screenControls.bind(companion,screenNotice)'));assert.ok(app.includes('visionTrigger?.classList.add'));assert.ok(js.includes("previewImage.src='/static/img/lia-lovable-poster.jpg'"));assert.ok(js.includes("body.dataset.premiumVideo='open'"));assert.ok(js.includes("by('liaAvatarClose').click()"));assert.ok(css.includes('data-keyboard=open][data-premium-video=open]'));assert.ok(css.includes('grid-template-columns:repeat(2,minmax(0,1fr))'));
});

test('Neural memory is absent from the main navigation but accessible in privacy settings',()=>{
 const h=load('public/assistente.html');
 const sidebar=h.match(/<aside class="lia-sidebar"[\s\S]*?<\/aside>/)?.[0];
 const privacy=h.match(/<details class="lia-video-permissions">[\s\S]*?<\/details>/)?.[0];
 assert.ok(sidebar);assert.ok(privacy);
 assert.doesNotMatch(sidebar,/href="\/neural"|Memória Neural|Memória privada/);
 assert.match(privacy,/<a id="liaMemoryPreferences" href="\/neural">Gerenciar memória e personalização<\/a>/);
});

test('V58 stores only the effort and scopes external approval to one typed submission',async()=>{
 const {createChoice}=await import('../public/static/js/lia-provider-choice.mjs');
 let saved='';
 const storage={getItem:()=>saved,setItem:(k,v)=>{saved=v}};
 const choice=createChoice(storage);
 assert.deepEqual(choice.current(),{provider:'lia',effort:'auto'});
 choice.select('xhigh','astra');
 assert.deepEqual(choice.take(false),{provider:'lia',effort:'xhigh'});
 assert.deepEqual(choice.take(true),{provider:'astra',effort:'xhigh',confirm_external:true});
 assert.deepEqual(choice.take(true),{provider:'lia',effort:'xhigh'});
 choice.select('max','astra');assert.equal(saved,'max');
 assert.deepEqual(createChoice(storage).current(),{provider:'lia',effort:'max'});
 choice.clearExternal();assert.equal(choice.take(true).provider,'lia');
 const app=load('public/static/js/app.js');
 assert.match(app,/chatOptions=reasoningChoice\.take\(false\)/);
 assert.equal((app.match(/reasoningChoice\.take\(true\)/g)||[]).length,1);
 const start=app.indexOf("fetchOk('/api/chat'");
 assert.ok(start>0);
 assert.match(app.slice(start,start+600),/\.\.\.chatOptions,message/);
 assert.doesNotMatch(app.slice(start,start+600),/history: context/);
 assert.doesNotMatch(app.slice(app.indexOf("fetchOk('/api/assistant/route'"),app.indexOf("fetchOk('/api/assistant/route'")+520),/confirm_external|chatOptions|lia-provider-choice/);
});
