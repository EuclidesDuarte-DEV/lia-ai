import test from 'node:test';
import assert from 'node:assert/strict';
import {trainer,mobilePointer,gestureDwell,gestureHitTarget} from '../public/static/js/lia-gestures.mjs';

function sample(x,y,gap=60){
 const points=Array.from({length:21},()=>({x,y:y+100}));
 points[0].y=y+210;points[8]={x,y};points[4]={x:x+gap,y};
 return points;
}
test('A release on each target completes the exercise only once',()=>{
 const update=trainer();
 let t=100;
 for(let i=0;i<3;i++){
  const {target:{x,y}}=update(undefined,640,480,t+=100);
  const frame=gap=>update(sample(x,y,gap),640,480,t+=100);
  assert.equal(frame(64).onTarget,true);
  assert.equal(frame(19).score,i);
  assert.equal(frame(19).score,i);
  const result=frame(55);
  assert.equal(result.score,i+1);
  assert.equal(result.complete,i===2);
 }
});
test('Tracking loss, timeouts, off-target and unarmed pinches cannot score',()=>{
 const update=trainer(),frame=(gap,time,x=320)=>update(gap&&sample(x,220,gap),640,480,time);
 for(const frames of [
  [[14,0],[67,130]],
  [[70,200],[14,270],[null,320],[67,390]],
  [[70,450],[14,570],[70,1300]],
  [[70,1500,160],[14,1590,160],[67,1690,160]],
  [[70,1800],[14,1920],[70,1935]]
 ]){
  for(const args of frames)assert.equal(frame(...args).score,0);
 }
});

test('Mobile pointer clicks on a short pinch and release, once',()=>{
 const update=mobilePointer();
 const hand=sample(.5,.2,60).map(p=>({x:p.x/640,y:p.y/480}));
 hand[0].y=.8;hand[9].y=.5;hand[5].x=.3;hand[17].x=.6;
 hand[6].y=.35;hand[8].y=.15;hand[4].x=.9;hand[4].y=.15;
 const pinch=hand.map(p=>({...p}));
 pinch[4].x=pinch[8].x+.02;pinch[4].y=pinch[8].y;
 assert.equal(update(hand,100).click,false);
 assert.equal(update(pinch,200).click,false);
 assert.equal(update(pinch,300).click,false);
 assert.equal(update(hand,400).click,true);
 assert.equal(update(hand,500).click,false);
 assert.equal(update(pinch,600).click,false);
 assert.equal(update(hand,800).click,true);
});

test('Pointing at one target activates it once per visit',()=>{
 const dwell=gestureDwell(),a={},b={};
 assert.equal(dwell(a,100).click,false);
 assert.equal(dwell(a,500).click,false);
 assert.equal(dwell(a,750).click,true);
 assert.equal(dwell(a,1000).click,false);
 assert.equal(dwell(b,1100).click,false);
 assert.equal(dwell(b,1750).click,true);
 assert.equal(dwell(null,1800).click,false);
 assert.equal(dwell(a,1900).click,false);
 assert.equal(dwell(a,2550).click,true);
});

test('Gesture hit target selects the exact custom button under cursor',()=>{
 const button={disabled:false,getClientRects:()=>[{}],getAttribute:()=>null,closest:()=>null};
 const icon={tagName:'SVG',closest:selector=>selector.includes('[data-action]')?button:null};
 const doc={getElementById:()=>null,elementsFromPoint:()=>[icon]};
 assert.equal(gestureHitTarget(doc,40,70),button);
});
test('Gesture hit target does not select buttons behind cross-origin frames',()=>{
 const frame={tagName:'IFRAME',closest:()=>null,get contentDocument(){throw new Error('cross-origin');}};
 const doc={getElementById:()=>null,elementsFromPoint:()=>[frame]};
 assert.equal(gestureHitTarget(doc,40,70),null);
});

test('Mobile pointer pinch drag scrolls and release does not click',()=>{
 const control=mobilePointer();
 const hand=(x,y,gap)=>{const p=Array.from({length:21},()=>({x:.5,y:.5}));p[0]={x:.5,y:y+.20};p[9]={x:.5,y:y+.12};p[5]={x:.42,y:y+.08};p[17]={x:.58,y:y+.08};p[8]={x,y};p[4]={x:x+gap,y};return p;};
 control(hand(.5,.4,.18),100);
 control(hand(.5,.4,.025),220);
 control(hand(.5,.58,.025),340);
 const drag=control(hand(.5,.64,.025),420);
 assert.equal(drag.dragging,true);
 assert.ok(drag.dragDelta>0);
 const release=control(hand(.5,.64,.18),520);
 assert.equal(release.click,false);
});

test('Small hand jitter during pinch still registers a click',()=>{
 const control=mobilePointer();
 const hand=(y,gap)=>{const p=Array.from({length:21},()=>({x:.5,y:.5}));p[0]={x:.5,y:y+.20};p[9]={x:.5,y:y+.12};p[5]={x:.42,y:y+.08};p[17]={x:.58,y:y+.08};p[8]={x:.5,y};p[4]={x:.5+gap,y};return p;};
 control(hand(.4,.18),100);
 control(hand(.4,.025),200);
 const jitter=control(hand(.46,.025),320);
 assert.equal(jitter.dragging,false);
 const release=control(hand(.46,.18),430);
 assert.equal(release.click,true);
});
