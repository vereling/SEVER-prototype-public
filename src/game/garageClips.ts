import { resetSlapRig } from "./slapRig.ts";
import { sampleWalkPose, sampleNeutralPose, settleWalkPose, applyWalkLegPose, walkCycleMeters } from "./walking.ts";
import { MOVE } from "./tuning.ts";
import { KINDS } from "./kinds.ts";
import { applyJabberPose, JABBER_SECONDS } from "./attackPoses.ts";
import type { Object3D } from "three";
import { applyGroundedLegPose, applyHangingPose } from "./rig.ts";
import { applyAirTuck, applyPitDump, DUMP_APEX_T, DUMP_LEG_JOINTS, dumpApexWeight, dumpUppercutStyle, smoother01, uppercutSpin, UPPERCUT_YAW, wrapPi } from "./anim.ts";
import { locomotionWriter, sampleLocomotion } from "./locomotion.ts";
import type { RobotKind } from "./types.ts";
import type { RobotRig } from "./robot.ts";
import type { Euler3 } from "./lookbook.ts";
import { applyLookbookHold, DEFAULT_HOLD, loadLocal } from "./lookbook.ts";

export const GARAGE_CLIPS = ["idle", "walk", "run", "strafeL", "strafeR", "forwardL", "forwardR", "backL", "backR", "reverse", "start", "stop", "pivotL", "pivotR", "jabL", "jabR", "wind", "dump", "brace", "roll"] as const;
export type GarageClip = (typeof GARAGE_CLIPS)[number];

export const CLIP_LABEL: Record<GarageClip, string> = {
  idle: "Idle",
  walk: "Walk",
  run: "Run",
  strafeL: "Strafe L",
  strafeR: "Strafe R",
  forwardL: "Forward left",
  forwardR: "Forward right",
  backL: "Back left",
  backR: "Back right",
  reverse: "Reverse",
  start: "Start",
  stop: "Stop",
  pivotL: "Pivot L",
  pivotR: "Pivot R",
  jabL: "Jab L",
  jabR: "Jab R",
  wind: "Hammer wind",
  dump: "Dump",
  brace: "Brace",
  roll: "Roll",
};

const WALK_PREVIEW_SPEED = KINDS.zeta.speed * 0.75 * MOVE.walkSpeedMul;
export const CLIP_SECONDS: Record<GarageClip, number> = {
  idle: 1.2,
  walk: walkCycleMeters(0) / WALK_PREVIEW_SPEED,
  run: 0.52,
  strafeL: walkCycleMeters(-Math.PI / 2) / WALK_PREVIEW_SPEED,
  strafeR: walkCycleMeters(Math.PI / 2) / WALK_PREVIEW_SPEED,
  forwardL: walkCycleMeters(Math.PI / 4) / WALK_PREVIEW_SPEED,
  forwardR: walkCycleMeters(Math.PI / 4) / WALK_PREVIEW_SPEED,
  backL: walkCycleMeters(Math.PI / 4) / WALK_PREVIEW_SPEED,
  backR: walkCycleMeters(Math.PI / 4) / WALK_PREVIEW_SPEED,
  reverse: walkCycleMeters(Math.PI) / WALK_PREVIEW_SPEED,
  start: 0.42,
  stop: 0.38,
  pivotL: 0.42,
  pivotR: 0.42,
  jabL: JABBER_SECONDS.left,
  jabR: JABBER_SECONDS.right,
  wind: 1.05,
  dump: 0.55,
  brace: 1.4,
  roll: 0.55,
};

function setRot(bone: { rotation: { set: (x: number, y: number, z: number) => void } } | undefined, x: number, y: number, z: number) {
  bone?.rotation.set(x, y, z);
}

export const LOCOMOTION_CLIPS = ["walk", "run", "strafeL", "strafeR", "forwardL", "forwardR", "backL", "backR", "reverse", "start", "stop", "pivotL", "pivotR"] as const;

export function isLocomotionClip(clip: GarageClip): clip is (typeof LOCOMOTION_CLIPS)[number] {
  return (LOCOMOTION_CLIPS as readonly string[]).includes(clip);
}

