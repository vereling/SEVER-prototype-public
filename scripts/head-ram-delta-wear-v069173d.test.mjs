import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {engineMethods,gameModule} from "./game-test-support.mjs";

const {KINDS}=gameModule("kinds.ts");
const {copyLimbs}=gameModule("unit.ts");
const {MOVE,GUARD}=gameModule("tuning.ts");
const Probe=engineMethods(["checkRamHits","pickRamLimb","damageLimb","wearLimb"],{
 THREE,MOVE,GUARD,input:{},juggleOn:false,juggleFull:false,
 _limb:new THREE.Vector3(),_fwd:new THREE.Vector3(),_wp:new THREE.Vector3(),
 gameAudio:{},setForward:(_yaw,out)=>out.set(0,0,1),
 limbWorldPos:(_rig,_id,out)=>out.set(0,2,0),detachLimb:()=>null,
 nuance:()=>({glance:0}),pieceName:()=> "PART",jabKnock:()=>({vx:0,vz:0,knockT:0})
});
function unit(kind){
 return {kind,id:kind,alive:true,x:0,y:0,z:0,yaw:0,ramDx:0,ramDz:1,
  vx:0,vz:0,vy:0,stun:0,aiLock:0,downT:0,getupT:0,limbs:copyLimbs(KINDS[kind].hp,kind),
  rig:{groups:{}},left:{},right:{}};
}
function scene(enemy){
 const p=unit("zeta"),g=Object.assign(new Probe(),{
  screen:"playing",player:p,enemies:[enemy],ramHitIds:new Set(),trauma:0,severs:0,score:0,
  ramContact:()=>true,ramPoint:(u,v)=>v.set(u.x,2,u.z),markHeadless(u){u.headless=true;},
  absorbShield:(_u,id)=>id,shieldUp:()=>false,shieldPlanted:()=>false,windArmor:()=>false,
  legs:()=>2,arms:()=>2,paintHeat(){},pushHud(){},burst(){},popStrike(){},addFloater(){},
  killLeglessBeta:()=>false,sndU:()=>({limbBreak(){}}),meleeHitCue:()=>()=>{}
 });
 return {p,g};
}

for(const cool of [false,true])test("three separate clean Epsilon head rams"+(cool?" with full cooling":" back to back"),()=>{
 const e=unit("epsilon"),{p,g}=scene(e);
 p.limbs.torso.attached=false;
 assert.equal(e.limbs.head.hp,300);
 for(let n=1;n<=3;n++){
  if(cool)e.limbs.head.heat=0;
  g.ramHitIds.clear();
  g.checkRamHits(p);
  const hp=e.limbs.head.hp;assert.equal(e.limbs.head.attached,n<3);
  if(n<3){g.checkRamHits(p);assert.equal(e.limbs.head.hp,hp,"same dash hits once");}
 }
 assert.equal(e.limbs.head.hp,0);assert.equal(e.headless,true);
});

test("headed Delta's heat wear cannot sever an arm, but incoming attacks still can",()=>{
 const e=unit("delta"),{p,g}=scene(e),a=e.limbs.leftArm;
 a.hp=2;
 for(let n=0;n<3;n++)g.wearLimb(e,"leftArm",30);
 assert.equal(a.hp,1);assert.equal(a.attached,true);
 g.damageLimb(e,"leftArm",2,p,true,false,0,false,undefined,()=>{});
 assert.equal(a.attached,false);
 e.limbs.head.attached=false;
 e.limbs.rightArm.hp=2;
 g.wearLimb(e,"rightArm",30);
 assert.equal(e.limbs.rightArm.attached,false,"protection ends on decapitation");
});
