import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {engineMethods,gameModule} from "./game-test-support.mjs";
const {KINDS}=gameModule("kinds.ts");
const {copyLimbs}=gameModule("unit.ts");
const input={attackDown:true};
const Probe=engineMethods(["damageLimb","pairStop","jabLock","windImmune","dropLockedAttacks","tickPairStops","driveHeadRam","knockdown"],{
 THREE,input,juggleOn:false,juggleFull:false,
 ...gameModule("tuning.ts"),...gameModule("combat.ts"),...gameModule("motor.ts"),
 _limb:new THREE.Vector3(),_fwd:new THREE.Vector3(),_right:new THREE.Vector3(),
 gameAudio:{},setForward:(_yaw,out)=>out.set(0,0,1),
 limbWorldPos:(_rig,_id,out)=>out.set(0,1,0)
});
function unit(kind){
 return {kind,id:kind,alive:true,x:0,y:0,z:0,yaw:0,vx:0,vy:0,vz:0,stun:0,hitStop:0,stunLock:0,knockT:0,
  aiLock:0,downT:0,getupT:0,shoveT:0,ramT:0,headEscapeT:0,headControlReady:false,
  limbs:copyLimbs(KINDS[kind].hp,kind),rig:{groups:{}},left:{kind:"idle"},right:{kind:"idle"}};
}
function fixture(detached=true){
 const p=unit("zeta"),enemy=unit("epsilon"),other=unit("delta"),enemies=[enemy,other];
 if(detached)for(const [id,limb] of Object.entries(p.limbs))limb.attached=id==="head";
 const g=Object.assign(new Probe(),{screen:"playing",player:p,enemies,huntSlow:0,ramArmed:true,
  absorbShield:(_u,id)=>id,shieldUp:()=>false,shieldPlanted:()=>false,windArmor:()=>false,
  legs:u=>u===p&&detached?0:2,arms:u=>u===p&&detached?0:2,paintHeat(){},pushHud(){},
  burst(){},popStrike(){},addFloater(){},sndU:()=>({hit(){},heavy(){}}),
  startRam(){this.ramInputAccepted=true;},killUnit(u){u.alive=false;}
 });
 return {p,enemy,other,g};
}

test("a crowd cannot extend a detached head reaction or block the next ram, but still deals damage",()=>{
 const {p,enemy,other,g}=fixture();
 const startHp=p.limbs.head.hp;
 const dt=1/60;g.tickPairStops(dt);
 g.damageLimb(p,"head",1,enemy,false,false,0);
 assert.ok(p.hitStop>0&&p.stun>0&&p.knockT>0);
 const move=[p.vx,p.vz];let recovered=false;
 for(let i=0;i<23;i++){
  g.tickPairStops(dt);
  if(p.hitStop<=0){p.stun=Math.max(0,p.stun-dt);p.knockT=Math.max(0,p.knockT-dt);}
  const before=[p.hitStop,p.stun,p.knockT,p.headEscapeT];
  g.damageLimb(p,"head",1,other,false,true,.9);
  g.jabLock(p,.4);
  g.pairStop(enemy,p,.2);
  g.knockdown(p,1,0);
  assert.deepEqual([p.hitStop,p.stun,p.knockT,p.headEscapeT],before);
  assert.deepEqual([p.vx,p.vz],move);
  if(!g.froze?.(p) && p.hitStop===0 && p.stun===0 && p.knockT===0){
   recovered=true;g.driveHeadRam(p);
  }
 }
 assert.ok(recovered&&g.ramInputAccepted);assert.equal(p.stunLock,0);
 assert.ok(p.limbs.head.hp<startHp-20,"follow-up damage kept landing");
 g.damageLimb(p,"head",500,enemy,false);
 assert.equal(p.alive,false,"escape protection is not invulnerability");
});

test("new detachment drops stale body locks; attached combat and outgoing head-ram stop are unchanged",()=>{
 const {p,enemy,g}=fixture(false);
 g.damageLimb(p,"torso",1,enemy,false);
 g.jabLock(p,.4);
 assert.equal(p.stunLock,.4);assert.equal(p.hitStop,.4);
 p.limbs.torso.attached=false;
 Object.assign(p,{downT:.5,getupT:.5,flatKnock:true,flipGetup:true,shoveT:.5,knockT:.5,lungeT:.3,rag:{}});
 g.tickPairStops(1/60);
 assert.equal(p.stunLock+p.downT+p.getupT+p.shoveT+p.lungeT,0);
 assert.equal(p.flatKnock||p.flipGetup,false);
 assert.equal(p.rag,null);
 assert.ok(p.hitStop<=.06&&p.knockT<=.09&&p.headEscapeT>0);
 g.pairStop(p,enemy,.2);
 assert.equal(p.hitStop,.2);assert.equal(enemy.hitStop,.2);
 g.tickPairStops(1/60);assert.ok(p.hitStop>.06);
 p.limbs.torso.attached=true;g.tickPairStops(1/60);
 assert.equal(p.headEscapeT,0);
 assert.equal(p.headControlReady,false);
});

test("reduced motion still ignores the detached-head impact freeze",()=>{
 const {p,enemy,g}=fixture();g.reducedMotion=true;g.tickPairStops(1/60);
 g.damageLimb(p,"head",1,enemy,false,true,.9);
 assert.equal(p.hitStop,0);assert.ok(p.stun>0&&p.headEscapeT>0);
});