function locomotionSpec(clip: GarageClip, t: number) {
  const diagonal = { forwardL: -Math.PI / 4, forwardR: Math.PI / 4, backL: -3 * Math.PI / 4, backR: 3 * Math.PI / 4 };
  if (clip in diagonal) return { mode: "walk" as const, phase: t, heading: diagonal[clip as keyof typeof diagonal], weight: 1 };
  if (clip === "run") return { mode: "run" as const, phase: t, heading: 0, weight: 1 };
  if (clip === "strafeL") return { mode: "walk" as const, phase: t, heading: -Math.PI / 2, weight: 1 };
  if (clip === "strafeR") return { mode: "walk" as const, phase: t, heading: Math.PI / 2, weight: 1 };
  if (clip === "reverse") return { mode: "walk" as const, phase: t, heading: Math.PI, weight: 1 };
  if (clip === "start") return { mode: "walk" as const, phase: t * 0.5, heading: 0, weight: smoother01(t) };
  if (clip === "stop") return { mode: "walk" as const, phase: 0.5 + t * 0.5, heading: 0, weight: 1 - smoother01(t) };
  if (clip === "pivotL") return { mode: "walk" as const, phase: t * 0.5, heading: -Math.PI / 2, weight: Math.sin(t * Math.PI) };
  if (clip === "pivotR") return { mode: "walk" as const, phase: t * 0.5, heading: Math.PI / 2, weight: Math.sin(t * Math.PI) };
  return { mode: "walk" as const, phase: t, heading: 0, weight: 1 };
}

export function garageLocomotionDiagnostics(clip: GarageClip, t01: number) {
  if (!isLocomotionClip(clip)) return null;
  const spec = locomotionSpec(clip, Math.min(1, Math.max(0, t01)));
  const pose = spec.mode === "walk" ? sampleWalkPose(spec.phase, spec.heading, spec.weight) : sampleLocomotion(spec.mode, spec.phase, spec.heading, spec.weight);
  return {
    leftContact: pose.left.contact * spec.weight,
    rightContact: pose.right.contact * spec.weight,
    leftMoment: pose.left.moment,
    rightMoment: pose.right.moment,
    writer: locomotionWriter(pose.left.contact >= pose.right.contact ? pose.left.moment : pose.right.moment),
  };
}

function applyLocomotionClip(rig: RobotRig, clip: GarageClip, t: number, player = true) {
  const spec = locomotionSpec(clip, t);
  const pose = spec.mode === "walk" ? settleWalkPose(sampleWalkPose(spec.phase, spec.heading, spec.weight, player), spec.weight, player) : sampleLocomotion(spec.mode, spec.phase, spec.heading, spec.weight);
  const w = spec.weight;
  if (spec.mode === "walk") {
    // Resolve walking feet below, after the parent transforms are authored.
  } else {
  applyGroundedLegPose(rig.leftLeg, rig.leftShin, "left", {
    stride: pose.left.stride * w,
    knee: 0.08 + (pose.left.knee - 0.08) * w,
    outward: 0.05 + (pose.left.outward - 0.05) * w,
    contact: pose.left.contact * w,
    lift: pose.left.lift * w,
  }, spec.mode === "run" ? 0.82 : 0.88);
  applyGroundedLegPose(rig.rightLeg, rig.rightShin, "right", {
    stride: pose.right.stride * w,
    knee: 0.08 + (pose.right.knee - 0.08) * w,
    outward: 0.05 + (pose.right.outward - 0.05) * w,
    contact: pose.right.contact * w,
    lift: pose.right.lift * w,
  }, spec.mode === "run" ? 0.82 : 0.88);
  }
  applyHangingPose(rig.leftArm, "left", {
    forward: pose.leftArm.forward,
    outward: pose.leftArm.outward,
    twist: pose.leftArm.twist,
  });
  applyHangingPose(rig.leftFore, "left", {
    forward: pose.leftArm.foreForward,
    outward: pose.leftArm.foreOutward,
  });
  applyHangingPose(rig.rightArm, "right", {
    forward: pose.rightArm.forward,
    outward: pose.rightArm.outward,
    twist: pose.rightArm.twist,
  });
  applyHangingPose(rig.rightFore, "right", {
    forward: pose.rightArm.foreForward,
    outward: pose.rightArm.foreOutward,
  });
  setRot(rig.pelvis, pose.pelvisPitch * w, pose.pelvisYaw * w, pose.pelvisRoll * w);
  setRot(rig.torso, pose.torsoPitch * w, pose.torsoYaw * w, pose.torsoRoll * w);
  setRot(rig.head, pose.headPitch * w, pose.headYaw * w, pose.headRoll * w);
  rig.root.position.y = pose.rootY * w;
  if (clip === "pivotL" || clip === "pivotR") rig.root.rotation.y = (clip === "pivotL" ? -1 : 1) * smoother01(t) * Math.PI * 0.5;
  if (spec.mode === "walk") {
    const walking = settleWalkPose(sampleWalkPose(spec.phase, spec.heading, spec.weight, player), w, player);
    applyWalkLegPose(rig.leftLeg, rig.leftShin, walking.left, 1, rig.root);
    applyWalkLegPose(rig.rightLeg, rig.rightShin, walking.right, 1, rig.root);
  }
}

