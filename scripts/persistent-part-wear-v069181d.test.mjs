import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {engineMethods,gameModule} from "./game-test-support.mjs";
const robot=gameModule("robot.ts"),unit=gameModule("unit.ts"),kinds=gameModule("kinds.ts");
const types=gameModule("types.ts"),tuning=gameModule("tuning.ts"),resources=gameModule("renderResources.ts");
const Probe=engineMethods(["graftPickup","finishGraft","restoreHead","tossDropped","makePickup","spawnPickup","pinDebris","severTorso"],{
 ...robot,...unit,...types,...tuning,...resources,...gameModule("carry.ts"),THREE,
 _wp:new THREE.Vector3(),_wq:new THREE.Quaternion(),_limb:new THREE.Vector3(),_fwd:new THREE.Vector3(),
 _bouncePos:{},_bounceVel:{},_lootBox:new THREE.Box3(),setForward:(y,v)=>v.set(Math.sin(y),0,Math.cos(y)),
 gameAudio:{graft(){},limbBreak(){}},noteVerb(){},lootMark:()=>"A"
});
function scene(){
 const scene=new THREE.Scene();
 const create=(kind)=>{
  const rig=robot.buildRobot(kind);scene.add(rig.root);
  return {kind,rig,alive:true,x:0,z:0,yaw:0,limbs:unit.copyLimbs(kinds.KINDS[kind].hp,kind),
   left:unit.idleArm(false),right:unit.idleArm(false),leftKick:{},rightKick:{}};
 };
 const player=create("zeta");
 const marker=()=>new THREE.Mesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial());
 const g=Object.assign(new Probe(),{scene,player,screen:"sandbox",pickups:[],debris:[],trauma:0,
  timer:{getElapsed:()=>0},makeLootLetter:marker,makeLootRing:marker,bounceXZ(){},separatePickup(){},
  addFloater(){},pushHud(){},resetLaser(){},unitHasLaser:()=>false,burst(){},
 });
 const fresh=(id,slot,source="gamma",arm=slot==="arm"?"laser":undefined)=>{
  const from=create(source),obj=robot.detachLimb(from.rig,id,scene);
  g.makePickup(obj,{slot,source,side:"left",arm},0,2,2);
  return g.pickups.find(v=>v.limb===obj);
 };
 const land=part=>{
  const i=g.debris.findIndex(d=>d.obj===part);
  assert.notEqual(i,-1,"actual toss/sever created debris");
  g.spawnPickup(g.debris.splice(i,1)[0]);
  return g.pickups.find(v=>v.limb===part);
 };
 return {g,player,fresh,land,create};
}
test("real swaps retain the exact worn hammer HP and cap across repeated toss, debris, pickup and re-graft",()=>{
 const {g,player:p,fresh,land}=scene(),slot="leftArm";
 const hammer=fresh(slot,"arm","delta","hammer");g.graftPickup(hammer,true,p,"left");
 const part=p.rig.groups[slot],cap=p.limbs[slot].max;
 assert.ok(cap>kinds.KINDS.zeta.hp[slot]);
 p.limbs[slot].hp=83.75;
 for(let i=0;i<3;i++){
  const other=fresh(slot,"arm");g.graftPickup(other,true,p,"left");
  const worn=land(part);assert.deepEqual(worn.graftCondition,{hp:83.75,max:cap});
  assert.equal(worn.hp,worn.max,"floor durability is separate from attached wear");
  g.graftPickup(worn,true,p,"left");
  assert.equal(p.rig.groups[slot],part);assert.equal(p.limbs[slot].hp,83.75);assert.equal(p.limbs[slot].max,cap);
 }
 const spare=fresh(slot,"arm");spare.hp=spare.max/2;
 g.graftPickup(spare,true,p,"left");assert.equal(p.limbs[slot].hp,p.limbs[slot].max,"untracked fresh rewards retain prior balancing");
});
test("a differently capped recipient preserves percent health and additional loose damage does not heal",()=>{
 const {g,player:p,fresh,land,create}=scene(),slot="leftArm",other=create("alpha");
 const hammer=fresh(slot,"arm","delta","hammer");g.graftPickup(hammer,true,p,"left");
 const cap=p.limbs[slot].max,part=p.rig.groups[slot];p.limbs[slot].hp=cap*.6;
 g.graftPickup(fresh(slot,"arm"),true,p,"left");
 const worn=land(part);worn.hp=worn.max*.5;
 g.graftPickup(worn,true,other,"left");
 assert.ok(Math.abs(other.limbs[slot].hp/other.limbs[slot].max-.3)<1e-10);
 g.graftPickup(fresh(slot,"arm"),true,other,"left");
 g.graftPickup(land(part),true,p,"left");
 assert.ok(Math.abs(p.limbs[slot].hp-cap*.3)<1e-10);
});
test("torso swaps preserve torso, ejected arm and leg wear; shattered torso never becomes a fresh chest",()=>{
 const {g,player:p,fresh,land}=scene(),chest=p.rig.torso,arm=p.rig.leftArm,leg=p.rig.leftLeg;
 p.limbs.torso.hp=51.5;p.limbs.leftArm.hp=16;p.limbs.leftLeg.hp=23;
 g.graftPickup(fresh("torso","torso"),true,p);
 g.graftPickup(land(chest),true,p);assert.equal(p.limbs.torso.hp,51.5);
 g.graftPickup(land(arm),true,p,"left");assert.equal(p.limbs.leftArm.hp,16);
 g.graftPickup(fresh("leftLeg","leg"),true,p,"left");
 g.graftPickup(land(leg),true,p,"left");assert.equal(p.limbs.leftLeg.hp,23);
 g.severTorso(p,p,false);
 assert.equal(land(chest),undefined,"zero health chassis must not become loot");
 const surviving=land(arm);assert.equal(surviving.graftCondition.hp,16);
 assert.equal(land(leg).graftCondition.hp,23);
});
