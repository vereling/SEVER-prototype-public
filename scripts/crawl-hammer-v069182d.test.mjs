import assert from "node:assert/strict";
import {test} from "node:test";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";
const {crawlHammerSide, poseCrawlHammer, torsoSideSpan} = gameModule("crawlHammer.ts");
const {buildRobot, attachLimb} = gameModule("robot.ts");
const {applyHangingPose} = gameModule("rig.ts");
const {heavyJoint} = gameModule("anim.ts");
const P = engineMethods(["crawlHammer","stopProneHammerMovement","legs","arms","form"], {crawlHammerSide});
const arm = (kind="idle",hammer=false,t=0) => ({kind,hammer,t});
const limb = attached => ({attached});
const opposite = side => side==="left" ? "right" : "left";
function player(side,lower=true) {
  const e = new P(), p = {alive:true,y:0,vx:2,vz:-3,stepT:1,stepDur:1,lungeT:.2,knockT:0,
    limbs:{torso:limb(true),leftArm:limb(side==="left"||lower),rightArm:limb(side==="right"||lower),
      leftLeg:limb(false),rightLeg:limb(false)},
    left:side==="left"?arm("wind",true):arm(),right:side==="right"?arm("wind",true):arm()};
  Object.assign(e,{player:p,screen:"playing"});
  return {e,p};
}
test("actual engine gate locks prone winding on both sides without swallowing knockback",()=>{
  for (const side of ["left","right"]) {
    const {e,p}=player(side);
    assert.equal(e.crawlHammer(p),side);
    e.stopProneHammerMovement(p);
    assert.deepEqual([p.vx,p.vz,p.stepT,p.stepDur,p.lungeT],[0,0,0,0,0],"the bottom arm braces");
    p.knockT=.2;p.vx=2;p.vz=-3;
    e.stopProneHammerMovement(p);
    assert.deepEqual([p.vx,p.vz],[2,-3],"preserves external knockback");
    p.knockT=0;
    p.limbs[side==="left"?"rightArm":"leftArm"].attached=false;
    e.stopProneHammerMovement(p);
    assert.deepEqual([p.vx,p.vz,p.stepT,p.stepDur],[0,0,0,0]);
    p[side].kind="heavy";p.vz=2;
    e.stopProneHammerMovement(p);
    assert.equal(p.vz,2,"preserves dump power");
    p[side].kind="idle";
    assert.equal(e.crawlHammer(p),null);
    p[side].kind="wind";p.limbs.leftLeg.attached=true;
    assert.equal(e.crawlHammer(p),null,"normal one-leg hammer");
    p.limbs.leftLeg.attached=false;p.downT=.2;
    assert.equal(e.crawlHammer(p),null,"knockdown owns the pose");
    p.downT=0;
    assert.equal(e.crawlHammer({...p}),null,"never changes enemy AI");
  }
});
function build(side, torsoKind, lower) {
  const r=buildRobot(torsoKind), donor=buildRobot("delta");
  const id=side==="left"?"leftArm":"rightArm", opp=opposite(side), other=opp==="left"?"leftArm":"rightArm";
  r.root.scale.setScalar(1);
  r.leftLeg.removeFromParent();r.rightLeg.removeFromParent();
  r[id].removeFromParent();
  attachLimb(r.sockets[id], donor[id]);r[id]=donor[id];r[side==="left"?"leftFore":"rightFore"]=donor[side==="left"?"leftFore":"rightFore"];
  if(!lower)r[other].removeFromParent();
  return r;
}
const v = new THREE.Vector3();
function meshBounds(node, direct=false) {
  const result=new THREE.Box3();
  const add=obj=>{
    if(!obj.isMesh || !obj.visible)return;
    const p=obj.geometry.attributes.position;
    for(let i=0;i<p.count;i++)result.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(obj.matrixWorld));
  };
  node.updateWorldMatrix(true,true);
  if(direct)node.children.forEach(add);else node.traverseVisible(add);
  return result;
}
function reset(r) {
  r.root.position.y=.08;r.pelvis.position.set(0,.26,.12);
  r.pelvis.rotation.set(.74,0,0);
  r.torso.rotation.set(.42,0,0);
}
test("real grafted Delta hammer spins horizontally above the torso, on both sides, with or without a lower arm",()=>{
 let lowest=Infinity, separation=Infinity;
 for(const torso of ["zeta","beta","delta"]) for(const side of ["left","right"]) for(const bottom of [false,true]){
  const r=build(side,torso,bottom), upper=side==="left"?r.leftArm:r.rightArm,
    fore=side==="left"?r.leftFore:r.rightFore;
  const lowerArm=side==="left"?r.rightArm:r.leftArm;
  const lowerFore=side==="left"?r.rightFore:r.leftFore;
  let braced=null;
  for(let i=0;i<48;i++){
    reset(r);
    applyHangingPose(upper,side,{forward:i*Math.PI/24});
    applyHangingPose(fore,side,{forward:.2});
    poseCrawlHammer(r,side,"wind",1,.5,bottom,bottom?undefined:torsoSideSpan(torso)*.5-.08);
    if(!bottom){
      assert.ok(Math.abs(r.root.position.y+r.pelvis.position.y-torsoSideSpan(torso)*.5)<1e-9);
      const lowSocket=r.sockets[side==="left"?"rightArm":"leftArm"];
      assert.ok(meshBounds(lowSocket).min.y<.035,"intended torso shoulder sinks into the grate");
    }
    let bound=meshBounds(fore), torsoBox=meshBounds(r.torso,true);
    lowest=Math.min(lowest,bound.min.y);separation=Math.min(separation,bound.min.y-torsoBox.max.y);
    assert.ok(bound.min.y>.035,"hammer clears the grate: "+bound.min.y);
    if(bottom){
      assert.ok(meshBounds(lowerFore).min.y>.025,"lower arm clears the grate");
      braced??=[lowerArm.quaternion.clone(),lowerFore.quaternion.clone()];
      assert.ok(lowerArm.quaternion.angleTo(braced[0])<1e-6 && lowerFore.quaternion.angleTo(braced[1])<1e-6,"brace stays fixed during the spin");
    }
    assert.ok(bound.min.y>torsoBox.max.y,"hammer clears the chassis: "+[torso,side,bottom,i,bound.min.y-torsoBox.max.y]);
  }
 }
 console.log("minimum rotor floor height and direct torso clearance",lowest,separation);
});
test("the normal dump stays above the floor in the active hit window and transitions out of the side pose",()=>{
 let lowest=Infinity;
 for(const side of ["left","right"]) for(const bottom of [false,true]){
  const r=build(side,"zeta",bottom), upper=side==="left"?r.leftArm:r.rightArm,
   fore=side==="left"?r.leftFore:r.rightFore;
  for(let i=0;i<=40;i++){
   reset(r);
   const t=i/40, h=heavyJoint(t,side==="left"?-1:1,0);
   applyHangingPose(upper,side,{forward:h.forward,outward:h.outward,twist:h.limbTwist});
   applyHangingPose(fore,side,{forward:h.foreForward});
   poseCrawlHammer(r,side,"heavy",t,1,bottom,bottom?undefined:torsoSideSpan("zeta")*.5-.08);
   const hMin=meshBounds(fore).min.y;
   lowest=Math.min(lowest,hMin);
   assert.ok(hMin>.035,"dump and recovery clear floor: "+[t,hMin]);
  }
  assert.equal(r.pelvis.rotation.z,0);
 }
 console.log("minimum dump and recovery floor height",lowest);
});
