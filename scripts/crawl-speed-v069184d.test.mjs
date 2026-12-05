import assert from "node:assert/strict";
import {test} from "node:test";
import {engineMethods,gameModule} from "./game-test-support.mjs";
const {crawlHammerSide}=gameModule("crawlHammer.ts");
const {KINDS}=gameModule("kinds.ts");
const E=engineMethods(["legs","arms","form","moveSpeed","driveSteps","crawlHammer","stopProneHammerMovement"],{crawlHammerSide});
const limb=attached=>({attached});
const f=(legs,arms=2)=>({kind:"zeta",alive:true,y:0,vx:0,vz:0,stepT:0,stepDur:0,
  limbs:{torso:limb(true),leftLeg:limb(legs>=1),rightLeg:limb(legs===2),leftArm:limb(arms>=1),rightArm:limb(arms===2)},
  left:{kind:"idle"},right:{kind:"idle"}});
const base=KINDS.zeta.speed*.75;
test("only Roger's playable legless crawl doubles; other builds and locomotion stay unchanged",()=>{
 const e=new E(),p=f(0); Object.assign(e,{screen:"playing",player:p});
 assert.equal(e.moveSpeed(p),KINDS.zeta.speed*.44*2*.75);
 assert.equal(e.moveSpeed(f(0)),KINDS.zeta.speed*.44*.75);
 for(const [u,k] of [[f(1),.96],[f(2),1],[f(0,0),1.28]]){e.player=u;assert.ok(Math.abs(e.moveSpeed(u)-base*k)<1e-9);}
 e.player=p;p.limbs.torso.attached=false;p.limbs.leftArm.attached=p.limbs.rightArm.attached=false;
 assert.equal(e.form(p),"roll");assert.equal(e.moveSpeed(p),base);
 e.screen="title";e.player=f(0);
 assert.equal(e.moveSpeed(e.player),KINDS.zeta.speed*.44*.75);
});
test("regular crawl still doubles and resumes after either prone hammer stops spinning",()=>{
 for(const side of ["left","right"]){
  const e=new E(),p=f(0);e.player=p;e.screen="playing";p[side]={kind:"idle",hammer:true,t:1};
  const tick=()=>{e.driveSteps(p,e.moveSpeed(p),0,true,false,1/60,false);e.stopProneHammerMovement(p);return p.vx;};
  e.screen="title";const prior=tick();p.vx=0;e.screen="playing";assert.ok(Math.abs(tick()-2*prior)<1e-10);
  p[side].kind="wind";assert.equal(tick(),0);
  p.limbs[side==="left"?"rightArm":"leftArm"].attached=false;assert.equal(tick(),0);
  p[side].kind="idle";assert.ok(tick()>0);
 }
});