export function applyGarageClip(rig: RobotRig, clip: GarageClip, t01: number, kind: RobotKind = "zeta") {
  resetSlapRig(rig);
  const t = Math.min(1, Math.max(0, t01));
  const idleArm = { forward: -0.08, outward: 0.08, twist: 0 };
  applyHangingPose(rig.leftArm, "left", idleArm);
  applyHangingPose(rig.rightArm, "right", idleArm);
  setRot(rig.leftFore, -0.12, 0, 0);
  setRot(rig.rightFore, -0.12, 0, 0);
  setRot(rig.leftLeg, 0.06, 0, -0.08);
  setRot(rig.rightLeg, 0.06, 0, 0.08);
  setRot(rig.leftShin, 0.08, 0, 0);
  setRot(rig.rightShin, 0.08, 0, 0);
  setRot(rig.pelvis, 0, 0, 0);
  setRot(rig.torso, 0, 0, 0);
  setRot(rig.head, 0, 0, 0);
  rig.root.rotation.set(0, 0, 0);
  rig.root.position.y = 0;

  if (clip === "idle") {
    const pose = sampleNeutralPose(kind === "zeta");
    applyHangingPose(rig.leftArm, "left", pose.leftArm);
    applyHangingPose(rig.rightArm, "right", pose.rightArm);
    applyHangingPose(rig.leftFore, "left", { forward: pose.leftArm.foreForward });
    applyHangingPose(rig.rightFore, "right", { forward: pose.rightArm.foreForward });
    setRot(rig.torso, pose.torsoPitch, 0, 0);
    applyWalkLegPose(rig.leftLeg, rig.leftShin, pose.left, 1, rig.root);
    applyWalkLegPose(rig.rightLeg, rig.rightShin, pose.right, 1, rig.root);
    return;
  }

  if (isLocomotionClip(clip)) {
    applyLocomotionClip(rig, clip, t, kind === "zeta");
    return;
  }

  if (clip === "jabL" || clip === "jabR") {
    applyJabberPose(rig, clip === "jabL" ? "left" : "right", t);
    return;
  }

  if (clip === "wind") {
    const spin = t * Math.PI * 2;
    applyHangingPose(rig.rightArm, "right", { forward: spin });
    applyHangingPose(rig.rightFore, "right", { forward: 0.2 });
    setRot(rig.torso, 0.08, -0.22, 0);
    return;
  }

  if (clip === "dump") {
    applyPitDump(rig, t, false, kind, dumpUppercutStyle(kind));
    applyAirTuck(rig, uppercutSpin(t) / UPPERCUT_YAW, KINDS[kind]?.hunch ?? 0);
    return;
  }

  if (clip === "brace") {
    const hold = loadLocal("beta")?.hold.shield ?? DEFAULT_HOLD.shield;
    if (rig.leftArm && rig.leftFore) {
      applyLookbookHold(rig.leftArm, rig.leftFore, hold);
    }
    setRot(rig.pelvis, 0.18, 0, 0);
    setRot(rig.torso, 0.26, 0, 0);
    setRot(rig.leftLeg, 0.18, 0, -0.16);
    setRot(rig.rightLeg, 0.18, 0, 0.16);
    return;
  }

  const spin = t * Math.PI * 2;
  rig.root.rotation.set(spin, 0, 0);
  applyHangingPose(rig.leftArm, "left", { forward: 0.9, outward: 0.2, twist: 0 });
  applyHangingPose(rig.rightArm, "right", { forward: 0.9, outward: 0.2, twist: 0 });
}

