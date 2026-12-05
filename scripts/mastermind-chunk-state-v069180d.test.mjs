import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {gameModule} from "./game-test-support.mjs";
const {BossEncounter,BOSS_FIGHT:B}=gameModule("bossEncounter.ts");
const p=new THREE.Vector3(0,0,5), front=new THREE.Vector3(0,0,1);
const advance=e=>{
 for(let n=0;n<400;n++){const phase=e.phase;e.tick(1/60,p,front,19.1);if(e.phase!==phase)return;}
 assert.fail("fixture never left phase "+e.phase);
};
test("270 HP hand sheds at 135 and zero, huge hits deliver both, committed visible sides stay fixed",()=>{
 const e=new BossEncounter(true);e.sides=[0,1];e.targets[0].set(1,3,2);e.targets[1].set(-1,3,2);
 assert.equal(e.hitFist(0,1),false);
 e.enter("exposed");assert.equal(e.hitFist(0,134),true);
 assert.equal(e.armStage(0),0);assert.deepEqual(e.drainChunks(),[]);
 assert.equal(e.hitFist(0,1),true);assert.equal(e.armStage(0),1);
 const [first]=e.drainChunks();assert.equal(first.side,0);assert.equal(first.tier,1);
 assert.ok(first.position.equals(new THREE.Vector3(1,3,2)));assert.notEqual(first.position,e.targets[0]);
 e.targets[0].x=5;assert.equal(first.position.x,1);
 assert.equal(e.hitFist(0,99999),true);assert.equal(e.hitFist(0,99999),false);
 assert.equal(e.armStage(0),2);
 assert.equal(e.hitFist(1,99999),true);
 assert.deepEqual(e.drainChunks().map(({side,tier})=>[side,tier]),[[0,2],[1,1],[1,2]]);
 assert.equal(e.phase,"exposed");assert.deepEqual(e.sides,[0,1]);assert.equal(e.detached,-1);
 assert.equal(e.canPickup,false);assert.equal(e.swing(),false);
 advance(e);assert.equal(e.phase,"withdraw");assert.deepEqual(e.sides,[0,1]);
 advance(e);assert.equal(e.phase,"rest");assert.equal(e.nextAttackIsSlap,false);
 advance(e);assert.equal(e.phase,"beam");
 e.attack=4;e.enter("rest");advance(e);assert.equal(e.phase,"consumeOpen");
});
test("later marking and strike selection only use surviving arms",()=>{
 const e=new BossEncounter(true);e.sides=[1];e.enter("exposed");
 assert.ok(e.hitFist(1,B.armHealth));e.enter("rest");
 assert.equal(e.nextAttackIsSlap,true);
 e.tick(.01,p,front,19.1);assert.deepEqual(e.sides,[0]);
 advance(e);assert.equal(e.phase,"wind");assert.deepEqual(e.sides,[0]);
 e.attack=3;e.enter("rest");advance(e);assert.equal(e.phase,"wind");assert.deepEqual(e.sides,[0]);
});
test("feeds repair the most damaged arm and restore just four overall HP per delivered part",()=>{
 const e=new BossEncounter(true);e.arms=[0,10];e.enter("rest");
 assert.ok(e.hitHead(B.chunkDamage));assert.ok(e.hitHead(B.gammaHeadDamage,-1));
 assert.equal(e.health,888);assert.equal(e.impactSide,-1);
 e.deposit();assert.deepEqual(e.arms,[0,10]);assert.equal(e.health,888);
 e.enter("consume");e.deposit();assert.deepEqual(e.arms,[135,10]);assert.equal(e.armStage(0),1);
 e.deposit();assert.deepEqual(e.arms,[135,145]);e.deposit();assert.deepEqual(e.arms,[270,145]);
 assert.equal(e.armStage(0),0);
 e.deposit();e.deposit();e.deposit();e.deposit();assert.deepEqual(e.arms,[270,270]);assert.equal(e.health,916);
 e.enter("exposed");e.sides=[0];
 assert.ok(e.hitFist(0,135));assert.deepEqual(e.drainChunks().map(c=>c.tier),[1],"repaired armor can tear off again");
});
test("only active chunk combat accepts head hits and lethal damage enters defeat once",()=>{
 const e=new BossEncounter(true);
 assert.equal(e.hitHead(300),false);
 e.enter("beam");
 for(const n of [0,-1,NaN,Infinity])assert.equal(e.hitHead(n),false);
 assert.ok(e.hitHead(5000));assert.equal(e.health,0);assert.equal(e.phase,"defeat");
 e.tick(.1,p,front,19.1);
 assert.equal(e.hitHead(1),false);assert.ok(e.time>.09,"duplicate hit cannot restart defeat");
 for(let n=0;n<100;n++)e.tick(.1,p,front,19.1);
 assert.deepEqual(e.drain(),["victory"]);
 const legacy=new BossEncounter();legacy.enter("exposed");
 assert.equal(legacy.hitHead(300),false);assert.ok(legacy.hitFist(0,540));
 assert.equal(legacy.phase,"stagger");assert.deepEqual(legacy.drainChunks(),[]);
});

test("furnace top-up is capped and cannot heal during opening, closing or defeat",()=>{
 const e=new BossEncounter(true);
 e.health=B.health-2;
 for(const phase of ["consumeOpen","consumeClose","rest"]) {
  e.enter(phase);e.deposit();assert.equal(e.health,B.health-2);
 }
 e.enter("consume");e.deposit();assert.equal(e.health,B.health);
 e.hitHead(B.health);assert.equal(e.phase,"defeat");e.deposit();assert.equal(e.health,0);
});
