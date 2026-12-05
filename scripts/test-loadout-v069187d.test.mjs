import test from "node:test";
import assert from "node:assert/strict";
import { Scene } from "three";
import { engineMethods, gameModule, gameSource, transpile } from "./game-test-support.mjs";

const source=gameSource("engine.ts");
const idle=name=>new Function(transpile(source.match(new RegExp(`function ${name}\\([^]*?\\n}`))[0])+`; return ${name};`)();
const robot=gameModule("robot.ts");
const {disposeRenderTree}=gameModule("renderResources.ts");
const body=gameModule("testBody.ts");
const {LIMB_ORDER}=gameModule("types.ts");
const E=engineMethods([
  "canEditTestLoadout","applyTestPreset","removeTestLimb","equipTestPart","repairTestLoadout","resetTestLoadout",
  "mountTestPart","finishTestEdit","quietDrop","unitHasLaser",
], { ...robot, ...body, LIMB_ORDER, disposeRenderTree, idleArm:idle("idleArm"), idleKick:idle("idleKick") });

function fixture() {
  const e=new E(), rig=robot.buildRobot("zeta");
  const limbs=Object.fromEntries(LIMB_ORDER.map(id=>[id,{hp:30,max:100,attached:true,heat:.25,source:"zeta"}]));
  const p={rig,limbs,alive:true,kind:"zeta",x:6,y:.2,z:-3,yaw:.7,vx:2,
    left:idle("idleArm")(false,false),right:idle("idleArm")(false,false),leftKick:idle("idleKick")(),rightKick:idle("idleKick")(),poseReady:true};
  Object.assign(e,{player:p,scene:new Scene(),screen:"paused",testArena:true,makeUnitRig:robot.buildRobot,pushes:0,pushHud(){this.pushes++;}});
  e.scene.add(rig.root);
  return {e,p,rig};
}
const sourceOf=(p,id)=>p.limbs[id].source;
const attached=(p,id)=>p.limbs[id].attached;

test("remove and replace one slot preserves the live unit, grafts, articulation and untargeted HP/heat",()=>{
  const {e,p,rig}=fixture();
  e.equipTestPart("leftArm","gamma");
  e.equipTestPart("rightArm","delta");
  e.equipTestPart("leftLeg","alpha");
  const laser=p.limbs.leftArm, arm=rig.leftArm, state=p.left;
  laser.hp=22;laser.heat=.41;state.heat=.67;
  const leg=p.limbs.leftLeg;
  const chest=p.limbs.torso;chest.hp=17;
  const dropped=rig.rightArm;
  p.poseReady=true;
  e.removeTestLimb("rightArm");
  assert.equal(e.player,p);
  assert.equal(p.rig,rig);
  assert.equal(rig.root.parent,e.scene);
  assert.deepEqual([p.x,p.y,p.z,p.yaw,p.vx],[6,.2,-3,.7,2]);
  assert.equal(dropped.parent,null);
  assert.equal(rig.stumps.rightArm.visible,true);
  assert.equal(attached(p,"rightArm"),false);
  assert.equal(p.limbs.leftArm,laser);
  assert.equal(p.left,state);
  assert.deepEqual([laser.hp,laser.heat,state.heat],[22,.41,.67]);
  assert.equal(p.limbs.leftLeg,leg);
  assert.equal(p.limbs.torso,chest);
  assert.equal(chest.hp,17);
  assert.equal(rig.leftArm,arm);
  assert.equal(p.hasLaser,true);
  assert.equal(p.poseReady,false);
  e.equipTestPart("rightArm","beta");
  assert.equal(p.limbs.rightArm.arm,"shield");
  assert.equal(rig.rightArm.parent,rig.sockets.rightArm);
  assert.ok(rig.rightFore.children.some(o=>o.userData.role==="shield"));
  assert.equal(rig.stumps.rightArm.visible,false);
  assert.equal(e.scene.children.length,1,"donor did not spawn or leave debris behind");
});
test("changing chest rehomes the same head and grafts; shape presets never heal what stays on",()=>{
  const {e,p,rig}=fixture();
  e.equipTestPart("rightArm","beta");
  e.equipTestPart("rightLeg","epsilon");
  p.limbs.rightArm.hp=12;p.limbs.rightArm.heat=.53;
  const [oldChest,head,shield,oldLeg]=[rig.torso,rig.head,rig.rightArm,rig.rightLeg];
  const [headHP,armHP,legHP]=[p.limbs.head,p.limbs.rightArm,p.limbs.rightLeg];
  e.equipTestPart("torso","beta");
  assert.equal(oldChest.parent,null);
  assert.equal(head.parent,rig.torso);
  assert.equal(shield.parent,rig.sockets.rightArm);
  assert.equal(rig.rightLeg,oldLeg);
  assert.equal(p.limbs.head,headHP);
  assert.equal(p.limbs.rightArm,armHP);
  assert.equal(p.limbs.rightLeg,legHP);
  assert.equal(sourceOf(p,"torso"),"beta");
  e.removeTestLimb("torso");assert.equal(attached(p,"torso"),true,"single-slot removal cannot drop a whole loadout");
  e.applyTestPreset(4);
  assert.equal(p.limbs.rightArm,armHP);
  assert.equal(armHP.hp,12);
  assert.equal(armHP.heat,.53);
  assert.equal(attached(p,"leftLeg"),false);
  e.applyTestPreset(7);
  assert.deepEqual(body.maskFromLimbs(p.limbs),body.TEST_PRESETS[6].keep);
  assert.equal(head.parent,rig.pelvis);
  assert.equal(p.limbs.head,headHP);
  e.equipTestPart("rightArm","beta");assert.equal(attached(p,"rightArm"),false,"can't attach without chest");
  e.removeTestLimb("head");assert.equal(attached(p,"head"),true,"can't leave the player as zero parts");
  e.applyTestPreset(1);
  assert.deepEqual(body.maskFromLimbs(p.limbs),body.TEST_PRESETS[0].keep);
  assert.equal(head.parent,rig.torso);
  assert.equal(p.limbs.rightArm.arm,"shield","previous source remembered for a restored slot");
  assert.equal(sourceOf(p,"rightLeg"),"epsilon");
  assert.equal(p.limbs.head,headHP);
  assert.equal(headHP.hp,30);
});
test("explicit repair affects installed condition only; stock restoration and hotkeys are Test-only",()=>{
  const {e,p,rig}=fixture();
  e.equipTestPart("rightArm","gamma");
  e.removeTestLimb("leftArm");
  p.right.heat=.8; p.limbs.rightArm.hp=13;
  const arm=rig.rightArm;
  e.repairTestLoadout();
  assert.equal(attached(p,"leftArm"),false);
  assert.equal(rig.rightArm,arm);
  assert.equal(p.limbs.rightArm.arm,"laser");
  assert.equal(p.right.heat,0);
  assert.equal(p.limbs.rightArm.hp,p.limbs.rightArm.max);
  e.resetTestLoadout();
  for(const id of LIMB_ORDER){assert.equal(attached(p,id),true);assert.equal(sourceOf(p,id),"zeta");}
  assert.equal(p.limbs.rightArm.arm,"punch");
  assert.equal(p.hasLaser,false);
  e.testArena=false;
  e.applyTestPreset(7);e.removeTestLimb("head");e.equipTestPart("torso","beta");
  assert.equal(sourceOf(p,"torso"),"zeta");
  assert.equal(attached(p,"head"),true);
  assert.equal(attached(p,"rightLeg"),true);
});