export function garageJoints(rig: RobotRig) {
  return [
    ["pelvis", rig.pelvis],
    ["torso", rig.torso],
    ["head", rig.head],
    ["leftArm", rig.leftArm],
    ["rightArm", rig.rightArm],
    ["leftFore", rig.leftFore],
    ["rightFore", rig.rightFore],
    ["leftLeg", rig.leftLeg],
    ["rightLeg", rig.rightLeg],
    ["leftShin", rig.leftShin],
    ["rightShin", rig.rightShin],
  ] as const;
}

function mixRot(bone: Object3D | undefined, target: Euler3, k: number) {
  if (!bone || k <= 0) return;
  if (![target.rx, target.ry, target.rz].every(Number.isFinite)) return;
  const u = Math.min(1, Math.max(0, k));
  bone.rotation.x += wrapPi(target.rx - bone.rotation.x) * u;
  bone.rotation.y += wrapPi(target.ry - bone.rotation.y) * u;
  bone.rotation.z += wrapPi(target.rz - bone.rotation.z) * u;
}

function mixPos(bone: Object3D | undefined, target: Euler3, k: number) {
  if (!bone || k <= 0) return;
  if (![target.x, target.y, target.z].every((n) => n == null || Number.isFinite(n))) return;
  if (target.x == null || target.y == null || target.z == null) return;
  const u = Math.min(1, Math.max(0, k));
  bone.position.x += (target.x - bone.position.x) * u;
  bone.position.y += (target.y - bone.position.y) * u;
  bone.position.z += (target.z - bone.position.z) * u;
}

function setRotE(bone: Object3D | undefined, e: Euler3) {
  bone?.rotation.set(e.rx, e.ry, e.rz);
  if (e.x != null && e.y != null && e.z != null) bone?.position.set(e.x, e.y, e.z);
}

function lerpE(a: Euler3, b: Euler3, k: number): Euler3 {
  const out: Euler3 = {
    rx: a.rx + wrapPi(b.rx - a.rx) * k,
    ry: a.ry + wrapPi(b.ry - a.ry) * k,
    rz: a.rz + wrapPi(b.rz - a.rz) * k,
  };
  if (a.x != null && b.x != null) out.x = a.x + (b.x - a.x) * k;
  if (a.y != null && b.y != null) out.y = a.y + (b.y - a.y) * k;
  if (a.z != null && b.z != null) out.z = a.z + (b.z - a.z) * k;
  return out;
}

export function dumpApexShot(shots: { t: number; joints: Record<string, Euler3> }[]) {
  if (!shots.length) return null;
  return shots.slice().sort((a, b) => Math.abs(a.t - DUMP_APEX_T) - Math.abs(b.t - DUMP_APEX_T))[0];
}

/** Pull legs toward the apex pose: in → hold at jump height → out. */
export function applyDumpApexGuide(rig: RobotRig, apex: Record<string, Euler3>, t01: number) {
  const k = dumpApexWeight(t01);
  if (k <= 0) return;
  const joints = new Map(garageJoints(rig));
  for (const id of DUMP_LEG_JOINTS) {
    const e = apex[id];
    const bone = joints.get(id);
    if (e && bone) mixRot(bone, e, k);
  }
}

export function dumpLegJoints(joints: Record<string, Euler3>): Record<string, Euler3> {
  const out: Record<string, Euler3> = {};
  for (const id of DUMP_LEG_JOINTS) {
    const e = joints[id];
    if (e) out[id] = e;
  }
  return out;
}

const DUMP_LEG_SET = new Set<string>(DUMP_LEG_JOINTS);

