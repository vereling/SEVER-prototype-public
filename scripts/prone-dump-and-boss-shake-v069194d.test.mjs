import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {engineMethods,gameModule,gameSource} from "./game-test-support.mjs";
const {armVerb}=gameModule("types.ts");
const E=engineMethods(["stopOneArmCrawlAttack","oneArmCrawl","form","arms","legs","tickArm","applyBossCameraShake"],{THREE,armVerb});
function setup(legs=0){
 const at=attached=>({attached,source:"delta",arm:"hammer"}), arm={kind:"heavy",hammer:true,t:0,hitDone:false,landed:false,cool:0};
 const p={alive:true,kind:"zeta",knockT:0,shoveT:0,left:arm,right:{kind:"idle"},limbs:{leftArm:at(true),rightArm:at(false),leftLeg:at(legs>0),rightLeg:at(legs>1),torso:at(true)}};
 const e=Object.assign(new E(),{player:p,screen:"playing",attackDur:()=>.5,armIsSword:()=>false,cookArm(){},resolveHits(){this.hits++;return this.lands;},hits:0,lands:false});
 return {p,e,arm};
}
test("prone uppercut retains contact, unlocks on hit or miss, and plays only a short follow-through",()=>{
 for(const lands of [true,false]){
  const {p,e,arm}=setup();e.lands=lands;
  p.vx=3;p.vz=2;e.stopOneArmCrawlAttack(p);assert.equal(p.vx,0);
  for(let i=0;i<4;i++)e.tickArm(p,arm,.05,true);
  assert.equal(e.hits,1);assert.equal(arm.t,.2);assert.equal(arm.kind,"heavy");
  p.vx=3;e.stopOneArmCrawlAttack(p);assert.equal(p.vx,3);
  e.tickArm(p,arm,.05,true);assert.ok(Math.abs(arm.t-.35)<1e-9);
  e.tickArm(p,arm,.05,true);assert.equal(arm.kind,"idle");assert.equal(e.hits,1);
 }
 const {p,e,arm}=setup(2);for(let i=0;i<7;i++)e.tickArm(p,arm,.05,true);assert.equal(arm.kind,"heavy");
 const source=gameSource("engine.ts");
 assert.match(source,/this\.proneDumpFollowThrough\(p, p\.left\)[^\n]+p\.lungeT = 0;\s*if \(this\.tickLunge/);
});
test("only active beam sustain gets a tiny vibration, ground impact is stronger, and preferences zero both",()=>{
 const e=new E();Object.assign(e,{bossMode:true,bossShakeClock:0,bossSlamShake:0,camera:{position:new THREE.Vector3(),fov:60},containCamera(){},bossEncounter:{phase:"beam"},bossAttack:{frame:{kind:"charge",u:.5}}});
 e.applyBossCameraShake(.01,true);assert.equal(e.camera.position.length(),0);
 e.bossAttack.frame.kind="fire";e.applyBossCameraShake(.01,true);const small=e.camera.position.length();
 assert.ok(small>.0001 && small<.009);assert.equal(e.camera.fov,60);
 e.camera.position.set(0,0,0);e.bossEncounter.phase="exposed";e.bossSlamShake=.40;e.applyBossCameraShake(.01,true);
 assert.ok(e.camera.position.length()>.5);
 e.camera.position.set(0,0,0);e.bossSlamShake=0;e.bossIgnitionShake=.20;
 e.applyBossCameraShake(.01,true);assert.ok(e.camera.position.length()>.12);
 assert.ok(e.bossIgnitionShake < .20);
 
 e.camera.position.set(0,0,0);e.applyBossCameraShake(.01,false);assert.equal(e.camera.position.length(),0);
 const source=gameSource("engine.ts");
 assert.match(source,/if\(event==="slam"\) \{\s*this\.bossSlamShake = \.40/);
});
