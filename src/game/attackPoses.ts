import * as THREE from "three";
import { applyHangingPose, type RigSide } from "./rig.ts";
import type { RobotRig } from "./robot.ts";

// Presentation keys only. Action clocks and hit events remain in the motor.
export type PunchKey = {
  t: number;
  forward: number;
  outward: number;
  limbTwist: number;
  foreForward: number;
  bodyTwist: number;
  lean: number;
};
type PoseChannel = Exclude<keyof PunchKey, "t">;
// Monotone tangents carry velocity through recovery keys without overshoot.
// An actual hold or change of direction stops; an intermediate drawing does not.
function tangent(keys: PunchKey[], i: number, value: (key: PunchKey) => number) {
  if (i === 0 || i === keys.length - 1) return 0;
  const a = keys[i - 1], b = keys[i], c = keys[i + 1];
  const h0 = b.t - a.t, h1 = c.t - b.t;
  const d0 = (value(b) - value(a)) / h0;
  const d1 = (value(c) - value(b)) / h1;
  if (d0 * d1 <= 0) return 0;
  const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
  return (w0 + w1) / (w0 / d0 + w1 / d1);
}
export const sampleAttackTrack = (keys: PunchKey[], t01: number): PunchKey => {
  const u01 = THREE.MathUtils.clamp(t01, 0, 1);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (u01 > b.t) continue;
    const h = Math.max(0.0001, b.t - a.t);
    const s = (u01 - a.t) / h;
    const curve = (value: (key: PunchKey) => number) => {
      const s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * value(a) +
        (s3 - 2 * s2 + s) * h * tangent(keys, i, value) +
        (-2 * s3 + 3 * s2) * value(b) +
        (s3 - s2) * h * tangent(keys, i + 1, value);
    };
    const sample = (channel: PoseChannel) => curve(key => key[channel]);
    return {
      t: u01,
      forward: sample("forward"),
      outward: sample("outward"),
      limbTwist: sample("limbTwist"),
      foreForward: sample("foreForward"),
      bodyTwist: sample("bodyTwist"),
      lean: sample("lean"),
    };
  }
  return keys[keys.length - 1];
};

/** v0.9.2 cock-snap: hold, then square into the next drawing. */
export function samplePunchSnap(keys: PunchKey[], t01: number): PunchKey {
  const u01 = THREE.MathUtils.clamp(t01, 0, 1);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (u01 > b.t) continue;
    const k = (u01 - a.t) / Math.max(0.0001, b.t - a.t);
    const s = k < 0.2 ? 0 : k > 0.55 ? 1 : ((k - 0.2) / 0.35) * ((k - 0.2) / 0.35);
    const lerp = (from: number, to: number) => THREE.MathUtils.lerp(from, to, s);
    return {
      t: u01,
      forward: lerp(a.forward, b.forward),
      outward: lerp(a.outward, b.outward),
      limbTwist: lerp(a.limbTwist, b.limbTwist),
      foreForward: lerp(a.foreForward, b.foreForward),
      bodyTwist: lerp(a.bodyTwist, b.bodyTwist),
      lean: lerp(a.lean, b.lean),
    };
  }
  return keys[keys.length - 1];
}

// v0.9.2 Euler jab/cross, converted to hanging intent (forward = -ax, foreForward = -f).
export const jabKeys: PunchKey[] = [
  { t: 0, forward: -0.62, outward: 0.28, limbTwist: 0.12, foreForward: 1.18, bodyTwist: 0, lean: 0 },
  { t: 0.2, forward: -0.92, outward: 0.34, limbTwist: 0.18, foreForward: 1.42, bodyTwist: -0.08, lean: 0.04 },
  { t: 0.28, forward: -0.92, outward: 0.34, limbTwist: 0.18, foreForward: 1.42, bodyTwist: -0.08, lean: 0.04 },
  { t: 0.4, forward: 1.68, outward: 0.02, limbTwist: 0, foreForward: 0.04, bodyTwist: 0.24, lean: 0.1 },
  { t: 0.56, forward: 1.68, outward: 0.02, limbTwist: 0, foreForward: 0.04, bodyTwist: 0.24, lean: 0.1 },
  { t: 0.78, forward: -0.28, outward: 0.28, limbTwist: 0.1, foreForward: 0.92, bodyTwist: 0.04, lean: 0.02 },
  { t: 1, forward: -0.62, outward: 0.28, limbTwist: 0.12, foreForward: 1.18, bodyTwist: 0, lean: 0 },
];
export const crossKeys: PunchKey[] = [
  { t: 0, forward: -0.62, outward: 0.28, limbTwist: 0.12, foreForward: 1.18, bodyTwist: 0, lean: 0 },
  { t: 0.16, forward: -1.02, outward: 0.44, limbTwist: 0.22, foreForward: 1.48, bodyTwist: -0.2, lean: 0.06 },
  { t: 0.26, forward: -1.02, outward: 0.44, limbTwist: 0.22, foreForward: 1.48, bodyTwist: -0.2, lean: 0.06 },
  { t: 0.38, forward: 1.74, outward: 0.02, limbTwist: -0.02, foreForward: 0.02, bodyTwist: 0.46, lean: 0.16 },
  { t: 0.54, forward: 1.74, outward: 0.02, limbTwist: -0.02, foreForward: 0.02, bodyTwist: 0.46, lean: 0.16 },
  { t: 0.76, forward: -0.22, outward: 0.3, limbTwist: 0.1, foreForward: 0.9, bodyTwist: 0.06, lean: 0.03 },
  { t: 1, forward: -0.62, outward: 0.28, limbTwist: 0.12, foreForward: 1.18, bodyTwist: 0, lean: 0 },
];
export const JABBER_SECONDS = { left: 0.28, right: 0.34 } as const;

