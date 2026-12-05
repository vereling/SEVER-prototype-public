import * as THREE from "three";
import type { LimbHud, LimbId, RobotKind } from "./types";
import { LIMB_ORDER } from "./types";
import type { LimbHp, RobotRig } from "./robot";

export type ArmKind = "idle" | "press" | "jab" | "wind" | "heavy" | "punch" | "beam";

export interface ArmState {
  kind: ArmKind;
  t: number;
  windup: number;
  windAngle: number;
  windPending: boolean;
  charge: number;
  hitDone: boolean;
  heat: number;
  hammer: boolean;
  laser: boolean;
  cool: number;
  armed: boolean;
  boltQueued: boolean;
  heatHold: number;
  planted: boolean;
  piston: boolean;
}

export function idleArm(hammer = false, laser = false): ArmState {
  return {
    kind: "idle",
    t: 0,
    windup: 0,
    windAngle: 0,
    windPending: false,
    charge: 0,
    hitDone: false,
    heat: 0,
    hammer,
    laser,
    cool: 0,
    armed: true,
    boltQueued: false,
    heatHold: 0,
    planted: false,
    piston: false,
  };
}

export interface KickState {
  kind: "idle" | "kick";
  t: number;
  hitDone: boolean;
  armed: boolean;
}

export function idleKick(): KickState {
  return { kind: "idle", t: 0, hitDone: false, armed: true };
}

export interface Unit {
  id: number;
  kind: RobotKind;
  rig: RobotRig;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  yaw: number;
  limbs: Record<LimbId, LimbHp>;
  alive: boolean;
  left: ArmState;
  right: ArmState;
  leftKick: KickState;
  rightKick: KickState;
  dodgeT: number;
  rollDx: number;
  rollDz: number;
  stun: number;
  iframes: number;
  flash: number;
  walk: number;
  skate: number;
  skating: boolean;
  aiTimer: number;
  aiStrafe: number;
  aiLock: number;
  thinkT: number;
  thinkLead: number;
  turnMul: number;
  aimX: number;
  aimZ: number;
  laserAimX: number;
  laserAimY: number;
  laserAimZ: number;
  spinX: number;
  spinZ: number;
  flopX: number;
  flopZ: number;
  tumble: number;
  hinge: number;
  hasLaser: boolean;
  hopCool: number;
  corpseT: number;
  slamT: number;
  slamHit: boolean;
  slamDx: number;
  slamDz: number;
  ramT: number;
  ramHit: boolean;
  ramDx: number;
  ramDz: number;
  /** One hammer dump is free while this body is only a head. A torso rearms it. */
  headDumpFree: boolean;
  headDumpGrace: number;
  lungeT: number;
  lungeDx: number;
  lungeDz: number;
  lungeSpd: number;
  backrollT: number;
  backrollDx: number;
  backrollDz: number;
  downT: number;
  getupT: number;
  getupMax: number;
  recoilT: number;
  knockT: number;
  flipDur: number;
  flipAge: number;
  flipGetup: boolean;
  slapTumble?: boolean;
  flatKnock?: boolean;
  flipRx: number;
  flipRz: number;
  flipAng: number;
  flipV0: number;
  flipPeak: number;
  scored: boolean;
  rollF: number;
  rollS: number;
  rollStrafe: boolean;
  rollAng: number;
  rollQ: { x: number; y: number; z: number; w: number };
}

export function copyLimbs(src: Record<LimbId, number>, kind: RobotKind): Record<LimbId, LimbHp> {
  const out = {} as Record<LimbId, LimbHp>;
  for (const id of LIMB_ORDER) {
    out[id] = { hp: src[id], max: src[id], attached: true, heat: 0, source: kind };
  }
  return out;
}

export function toHud(limbs: Record<LimbId, LimbHp>): Record<LimbId, LimbHud> {
  const out = {} as Record<LimbId, LimbHud>;
  for (const id of LIMB_ORDER) {
    const l = limbs[id];
    out[id] = { hp: l.hp, max: l.max, attached: l.attached, heat: Number.isFinite(l.heat) ? l.heat : 0 };
  }
  return out;
}

export function setForward(yaw: number, out: THREE.Vector3) {
  out.set(Math.sin(yaw), 0, Math.cos(yaw));
  return out;
}

export function setRight(yaw: number, out: THREE.Vector3) {
  out.set(Math.cos(yaw), 0, -Math.sin(yaw));
  return out;
}

export function countLegs(u: Unit) {
  return (u.limbs.leftLeg.attached ? 1 : 0) + (u.limbs.rightLeg.attached ? 1 : 0);
}

export function countArms(u: Unit) {
  return (u.limbs.leftArm.attached ? 1 : 0) + (u.limbs.rightArm.attached ? 1 : 0);
}
