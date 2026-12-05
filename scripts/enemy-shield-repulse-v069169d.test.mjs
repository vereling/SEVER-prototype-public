import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {engineMethods,gameModule} from "./game-test-support.mjs";
const {GUARD,SHIELD,HAMMER}=gameModule("tuning.ts");
const {frontDot,isFrontal}=gameModule("auditMath.ts");
const {heavyKnock}=gameModule("motor.ts");

test("enemy shields deflect only from the front; rear and side hits on the shield arm land normally",()=>{
 const reached=new Error("passed damage and repulsion");
 const C=engineMethods(["damageLimb","facesThreat","absorbShield"],{
  THREE,GUARD,SHIELD,frontDot,isFrontal,heavyKnock,isHero:()=>false,
  _fwd:new THREE.Vector3(),setForward(){throw reached;},shieldHeatGain:()=>.1,shieldShownHeat:()=>0,input:{}
 });
 const g=new C();
 Object.assign(g,{screen:"playing",shieldUp:(_,id)=>id==="leftArm",shieldArms:()=>["leftArm"],paintHeat(){},paintShieldDoor(){},limbVerb:(_,id)=>id==="leftArm"?"shield":"other"});
 const t={kind:"beta",x:0,z:0,yaw:Math.PI/2,limbs:{head:{attached:true},leftArm:{attached:true,hp:100,heat:0,max:100}},rig:{groups:{leftArm:{}}}};
 const attacker=(x,z)=>({x,z,alive:true,knockT:0,stun:0,recoilT:0,y:0,vx:0,vy:0,vz:0,left:{},right:{}});
 for(const kind of ["beta","alpha","gamma"])for(const [x,z,blocked] of [[3,0,true],[-3,0,false],[0,3,false]]){
  t.kind=kind;
  Object.assign(t.limbs.leftArm,{hp:100,heat:0});t.brace=false;
  const from=attacker(x,z);
  assert.throws(()=>g.damageLimb(t,"leftArm",20,from,true),e=>e===reached);
  assert.ok(Math.abs(t.limbs.leftArm.hp-(100-20*(blocked?GUARD.meleeScale:1)))<1e-8);
  assert.equal(t.brace,kind==="beta"&&blocked);
  assert.equal(Math.hypot(from.vx,from.vz)>0,blocked);
  assert.equal(from.stun>0,blocked);
 }
});

test("the shared hammer multiplier doubles player weapon hits only",()=>{
 const C=engineMethods(["playerHammerMul"],{HAMMER});const g=new C();
 assert.equal(g.playerHammerMul(true,true),2.5);
 assert.equal(g.playerHammerMul(false,true),1);
 assert.equal(g.playerHammerMul(true,false),1);
});
