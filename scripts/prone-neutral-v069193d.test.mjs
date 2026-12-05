import test from "node:test";
import assert from "node:assert/strict";
import {engineMethods,gameModule} from "./game-test-support.mjs";
const {buildRobot}=gameModule("robot.ts");
const {applyHangingPose}=gameModule("rig.ts");
const Probe=engineMethods(["applyIdleLook","poseArm","form","legs","arms"],{
  applyHangingPose, isHero:()=>true,
  applyShotBlend:()=>{lookCalls++;}
});
let lookCalls=0;
test("either single arm keeps exactly the two-arm grounded crawl pose; standing still uses the old idle",()=>{
  for(const side of ["left","right"]){
    const p={alive:true,kind:"zeta",limbs:{torso:{attached:true},leftLeg:{attached:false},rightLeg:{attached:false},leftArm:{attached:true},rightArm:{attached:true}},rig:buildRobot("zeta"),left:{kind:"idle"},right:{kind:"idle"}};
    const g=Object.assign(new Probe(),{player:p,screen:"playing",anyArm:()=>false,shieldPlanted:()=>false,hasVerb:()=>false,idleShots:()=>[{t:0}]});
    p.rig.pelvis.rotation.x=.72;p.rig.torso.rotation.x=.35;
    const arm=p.rig[side+"Arm"],fore=p.rig[side+"Fore"];
    const snapshot=()=>[...arm.quaternion.toArray(),...fore.quaternion.toArray(),p.rig.pelvis.rotation.x,p.rig.torso.rotation.x];
    const sample=()=>{g.poseArm(p,side,p[side],0,true,0);g.applyIdleLook(p,true);return snapshot()};
    const start=lookCalls, both=sample();
    p.limbs[(side==="left"?"right":"left")+"Arm"].attached=false;
    assert.deepEqual(sample(),both);
    assert.equal(lookCalls,start);
    p.limbs.leftLeg.attached=p.limbs.rightLeg.attached=true;
    g.applyIdleLook(p,true);assert.equal(lookCalls,start+1);
  }
});
