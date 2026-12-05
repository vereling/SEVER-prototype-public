import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { gameModule } from "./game-test-support.mjs";

const robot = gameModule("robot.ts");
const look = gameModule("lookbook.ts");
const anim = gameModule("anim.ts");
const clips = gameModule("garageClips.ts");

function plateOf(fore) {
  let plate = null;
  fore.traverse((o) => {
    if (o.userData.role === "shield" && o.userData.part === "shield") plate = o;
  });
  return plate;
}

function worldUp(obj) {
  obj.updateWorldMatrix(true, false);
  return new THREE.Vector3(0, 1, 0).applyQuaternion(obj.getWorldQuaternion(new THREE.Quaternion()));
}

test("a braced shield stays a vertical tower on either arm", () => {
  for (const side of [-1, 1]) {
    const rig = robot.buildRobot("beta");
    const fore = side < 0 ? rig.leftFore : rig.rightFore;
    const arm = side < 0 ? rig.leftArm : rig.rightArm;
    robot.dressShield(fore, rig.palette, side);
    const plate = plateOf(fore);
    look.applyLookbookHold(arm, fore, look.DEFAULT_HOLD.shield);
    const shoulder = arm.parent;
    const sign = side < 0 ? 1 : -1;
    shoulder.rotation.set(robot.SHOULDER_L_BRACE.rx, sign * robot.SHOULDER_L_BRACE.ry, sign * robot.SHOULDER_L_BRACE.rz);
    plate.rotation.set(1.2, 0.4, -0.3);
    rig.root.rotation.y = 0.8;
    robot.standShieldTower(plate, rig.root);
    const up = worldUp(plate);
    assert.ok(up.y > 0.999, `up ${up.toArray()}`);
    const face = new THREE.Vector3(0, 0, 1).applyQuaternion(plate.getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(Math.abs(face.y) < 0.02, `face tilt ${face.y}`);
    robot.disposeRobot(rig);
  }
});

test("garage dump tucks the legs the way the airborne uppercut does", () => {
  const preview = robot.buildRobot("zeta");
  const direct = robot.buildRobot("zeta");
  const t = anim.DUMP_APEX_T;
  clips.applyGarageClip(preview, "dump", t, "zeta");
  anim.applyPitDump(direct, t, false, "zeta", anim.dumpUppercutStyle("zeta"));
  anim.applyAirTuck(direct, anim.uppercutSpin(t) / anim.UPPERCUT_YAW, 0);
  for (const id of ["leftLeg", "rightLeg", "leftShin", "rightShin"]) {
    const a = preview[id].rotation;
    const b = direct[id].rotation;
    assert.ok(Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.z - b.z) < 1e-6, id);
  }
  assert.ok(Math.abs(preview.leftShin.rotation.x) > 0.4, "tuck should bend the shin");
  robot.disposeRobot(preview);
  robot.disposeRobot(direct);
});
