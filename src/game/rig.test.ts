import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  applyGroundedLegPose,
  armOutZ,
  chainEndpoint,
  forwardSwingX,
  hangingEuler,
  legEuler,
  plantFoot,
  rotateHangByX,
  shoulderDownZ,
  solvePlanarTwoBone,
  solveTwoBoneVectors,
} from "./rig.ts";
import { MOUSE_HAND, VIEW_ARM_SOCKET } from "./types.ts";

const near = (actual: number, expected: number, tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

describe("rig contract", () => {
  it("forwardSwing moves a hanging end toward +Z", () => {
    const p = rotateHangByX(forwardSwingX(0.4));
    assert.ok(p.z > 0);
    const back = rotateHangByX(0.4);
    assert.ok(back.z < 0);
  });
  it("left arm out is negative Z, right arm out is positive Z", () => {
    assert.ok(armOutZ("left", 1) < 0);
    assert.ok(armOutZ("right", 1) > 0);
  });
  it("LMB is the left of the back, RMB the right", () => {
    assert.equal(VIEW_ARM_SOCKET.left, "rightArm");
    assert.equal(VIEW_ARM_SOCKET.right, "leftArm");
    assert.equal(MOUSE_HAND.lmb, "right");
    assert.equal(MOUSE_HAND.rmb, "left");
  });
  it("semantic hanging poses preserve the established local rotations", () => {
    assert.deepEqual(hangingEuler("left", { forward: -0.34, outward: 0.22, twist: 0.05 }), {
      x: 0.34,
      y: -0.05,
      z: -0.22,
    });
    assert.deepEqual(hangingEuler("right", { forward: -0.34, outward: 0.22, twist: 0.05 }), {
      x: 0.34,
      y: 0.05,
      z: 0.22,
    });
  });
  it("dropping the right shoulder is negative roll", () => {
    assert.ok(shoulderDownZ("right", 0.3) < 0);
    assert.ok(shoulderDownZ("left", 0.3) > 0);
  });
  it("maps anatomical leg intent to the established hanging rig signs", () => {
    const left = legEuler("left", { stride: 0.4, knee: 0.6, outward: 0.1 });
    const right = legEuler("right", { stride: 0.4, knee: 0.6, outward: 0.1 });
    assert.ok(left.hip.x < 0 && right.hip.x < 0, "forward stride is negative local X");
    assert.ok(left.hip.z < 0 && right.hip.z > 0, "outward is mirrored by anatomy");
    assert.equal(left.shinX, 0.6);
    assert.equal(right.shinX, 0.6);
  });
  it("uses contact IK as a correction without changing the knee pole", () => {
    const hip = new THREE.Object3D();
    const shin = new THREE.Object3D();
    applyGroundedLegPose(hip, shin, "left", {
      stride: 0.28,
      knee: 0.2,
      outward: 0.05,
      contact: 1,
      lift: 0,
    }, 0.88);
    assert.ok(hip.rotation.x < 0);
    assert.ok(shin.rotation.x > 0);
    assert.ok(chainEndpoint(0.52, 0.5, hip.rotation.x, shin.rotation.x).knee.forward > 0);
  });
  it("plantFoot reaches the requested endpoint and keeps the knee forward", () => {
    const p = plantFoot(0.52, 0.5, 0.85, 0.2);
    assert.equal(p.kneePoleZ, 1);
    near(p.end.down, 0.85);
    near(p.end.forward, 0.2);
    assert.ok(chainEndpoint(0.52, 0.5, p.thighX, p.shinX).knee.forward > 0);
    assert.ok(p.thighX < 0, "forward knee requires a negative proximal X");
    assert.ok(p.shinX > 0, "the relative shin bend must oppose the forward thigh");
  });
  it("chooses the requested planar bend pole without moving the foot target", () => {
    const forward = solvePlanarTwoBone(0.52, 0.5, 0.82, 0.18, "forward");
    const backward = solvePlanarTwoBone(0.52, 0.5, 0.82, 0.18, "backward");
    assert.ok(forward.knee.forward > backward.knee.forward);
    near(forward.end.down, backward.end.down);
    near(forward.end.forward, backward.end.forward);
  });
  it("solves a 3D two-bone target in the declared pole plane", () => {
    const origin = new THREE.Vector3(0, 0, 0);
    const target = new THREE.Vector3(0.2, -0.72, 0.25);
    const pole = new THREE.Vector3(0, 0, 1);
    const solved = solveTwoBoneVectors(origin, target, pole, 0.5, 0.48);
    near(solved.end.distanceTo(target), 0, 1e-5);
    near(solved.joint.distanceTo(origin), 0.5, 1e-5);
    near(solved.end.distanceTo(solved.joint), 0.48, 1e-5);
    assert.ok(solved.joint.z > 0, "joint must bend toward the forward pole");
  });
});
