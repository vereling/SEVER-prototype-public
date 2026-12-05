import * as THREE from "three";
import { sphereEntry } from "./shotTrace.ts";

export const BOSS_HEAD_RANGE = 50;
const center = new THREE.Vector3(0,.35,-.29);
const radii = new THREE.Vector3(1.23,1.72,1.02);
const origin = new THREE.Vector3(), tip = new THREE.Vector3(), inv = new THREE.Matrix4();
const zero = new THREE.Vector3();

export function bossHeadCenter(head:THREE.Object3D) {
  return head.localToWorld(center.clone());
}

/** Closed ray segment through the head casting, not a screen-space aim bonus. */
export function bossHeadEntry(head:THREE.Object3D, from:THREE.Vector3, dir:THREE.Vector3, near:number, far:number) {
  head.updateWorldMatrix(true,false);
  inv.copy(head.matrixWorld).invert();
  origin.copy(from).applyMatrix4(inv).sub(center).divide(radii);
  tip.copy(from).add(dir).applyMatrix4(inv).sub(center).divide(radii).sub(origin);
  return sphereEntry(origin,tip,zero,1,near,far);
}
