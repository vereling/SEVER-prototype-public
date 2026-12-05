import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {engineMethods} from "./game-test-support.mjs";
const Probe=engineMethods(["fixed","tickPairStops","holdsAirDive","froze","airborne","coastAir","pairStop","checkSlamHits"],{
 THREE,MOVE:{diveEnemyTorsoFraction:.62},_fwd:new THREE.Vector3(),_hit:new THREE.Vector3(),
 pickTackleLimb:s=>s.torso?"torso":null
});
test("damage against a grounded victim parks Roger's fixed-step arc and impact pose, then resumes simulation",()=>{
 const p={alive:true,x:0,y:.52,z:0,vx:9,vy:-2,vz:0,slamDx:1,slamDz:0,slamT:.24,hitStop:0,slamAirStop:0,stunLock:0,rig:{radius:.5},left:{},right:{}};
 const e={id:1,alive:true,x:1.9,y:0,z:0,rig:{radius:.5},hitStop:0,
  limbs:{torso:{attached:true,max:100},head:{},leftLeg:{},rightLeg:{}}};
 const nothing=()=>{};
 let animations=0,damage=0,control=0,gravity=0;
 const g=Object.assign(new Probe(),{screen:"playing",testArena:true,player:p,enemies:[e],bankClaims:[],hasBody:()=>true,
  diveHitIds:new Set(),chestY:()=>1,damageLimb(v,_slot,d,_p,_credit,_h,_c,_ch,_side,cue){damage+=d;cue();v.limbs.torso.attached=false;},
  controlPlayer(dt){control++;p.slamT-=dt;p.vy-=22*dt;p.y+=p.vy*dt;this.checkSlamHits(p,p.vx*dt,0);p.x+=p.vx*dt;},
  animateUnit(u){if(u===p)animations++;},tickGravity(){gravity++;},
  separateUnits(){p.x+=.01;p.vx-=.01;},restoreSimPoses:nothing,tickBossEncounter:nothing,
  tickHusks:nothing,scrapHusk:()=>false,controlBossCarrier:()=>false,controlAi:nothing,resolveWorld:nothing,
  separateBossFists:nothing,tickHeadDump:nothing,tickAttacks:nothing,tickGammaAim:nothing,
  poseBossCarry:nothing,stashPose:nothing,tickLaser:nothing,tickBossBeams:nothing,tickPickups:nothing,
  tickFx:nothing,tickImpactFlashes:nothing,flushLightBank:nothing,flushEdgeLights:nothing
 });
 const frame=()=>[p.x,p.y,p.z,p.vx,p.vy,p.vz,p.slamT,animations,control];
 const dt=1/60;g.fixed(dt,0,0);
 assert.equal(damage,62);assert.equal(e.hitStop,.06);assert.equal(p.slamAirStop,.16);assert.equal(animations,1);
 const impact=frame();
 for(let i=0;i<9;i++){g.fixed(dt,0,0);assert.deepEqual(frame(),impact);}
 assert.equal(e.hitStop,0,"victim stop stays short");
 assert.equal(gravity,0,"no accidental airborne coast");
 g.fixed(dt,0,0);assert.ok(p.x>impact[0]&&p.y<impact[1]&&p.slamT<impact[6]);
 assert.equal(animations,2);assert.equal(damage,62);
});
