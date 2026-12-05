import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {engineMethods,gameModule} from "./game-test-support.mjs";

const {buildRobot}=gameModule("robot.ts");
const {poseOneLegRest}=gameModule("oneLegRest.ts");
const E=engineMethods(["posePlayerOneLegRest","plantSoles","soleWorldY","anyArm"],{poseOneLegRest,_wp:new T.Vector3()});

function fixture(side,kind="zeta",left="punch",right="punch"){
  const rig=buildRobot(kind),g=new E();
  const limb=(attached=true,arm)=>({attached,arm,source:kind});
  const u={rig,kind,alive:true,y:0,stun:0,getupT:0,downT:0,knockT:0,dodgeT:0,slamT:0,shoveT:0,lungeT:0,
    left:{kind:"idle",planted:false},right:{kind:"idle",planted:false},
    leftKick:{kind:"idle"},rightKick:{kind:"idle"},
    limbs:{torso:limb(),leftLeg:limb(side==="left"),rightLeg:limb(side==="right"),leftArm:limb(true,left),rightArm:limb(true,right)}};
  (side==="left"?rig.rightLeg:rig.leftLeg).removeFromParent();
  Object.assign(g,{player:u,screen:"playing",form:()=>"stand"});
  return {rig,g,u,shin:side==="left"?rig.leftShin:rig.rightShin};
}

const pos=(bone,x=0,y=0,z=0)=>bone.localToWorld(new T.Vector3(x,y,z));

test("mirrored single-leg idle: actual boot holds under the chest while both elbows bend into guard",()=>{
  for(const side of ["left","right"])for(const kind of ["zeta","delta"]){
    const {rig,g,u,shin}=fixture(side,kind);
    const sign=side==="left"?-1:1;
    let minChest=Infinity,maxChest=-Infinity,first;
    for(let f=0;f<360;f++){
      rig.root.position.set(4,.32,-3);
      rig.root.rotation.y=1.43;
      rig.pelvis.scale.setScalar(1);
      rig.torso.rotation.set(.06,0,0);
      g.posePlayerOneLegRest(u,1,0,false,f/60);
      g.plantSoles(u);
      const boot=pos(shin,0,-.5,.08);
      first??=boot;
      assert.ok(Math.hypot(boot.x-first.x,boot.z-first.z)<1e-8,"no horizontal skating through breathing");
      assert.ok(new T.Box3().setFromObject(shin,true).min.y>=0,"actual boot clears floor");
      const local=rig.root.worldToLocal(boot.clone());
      assert.ok(local.x*sign>.1,"foot never crosses the midline");
      const chest=rig.root.worldToLocal(pos(rig.torso,0,.15));
      assert.ok(Math.abs(chest.x-local.x)<.032,"torso stacked over boot");
      assert.ok(Math.abs(chest.z-local.z)<.13,"chest over boot length");
      const supportBasis=rig.root.getWorldQuaternion(new T.Quaternion());
      const forward=new T.Vector3(0,0,1).applyQuaternion(supportBasis);
      for(const [upper,fore] of [[rig.leftArm,rig.leftFore],[rig.rightArm,rig.rightFore]]){
        assert.ok(pos(fore,0,-.49).sub(pos(upper)).dot(forward)>.50*rig.root.scale.x,"fist held out in front");
        assert.ok( Math.abs(fore.rotation.x)>1.21&&Math.abs(fore.rotation.x)<1.4,"elbow retains a 70–80° guard bend");
      }
      minChest=Math.min(minChest,chest.z);maxChest=Math.max(maxChest,chest.z);
    }
    assert.ok(maxChest-minChest>.013,"body still breathes over the stationary boot");
  }
});

test("idle does not steal sword or shield poses, normal stance, hop, attacks, or hit stop",()=>{
  const {g,u,rig}=fixture("left","zeta","sword","shield");
  rig.leftArm.rotation.set(.2,.3,.4);rig.leftFore.rotation.x=-1.6;
  rig.rightArm.rotation.set(.4,.3,.2);rig.rightFore.rotation.x=.51;
  const arms=()=>[rig.leftArm,rig.leftFore,rig.rightArm,rig.rightFore].map(b=>b.quaternion.toArray());
  const equipped=arms();
  g.posePlayerOneLegRest(u,1,0,false,0);
  assert.deepEqual(arms(),equipped);
  function noChange(apply,{legs=1,speed=0,locked=false}={}){
    const position=rig.pelvis.position.toArray(),q=rig.pelvis.quaternion.toArray();
    apply?.();
    g.posePlayerOneLegRest(u,legs,speed,locked,1);
    assert.deepEqual(arms(),equipped);
    assert.deepEqual(rig.pelvis.position.toArray(),position);
    assert.deepEqual(rig.pelvis.quaternion.toArray(),q);
  }
  noChange(null,{legs:2});
  noChange(null,{legs:1,speed:.5});
  noChange(null,{legs:1,locked:true});
  noChange(()=>u.y=.2);u.y=0;
  noChange(()=>u.right.planted=true);u.right.planted=false;
  noChange(()=>u.left.kind="punch");u.left.kind="idle";
  noChange(()=>u.leftKick.kind="kick");
});
