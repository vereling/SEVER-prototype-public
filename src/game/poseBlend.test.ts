import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as THREE from "three";
import { blendPose, capturePose, lerpYaw, listPoseBones, refreshPoseBones, makePoseSnap, poseBonesMatch, restorePose } from "./poseBlend.ts";

describe("pose blend", () => {
  it("alpha 0 matches the previous pose and alpha 1 matches sim", () => {
    const root = new THREE.Group();
    const arm = new THREE.Group();
    root.add(arm);
    arm.position.set(1, 0, 0);
    const bones = listPoseBones(root);
    const prev = makePoseSnap(bones.length);
    const sim = makePoseSnap(bones.length);
    capturePose(bones, prev, 0, 0, 0, 0);
    arm.position.set(3, 0, 0);
    root.position.set(4, 0, 2);
    capturePose(bones, sim, 4, 1, 2, 0.5);
    blendPose(bones, prev, sim, 0);
    assert.equal(arm.position.x, 1);
    blendPose(bones, prev, sim, 1);
    assert.equal(arm.position.x, 3);
    assert.equal(root.position.x, 4);
  });

  it("keeps planted root height instead of unit y", () => {
    const root = new THREE.Group();
    const bones = listPoseBones(root);
    const prev = makePoseSnap(bones.length);
    const sim = makePoseSnap(bones.length);
    root.position.set(0, 0.8, 0);
    capturePose(bones, prev, 0, 0, 0, 0);
    capturePose(bones, sim, 0, 0, 0, 0);
    blendPose(bones, prev, sim, 1);
    assert.equal(root.position.y, 0.8);
  });

  it("restores the sim pose after a blend", () => {
    const root = new THREE.Group();
    const bones = listPoseBones(root);
    const prev = makePoseSnap(bones.length);
    const sim = makePoseSnap(bones.length);
    root.position.set(2, 0, 0);
    capturePose(bones, sim, 2, 0, 0, 0);
    root.position.set(0, 0, 0);
    capturePose(bones, prev, 0, 0, 0, 0);
    blendPose(bones, prev, sim, 0.5);
    restorePose(bones, sim);
    assert.equal(root.position.x, 2);
  });

  it("lerps yaw the short way", () => {
    assert.ok(Math.abs(lerpYaw(0.4, -0.4, 0.5)) < 0.05);
  });

  it("detects a swapped limb even when the bone count matches", () => {
    const root = new THREE.Group();
    const oldArm = new THREE.Group();
    const newArm = new THREE.Group();
    root.add(oldArm);
    const before = listPoseBones(root);
    oldArm.removeFromParent();
    root.add(newArm);
    const after = listPoseBones(root);
    assert.equal(before.length, after.length);
    assert.equal(poseBonesMatch(before, after), false);
    assert.equal(poseBonesMatch(after, listPoseBones(root)), true);
  });
});

it("reuses stable membership without hiding equal-count grafts or mutating history", () => {
  const root = new THREE.Group(), arm = new THREE.Group(), replacement = new THREE.Group();
  root.add(arm); const old = listPoseBones(root);
  assert.equal(refreshPoseBones(root, old), old);
  root.remove(arm); root.add(replacement);
  const next = refreshPoseBones(root, old);
  assert.notEqual(next,old); assert.equal(old[1],arm); assert.equal(next[1],replacement);
  root.add(arm); assert.equal(refreshPoseBones(root,next).length,3);
});
