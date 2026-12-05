import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as THREE from "three";
import { sampleLocomotion, locomotionRadiansPerMeter } from "./locomotion.ts";
import { applyGroundedLegPose } from "./rig.ts";
import { WalkCycle, sampleWalkPose, sampleNeutralPose, settleWalkPose, applyWalkLegPose, walkCycleMeters } from "./walking.ts";

describe("run-derived walking", () => {
  it("uses the accepted run's leg and body tracks in all eight directions", () => {
    for (let dir = 0; dir < 8; dir++) for (let frame = 0; frame <= 128; frame++) {
      const h = dir * Math.PI / 4, phase = frame / 128;
      const walk = sampleWalkPose(phase, h), run = sampleLocomotion("run", phase, h);
      for (const side of ["left", "right"] as const) {
        for (const key of Object.keys(run[side]) as (keyof typeof run.left)[]) assert.equal(walk[side][key], run[side][key]);
      }
      for (const key of ["rootY", "compression", "pelvisPitch", "pelvisYaw", "pelvisRoll", "torsoPitch", "torsoYaw", "torsoRoll", "headPitch", "headYaw", "headRoll"] as const) assert.equal(walk[key], run[key]);
      assert.equal(walkCycleMeters(h), 2 * Math.PI / locomotionRadiansPerMeter(1));
    }
  });
  it("keeps joint motion continuous around every key and the cycle seam", () => {
    const hip = new THREE.Group(), shin = new THREE.Group();
    shin.position.y = -.5; hip.add(shin);
    for (let dir = 0; dir < 8; dir++) for (let key = 0; key <= 8; key++) for (const side of ["left", "right"] as const) {
      const h = dir * Math.PI / 4, p = key / 8;
      applyWalkLegPose(hip, shin, sampleWalkPose(p - 1e-5, h)[side]);
      const a = hip.quaternion.clone(), b = shin.quaternion.clone();
      applyWalkLegPose(hip, shin, sampleWalkPose(p + 1e-5, h)[side]);
      assert.ok(a.angleTo(hip.quaternion) < .001);
      assert.ok(b.angleTo(shin.quaternion) < .001);
    }
  });
  it("blends joint rotations between unchanged neutral and run endpoints without a stop pop", () => {
    const hip = new THREE.Group(), shin = new THREE.Group();
    shin.position.y = -.5; hip.add(shin);
    for (const player of [true, false]) for (let dir = 0; dir < 8; dir++) for (const side of ["left", "right"] as const) {
      const pose = sampleWalkPose(.63, dir * Math.PI / 4, 1, player);
      applyWalkLegPose(hip, shin, sampleNeutralPose(player)[side]);
      const restHip = hip.quaternion.clone(), restShin = shin.quaternion.clone();
      applyGroundedLegPose(hip, shin, side, pose[side], .82);
      const runHip = hip.quaternion.clone(), runShin = shin.quaternion.clone();
      for (const w of [0, .00001, .1, .5, .9, .99999, 1]) {
        applyWalkLegPose(hip, shin, settleWalkPose(pose, w, player)[side]);
        assert.ok(hip.quaternion.angleTo(restHip.clone().slerp(runHip, w)) < 1e-6);
        assert.ok(shin.quaternion.angleTo(restShin.clone().slerp(runShin, w)) < 1e-6);
      }
    }
  });
  it("uses actual distance, freezes at walls and fades to rest without restarting the run clock", () => {
    const walk = new WalkCycle();
    walk.update(0, 0, 0, 1 / 60, true);
    for (let i = 1; i <= 30; i++) walk.update(0, i * .02, 0, 1 / 60, true);
    assert.ok(Math.abs(walk.phase - .6 / walkCycleMeters(0)) < 1e-10);
    const phase = walk.phase;
    for (let i = 0; i < 60; i++) walk.update(0, .6, 0, 1 / 60, false);
    assert.equal(walk.phase, phase);
    assert.ok(walk.weight < 1e-6);
    walk.update(20, 20, 0, 1 / 60, false);
    assert.equal(walk.phase, 0);
  });
});

describe("athletic neutral transitions", () => {
  it("hangs the player's idle arms like the enemies and widens the stance", () => {
    const player = sampleNeutralPose(true), enemy = sampleNeutralPose(false);
    assert.deepEqual(player.leftArm, enemy.leftArm);
    assert.deepEqual(player.rightArm, enemy.rightArm);
    assert.deepEqual(player.leftArm, { forward:-.34, outward:.22, twist:.05, foreForward:1.22, foreOutward:0 });
    assert.equal(player.left.footX, -.08);
    assert.equal(player.right.footX, .08);
    assert.equal(enemy.left.footX, -.02);
    assert.equal(enemy.right.footX, .02);
  });
  it("settles feet and arms continuously into the correct role without a late stance pop", () => {
    for (const player of [false, true]) for (let h = 0; h < Math.PI * 2; h += Math.PI / 4) {
      const walk = sampleWalkPose(.27, h, 1, player), neutral = sampleNeutralPose(player);
      const settled = settleWalkPose(walk, 0, player);
      for (const side of ["left", "right"] as const) {
        for (const key of ["footX", "footZ", "drop", "lift"] as const) assert.equal(settled[side][key], neutral[side][key]);
        const near = settleWalkPose(walk, .0001, player);
        assert.ok(Math.abs(near[side].footZ - settled[side].footZ) < .0001);
      }
      assert.deepEqual(settled.leftArm, neutral.leftArm);
      assert.deepEqual(settled.rightArm, neutral.rightArm);
    }
  });
});
