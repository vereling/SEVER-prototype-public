import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const { buildRobot } = gameModule("robot.ts");
const { applyJabberLimbs, applyJabberBody } = gameModule("attackPoses.ts");
const { applyHangingPose } = gameModule("rig.ts");
const { visibleMinY } = gameModule("crawlHammer.ts");

function unit(yaw=0, side="left", held=false) {
  const rig=buildRobot("zeta");
  rig.root.position.y=.08;
  rig.root.rotation.y=yaw;
  rig.pelvis.position.set(0,.26,.12);
  rig.pelvis.rotation.x=.72;
  rig.torso.rotation.x=.38;
  const limb=attached=>({attached});
  return { rig, yaw, alive:true, y:0, downT:0, getupT:0, dodgeT:0, slamT:0, shoveT:0,
    limbs: {torso:limb(true),leftLeg:limb(false),rightLeg:limb(false),leftArm:limb(true),rightArm:limb(true)},
    left:{kind:side==="left"?"punch":"idle",t:.11,piston:held},
    right:{kind:side==="right"?"punch":"idle",t:.11,piston:held},
  };
}

const Motion=engineMethods(["liftProneJabber"], {
  _wq:new THREE.Quaternion(),_invQ:new THREE.Quaternion(),_rollQ:new THREE.Quaternion(),
  THREE, visibleMinY, _aimDir:new THREE.Vector3(),_fwd:new THREE.Vector3(),_right:new THREE.Vector3(),
  setRight: (yaw,out)=>out.set(Math.cos(yaw),0,-Math.sin(yaw)),
});
const cloneQ=object=>object.quaternion.clone();

test("prone tilt preserves the exact tap elbow and levels the original left jab/right cross across headings",()=>{
  for(const yaw of [0,1.4,Math.PI,-2])for(const side of ["left","right"]){
    const p=unit(yaw,side);
    const {rig:r}=p, arm=r[side+"Arm"], fore=r[side+"Fore"];
    const frame=applyJabberLimbs(r,side,.44,false,false);
    applyJabberBody(r,side,frame);
    const engine=Object.assign(new Motion(),{player:p,screen:"playing",limbVerb:()=>"punch"});
    const d=()=>fore.getWorldPosition(new THREE.Vector3()).sub(arm.getWorldPosition(new THREE.Vector3())).normalize();
    const forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
    assert.ok(d().y<-.55,"the stock prone mount pitches the strike into the deck");
    const elbow=cloneQ(fore),body=cloneQ(r.torso);
    engine.liftProneJabber(p);
    assert.ok(d().y>-.08 && d().dot(forward)>.55,JSON.stringify({yaw,side, direction:d().toArray(),toward:d().dot(forward)}));
    assert.ok(cloneQ(fore).angleTo(elbow)<1e-7 && cloneQ(r.torso).angleTo(body)<1e-7);
  }
});
test("same isolated shoulder correction works for a one-arm piston; all other poses bypass it",()=>{
  const p=unit(0,"right",true), {rig:r}=p;
  p.limbs.leftArm.attached=false;
  applyHangingPose(r.rightArm,"right",{forward:1.92,outward:.03});
  applyHangingPose(r.rightFore,"right",{forward:.02});
  const before=cloneQ(r.rightArm), elbow=cloneQ(r.rightFore),off=cloneQ(r.leftArm);
  let verb="punch";const engine=Object.assign(new Motion(),{player:p,screen:"playing",limbVerb:()=>verb});
  engine.liftProneJabber(p);
  assert.ok(cloneQ(r.rightArm).angleTo(before)>.9);
  assert.ok(cloneQ(r.leftArm).angleTo(off)<1e-7 && cloneQ(r.rightFore).angleTo(elbow)<1e-7);
  for(const override of [
    ()=>{p.limbs.leftLeg.attached=true;},()=>{p.y=.2;},()=>{verb="laser";},
    ()=>{verb="hammer";},()=>{verb="shield";},()=>{verb="sword";},
    ()=>{engine.screen="title";},()=>{engine.player=unit();},()=>{p.downT=.2;},
  ]){
    p.limbs.leftLeg.attached=false;p.y=0;p.downT=0;verb="punch";engine.screen="playing";engine.player=p;r.rightArm.quaternion.copy(before);
    override();engine.liftProneJabber(p);assert.ok(cloneQ(r.rightArm).angleTo(before)<1e-7);
  }
});

test("the rotation never newly clips or worsens a stock floor intersection over tap and held cycles",()=>{
  for(const held of [false,true])for(const side of ["left","right"]){
    const p=unit(0,side,held), {rig:r}=p, arm=r[side+"Arm"], fore=r[side+"Fore"];
    const engine=Object.assign(new Motion(),{player:p,screen:"playing",limbVerb:()=>"punch"});
    for(let i=0;i<=240;i++){
      const phase=i/240;
      r.pelvis.position.set(0,.26,.12);r.pelvis.rotation.set(.72,0,0);r.torso.rotation.set(.38,0,0);r.head.rotation.set(0,0,0);
      if(held){
        const smooth=t=>t*t*t*(10+t*(-15+6*t));
        const fire=phase<.42?smooth(phase/.42):1-smooth((phase-.42)/.58);
        applyHangingPose(arm,side,{forward:THREE.MathUtils.lerp(-.52,1.92,fire),
          outward:THREE.MathUtils.lerp(.26,.03,fire),twist:THREE.MathUtils.lerp(.12,0,fire)});
        applyHangingPose(fore,side,{forward:THREE.MathUtils.lerp(1.18,.02,fire)});
      }else{
        const pose=applyJabberLimbs(r,side,phase,true,false);
        applyJabberBody(r,side,pose);
      }
      const before=visibleMinY(arm);
      engine.liftProneJabber(p);
      assert.ok(visibleMinY(arm)>=Math.min(.035,before)-1e-6,`${side}/${held}/${phase}`);
    }
  }
});
