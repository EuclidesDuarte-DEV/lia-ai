import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ABC,suggest,word,stabilizer,cuts,spelling,legacy,readiness,signReader} from '../public/static/js/lia-libras-core.mjs';
const data=name=>JSON.parse(readFileSync(new URL('../public/static/libras/'+name+'.json',import.meta.url)));
const az=data('az'),words=data('words');
test('all 26 class centers roundtrip through the browser feature extractor',()=>{
 assert.equal(az.labels,ABC);
 for(const [i,group] of az.centers.entries()){
  assert.ok(group.some(center=>{
   const hand=Array.from({length:21},(_,j)=>[23-100*center[3*j],20+100*center[3*j+1],100*center[3*j+2]/.55]);
   return suggest(hand,az)===ABC[i];
  }),ABC[i]);
 }
 assert.equal(suggest([],az),'');
 assert.equal(suggest(Array(21).fill([0,0,0]),az),'');
});
test('holding a letter emits once and a deliberate release allows a repeat',()=>{
 const scan=stabilizer();
 const run=(c,start,n)=>Array.from({length:n},(_,i)=>scan(c,start+100*i,!!c)).join('');
 assert.equal(run('A',0,40),'A');assert.equal(run('',4000,2),'');assert.equal(run('A',4200,10),'');
 assert.equal(run('',5200,6),'');assert.equal(run('A',5800,9),'A');assert.equal(run('X',6700,2),'');
 assert.equal(run('B',6900,9),'B');
});
test('words require motion samples and only reviewed legacy models may load',()=>{
 assert.equal(words.labels.length,20);
 assert.equal(word(Array.from({length:45},()=>[]),words),'');
 assert.equal(word([],words),'');
 assert.throws(()=>legacy({approved_for_live_inference:false}));
 assert.throws(()=>legacy({...az,approved_for_live_inference:true}));
});
test('matches only the two private source files and preserves timing of every clip',()=>{
 const raw=cuts('d1e4e659b0b889d9fab9ce5bf1cfdee20fd0b26a55eba1af3863cb45d2a73863');
 const edited=cuts('78aeb795ffa0c1eb2f8cecd7f8b6dffde4b73824688a3b43466d3d8001a6550c');
 assert.equal(cuts('bad'),null);
 assert.equal(spelling('Olá, LIA! 123'),'OLA LIA');
 let time=0;
 for(const [i,c] of [...ABC].entries()){
  assert.equal(edited[c][0],time);time=edited[c][1];
  assert.ok(raw[c][0]>=3*i&&raw[c][1]<=3*i+3);
  assert.ok(Math.abs(raw[c][1]-raw[c][0]-(edited[c][1]-edited[c][0]))<1e-6);
 }
 assert.equal(time,1417/30);
});
test('standardization stays finite after export',()=>{assert.ok(words.scale.every(x=>x>0));assert.equal(words.weights[0].length,168);});

const handAt=x=>Array.from({length:21},(_,i)=>[x,i*6,0]);
test('two visible hands must be stable before signing and must not become the first sign',()=>{
 const gate=readiness(),a=handAt(50),b=handAt(300);
 assert.equal(gate([a],0),'waiting');
 assert.equal(gate([a,b],100),'holding');
 assert.equal(gate([a],250),'waiting');
 assert.equal(gate([b,a],350),'holding');
 assert.equal(gate([a,b],650),'holding');
 assert.equal(gate([a,b],850),'ready');
 assert.equal(gate([b,a],1350),'ready');
 assert.equal(gate([a,handAt(205)],1500),'reading');
 assert.equal(gate([],1800),'reading');
});
test('a stable letter is kept only once, with no second suggestion for the same movement',()=>{
 const scan=signReader({letter:()=> 'L',recognizeWord:()=>assert.fail('double counting')});
 const hand=handAt(44);
 const events=Array.from({length:21},(_,i)=>scan(i<14?[hand]:[],i*100));
 assert.deepEqual(events.filter(x=>x.letter),[{letter:'L'}]);
});
test('isolated signs end on release or timeout, require no button, and may abstain',()=>{
 let calls=0;
 const scan=signReader({letter:()=>'',recognizeWord:()=>++calls===1?'aluno':''});
 const hands=[handAt(10),handAt(350)];
 const events=Array.from({length:82},(_,i)=>scan(i<15||i>=22?hands:[],i*100));
 assert.deepEqual(events.filter(x=>x.word),[{word:'aluno'}]);
 assert.equal(events.filter(x=>x.uncertain).length,1);
 assert.equal(calls,2);
});
test('guest status works without optional avatar and voice diagnostics, including a failed retry',async()=>{
 const source=readFileSync(new URL('../public/static/js/app.js',import.meta.url),'utf8');
 const status=source.slice(source.indexOf('async function status()'),source.indexOf('function pretty('));
 let online=false;
 const dom={status:{classList:{toggle:(k,v)=>online=v,remove:()=>online=false},lastChild:{}}};
 const check=new Function('dom','state','fetchOk',status+';return status()');
 await check(dom,{},async()=>({json:async()=>({brain:{connected:true,model_installed:true}})}));
 assert.equal(online,true);assert.equal(dom.status.lastChild.textContent.trim(),'IA configurada');
 await check(dom,{},async()=>{throw Error('offline')});
 assert.equal(online,false);assert.equal(dom.status.lastChild.textContent.trim(),'Motor desconectado');
});

