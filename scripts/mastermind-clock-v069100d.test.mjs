import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {engineMethods,gameModule} from './game-test-support.mjs';
const {BossEncounter}=gameModule('bossEncounter.ts');
function probe(frame,screen='playing'){
 const input={sample:()=>({ix:0,iy:0,lookX:0,lookY:0,rateX:0,rateY:0}),pauseEdge:false};
 const C=engineMethods(['stepFrame'],{input,THREE,FIXED:1/60,applyPauseInput:s=>input.pauseEdge?(s==='paused'?'playing':'paused'):s,LOOK:{camSens:1},mouseViewPitch:()=>0});
 const e=new BossEncounter();e.enter('consumeOpen');const physics=[];let resets=0;
 const g=Object.assign(new C(),{disposed:false,timer:{update(){},getDelta:()=>frame},fpsFrames:0,fpsT:0,renderGovernor:{sample:()=>false},screen,lockGrace:0,camWhipT:0,camYaw:0,camPitch:0,lookScale:1,stickScale:1,slowMo:0,bossMode:true,bossEncounter:e,bossFeeding:{reset(){resets++;}},bossRoutes:new Map(),acc:0,pushHud(){},fixed(dt){physics.push(dt);},present(){},resume(){this.screen='playing';},pause(){this.screen='paused';}});
 return{g,e,input,physics,resets:()=>resets};
}
test('actual frame scheduling keeps consume within one real frame of20s at varied rates and slow motion',()=>{
 for(const frame of [1/60,.095,.15,1])for(const slow of [0,2]){
  const {g,e,physics}=probe(frame);g.slowMo=slow;let wall=0;
  while(e.phase!=='rest'&&wall<30){g.stepFrame();wall+=frame;}
  assert.ok(wall>=20-1e-8&&wall<=20+frame+1e-8,`${frame}/${slow}: ${wall}`);
  assert.ok(physics.every(dt=>dt<=1/60+1e-8),'physics timestep was widened');
  if(slow)assert.ok(physics.some(dt=>Math.abs(dt-.22/60)<1e-8),'combat slow motion was removed');
 }
});
test('actual frame resume never charges five paused seconds to consume',()=>{
 const {g,e,input}=probe(5,'paused');e.time=1;
 g.stepFrame();assert.equal(e.consumeElapsed,1);
 input.pauseEdge=true;g.stepFrame();assert.equal(g.screen,'playing');assert.equal(e.consumeElapsed,1);
 input.pauseEdge=false;g.timer.getDelta=()=>.1;g.stepFrame();assert.ok(Math.abs(e.consumeElapsed-1.1)<1e-8);
});
test('active hitch crossing feed close cleans feeding once without extra physics catchup',()=>{
 const {g,e,physics,resets}=probe(4);e.enter('consume');e.time=13;
 g.stepFrame();assert.equal(e.phase,'rest');assert.equal(resets(),1);assert.equal(physics.length,5);
});
test('entering pause accounts for the preceding active interval, then freezes subsequent paused time',()=>{
 const {g,e,input}=probe(5);e.time=1;input.pauseEdge=true;
 g.stepFrame();assert.equal(g.screen,'paused');assert.equal(e.consumeElapsed,6,'the preceding five active seconds must not replay on resume');
 input.pauseEdge=false;g.stepFrame();assert.equal(e.consumeElapsed,6,'paused interval must remain frozen');
 input.pauseEdge=true;g.stepFrame();assert.equal(g.screen,'playing');assert.equal(e.consumeElapsed,6,'resume must not charge paused interval');
});
