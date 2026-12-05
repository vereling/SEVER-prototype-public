import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {gameModule} from "./game-test-support.mjs";
const {BossEncounter,BOSS_SLAP_TIMING:B}=gameModule("bossEncounter.ts");
const {Mastermind,bossStandTime}=gameModule("mastermind.ts");

test("the locked warning lasts the original time plus one full gameplay second",()=>{
 const e=new BossEncounter(),p=new T.Vector3(0,0,-10),f=new T.Vector3(0,0,1),r=19.1;
 e.enter("wind");e.time=B.wind-.01;e.tick(.01,p,f,r);
 assert.equal(e.phase,"lock");const t=e.time;const targets=e.targets.map(x=>x.clone());
 assert.ok(Math.abs(e.duration/e.attackClockRate-(.375/2.5+1))<1e-9);
 for(let i=0;i<150;i++){
  e.tick(1/240,p.clone().negate(),f,r);
  assert.equal(e.phase,"lock");assert.equal(e.drain().length,0);
  assert.ok(e.targets.every((x,j)=>x.equals(targets[j])));
 }
 const held=(e.time-t)/e.attackClockRate;
 let remaining=0;while(e.phase==="lock"&&remaining++<160)e.tick(1/240,p,f,r);
 assert.ok(Math.abs((150+remaining)/240-1.15)<=1/240+1e-8);
 assert.equal(e.phase,"slam");
 assert.equal(e.duration/e.attackClockRate,B.slam/2.5);
 assert.ok(held>.6);
});

test("extra lock time holds the final pose and combat owns pose after a lagged reveal",()=>{
 const m=new Mastermind(new T.Scene()),e=new BossEncounter(),p=new T.Vector3(0,0,6),f=new T.Vector3(0,0,1),r=19.1;
 m.start(0,r);m.encounter=e;e.enter("wind");e.tick(.01,p,f,r);e.enter("lock");
 try{
  m.elapsed=bossStandTime();e.time=B.lock;m.update(0,p);
  const pose=m.fistWorlds.map(x=>x.clone());
  for(const seconds of [.1,.5,.98]){
   e.time=B.lock+seconds*e.attackClockRate;m.update(0,p);
   assert.ok(m.fistWorlds.every((x,i)=>x.distanceTo(pose[i])<1e-8));
   assert.equal(m.warnings[e.sides[0]].visible,true);
  }
  m.elapsed=0;e.enter("exposed");m.update(0,p);
  assert.equal(m.body.visible,true);assert.equal(m.elapsed,bossStandTime());
  for(const i of e.sides)assert.ok(m.fistWorlds[i].distanceTo(e.targets[i])<.08);
 }finally{m.dispose();}
});
