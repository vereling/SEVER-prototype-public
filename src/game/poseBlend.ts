import * as THREE from "three";
import { wrapPi } from "./anim.ts";

export interface BoneSnap {
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
}

export interface PoseSnap {
  x: number;
  y: number;
  z: number;
  yaw: number;
  bones: BoneSnap[];
}

const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();

export function listPoseBones(root: THREE.Object3D) {
  const bones: THREE.Object3D[] = [];
  root.traverse((object) => {
    if ((object as THREE.Light).isLight) return;
    bones.push(object);
  });
  return bones;
}

/** Reuse stable membership without mutating a stored snapshot's array.
 * Walk every object to catch sever/graft/reparent and same-count replacements.
 */
export function refreshPoseBones(root: THREE.Object3D, previous: THREE.Object3D[]) {
  let index = 0;
  let same = true;
  root.traverse((object) => {
    if ((object as THREE.Light).isLight) return;
    if (previous[index++] !== object) same = false;
  });
  return same && index === previous.length ? previous : listPoseBones(root);
}

/** True when the rig tree is the same objects in the same order. */
export function poseBonesMatch(a: THREE.Object3D[], b: THREE.Object3D[]) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function makePoseSnap(boneCount: number): PoseSnap {
  const bones: BoneSnap[] = [];
  for (let i = 0; i < boneCount; i++) bones.push({ x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 });
  return { x: 0, y: 0, z: 0, yaw: 0, bones };
}

export function capturePose(bones: THREE.Object3D[], snap: PoseSnap, x: number, y: number, z: number, yaw: number) {
  snap.x = x;
  snap.y = y;
  snap.z = z;
  snap.yaw = yaw;
  const n = Math.min(bones.length, snap.bones.length);
  for (let i = 0; i < n; i++) {
    const o = bones[i];
    const s = snap.bones[i];
    s.x = o.position.x;
    s.y = o.position.y;
    s.z = o.position.z;
    s.qx = o.quaternion.x;
    s.qy = o.quaternion.y;
    s.qz = o.quaternion.z;
    s.qw = o.quaternion.w;
  }
}

export function restorePose(bones: THREE.Object3D[], snap: PoseSnap) {
  const n = Math.min(bones.length, snap.bones.length);
  for (let i = 0; i < n; i++) {
    const o = bones[i];
    const s = snap.bones[i];
    o.position.set(s.x, s.y, s.z);
    // Decorative rigid children normally keep exactly the same local pose.
    // Avoid invoking Quaternion's Euler-sync callback for every unchanged plate.
    if(o.quaternion.x!==s.qx || o.quaternion.y!==s.qy || o.quaternion.z!==s.qz || o.quaternion.w!==s.qw)
      o.quaternion.set(s.qx, s.qy, s.qz, s.qw);
  }
}

export function lerpYaw(a: number, b: number, t: number) {
  return a + wrapPi(b - a) * t;
}

export function blendPose(bones: THREE.Object3D[], prev: PoseSnap, sim: PoseSnap, t: number, skipRootRot = false) {
  const a = THREE.MathUtils.clamp(t, 0, 1);
  const n = Math.min(bones.length, prev.bones.length, sim.bones.length);
  for (let i = 0; i < n; i++) {
    const o = bones[i];
    const p = prev.bones[i];
    const s = sim.bones[i];
    o.position.set(p.x + (s.x - p.x) * a, p.y + (s.y - p.y) * a, p.z + (s.z - p.z) * a);
    if (i === 0 && skipRootRot) continue;
    if(p.qx===s.qx && p.qy===s.qy && p.qz===s.qz && p.qw===s.qw){
      if(o.quaternion.x!==s.qx || o.quaternion.y!==s.qy || o.quaternion.z!==s.qz || o.quaternion.w!==s.qw)
        o.quaternion.set(s.qx,s.qy,s.qz,s.qw);
      continue;
    }
    _qA.set(p.qx, p.qy, p.qz, p.qw);
    _qB.set(s.qx, s.qy, s.qz, s.qw);
    o.quaternion.copy(_qA).slerp(_qB, a);
  }
}
