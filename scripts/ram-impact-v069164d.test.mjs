import assert from "node:assert/strict";
import {test} from "node:test";
import * as THREE from "three";
import {engineMethods,gameModule} from "./game-test-support.mjs";

const {HITSTOP}=gameModule("motor.ts");
const {MOVE}=gameModule("tuning.ts");
function fixture(enemies) {
  const cues=[],hits=[],takes=[];
  const Probe=engineMethods(["checkRamHits","meleeHitCue","pairStop"],{
    HITSTOP,MOVE,_limb:new THREE.Vector3(),_wp:new THREE.Vector3(),
    gameAudio:{at(x,y,z){return {weaponHit(kind,gain){cues.push([kind,gain,x,y,z]);}};}},
  });
  const g=Object.assign(new Probe(),{
    enemies,ramHitIds:new Set(),trauma:0,combo:0,
    ramContact(_p,e){return e.contact;}, ramPoint(e,v){return v.set(e.x,2,e.z);},
    pickRamLimb(){return "head";}, addFloater(){},possessBody(_,e){takes.push(e.id);},
    damageLimb(e,id,amt,_player,playerHit,heavy,charge,_chip,_slap,cue){
      hits.push([e.id,id,amt,playerHit,heavy,charge]); cue?.();cue?.();
    },
  });
  const player={alive:true,hitStop:0,ramDx:1,ramDz:0,vy:0};
  return {g,player,cues,hits,takes};
}
const enemy=(id,head=true,contact=true)=>({id,alive:true,x:2,z:3,hitStop:0,contact,limbs:{head:{attached:head},torso:{attached:true}}});

test("connected head ram uses exactly the two hammer-dump layers and 12-frame pair stop",()=>{
  const e=enemy(1),f=fixture([e]);
  f.g.checkRamHits(f.player);
  f.g.checkRamHits(f.player);
  assert.equal(MOVE.ramDmg,100);
  assert.deepEqual(f.hits,[[1,"head",100,true,false,0]]);
  assert.deepEqual(f.cues,[["hammer",.64,2,2,3],["jabber",.64,2,2,3]]);
  assert.equal(f.player.hitStop,12/60);assert.equal(e.hitStop,12/60);
});
test("misses and headless body hijacks don't impersonate a hammer impact",()=>{
  const f=fixture([enemy(1,true,false),enemy(2,false)]);
  f.g.checkRamHits(f.player);
  assert.deepEqual(f.takes,[2]);assert.deepEqual(f.cues,[]);assert.deepEqual(f.hits,[]);assert.equal(f.player.hitStop,0);
});
test("ram still respects reduced-motion hitstop behavior",()=>{
  const e=enemy(1),f=fixture([e]);f.g.reducedMotion=true;f.g.checkRamHits(f.player);
  assert.equal(f.player.hitStop,0);assert.equal(e.hitStop,0);assert.equal(f.cues.length,2);
});
