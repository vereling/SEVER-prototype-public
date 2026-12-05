import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { gameModule } from "./game-test-support.mjs";
const {buildRobot,dressShield}=gameModule("robot.ts");
const {poseCrawlShield,crawlShieldPlate,hitsCrawlShield}=gameModule("crawlShield.ts");
const {visibleMinY}=gameModule("crawlHammer.ts");
const {poseOneLegRest}=gameModule("oneLegRest.ts");
const vec=(...a)=>new T.Vector3(...a);
for(const [side,sign] of [["left",-1],["right",1]])test(side+" roof raises and lowers above actual grate geometry; blocks only intersecting top-face trajectories",()=>{
 const r=buildRobot("zeta");
 const fore=side==="left"?r.leftFore:r.rightFore;
 dressShield(fore,r.palette,sign);
 r.root.position.y=.08;r.pelvis.position.y=.235;r.pelvis.rotation.x=1.06;r.torso.rotation.x=.37;
 const p=crawlShieldPlate(r,side);
 let lower=Infinity;
 for(let i=0;i<16;i++){
   poseCrawlShield(r,side,true,1/60);lower=Math.min(lower,visibleMinY(p));
 }
 p.updateWorldMatrix(true,true);
 assert.ok(vec(0,0,1).applyQuaternion(p.getWorldQuaternion(new T.Quaternion())).y>.90);
 assert.ok(p.localToWorld(vec(0,-.48,0)).y>p.localToWorld(vec(0,.48,0)).y,"high edge faces forward");
 const chest=r.torso.localToWorld(vec(0,.12,.14));
 assert.ok(hitsCrawlShield(r,side,vec(0,2.1,chest.z),chest));
 assert.equal(hitsCrawlShield(r,side,vec(0,.08,chest.z),chest),false);
 assert.equal(hitsCrawlShield(r,side,vec(2,.38,chest.z),chest),false);
 for(let i=0;i<16;i++){
   poseCrawlShield(r,side,false,1/60);lower=Math.min(lower,visibleMinY(p));
 }
 assert.ok(lower>=.034,lower);
 assert.equal(hitsCrawlShield(r,side,vec(0,2.1,chest.z),chest),false);
});
test("one-leg resting pose leans and flexes over the real support socket on either side",()=>{
 for(const [side,sign] of [["left",-1],["right",1]]){
  const r=buildRobot("zeta");
  const thigh=side==="left"?r.leftLeg:r.rightLeg,shin=side==="left"?r.leftShin:r.rightShin;
  const missing=side==="left"?r.rightLeg:r.leftLeg;missing.removeFromParent();
  poseOneLegRest(r,side,0,false,false);
  const torso=r.torso.localToWorld(vec(0,.22,0));
  const sole=shin.localToWorld(vec(0,-.5,.02));
  assert.ok(sign*(torso.x-r.root.position.x)>.09);
  assert.ok(Math.abs(torso.x-sole.x)<.035);
  assert.ok(Math.abs(thigh.rotation.x)>.12&&shin.rotation.x>.12);
  assert.equal(missing.parent,null);
  const start=r.pelvis.rotation.z;
  poseOneLegRest(r,side,.68,false,false);assert.notEqual(start,r.pelvis.rotation.z);
 }
});
