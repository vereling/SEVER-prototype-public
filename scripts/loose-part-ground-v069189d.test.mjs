import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const {buildRobot,detachLimb,dressArmVerb}=gameModule("robot.ts");
const {BossFeeding}=gameModule("bossFeeding.ts");
const input={useDown:false}, newMarker=()=>new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial());
const E=engineMethods(["makePickup","disposePickup","spawnPickup","tickPickups","tickFx","bounceXZ","pinDebris","pickupReach","separatePickup"],{
  input,THREE:T,...gameModule("types.ts"),...gameModule("renderResources.ts"),
  _bouncePos:{},_bounceVel:{},_wp:new T.Vector3(),_wq:new T.Quaternion(),_limb:new T.Vector3(),_look:new T.Vector3(),
});

function lowest(part) {
  part.updateWorldMatrix(true,true);
  let min=Infinity;
  const p=new T.Vector3();
  part.traverseVisible(mesh=>{
    if(!mesh.isMesh || typeof mesh.userData.baseY==="number")return;
    const a=mesh.geometry.attributes.position;
    for(let i=0;i<a.count;i++)min=Math.min(min,p.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld).y);
  });
  return min;
}

function fixture() {
  const e=new E(), scene=new T.Scene();
  Object.assign(e,{scene,arena:{radius:19.1,obstacles:[]},timer:{getElapsed:()=>3},bossFeeding:new BossFeeding(),
    pickups:[],debris:[],sparks:[],sparkPool:[],swapCool:0,trauma:0,
    makeLootRing:newMarker,makeLootLetter:newMarker,popLoose(){},tickEjectBooms(){},paintHeat(){},puffSteam(){}});
  const make=(source,id,arm)=>{
    const r=buildRobot(source);scene.add(r.root);
    if(id==="torso") for(const p of ["leftArm","rightArm","head"])detachLimb(r,p,scene);
    if(arm) dressArmVerb(id==="leftArm"?r.leftFore:r.rightFore,r.palette,id==="leftArm"?-1:1,arm);
    const part=detachLimb(r,id,scene);
    const slot=id==="head"||id==="torso"?id:id.endsWith("Arm")?"arm":"leg";
    return {part,spec:{slot,side:"left",source,arm}};
  };
  return {e,make};
}

const assertDeck=part=>assert.ok(Math.abs(lowest(part)-.05)<2e-6,`lowest mesh point: ${lowest(part)}`);

test("actual falling shield, Buster, boot, torso and head deflect before their rotating meshes intersect the grate",()=>{
  for(const [source,id,arm] of [["beta","leftArm","shield"],["gamma","rightArm","laser"],["zeta","leftLeg"],["delta","torso"],["alpha","head"]]){
    const {e,make}=fixture(),{part,spec}=make(source,id,arm);
    part.position.set(2,3,2);part.rotation.set(.1,.4,-.2);
    const data={obj:part,vx:4,vy:-1.6,vz:-1,avx:5,avy:4,avz:-2.6,life:8,loot:spec,heat:0};
    e.debris.push(data);
    for(let frame=0;frame<300&&!e.pickups.length;frame++){
      e.tickFx(1/60);
      assert.ok(lowest(part)>=.05-2e-6,`${source}/${id} intersected floor on step ${frame}: ${lowest(part)}`);
    }
    assert.equal(e.debris.length,0);
    assert.equal(e.pickups.length,1);
    assert.equal(e.pickups[0].limb,part);
    assertDeck(part);
  }
});

test("live pickup conversion holds the actual mesh at floor even in inverted poses, and yaw/slide doesn't sink it",()=>{
  for(const [source,id,arm] of [["beta","leftArm","shield"],["zeta","leftLeg"],["delta","torso"]]){
    for(const [rx,ry,rz] of [[0,0,0],[Math.PI,0,0],[2.78,.7,2.1],[.05,1.7,Math.PI]]){
      const {e,make}=fixture(),{part,spec}=make(source,id,arm);
      part.position.set(2,-3,3);part.rotation.set(rx,ry,rz);
      e.makePickup(part,{...spec,graftCondition:{hp:13,max:20}},.4,1,2);
      const loot=e.pickups[0];assertDeck(part);
      loot.vx=4;loot.vz=1.5;
      for(let i=0;i<15;i++)e.tickPickups(1/60);
      assertDeck(part);assert.equal(loot.root.position.y,0);
      assert.equal(loot.root.children.length,1,"no floor decoration");
      assert.equal(part.rotation.x,Math.PI/2);
      assert.deepEqual(loot.graftCondition,{hp:13,max:20});
      assert.equal(loot.hp,loot.max);
    }
  }
});

