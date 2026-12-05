import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import {engineMethods,gameModule} from "./game-test-support.mjs";
const {BossEncounter,BOSS_FIGHT}=gameModule("bossEncounter.ts");
const {BossChunks}=gameModule("bossChunks.ts");
const {Mastermind,bossStandTime}=gameModule("mastermind.ts");
const {bossHeadEntry,bossHeadCenter,BOSS_HEAD_RANGE}=gameModule("bossHeadHit.ts");
const {LASER}=gameModule("tuning.ts");
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const input={};
const G=engineMethods(["bossChunkGrip","handleBossChunkInput","tickBossChunks","bossPickupOffer","tickBolts"],{
 THREE:T, BOSS_FIGHT, LASER, bossHeadEntry,bossHeadCenter,BOSS_HEAD_RANGE,input,
 _hit:v(),_aimDir:v(),_up:v(0,1),_look:v(),
});
function state(){
  input.attackEdge=input.heavyEdge=input.useEdge=input.useDown=false;
  const scene=new T.Scene(),e=new BossEncounter(true),boss=new Mastermind(scene),chunks=new BossChunks(scene);
  const p={alive:true,yaw:0,x:0,y:0,z:0,limbs:{torso:{attached:true}},left:{kind:"idle"},right:{kind:"idle"},rig:{root:new T.Group()}};
  boss.start(0,19.1);boss.elapsed=bossStandTime();boss.encounter=e;
  e.enter("wind");e.tick(.01,v(),v(0,0,1),19.1);e.enter("exposed");boss.update(0,v());
  const g=Object.assign(new G(),{bossMode:true,bossEncounter:e,mastermind:boss,bossChunks:chunks,
   player:p,arena:{radius:19.1},bossGammaT:0,bossThrowT:0,bossPickupBuffer:0,
   arms:()=>2,resetLaser(){},cancelWind(){},snd(){return {limbBreak(){},bossBlock(){},bossSlam(){}};},
   sndU(){return{graft(){},heavy(){}};},playerFeedback(){},burst(){},addFloater(){},pairStop(){},
   cameraAim(_origin,dir){dir.copy(bossHeadCenter(boss.head)).sub(this.bossChunkGrip(p)).normalize();},
   dispose(){boss.dispose();chunks.dispose();}
  });
  return {g,e,boss,p,scene,chunks};
}

test("break, pick up, throw and land one counted hit on the actual head",()=>{
 const {g,e,boss,p,scene,chunks}=state();
 try{
  const side=e.sides[0];
  assert.ok(e.hitFist(side,BOSS_FIGHT.armHealth / 2));
  assert.equal(e.health,BOSS_FIGHT.health);
  boss.update(0,v());
  const plate=boss.forearms[side].children.find(o=>o.userData.bossBreakPlate);
  assert.ok(plate&&!plate.visible,"first tier removes actual armor");
  for(let i=0;i<200;i++)g.tickBossChunks(1/60);
  assert.equal(scene.getObjectByName("Mastermind arm scrap").children.length,1);
  const f=boss.slamFloorPoint(side);p.x=f.x;p.z=f.z;p.rig.root.position.set(p.x,0,p.z);
  assert.ok(g.bossPickupOffer()?.ready);
  input.useEdge=true;g.handleBossChunkInput(1/60,p);assert.equal(chunks.carrying,true);
  input.attackEdge=true;g.handleBossChunkInput(1/60,p);assert.equal(chunks.carrying,false);
  for(let i=0;i<200;i++)g.tickBossChunks(1/60);
  assert.equal(e.health,BOSS_FIGHT.health-BOSS_FIGHT.chunkDamage);
  assert.equal(scene.getObjectByName("Mastermind arm scrap").children.length,0);
  assert.ok(e.hitFist(side,BOSS_FIGHT.armHealth / 2));boss.update(0,v());
  assert.equal(boss.forearms[side].visible,false);
  e.enter("consume");e.deposit();boss.update(0,v());
  assert.equal(boss.forearms[side].visible,true,"first deposit rebuilds a destroyed arm");
  assert.equal(e.health,BOSS_FIGHT.health-BOSS_FIGHT.chunkDamage+BOSS_FIGHT.chunkFeedHeal);
 }finally{g.dispose();}
});

test("Buster chip is head-only, cannot beat earlier cover, and is rate limited",()=>{
 const {g,e,boss,p}=state();
 try{
  const center=bossHeadCenter(boss.head),near=center.clone().add(v(0,0,-4.75));
  const reach=LASER.boltSpeed/20;
  assert.equal(bossHeadEntry(boss.head,near,v(0,0,1),0,reach)!==null,true);
  assert.equal(bossHeadEntry(boss.head,near.clone().add(v(0,-12)),v(0,0,1),0,reach),null);
  let blocked=false, owner=p, killed=0;
  g.hitTargets=()=>[];g.traceAlong=(_a,_b,_n,d)=>({along:blocked?.1:d,blocked,point:v(),target:null});
  g.popBolt=()=>{};g.killBolt=()=>{killed++};g.placeBoltMesh=()=>{};g.resolveLaserHits=()=>{};
  g.beams=[{userData:{sizzle:{visible:false,position:v(),children:[]}}}];
  const shoot=at=>{g.bolts=[{...at,live:true,dx:0,dy:0,dz:1,left:25,range:BOSS_HEAD_RANGE,from:owner,col:0x0f0}];g.tickBolts(1/20);};
  blocked=true;shoot(near);assert.equal(e.health,BOSS_FIGHT.health);
  blocked=false;owner={};shoot(near);assert.equal(e.health,BOSS_FIGHT.health);
  owner=p;shoot(near.clone().add(v(0,-12)));assert.equal(e.health,BOSS_FIGHT.health);
  shoot(near);assert.equal(e.health,BOSS_FIGHT.health-12);
  shoot(near);assert.equal(e.health,BOSS_FIGHT.health-12);
  assert.ok(killed>=3);
 }finally{g.dispose();}
});
