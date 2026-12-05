import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  blendLocomotionToIdle,
  locomotionRadiansPerMeter,
  sampleLocomotion,
} from "./locomotion.ts";

const near = (a: number, b: number, eps = 1e-6) =>
  assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

describe("authored locomotion", () => {
  it("closes the loop without a pose discontinuity", () => {
    const a = sampleLocomotion("walk", 0, 0);
    const b = sampleLocomotion("walk", 1, 0);
    near(a.left.stride, b.left.stride);
    near(a.left.knee, b.left.knee);
    near(a.rootY, b.rootY);
  });

  it("keeps the lead foot ahead during the fighting shuffle", () => {
    for (let i = 0; i < 64; i++) {
      const pose = sampleLocomotion("walk", i / 64, 0);
      assert.ok(pose.left.stride > pose.right.stride);
      assert.ok(Math.max(pose.left.contact, pose.right.contact) >= 0.88);
    }
  });

  it("keeps knees bending forward in every direction", () => {
    for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      for (let i = 0; i < 64; i++) {
        const pose = sampleLocomotion("run", i / 64, heading);
        assert.ok(pose.left.knee >= 0 && pose.right.knee >= 0);
        assert.ok(Object.values(pose).every((v) => typeof v !== "number" || Number.isFinite(v)));
      }
    }
  });

  it("reverses longitudinal stride for backward travel", () => {
    const fwd = sampleLocomotion("walk", 0, 0);
    const back = sampleLocomotion("walk", 0, Math.PI);
    assert.ok(fwd.left.stride > 0);
    assert.ok(back.right.stride < 0);
    assert.ok(back.right.stride < back.left.stride);
  });

  it("leads with the travel-side foot during strafes without crossing", () => {
    for (let i = 0; i < 64; i++) {
      const right = sampleLocomotion("walk", i / 64, Math.PI / 2);
      const left = sampleLocomotion("walk", i / 64, -Math.PI / 2);
      const rightLeftX = -right.left.outward;
      const rightRightX = right.right.outward;
      const leftLeftX = -left.left.outward;
      const leftRightX = left.right.outward;
      assert.ok(rightRightX > rightLeftX);
      assert.ok(leftLeftX < leftRightX);
    }
  });

  it("gives running more flight and body lean than walking", () => {
    const walk = sampleLocomotion("walk", 0.62, 0, 1);
    const run = sampleLocomotion("run", 0.62, 0, 1);
    assert.ok(run.left.lift > walk.left.lift);
    assert.ok(run.torsoPitch > walk.torsoPitch);
  });

  it("uses longer reach drawings while keeping the hands in guard", () => {
    let walkReach = 0;
    let runReach = 0;
    for (let i = 0; i < 64; i++) {
      walkReach = Math.max(walkReach, Math.abs(sampleLocomotion("walk", i / 64, 0).left.stride));
      runReach = Math.max(runReach, Math.abs(sampleLocomotion("run", i / 64, 0).left.stride));
    }
    const guarded = sampleLocomotion("walk", 0.3, 0);
    assert.ok(walkReach > 0.68);
    assert.ok(runReach > 0.74);
    assert.ok(guarded.leftArm.forward > 0 && guarded.rightArm.forward > 0);
    assert.ok(guarded.leftArm.foreForward > 1.3 && guarded.rightArm.foreForward > 1.3);
  });

  it("blends starts and stops to the neutral planted pose", () => {
    const moving = sampleLocomotion("walk", 0.2, 0, 1);
    const idle = blendLocomotionToIdle(moving, 0);
    assert.equal(idle.left.stride, 0);
    assert.equal(idle.right.knee, 0);
    assert.equal(idle.pelvisYaw, 0);
    assert.equal(idle.left.outward, 0.05);
  });

  it("matches cadence to the longer run stride", () => {
    assert.ok(locomotionRadiansPerMeter(1) < locomotionRadiansPerMeter(0));
    assert.equal(locomotionRadiansPerMeter(0), 2.55);
    assert.equal(locomotionRadiansPerMeter(1), 1.85);
  });
});