test("furnace cargo can travel/tumble in the air; interrupted flight restores flat, grounded geometry",()=>{
  const {e,make}=fixture(),{part,spec}=make("beta","leftArm","shield");
  part.position.set(0,2,0);part.rotation.set(0,.1,0);
  e.makePickup(part,{...spec,enemyFood:true},0,2,2);
  const loot=e.pickups[0],root=loot.root;
  const carrier={id:5,x:2,y:0,z:2,yaw:0,ready:true,grip:new T.Vector3(2,1,2)};
  const mouth=new T.Vector3(2,4,8);
  for(let i=0;i<24;i++)e.bossFeeding.tick(1/60,[carrier],e.pickups,mouth,()=>assert.fail("flight not done"));
  assert.equal(e.bossFeeding.isAirborne(loot),true);
  const beforeY=root.position.y, beforeTilt=root.rotation.x;
  assert.ok(beforeY>1 && beforeTilt>.1);
  e.tickPickups(0);
  assert.equal(root.position.y,beforeY);
  assert.equal(root.rotation.x,beforeTilt);
  e.bossFeeding.reset();
  const actualOrientation=part.getWorldQuaternion(new T.Quaternion());
  assert.ok(Math.abs(lowest(part)-.05)>.01,"canceled cargo still needs resettling");
  e.tickPickups(0);
  assert.equal(root.position.y,0);assert.equal(root.rotation.x,0);assert.equal(root.rotation.z,0);
  assert.equal(root.children.length,1);assertDeck(part);
  assert.equal(part.rotation.x,Math.PI/2);
  assert.ok(part.getWorldQuaternion(new T.Quaternion()).angleTo(actualOrientation)>1e-4);
});

test("ground support does not pull off-deck cargo onto an invisible floor",()=>{
  const {e,make}=fixture(),{part,spec}=make("zeta","rightLeg");
  e.makePickup(part,spec,0,2,2);
  const root=e.pickups[0].root;
  root.position.set(20,3,20);root.rotation.x=.8;
  e.tickPickups(1/60);
  assert.equal(root.position.y,3);assert.equal(root.rotation.x,.8);
});

test("twenty parts stay; the twenty-first evicts only the oldest uncarried part",()=>{
  const {e}=fixture();
  const add = i => {
    const part=new T.Group();
    part.add(new T.Mesh(new T.BoxGeometry(.3,.3,.6),new T.MeshBasicMaterial()));
    const a=i * Math.PI * 2 / 22;
    e.makePickup(part,{slot:"leg",side:"left",source:"epsilon"},0,8*Math.cos(a),8*Math.sin(a));
    return e.pickups.at(-1);
  };
  const firstTwenty=Array.from({length:20},(_,i)=>add(i));
  assert.deepEqual(e.pickups,firstTwenty);
  firstTwenty[0].carrier=7;
  const next=add(20);
  assert.deepEqual(e.pickups,[firstTwenty[0],...firstTwenty.slice(2),next]);
  assert.equal(firstTwenty[1].root.parent,null);
  assert.equal(firstTwenty[0].root.parent,e.scene);
  delete firstTwenty[0].carrier;
  const last=add(21);
  assert.deepEqual(e.pickups,[...firstTwenty.slice(2),next,last]);
  assert.equal(firstTwenty[0].root.parent,null);
  for(const pickup of [...e.pickups])e.disposePickup(pickup);
});

test("a folded arm or knee settles flat and the old robot cannot stand its detached shield up",()=>{
  const {standShieldTower}=gameModule("robot.ts");
  const Probe=engineMethods(["standUnitShields"],{standShieldTower});
  for(const yaw of [0,Math.PI/2,Math.PI,3*Math.PI/2])for(const id of ["leftArm","rightArm","leftLeg","rightLeg"]){
    const {e}=fixture(),r=buildRobot("beta");
    e.scene.add(r.root);r.root.rotation.y=yaw;
    const left=id.startsWith("left"), arm=id.endsWith("Arm");
    const joint=arm?(left?r.leftFore:r.rightFore):(left?r.leftShin:r.rightShin);
    if(arm)dressArmVerb(joint,r.palette,left?-1:1,"shield");
    joint.rotation.x=Math.PI/2;
    const part=detachLimb(r,id,e.scene);
    e.makePickup(part,{slot:arm?"arm":"leg",side:"left",source:"beta"},0,2,2);
    assertDeck(part);
    assert.ok(joint.quaternion.angleTo(new T.Quaternion())<1e-8,"detached joint is not folded");
    const plate=joint.children.find(n=>n.userData.role==="shield"&&n.userData.part==="shield");
    const before=plate?.getWorldQuaternion(new T.Quaternion());
    r.root.rotation.y+=1;
    new Probe().standUnitShields({rig:r,limbs:{leftArm:{attached:id!=="leftArm"},rightArm:{attached:id!=="rightArm"}}});
    if(plate)assert.ok(plate.getWorldQuaternion(new T.Quaternion()).angleTo(before)<1e-7);
    assertDeck(part);
    assert.equal(detachLimb(r,id,e.scene),null,"previous owner cannot detach a loose object again");
  }
});
