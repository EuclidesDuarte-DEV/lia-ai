import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {createScreenShare,screenQuestion} from '../public/static/js/lia-screen.mjs';
function mock(){
 const track=new EventTarget();track.readyState='live';track.stop=()=>{track.readyState='ended';};track.getSettings=()=>({displaySurface:'browser'});
 const stream={getTracks:()=>[track],getVideoTracks:()=>[track]};
 let requests=0,options;
 const media={getDisplayMedia:async o=>{requests++;options=o;return stream;}};
 const video={readyState:4,videoWidth:1920,videoHeight:1080,async play(){},pause(){}};
 const doc={createElement:tag=>tag==='video'?video:{getContext:()=>({drawImage(){}}),toDataURL:()=> 'data:image/jpeg;base64,AAAA'}};
 const share=createScreenShare({media,doc});
 return {share,track,media,doc,requests:()=>requests,options:()=>options};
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
test('materialized interface connects explicit PiP permission and screen controls',()=>{
 const js=readFileSync('public/static/js/app.js','utf8'),pip=readFileSync('public/static/js/lia-floating.mjs','utf8');
 assert.match(js,/Ativar acompanhamento/);assert.match(js,/screenShare\.freshFrame\(\)/);assert.match(js,/Concluir acompanhamento/);assert.match(js,/\/api\/workspace\/screen\/ask/);assert.match(pip,/screenControls\.toggle/);assert.match(pip,/screenControls\?\.stop/);
});

test('explicit full-display permission is accepted and new questions capture current frames',async()=>{
 const x=mock();x.track.getSettings=()=>({displaySurface:'monitor'});
 assert.equal(await x.share.start(),true);assert.match(await x.share.freshFrame(),/^data:image\/jpeg/);
 x.track.muted=true;assert.throws(()=>x.share.frame());
 x.track.muted=false;const pending=x.share.freshFrame();x.share.stop();await assert.rejects(pending,/Compartilhamento alterado/);
});
