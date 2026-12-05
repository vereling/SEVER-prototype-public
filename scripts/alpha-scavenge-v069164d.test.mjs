import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import {engineMethods,gameModule} from "./game-test-support.mjs";

const {armLootRank}=gameModule("kinds.ts");
const {canGraft}=gameModule("carry.ts");
const {alphaTakesLoot}=gameModule("auditMath.ts");
const Probe=engineMethods([
  "onlyAlphasLeft","controlAlphaScav","tickAlphaPartLoss","scavEligible","scavRepairs","scavTarget","scavWants","scavWorseArm",
  "scavArmRank","lootRank","usesHammerGoal","titleZeta","dualGoal","dualBuster","hasVerb","cancelWind"
],{THREE,armLootRank,canGraft,alphaTakesLoot,approach2:(vx,vz)=>({vx,vz})});
const piece=(attached=true,arm,source="alpha")=>({attached,arm,source});
function unit(id) {
  return {
    id, kind:"alpha",alive:true,x:0,y:0,z:0,vx:0,vz:0,yaw:0,aiLock:0,
    left:{kind:"idle"},right:{kind:"idle"},leftKick:{kind:"idle"},rightKick:{kind:"idle"},
    limbs:{head:piece(),torso:piece(),leftArm:piece(true,"punch"),rightArm:piece(true,"punch"),leftLeg:piece(),rightLeg:piece()}
  };
}
function loot(slot,arm,x,source="gamma") {
  const root=new THREE.Group(),limb=new THREE.Group();
  root.position.x=x;
  new THREE.Scene().add(root);
  root.add(limb);
  return {slot,arm,root,limb,source};
}
function fixture(e,pickups) {
  const g=Object.assign(new Probe(),{
    player:{left:{kind:"idle"},right:{kind:"idle"}},
    screen:"playing",bossMode:false,enemies:[e,{kind:"delta",alive:true}],pickups,
    moveSpeed:()=>4,legs:e=>+e.limbs.leftLeg.attached + +e.limbs.rightLeg.attached,
    driveSteps(e,x,z,_m,sprint){this.drive={x,z,sprint};},
    graftPickup(o,swap,e,side) {
      this.grafted={o,swap,side};this.pickups.splice(this.pickups.indexOf(o),1);o.root.removeFromParent();
      if(o.slot==="arm")e.limbs[side==="left"?"leftArm":"rightArm"]=piece(true,o.arm,o.source);
    },
    tickGravity(){},moveClipped(){},syncRoot(){},cookLegs(){},tryHop(){},beginRollFrom(){this.rolled=true;}
  });
  return g;
}
const control=(g,e,dt=1/60)=>g.controlAlphaScav(e,dt,0,1,6);

test("one varied delay per actual loss, not per tick, and no premature graft",()=>{
  const delays=[];
  for(const id of [1,2,3,4,5,10]) {
    const e=unit(id),drop=loot("arm","laser",1.4),g=fixture(e,[drop]);
    g.tickAlphaPartLoss(e,1/60);
    e.limbs.rightArm.attached=false;
    g.tickAlphaPartLoss(e,1/60);
    const delay=e.alphaScavenge.reaction;delays.push(delay);
    assert.ok(delay>=.26&&delay<.60);
    assert.equal(control(g,e),false);assert.equal(g.grafted,undefined);
    g.tickAlphaPartLoss(e,delay*.97);
    assert.equal(control(g,e),false);
    g.tickAlphaPartLoss(e,delay*.04);
    e.left.kind="heavy";assert.equal(control(g,e),false,"does not cancel a committed heavy");
    e.left.kind="idle";assert.equal(control(g,e),true);
    assert.deepEqual(g.grafted,{o:drop,swap:true,side:"right"});
    g.tickAlphaPartLoss(e,1/60);
    assert.equal(e.alphaScavenge.reaction,0);
    e.limbs.leftArm.attached=false;g.tickAlphaPartLoss(e,1/60);
    assert.equal(e.alphaScavenge.losses,2);assert.notEqual(e.alphaScavenge.reaction,delay);
  }
  assert.equal(new Set(delays).size,delays.length);
});

test("commits to a valid better arm and reroutes if another actor takes it",()=>{
  const e=unit(21),hammer=loot("arm","hammer",2,"delta"),buster=loot("arm","laser",6),g=fixture(e,[hammer,buster]);
  g.tickAlphaPartLoss(e,1/60);
  assert.equal(control(g,e),true);
  assert.equal(e.alphaScavenge.target,buster);
  assert.ok(g.drive.sprint&&g.drive.x>=4*1.70);
  const extra=loot("arm","laser",3);g.pickups.push(extra);
  control(g,e);assert.equal(e.alphaScavenge.target,buster,"does not flicker between equivalent pickups");
  buster.carrier=7;control(g,e);assert.equal(e.alphaScavenge.target,extra);
  extra.limb.removeFromParent();control(g,e);assert.equal(e.alphaScavenge.target,hammer);
});

test("prioritizes available missing-leg repairs and preserves shield and final-Alpha rules",()=>{
  const e=unit(31);e.limbs.leftLeg.attached=false;e.limbs.leftArm=piece(true,"shield","beta");
  const leg=loot("leg",undefined,7,"delta"),shield=loot("arm","shield",1,"beta"),buster=loot("arm","laser",8);
  const g=fixture(e,[leg,shield,buster]);g.tickAlphaPartLoss(e,1/60);g.tickAlphaPartLoss(e,.61);
  assert.equal(g.scavWants(e,shield),false);
  assert.equal(control(g,e),true);assert.equal(e.alphaScavenge.target,leg);
  assert.ok(g.drive.x>=4*1.49);
  leg.carrier=2;
  assert.equal(control(g,e),true);assert.equal(e.alphaScavenge.target,buster);
  g.enemies[1].alive=false;
  assert.equal(control(g,e),false);assert.equal(e.alphaScavenge.target,null);
});

test("does not treat head loss as a new repair or hold a locked evade while pursuing",()=>{
  const e=unit(45),buster=loot("arm","laser",5),g=fixture(e,[buster]);
  e.limbs.head.attached=false;g.tickAlphaPartLoss(e,1/60);
  assert.equal(e.alphaScavenge.reaction,0);
  e.dodgeT=.3;assert.equal(control(g,e),false);
  e.dodgeT=0;assert.equal(control(g,e),true);
  assert.equal(e.alphaScavenge.target,buster);
});

test("a final headless Alpha takes an available repair before an arm upgrade or combat",()=>{
 const e=unit(61);e.limbs.head.attached=false;e.limbs.rightLeg.attached=false;
 const leg=loot("leg",undefined,1.4,"delta"), laser=loot("arm","laser",.8);
 const g=fixture(e,[leg,laser]);g.enemies[1].alive=false;
 g.tickAlphaPartLoss(e,1/60);
 const repair=()=>g.controlAlphaScav(e,1/60,0,1,1.1,true);
 assert.ok(repair(),"a compatible repair owns the loss reaction instead of allowing a new kick");
 assert.equal(g.grafted,undefined);
 g.tickAlphaPartLoss(e,.65);
 assert.ok(repair());assert.equal(g.grafted.o,leg);assert.equal(g.grafted.side,"right");
 assert.equal(repair(),false,"an intact socket upgrade cannot distract from the fight");
});
