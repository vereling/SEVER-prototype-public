import type { RigSide } from "./rig.ts";

export type LocomotionMode = "walk" | "run";
export type GaitMoment = "contact" | "compression" | "passing" | "push" | "flight";

export interface LocomotionLegPose {
  stride: number;
  knee: number;
  outward: number;
  lift: number;
  contact: number;
  drive: number;
  moment: GaitMoment;
}

export interface LocomotionArmPose {
  forward: number;
  outward: number;
  twist: number;
  foreForward: number;
  foreOutward: number;
}

export interface LocomotionPose {
  left: LocomotionLegPose;
  right: LocomotionLegPose;
  leftArm: LocomotionArmPose;
  rightArm: LocomotionArmPose;
  rootY: number;
  compression: number;
  lateralWeight: number;
  pelvisPitch: number;
  pelvisYaw: number;
  pelvisRoll: number;
  torsoPitch: number;
  torsoYaw: number;
  torsoRoll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
}

type LegKey = Pick<LocomotionLegPose, "stride" | "knee" | "lift" | "contact">;

// Eight named drawings per step. The ninth closes the loop exactly. Values are
// anatomical intent, so the rig module remains the only place that knows Euler signs.
// Fighting travel is deliberately asymmetric. The lead foot probes and catches;
// the rear foot loads, drives, then gathers without overtaking it. Repeated
// planted drawings create a broken settle/quick/settle rhythm instead of a march.
const FIGHT_LEAD: readonly LegKey[] = [
  { stride: 0.48, knee: 0.16, lift: 0, contact: 1 }, // bladed settle
  { stride: 0.45, knee: 0.24, lift: 0, contact: 1 }, // load and hold
  { stride: 0.38, knee: 0.2, lift: 0, contact: 1 }, // rear-foot drive
  { stride: 0.32, knee: 0.18, lift: 0, contact: 1 }, // catch the body
  { stride: 0.28, knee: 0.24, lift: 0, contact: 1 }, // second settle
  { stride: 0.08, knee: 0.72, lift: 0.16, contact: 0 }, // quick pickup
  { stride: 0.72, knee: 0.38, lift: 0.085, contact: 0 }, // long probe
  { stride: 0.5, knee: 0.18, lift: 0.015, contact: 0.88 }, // sharp catch
  { stride: 0.48, knee: 0.16, lift: 0, contact: 1 },
];

const FIGHT_REAR: readonly LegKey[] = [
  { stride: -0.28, knee: 0.26, lift: 0, contact: 1 }, // bladed settle
  { stride: -0.48, knee: 0.3, lift: 0, contact: 1 }, // load behind the hips
  { stride: -0.56, knee: 0.42, lift: 0.025, contact: 0.48 }, // drive
  { stride: 0.12, knee: 0.86, lift: 0.14, contact: 0 }, // fast gather
  { stride: -0.18, knee: 0.3, lift: 0.01, contact: 0.9 }, // plant behind lead
  { stride: -0.42, knee: 0.24, lift: 0, contact: 1 }, // base for probe
  { stride: -0.4, knee: 0.2, lift: 0, contact: 1 }, // hold the base
  { stride: -0.32, knee: 0.24, lift: 0, contact: 1 }, // recover
  { stride: -0.28, knee: 0.26, lift: 0, contact: 1 },
];