export function sampleJabber(side: RigSide, t01: number) {
  return samplePunchSnap(side === "right" ? crossKeys : jabKeys, t01);
}

export function applyJabberLimbs(rig: RobotRig, side: RigSide, t01: number, offHand = true, feet = true, recoil = 0) {
  const pose = sampleJabber(side, t01);
  const rec = THREE.MathUtils.clamp(recoil, 0, 1);
  const arm = side === "left" ? rig.leftArm : rig.rightArm;
  const fore = side === "left" ? rig.leftFore : rig.rightFore;
  applyHangingPose(arm, side, {
    forward: pose.forward + 0.2 * rec,
    outward: pose.outward,
    twist: pose.limbTwist,
  });
  applyHangingPose(fore, side, { forward: pose.foreForward - 0.06 * rec });
  if (offHand) {
    const offSide: RigSide = side === "left" ? "right" : "left";
    applyHangingPose(side === "left" ? rig.rightArm : rig.leftArm, offSide, { forward: -0.42, outward: 0.38, twist: 0.16 });
    applyHangingPose(side === "left" ? rig.rightFore : rig.leftFore, offSide, { forward: 1.32 });
  }
  if (feet) {
    const hit = Math.max(0, Math.min(1, (t01 - 0.16) / 0.28));
    const cross = side === "right";
    const lead = side === "left" ? rig.leftLeg : rig.rightLeg;
    const leadShin = side === "left" ? rig.leftShin : rig.rightShin;
    const rear = side === "left" ? rig.rightLeg : rig.leftLeg;
    const rearShin = side === "left" ? rig.rightShin : rig.leftShin;
    if (lead) lead.rotation.x += 0.12 * hit;
    if (leadShin) leadShin.rotation.x += 0.16 * hit;
    if (rear) rear.rotation.x += (cross ? 0.08 : 0.04) * hit;
    if (rearShin) rearShin.rotation.x += 0.1 * hit;
  }
  return pose;
}

export function applyJabberBody(rig: RobotRig, side: RigSide, pose: PunchKey, recoil = 0) {
  const out = side === "left" ? -1 : 1;
  const rec = THREE.MathUtils.clamp(recoil, 0, 1);
  rig.torso.rotation.y += out * pose.bodyTwist;
  rig.torso.rotation.x += pose.lean + rec * 0.08;
  rig.pelvis.rotation.y += out * pose.bodyTwist * 0.45;
  rig.pelvis.rotation.x += pose.lean * 0.35;
  rig.pelvis.position.y -= pose.lean * 0.12;
  if (rig.head?.parent) {
    rig.head.rotation.x += pose.lean * 0.35;
    rig.head.rotation.y += out * pose.bodyTwist * 0.25;
  }
}

export function applyJabberPose(rig: RobotRig, side: RigSide, t01: number, offHand = true, feet = true, recoil = 0) {
  const pose = applyJabberLimbs(rig, side, t01, offHand, feet, recoil);
  applyJabberBody(rig, side, pose, recoil);
  return pose;
}

export const slashKeys: PunchKey[] = [
  {
    t: 0,
    forward: Math.PI / 180,
    outward: 0.16,
    limbTwist: 0.1,
    foreForward: Math.PI / 2,
    bodyTwist: 0,
    lean: 0,
  },
  {
    t: 0.18,
    forward: -0.28,
    outward: 0.92,
    limbTwist: 0.88,
    foreForward: 1.05,
    bodyTwist: -0.38,
    lean: 0.06,
  },
  {
    t: 0.36,
    forward: 0.22,
    outward: 0.42,
    limbTwist: 0.35,
    foreForward: 0.45,
    bodyTwist: 0.12,
    lean: 0.1,
  },
  {
    t: 0.5,
    forward: 0.48,
    outward: 0.06,
    limbTwist: -0.92,
    foreForward: 0.18,
    bodyTwist: 0.58,
    lean: 0.14,
  },
  {
    t: 0.66,
    forward: 0.32,
    outward: 0.18,
    limbTwist: -0.55,
    foreForward: 0.5,
    bodyTwist: 0.22,
    lean: 0.06,
  },
  {
    t: 0.84,
    forward: -0.05,
    outward: 0.2,
    limbTwist: 0.05,
    foreForward: 1.15,
    bodyTwist: 0.04,
    lean: 0.02,
  },
  {
    t: 1,
    forward: Math.PI / 180,
    outward: 0.16,
    limbTwist: 0.1,
    foreForward: Math.PI / 2,
    bodyTwist: 0,
    lean: 0,
  },
];
