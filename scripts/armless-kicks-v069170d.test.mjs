import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {engineMethods,gameModule} from "./game-test-support.mjs";
const {buildRobot}=gameModule("robot.ts");
const {kickShape}=gameModule("anim.ts");
const {applyHangingPose}=gameModule("rig.ts");
const Probe=engineMethods(["controlArmlessKick","tryEnemyKick","driveKick","anyArm","isHeadless","poseKick","tickKick","resolveKickHit","footContactWorld"],{
 THREE,kickShape,applyHangingPose,CHIP:{kickHp:1,kickHeat:.025},
 wrapPi:a=>Math.atan2(Math.sin(a),Math.cos(a)),approach2:(vx,vz)=>({vx:vx*.5,vz:vz*.5}),
 _fwd:new THREE.Vector3(),_right:new THREE.Vector3(),_hit:new THREE.Vector3(),
 setForward:(y,v)=>v.set(Math.sin(y),0,Math.cos(y)),setRight:(y,v)=>v.set(Math.cos(y),0,-Math.sin(y))
});
const part=attached=>({attached,heat:0});
function unit(kind,head=true,left=true,right=true) {
 return {kind,alive:true, x:0,y:0,z:0,yaw:0,vx:0,vz:0,vy:0,aiLock:0,
  stun:0,knockT:0,downT:0,getupT:0,shoveT:0,dodgeT:0,brace:true,
  // Unattached holders may still carry a weapon/release state; they can't own the kick.
  left:{kind:"beam"},right:{kind:"wind"},leftKick:{kind:"idle"},rightKick:{kind:"idle"},
  limbs:{torso:part(true),head:part(head),leftArm:part(false),rightArm:part(false),leftLeg:part(left),rightLeg:part(right)},
  rig:buildRobot(kind)
 };
}
function setup() {
 const target={x:0,z:1.36,alive:true,iframes:0,rig:{radius:.5}},damage=[];
 const g=Object.assign(new Probe(),{screen:"playing",moveSpeed:()=>3,
  driveSteps:(u,x,z)=>{u.vx=x;u.vz=z;},moveClipped:(u,dt)=>{u.x+=u.vx*dt;u.z+=u.vz*dt;},
  tickGravity(){},syncRoot(){},sndU:()=>({swing(){}}),riseHeat(){},
  hitTargets:()=>[target],chestY:()=>1,pickKickLimb:()=>"torso",
  damageLimb:(_t,limb,damageDone)=>damage.push([limb,damageDone]),
  connectRecoil(){},chipOnHit(){}
 });
 return {g,target,damage};
}
test("headed Beta and blind Gamma with a single grounded leg play the shared pose and fire one full kick",()=>{
 for(const [kind,head,side] of [["beta",true,"left"],["gamma",false,"right"],["alpha",false,"left"],["delta",true,"right"]]){
  const {g,target,damage}=setup(),u=unit(kind,head,side==="left",side==="right"),kick=u[side+"Kick"];
  u.y=.065; // Ordinary near-deck settling, not an airborne move.
  assert.ok(g.controlArmlessKick(u,target,1/60));assert.equal(kick.kind,"kick");
  assert.equal(u.brace,false);
  const thigh=u.rig[side+"Leg"],rest=thigh.quaternion.clone();
  g.tickKick(u,kick,side,.10);g.poseKick(u,side);
  assert.ok(thigh.quaternion.angleTo(rest)>.35);assert.deepEqual(damage,[]);
  g.tickKick(u,kick,side,.03);g.tickKick(u,kick,side,.03);
  assert.deepEqual(damage,[["torso",22]]);
 }
});
test("armless headed bodies close the dead zone; blind bodies only press along their existing bearing",()=>{
 const {g,target}=setup(),headed=unit("beta");target.z=3;
 assert.ok(g.controlArmlessKick(headed,target,.08));assert.ok(headed.z>.2&&headed.leftKick.kind==="idle");
 const blind=unit("gamma",false);target.x=.4;target.z=1.98;
 assert.ok(g.controlArmlessKick(blind,target,.08));assert.equal(blind.yaw,0);assert.equal(blind.x,0);assert.ok(blind.z>0);
 for(const [x,z] of [[1.7,0],[0,-1.7],[0,2.8]]) {
  target.x=x;target.z=z;assert.equal(g.controlArmlessKick(unit("gamma",false),target,.08),false);
 }
 target.x=0;target.z=1.3;
 const airborne=unit("beta");airborne.y=.4;assert.equal(g.controlArmlessKick(airborne,target,.08),false);
 assert.equal(g.controlArmlessKick(unit("alpha",true,false,false),target,.08),false);
});