const RUN: readonly LegKey[] = [
  { stride: 0.54, knee: 0.18, lift: 0, contact: 1 },
  { stride: 0.42, knee: 0.48, lift: 0.015, contact: 1 },
  { stride: 0.04, knee: 0.2, lift: 0.035, contact: 0.76 },
  { stride: -0.52, knee: 0.2, lift: 0.12, contact: 0.28 },
  { stride: -0.72, knee: 0.72, lift: 0.25, contact: 0 },
  { stride: -0.08, knee: 1.2, lift: 0.35, contact: 0 },
  { stride: 0.48, knee: 0.86, lift: 0.26, contact: 0 },
  { stride: 0.78, knee: 0.4, lift: 0.08, contact: 0.08 },
  { stride: 0.54, knee: 0.18, lift: 0, contact: 1 },
];

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const smoother = (n: number) => {
  const t = clamp01(n);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const wrap01 = (n: number) => ((n % 1) + 1) % 1;

function momentAt(phase: number): GaitMoment {
  const i = Math.floor(wrap01(phase) * 8) % 8;
  return (
    ["contact", "compression", "passing", "push", "push", "flight", "passing", "contact"] as const
  )[i];
}

function authoredKey(track: readonly LegKey[], phase: number) {
  const p = wrap01(phase) * 8;
  const i = Math.floor(p);
  const t = smoother(p - i);
  const a = track[i];
  const b = track[i + 1];
  return {
    stride: lerp(a.stride, b.stride, t),
    knee: lerp(a.knee, b.knee, t),
    lift: lerp(a.lift, b.lift, t),
    contact: lerp(a.contact, b.contact, t),
  };
}

function travelLead(heading: number): RigSide {
  const forward = Math.cos(heading);
  const lateral = Math.sin(heading);
  if (Math.abs(lateral) > 0.35) return lateral > 0 ? "right" : "left";
  return forward < -0.35 ? "right" : "left";
}

function sampleLeg(
  mode: LocomotionMode,
  phase: number,
  side: RigSide,
  heading: number,
  lead: RigSide,
): LocomotionLegPose {
  const raw =
    mode === "run"
      ? authoredKey(RUN, phase + (side === "right" ? 0.5 : 0))
      : authoredKey(side === lead ? FIGHT_LEAD : FIGHT_REAR, phase);
  const forward = Math.cos(heading);
  const lateral = Math.sin(heading);
  const lateralWeight = Math.abs(lateral);
  const backwardScale = forward < 0 ? 0.82 : 1;
  const travel = raw.stride * backwardScale;
  const anatomicalSide = side === "right" ? 1 : -1;
  const stride = travel * forward;
  const outward = 0.08 + travel * lateral * anatomicalSide;
  return {
    stride,
    knee: raw.knee * (1 - lateralWeight * 0.16) + raw.lift * lateralWeight * 0.7,
    outward,
    lift: raw.lift,
    contact: raw.contact,
    drive: raw.stride / (mode === "run" ? 0.78 : 0.72),
    moment: momentAt(phase + (mode === "run" && side === "right" ? 0.5 : 0)),
  };
}

/**
 * Samples a complete authored locomotion drawing. phase is cycles, not radians;
 * heading is local travel relative to facing (0 forward, +/-pi/2 strafe, pi back).
 */
export function sampleLocomotion(
  mode: LocomotionMode,
  phase: number,
  heading: number,
  speed01 = 1,
): LocomotionPose {
  const p = wrap01(phase);
  const lead = travelLead(heading);
  const left = sampleLeg(mode, p, "left", heading, lead);
  const right = sampleLeg(mode, p, "right", heading, lead);
  const lateral = Math.sin(heading);
  const lateralWeight = Math.abs(lateral);
  const run = mode === "run" ? 1 : 0;
  const speed = clamp01(speed01);
  const support = right.contact - left.contact;
  const exchange = left.drive - right.drive;
  const doubleSupport = clamp01(Math.min(left.contact, right.contact));
  const flight = clamp01(1 - Math.max(left.contact, right.contact));
  const compression = clamp01(
    doubleSupport * 0.72 + (1 - Math.max(left.contact, right.contact)) * 0.18,
  );
  const bounce = (0.018 + run * 0.038) * speed;
  const rootY = -(0.026 - run * 0.012) * speed - compression * (0.048 + run * 0.025) + flight * bounce;
  const forwardLean = (0.055 + run * 0.14) * speed * Math.max(0.25, Math.cos(heading));
  const sideLean = lateral * (0.045 + run * 0.035) * speed;
  const arm = (side: RigSide): LocomotionArmPose => {
    const isLead = side === lead;
    const leg = side === "left" ? left : right;
    const pulse = clamp(leg.drive, -1, 1);
    return {
      forward: (isLead ? 0.38 : 0.32) - pulse * (0.04 + run * 0.06),
      outward: isLead ? 0.2 : 0.16,
      twist: isLead ? 0.24 : 0.42,
      foreForward: (isLead ? 1.78 : 1.92) + pulse * (0.025 + run * 0.035),
      foreOutward: isLead ? -0.5 : -0.58,
    };
  };
  return {
    left,
    right,
    leftArm: arm("left"),
    rightArm: arm("right"),
    rootY,
    compression,
    lateralWeight,
    pelvisPitch: -0.025 - forwardLean * 0.38 - compression * 0.035,
    pelvisYaw: exchange * (0.055 + run * 0.025) * (1 - lateralWeight * 0.5),
    pelvisRoll: support * (0.045 + run * 0.018) - sideLean,
    torsoPitch: 0.025 + forwardLean,
    torsoYaw: -exchange * (0.075 + run * 0.035) * (1 - lateralWeight * 0.35),
    torsoRoll: -support * 0.028 + sideLean * 0.62,
    headPitch: -forwardLean * 0.22 + compression * 0.025,
    headYaw: exchange * 0.022,
    headRoll: support * 0.018 - sideLean * 0.25,
  };
}

export function blendLocomotionToIdle(pose: LocomotionPose, weight: number): LocomotionPose {
  const w = clamp01(weight);
  const leg = (value: LocomotionLegPose): LocomotionLegPose => ({
    ...value,
    stride: value.stride * w,
    knee: value.knee * w,
    outward: 0.05 + (value.outward - 0.05) * w,
    lift: value.lift * w,
    contact: value.contact * w,
    drive: value.drive * w,
  });
  const arm = (value: LocomotionArmPose): LocomotionArmPose => ({
    forward: lerp(-0.34, value.forward, w),
    outward: lerp(0.22, value.outward, w),
    twist: lerp(0.05, value.twist, w),
    foreForward: lerp(1.22, value.foreForward, w),
    foreOutward: value.foreOutward * w,
  });
  return {
    left: leg(pose.left),
    right: leg(pose.right),
    leftArm: arm(pose.leftArm),
    rightArm: arm(pose.rightArm),
    rootY: pose.rootY * w,
    compression: pose.compression * w,
    lateralWeight: pose.lateralWeight * w,
    pelvisPitch: pose.pelvisPitch * w,
    pelvisYaw: pose.pelvisYaw * w,
    pelvisRoll: pose.pelvisRoll * w,
    torsoPitch: pose.torsoPitch * w,
    torsoYaw: pose.torsoYaw * w,
    torsoRoll: pose.torsoRoll * w,
    headPitch: pose.headPitch * w,
    headYaw: pose.headYaw * w,
    headRoll: pose.headRoll * w,
  };
}

export function locomotionWriter(moment: GaitMoment) {
  return `LOCOMOTION / ${moment.toUpperCase()}`;
}

/** Phase follows distance. A run covers more ground per drawing, so its limbs
 * cycle fewer radians per metre even though the body is moving faster. */
export function locomotionRadiansPerMeter(runWeight: number) {
  return lerp(2.55, 1.85, clamp01(runWeight));
}
