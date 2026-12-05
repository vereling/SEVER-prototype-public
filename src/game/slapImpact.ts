import * as THREE from "three";
import { sideSign, type RigSide } from "./rig.ts";
import { beginDump } from "./motion.ts";
import type { Unit } from "./unit.ts";

export const SLAP = {
  reach: 2.05, halfArc: Math.PI / 2, height: 1.6,
  speed: 10.5, lift: 7.2, stop: 12 / 60, kickSeconds: 0.11,
} as const;

/** A broad FRONT half-disc, independent of the current hand/reticle position.
 * Radius pads reach, never the rear boundary. No targets on another floor. */
export function inSlapArc(dx: number, dz: number, dy: number, yaw: number, radius = 0) {
  const distance = Math.hypot(dx, dz);
  const front = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  return Number.isFinite(distance + dy + yaw) && Math.abs(dy) <= SLAP.height &&
    distance <= SLAP.reach + Math.max(0, radius) &&
    front >= Math.cos(SLAP.halfArc) * distance - 1e-8;
}

/** Socket +X sweeps toward -X. Transform exactly once by character yaw.
 * Spin axis cross UP points along travel: the head falls WITH the smack. */
export function slapLaunch(yaw: number, side: RigSide, travel: THREE.Vector3, axis: THREE.Vector3) {
  const across = -sideSign(side) * 0.96, forward = 0.28;
  travel.set(across * Math.cos(yaw) + forward * Math.sin(yaw), 0,
    -across * Math.sin(yaw) + forward * Math.cos(yaw)).normalize();
  axis.set(travel.z, 0, -travel.x);
}

const travel = new THREE.Vector3(), axis = new THREE.Vector3();
const pivot = new THREE.Vector3(), contact = new THREE.Vector3();

/** Spin about the hips, rather than the feet. A few body support points keep
 * the side landing above the floor without a per-frame mesh bounding-box walk.
 * Unit x/z and collision radius stay authoritative; this is visual placement. */
export function placeSlapTumble(t: Unit) {
  const r = t.rig, scale = r.root.scale.x;
  const height = r.pelvis.position.y * scale;
  pivot.set(0, height, 0).applyQuaternion(r.root.quaternion);
  r.root.position.set(t.x - pivot.x, t.y + height - pivot.y, t.z - pivot.z);
  let low = Infinity;
  const support = (bone: THREE.Object3D | undefined, down: number, radius: number) => {
    if (!bone) return;
    bone.updateWorldMatrix(true, false);
    contact.set(0, -down, 0).applyMatrix4(bone.matrixWorld);
    low = Math.min(low, contact.y - radius * scale);
  };
  if (t.limbs.torso.attached) support(r.torso, 0, 0.32);
  support(r.pelvis, 0, 0.22);
  if (t.limbs.head.attached) support(r.head, 0, 0.22);
  if (t.limbs.leftArm.attached) support(r.leftFore, 0.42, 0.17);
  if (t.limbs.rightArm.attached) support(r.rightFore, 0.42, 0.17);
  if (t.limbs.leftLeg.attached) support(r.leftShin, 0.5, 0.06);
  if (t.limbs.rightLeg.attached) support(r.rightShin, 0.5, 0.06);
  r.root.position.y += Math.max(0, t.y + 0.025 - low);
}

export function beginSlapTumble(t: Unit, yaw: number, side: RigSide, weight: number) {
  slapLaunch(yaw, side, travel, axis);
  beginDump(t, travel, axis, 0, 0);
  t.slapTumble = true;
  t.vx = travel.x * SLAP.speed * weight;
  t.vz = travel.z * SLAP.speed * weight;
  t.vy = SLAP.lift;
  t.flipV0 = t.vy;
  t.knockT = 0;
  t.ramT = 0;
  t.dodgeT = 0;
  t.backrollT = 0;
  t.flatKnock = false;
}

/** One short impulse, no oscillation, accumulation or camera drift. */
export function slapKickEnvelope(remaining: number) {
  const t = THREE.MathUtils.clamp(remaining / SLAP.kickSeconds, 0, 1);
  return t * t * (3 - 2 * t);
}
