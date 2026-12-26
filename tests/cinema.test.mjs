import test from 'node:test';
import assert from 'node:assert/strict';
import {ideas,studioRequest} from '../public/static/js/lia-cinema.mjs';
import {classifyVideoMotion} from '../public/static/js/lia-video-motion.mjs';
import {modernVideoProfile} from '../src/free-video.mjs';
import {compatibleScene} from '../src/scene-constraints.mjs';
import {visualPrompt,referenceMotionPrompt} from '../src/media-quality.mjs';

const shot={scene:ideas[0].text,duration:'4',quality:'quality',aspect:'landscape',camera:'follow'};
test('Studio presets direct subject physics without sending any illustration',()=>{
 const cues=[/paw plants/,/Foam follows/,/wheel rotation/];
 for(const [i,idea] of ideas.entries()){
  const {prompt,options}=studioRequest({...shot,scene:idea.text,camera:idea.camera});
  assert.deepEqual(options,{duration:4,quality:'quality',aspect:'landscape',contextConsent:false,studioTextOnly:true});
  const text=visualPrompt(prompt,'video');
  assert.ok(text.startsWith(idea.text));
  assert.match(text,cues[i]);
  assert.match(referenceMotionPrompt(prompt),cues[i]);
  assert.ok(text.length<=2048);
  assert.match(text,i===1?/Locked-off camera/:/Track smoothly/);
 }
});
test('An explicit camera takes precedence, and missing images never trigger rendering',()=>{
 const scene='Uma onda quebra no mar. Câmera fixa.';
 assert.equal(studioRequest({...shot,scene}).prompt,scene);
 assert.doesNotMatch(visualPrompt(scene,'video'),/Track smoothly|physical push/);
 assert.match(studioRequest({...shot,scene:'Anime a foto anexada'}).error,/anexe/);
 for(const bad of [{camera:'custom'},{scene:'vazio'},{duration:'12'},{quality:'paid'},{aspect:'bad'}])assert.ok(studioRequest({...shot,...bad}).error);
});
test('Rendering respects stylized shots, inanimate scenes, exclusions, and bounded profiles',()=>{
 assert.doesNotMatch(visualPrompt('Raposa de aquarela caminhando','video'),/Live-action optics|fur markings/);
 assert.doesNotMatch(visualPrompt('Carro estacionado no jardim, sem movimento','video'),/wheel rotation/);
 assert.doesNotMatch(visualPrompt('Uma colher de prata gira','video'),/wheel rotation|paw plants|wings|skin|feet/);
 assert.equal(compatibleScene('raposa na floresta','a wolf walking alone'),false);
 assert.equal(compatibleScene('uma onda no mar sem carros','a car crosses the beach'),false);
 assert.equal(compatibleScene('cupê amarelo','a yellow car on the coast'),true);
 assert.equal(modernVideoProfile('hd','square').width,768);
 for(const speed of ['fast','quality','hd'])for(const shape of ['landscape','portrait','square']){
  const {height,width}=modernVideoProfile(speed,shape);
  assert.ok([height,width].every(n=>n%64===0&&n>=512));
  assert.equal(Math.sign(width-height),{portrait:-1,landscape:1,square:0}[shape]);
 }
});
const frame=(shift=0,light=0,edge=0)=>Uint8Array.from({length:1024},(_,i)=>{
 const x=i%32,y=i>>5;
 return 40+((x+shift)*31+y*29+(x+shift)*y*13)%100+light+(x<4&&y>=6&&y<26?edge:0);
});
test('Motion QA separates exposure flicker, a hard cut, one-pixel pans and action near an edge',()=>{
 const a=frame(),b=frame(15);
 assert.equal(classifyVideoMotion([a,frame(0,32),a,frame(0,40),a]),'low');
 assert.equal(classifyVideoMotion([a,a,a,b,b,b,b]),'low');
 assert.equal(classifyVideoMotion([a,frame(1,5),frame(2,10)]),'camera');
 assert.equal(classifyVideoMotion([a,frame(0,0,80),a,frame(0,0,60)]),'motion');
});