/** A dump key that stores more than the legs. Leg-only shots stay ignored. */
export function dumpShotIsBody(joints: Record<string, Euler3>) {
  return Object.keys(joints).some((id) => !DUMP_LEG_SET.has(id));
}

/**
 * Uppercut is already on the rig. Body shots ease in before the first key,
 * blend between keys, and ease back out after the last so the swing finishes.
 */
export function applyDumpShotRipple(
  rig: RobotRig,
  shots: { t: number; joints: Record<string, Euler3> }[],
  t01: number,
) {
  const sorted = shots.filter((s) => dumpShotIsBody(s.joints)).sort((a, b) => a.t - b.t);
  if (!sorted.length) return;
  const t = Math.min(1, Math.max(0, t01));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (t <= first.t) {
    const k = first.t <= 1e-4 ? 1 : smoother01(t / first.t);
    mixShot(rig, first.joints, k);
    return;
  }
  if (t >= last.t) {
    const span = 1 - last.t;
    const k = span <= 1e-4 ? 1 : 1 - smoother01((t - last.t) / span);
    mixShot(rig, last.joints, k);
    return;
  }
  let i = 0;
  while (i < sorted.length - 1 && sorted[i + 1].t < t) i++;
  const a = sorted[i];
  const b = sorted[i + 1];
  const u = smoother01((t - a.t) / Math.max(1e-4, b.t - a.t));
  for (const [id, bone] of garageJoints(rig)) {
    const ea = a.joints[id];
    const eb = b.joints[id];
    if (ea && eb) setRotE(bone, lerpE(ea, eb, u));
    else if (ea) {
      mixRot(bone, ea, 1 - u);
      mixPos(bone, ea, 1 - u);
    } else if (eb) {
      mixRot(bone, eb, u);
      mixPos(bone, eb, u);
    }
  }
}

function mixShot(rig: RobotRig, joints: Record<string, Euler3>, k: number) {
  if (k <= 0) return;
  for (const [id, bone] of garageJoints(rig)) {
    const e = joints[id];
    if (!e) continue;
    mixRot(bone, e, k);
    mixPos(bone, e, k);
  }
}

export function captureShotJoints(rig: RobotRig): Record<string, Euler3> {
  const joints: Record<string, Euler3> = {};
  for (const [id, bone] of garageJoints(rig)) {
    joints[id] = {
      rx: bone.rotation.x,
      ry: bone.rotation.y,
      rz: bone.rotation.z,
      x: bone.position.x,
      y: bone.position.y,
      z: bone.position.z,
    };
  }
  return joints;
}

/** Procedural clip already applied. Shots pull the figure through authored poses. */
export function applyShotBlend(
  rig: RobotRig,
  shots: { t: number; joints: Record<string, Euler3> }[],
  t01: number,
) {
  if (!shots.length) return;
  const sorted = shots.slice().sort((a, b) => a.t - b.t);
  const t = Math.min(1, Math.max(0, t01));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (t <= first.t) {
    const k = first.t <= 1e-4 ? 1 : Math.min(1, t / first.t);
    for (const [id, bone] of garageJoints(rig)) {
      const e = first.joints[id];
      if (e) {
        mixRot(bone, e, k);
        mixPos(bone, e, k);
      }
    }
    return;
  }
  if (t >= last.t) {
    for (const [id, bone] of garageJoints(rig)) {
      const e = last.joints[id];
      if (e) setRotE(bone, e);
    }
    return;
  }
  let i = 0;
  while (i < sorted.length - 1 && sorted[i + 1].t < t) i++;
  const a = sorted[i];
  const b = sorted[i + 1];
  const u = smoother01((t - a.t) / Math.max(1e-4, b.t - a.t));
  for (const [id, bone] of garageJoints(rig)) {
    const ea = a.joints[id];
    const eb = b.joints[id];
    if (ea && eb) setRotE(bone, lerpE(ea, eb, u));
    else if (ea) {
      mixRot(bone, ea, 1 - u);
      mixPos(bone, ea, 1 - u);
    } else if (eb) {
      mixRot(bone, eb, u);
      mixPos(bone, eb, u);
    }
  }
}