import {vocabulary} from '../public/static/js/lia-sign-practice.mjs';
import {createHash} from 'node:crypto';
test('fast O to I produces a single greeting without a trailing letter',()=>{
 const scan=signReader({letter:h=>h[0][0]===10?'O':'I',detectOi:true,recognizeWord:()=>''});
 const events=Array.from({length:22},(_,i)=>scan(i<15?[handAt(i<3?10:30)]:[],i*100));
 assert.deepEqual(events.filter(x=>x.letter||x.word),[{word:'oi',greeting:true}]);
});
test('personal signs need three examples and are forgotten on clear',()=>{
 const v=vocabulary(),sample=Array.from({length:10},(_,i)=>[handAt(i)]);
 v.begin('Olá');v.capture(sample);v.capture(sample);
 assert.equal(v.recognize(sample),'');
 v.capture(sample);assert.equal(v.recognize(sample),'olá');
 v.clear();assert.equal(v.recognize(sample),'');
});
test('published clips match the playback timeline',()=>{
 const file=readFileSync(new URL('../public/static/libras/lia-az-v132.mp4',import.meta.url));
 const hash=createHash('sha256').update(file).digest('hex');
 assert.equal(Object.keys(cuts(hash)).join(''),ABC);
});

import {phraseReader,extendedWord} from '../public/static/js/lia-libras-core.mjs';
test('phrase mode separates two holds without releasing the hands or repeating a word',()=>{
 const read=phraseReader({onlyWords:true,letter:()=>'',recognizeWord:f=>f[0][0][0][0]<150?'pessoa':'conversar'});
 const output=[];
 for(let i=0;i<63;i++){
  const event=read([handAt((i<32?40:250)+Math.min(i%32,6)*8)],i*100);
  if(event.word)output.push(event.word);
 }
 assert.deepEqual(output,['pessoa','conversar']);
});
test('the additional model rejects missing input, has matching features and excludes sábado',()=>{
 const model=data('extra133');
 assert.equal(model.added.length,13);
 assert.equal(model.added.includes('sábado'),false);
 assert.ok(model.added.every(l=>model.labels.includes(l)));
 assert.ok(model.weights.every(w=>w.length===168&&w.every(Number.isFinite)));
 assert.ok(model.scale.every(n=>n>0));
 assert.equal(extendedWord([[],[]],words,model),'');
});
test('an uncertain phrase segment ends without inventing a sign',()=>{
 const read=phraseReader({onlyWords:true,letter:()=>'',recognizeWord:()=>''});
 const events=Array.from({length:26},(_,i)=>read([handAt(55)],100*i));
 assert.equal(events.filter(e=>e.uncertain).length,1);
 assert.ok(events.every(e=>!e.word&&!e.letter));
});

import {cues,motion,recover,portuguese} from '../public/static/js/lia-motion.mjs';
test('pose is optional and never replaced by invented coordinates',()=>{
 const clips=Array.from({length:9},(_,i)=>[handAt(5+i)]);
 assert.equal(motion(clips,true),null);
 const m=data('motion134');
 assert.equal(motion(clips,false).length,m.hand.center.length);
 for(const c of clips)c.pose=[[5,1],[1,10],[120,10],[0,12],[123,13]];
 assert.equal(motion(clips,true).length,m.body.center.length);
 assert.equal(recover([],m),'');
 assert.ok(!m.allowed.includes('sábado'));
});
test('brow cue needs sustained bilateral movement and resets after losing face',()=>{
 const detect=cues(),face={faceLandmarks:[[]],faceBlendshapes:[{categories:['browOuterUpLeft','browOuterUpRight','browInnerUp'].map(categoryName=>({categoryName,score:.7}))}]};
 assert.equal(detect(face,0),'');assert.equal(detect(face,200),'');
 assert.equal(detect(face,420),'question');assert.equal(detect({},600),'');
 assert.equal(detect(face,800),'');
});
test('a head turn alone is not a shake',()=>{
 const detect=cues();
 const yaw=(x,t)=>detect({faceLandmarks:[{1:{x},33:{x:.3},263:{x:.7}}]},t);
 assert.equal(yaw(.38,0),'');assert.equal(yaw(.62,280),'');
 assert.equal(yaw(.38,540),'negative');
});
test('Portuguese suggestions preserve known roles and reject incomplete rewrites',()=>{
 assert.equal(portuguese('pessoa surdo conversar','question'),'A pessoa surda conversa?');
 assert.equal(portuguese('professor ajudar aluno','negative'),'O professor não ajuda o aluno.');
 assert.equal(portuguese('aluno conversar professor'),'O aluno conversa com o professor.');
 assert.equal(portuguese('aluno dançar mãe'),'');
 assert.equal(portuguese('professor máquina','negative'),'');
});

test('an unavailable motion model preserves the hand result and rest vetoes a guess',()=>{
 const clips=Array.from({length:8},(_,i)=>[handAt(20+i)]);
 assert.equal(recover(clips,null,'aluno'),'aluno');
 const model=data('motion134');
 const hand={...model.hand,radius:1000,bias:model.hand.labels.map(l=>l==='neutro'?10000:0)};
 assert.equal(recover(clips,{...model,hand},'aluno'),'');
});
