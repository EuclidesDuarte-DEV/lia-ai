import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ABC,suggest,word,stabilizer,cuts,spelling,legacy} from '../public/static/js/lia-libras-core.mjs';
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
