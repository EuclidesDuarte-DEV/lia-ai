import test from 'node:test';
import assert from 'node:assert/strict';
import {trainer} from '../public/static/js/lia-gestures.mjs';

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
