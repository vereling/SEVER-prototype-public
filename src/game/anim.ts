import { applyHangingPose, forwardSwingX, leanIntoMove } from "./rig.ts";
import { KINDS } from "./kinds.ts";
import type { RobotRig } from "./robot.ts";

/**
 * v0.19 motion brain. Springs, 8-way gait, root-motion strikes, directional rolls.
 * Sockets stay. Pose keys and snap-marches do not drive the body.
 */

export function wrapPi(a: number) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

export type CasteFeel = {
  bounce: number;
  sway: number;
  fidget: number;
  weight: number;
  stride: number;
  armDelay: number;
  glance: number;
  flick: number;
  stomp: number;
};

const FEEL: Record<string, CasteFeel> = {
  zeta: { bounce: 1.28, sway: 1, fidget: 1.15, weight: 0.92, stride: 1.04, armDelay: 0.78, glance: 1, flick: 1.15, stomp: 0.55 },
  epsilon: { bounce: 1.52, sway: 0.88, fidget: 1.55, weight: 0.68, stride: 0.92, armDelay: 0.48, glance: 1.25, flick: 1.4, stomp: 0.35 },
  delta: { bounce: 0.95, sway: 1.18, fidget: 0.7, weight: 1.22, stride: 1.12, armDelay: 1.05, glance: 0.7, flick: 0.8, stomp: 0.9 },
  gamma: { bounce: 1.08, sway: 0.7, fidget: 0.62, weight: 0.95, stride: 1, armDelay: 0.42, glance: 0.5, flick: 1.2, stomp: 0.4 },
  beta: { bounce: 0.82, sway: 0.5, fidget: 0.4, weight: 1.28, stride: 1.06, armDelay: 0.95, glance: 0.32, flick: 0.5, stomp: 0.65 },
  alpha: { bounce: 1.42, sway: 0.82, fidget: 1.35, weight: 0.72, stride: 0.94, armDelay: 0.5, glance: 1.2, flick: 1.25, stomp: 0.38 },
};

export function casteFeel(kind: string): CasteFeel {
  return FEEL[kind] ?? FEEL.zeta;
}

export function smooth01(t: number) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}

export function smoother01(t: number) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * u * (u * (u * 6 - 15) + 10);
}

/** Critically-weighted spring. freq is Hz-ish, damp 1 = critical. */
export function springStep(pos: number, vel: number, target: number, dt: number, freq = 7, damp = 0.9) {
  const w = freq * Math.PI * 2;
  const acc = w * w * (target - pos) - 2 * damp * w * vel;
  const nVel = vel + acc * dt;
  return { pos: pos + nVel * dt, vel: nVel };
}

export function moveFrame(yaw: number, vx: number, vz: number) {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  const fwd = vx * fx + vz * fz;
  const side = -(vx * rx + vz * rz);
  const spd = Math.hypot(vx, vz);
  const heading = spd > 0.08 ? wrapPi(Math.atan2(vx, vz) - yaw) : 0;
  return { fx, fz, rx, rz, fwd, side, spd, heading };
}

/** Mix aim and velocity so a strafe-punch is a real cross. */
export function attackAim(aimYaw: number, vx: number, vz: number) {
  const spd = Math.hypot(vx, vz);
  if (spd < 0.35) return aimYaw;
  const moveYaw = Math.atan2(vx, vz);
  const d = wrapPi(moveYaw - aimYaw);
  const k = Math.min(0.55, spd / 9);
  return aimYaw + d * k;
}

export type GaitPose = {
  thighX: number;
  thighZ: number;
  shinX: number;
  swing: number;
};

/**
 * Distance-phase gait. heading 0 = run toward aim, ±π/2 = side, π = back.
 * Left and right pass opposite phases.
 */
export function gaitLeg(phase: number, side: "left" | "right", heading: number, speed01: number): GaitPose {
  const p = side === "left" ? phase : phase + Math.PI;
  const s = Math.sin(p);
  const c = Math.cos(p);
  const air = Math.max(0, c);
  const load = Math.max(0, -c);
  const out = side === "left" ? -1 : 1;
  const k = 0.32 + speed01 * 0.42;
  const fwd = Math.cos(heading);
  const lat = Math.sin(heading);
  const back = Math.max(0, -fwd);
  const thighX = load * 0.12 * k + s * (0.34 * fwd - 0.22 * back) * k - air * 0.55 * k;
  const thighZ = out * (0.05 + Math.abs(lat) * (0.14 + 0.1 * s) * k);
  const shinX = 0.12 + load * 0.05 + air * (1.18 + speed01 * 0.2) * k + back * 0.08;
  const swing = -s * (0.5 + speed01 * 0.3) * (1 - Math.abs(lat) * 0.32);
  return { thighX, thighZ, shinX, swing };
}

/** Humanoid contra-twist. Chest stays with aim; a little, never a turret. */
export function humanTwist(heading: number) {
  const h = Math.max(-0.32, Math.min(0.32, heading * 0.45));
  return { pelvisY: -h * 0.35, torsoY: h, shoulder: h * 0.4 };
}

export const THIGH_LEN = 0.52;
export const SHIN_LEN = 0.5;

export function footHeight(hipY: number, thighX: number, shinX: number) {
  const kneeY = hipY - Math.cos(thighX) * THIGH_LEN;
  return kneeY - Math.cos(thighX + shinX) * SHIN_LEN;
}

/** Bend the chain until the sole sits on the floor. Returns leftover sink to lift the root. */
export function plantLeg(hipY: number, thighX: number, shinX: number, floorY = 0.03) {
  let tx = thighX;
  let sx = shinX;
  let y = footHeight(hipY, tx, sx);
  let n = 0;
  while (y < floorY && n < 14) {
    sx += 0.07;
    if (sx > 1.28) {
      tx += 0.05;
      sx = 1.15;
    }
    y = footHeight(hipY, tx, sx);
    n++;
  }
  return { thighX: tx, shinX: sx, footY: y, sink: Math.max(0, floorY - y) };
}

export function springRot(
  obj: { rotation: { x: number; y: number; z: number; set: (x: number, y: number, z: number) => void }; userData: Record<string, unknown> },
  x: number,
  y: number,
  z: number,
  dt: number,
  freq = 8,
) {
  const v = (obj.userData.spr as { x: number; y: number; z: number } | undefined) ?? { x: 0, y: 0, z: 0 };
  const sx = springStep(obj.rotation.x, v.x, x, dt, freq);
  const sy = springStep(obj.rotation.y, v.y, y, dt, freq);
  const sz = springStep(obj.rotation.z, v.z, z, dt, freq);
  obj.rotation.set(sx.pos, sy.pos, sz.pos);
  obj.userData.spr = { x: sx.vel, y: sy.vel, z: sz.vel };
}

export function kickShape(t01: number) {
  const t = Math.min(1, Math.max(0, t01));
  const chamber = t < 0.2 ? smoother01(t / 0.2) : 1;
  const fire = t < 0.2 ? 0 : t < 0.4 ? smoother01((t - 0.2) / 0.2) : 1;
  const rec = t < 0.4 ? 0 : smoother01((t - 0.4) / 0.6);
  const live = 1 - rec;
  return { chamber, fire, rec, live, reach: fire * live };
}

export const UPPERCUT_YAW = (80 * Math.PI) / 180;

export function dumpFromTorso(_kind: string) {
  return "high" as const;
}

export type DumpStyle = ReturnType<typeof dumpFromTorso>;

export const DUMP_LEG_JOINTS = ["leftLeg", "rightLeg", "leftShin", "rightShin"] as const;
/** Height of the hop in dump time. Peak spin is held 0.20–0.38. */
export const DUMP_APEX_T = 0.22;

export function dumpApexWeight(t01: number) {
  const t = Math.min(1, Math.max(0, t01));
  if (t <= DUMP_APEX_T) return smoother01(t / DUMP_APEX_T);
  if (t <= 0.4) return 1;
  return 1 - smoother01((t - 0.4) / 0.6);
}

export function dumpUppercutStyle(kind: string) {
  return dumpFromTorso(kind);
}

/** Pit dump pose: arms, torso, hop. Default dump legs. Shots may override legs only. */
export function applyPitDump(
  rig: RobotRig,
  t01: number,
  left: boolean,
  kind: string,
  _style: DumpStyle = dumpFromTorso(kind),
) {
  const t = Math.min(1, Math.max(0, t01));
  const out = left ? -1 : 1;
  const pose = heavyJoint(t, out, 0);
  const side = left ? "left" : "right";
  const other = left ? "right" : "left";
  const arm = left ? rig.leftArm : rig.rightArm;
  const fore = left ? rig.leftFore : rig.rightFore;
  const idle = left ? rig.rightArm : rig.leftArm;
  const idleFore = left ? rig.rightFore : rig.leftFore;
  applyHangingPose(arm, side, { forward: pose.forward, outward: pose.outward, twist: pose.limbTwist });
  applyHangingPose(fore, side, { forward: pose.foreForward });
  applyHangingPose(idle, other, { forward: -0.08, outward: 0.08, twist: 0 });
  applyHangingPose(idleFore, other, { forward: 0.12 });
  const yaw = uppercutYawSigned(t, left);
  const dumpT = uppercutSpin(t) / UPPERCUT_YAW;
  const hunch = KINDS[kind as keyof typeof KINDS]?.hunch ?? 0;
  const hopY = 0.35;
  rig.pelvis.rotation.set(pose.lean, 0, 0);
  rig.torso.rotation.set(hunch + pose.lean * 0.45, pose.bodyTwist, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.root.rotation.set(0, yaw, 0);
  rig.root.position.y = dumpT * hopY;
  const spread = 0.16 + dumpT * 0.22;
  const flopL = 0.1;
  const flopR = 0.12;
  applyHangingPose(rig.leftLeg, "left", { forward: -flopL, outward: spread });
  applyHangingPose(rig.leftShin, "left", { forward: 0.18 + flopL });
  applyHangingPose(rig.rightLeg, "right", { forward: -flopR, outward: spread });
  applyHangingPose(rig.rightShin, "right", { forward: 0.2 + flopR });
}

/** Legs and chest as they read once the uppercut has left the ground. */
export function applyAirTuck(rig: RobotRig, tuck: number, hunch: number) {
  const k = Math.min(1, Math.max(0, tuck));
  if (k <= 0 || !rig.torso) return;
  applyHangingPose(rig.leftLeg, "left", { forward: 0.55 * k });
  applyHangingPose(rig.leftShin, "left", { forward: -0.7 * k });
  applyHangingPose(rig.rightLeg, "right", { forward: 0.35 * k });
  applyHangingPose(rig.rightShin, "right", { forward: -0.55 * k });
  rig.torso.rotation.x = hunch - 0.12 * k;
}

export function heavyJoint(t01: number, out: number, heading: number) {
  const t = Math.min(1, Math.max(0, t01));
  const rise = t < 0.1 ? smoother01(t / 0.1) : 1;
  const hold = t < 0.1 ? rise : t < 0.4 ? 1 : Math.max(0, 1 - smoother01((t - 0.4) / 0.6));
  const slam = hold;
  const lat = Math.sin(heading);
  const forward = 0.06 + slam * 2.52;
  const outward = 0.18 * (1 - slam * 0.7);
  const limbTwist = lat * 0.1 * slam + out * slam * 0.22;
  const foreForward = 1.18 - slam * 1.12;
  const bodyTwist = out * (0.12 + slam * 0.62);
  const lean = -0.34 + slam * 0.72;
  return { forward, outward, limbTwist, foreForward, bodyTwist, lean, cock: 1 - rise, strike: slam, hold: slam, recover: 1 - slam, reach: slam };
}

export function uppercutSpin(t01: number) {
  const t = Math.min(1, Math.max(0, t01));
  const up = t < 0.2 ? smoother01(t / 0.2) : 1;
  const back = t < 0.38 ? 1 : Math.max(0, 1 - smoother01((t - 0.38) / 0.62));
  return UPPERCUT_YAW * up * back;
}

/** Left dump yaws right (+). Right dump yaws left (−). */
export function uppercutYawSigned(t01: number, left: boolean) {
  return uppercutSpin(t01) * (left ? 1 : -1);
}

export function gaitBob(phase: number, speed01: number, bounce = 1) {
  const c = Math.cos(phase * 2);
  const air = Math.max(0, c);
  const load = Math.max(0, -c);
  return {
    y: (air * 0.08 - load * 0.018) * speed01 * bounce,
    sway: Math.sin(phase) * 0.055 * speed01,
    pitch: -0.07 - load * 0.05 * speed01 + air * 0.04 * bounce,
  };
}

export type PunchShape = {
  cock: number;
  strike: number;
  hold: number;
  recover: number;
  reach: number;
};

/** Weight then explode then settle. Not equal slices. */
export function punchShape(t01: number): PunchShape {
  const t = Math.min(1, Math.max(0, t01));
  const cock = t < 0.16 ? smoother01(t / 0.16) : 1;
  const strike = t < 0.16 ? 0 : t < 0.3 ? smoother01((t - 0.16) / 0.14) : 1;
  const hold = t < 0.3 ? 0 : t < 0.42 ? 1 : Math.max(0, 1 - (t - 0.42) / 0.06);
  const recover = t < 0.42 ? 0 : smoother01((t - 0.42) / 0.58);
  const reach = strike * (1 - recover);
  return { cock, strike, hold, recover, reach };
}

export function punchJoint(t01: number, out: number, heading: number) {
  const s = punchShape(t01);
  const lat = Math.sin(heading);
  const forward = -(0.2 + forwardSwingX(-s.cock * 0.9) + forwardSwingX(s.reach * 2.2));
  const outward = 0.05 * (1 - s.reach);
  const limbTwist = 0;
  const foreForward = -(-1.32 + s.cock * -0.28 + s.reach * 1.28);
  const bodyTwist = out * (s.cock * -0.16 + s.reach * 0.48 + lat * 0.2);
  const lean = s.cock * 0.12 + s.reach * 0.2;
  const step = s.cock * 0.1 + s.reach * 0.36;
  return { forward, outward, limbTwist, foreForward, bodyTwist, lean, step, ...s };
}

export function rollTuck(t01: number) {
  const t = Math.min(1, Math.max(0, t01));
  const gather = t < 0.12 ? smoother01(t / 0.12) : 1;
  const spin = t < 0.12 ? 0 : t < 0.7 ? smoother01((t - 0.12) / 0.58) : 1;
  const open = t < 0.62 ? 0 : smoother01((t - 0.62) / 0.38);
  const tuck = gather * (1 - open);
  return { gather, spin, open, tuck, pitch: tuck * 1.22, curl: tuck * 1.5 };
}

export function spineAccel(fwdAcc: number, sideAcc: number) {
  return leanIntoMove(fwdAcc * 0.5, sideAcc * 0.55);
}

export function committedStrike(t01: number) {
  const p = punchShape(t01);
  return p.strike > 0.15 && p.recover < 0.35;
}

export function camPunch(t01: number) {
  const p = punchShape(t01);
  return Math.max(0, p.reach * (1 - p.hold * 0.25));
}

export function blend2(ax: number, az: number, bx: number, bz: number, dt: number, tau = 0.18) {
  const k = 1 - Math.exp(-dt / Math.max(0.001, tau));
  return { x: ax + (bx - ax) * k, z: az + (bz - az) * k };
}

/** Soft in/out around a hold distance. No hard band flips. */
export function softPush(dist: number, hold: number, inner = 0.3, outer = 0.45) {
  if (dist > hold + outer) return Math.min(0.42, (dist - hold - outer) * 0.28);
  if (dist < hold - inner) return Math.max(-0.55, (dist - (hold - inner)) / Math.max(0.12, inner) * 0.55);
  return 0.03;
}

/** Slow seeded oscillators. Never a new random per frame. */
export function nuance(id: number, now: number) {
  const s = id * 1.6180339887 + 0.17;
  const w = (hz: number, ph = 0) => Math.sin(now * hz * Math.PI * 2 + s + ph);
  return {
    phaseOff: s * 0.37,
    cadence: 1 + w(0.11) * 0.07,
    stride: 1 + w(0.07) * 0.05,
    armAmp: 1 + w(0.09, 1.1) * 0.14,
    armL: 1 + w(0.08, 2.2) * 0.09,
    armR: 1 + w(0.08, 4.1) * 0.09,
    hip: 1 + w(0.08, 0.5) * 0.08,
    squash: 1 + Math.sin(s * 1.7) * 0.08,
    idleLeg: w(0.02) > 0 ? 1 : -1,
    breathHz: 1.55 + Math.sin(s) * 0.28,
    headAmt: 0.1 + (0.5 + 0.5 * Math.sin(s * 2)) * 0.1,
    snapT: 3.1 + Math.sin(s * 1.3) * 0.9,
    hopH: 1 + Math.sin(s * 4.1) * 0.18,
    hopHang: 1 + Math.sin(s * 3.2) * 0.12,
    flick: 1 + w(0.13) * 0.18,
    land: 1 + Math.sin(s * 1.9) * 0.22,
    glance: 1 + Math.sin(s * 2.8) * 0.28,
    glance2: Math.sin(s * 5.1) > 0.35,
    twist: 1 + Math.sin(s) * 0.1,
    hitch: w(0.045) > 0.93,
    doubleBlink: ((now + s * 3) % 7.4) > 7.12,
    hopPhase: w(0.37, s),
  };
}

export type HopStage = "idle" | "crouch" | "launch" | "hang" | "land" | "wobble";

export function hopStage(y: number, vy: number, moving: boolean, hopCool: number): HopStage {
  const air = y > 0.1;
  if (!moving && !air) return hopCool > 0.12 ? "wobble" : "idle";
  if (!air) {
    if (vy > 0.35) return "launch";
    if (hopCool > 0.16) return "wobble";
    return "crouch";
  }
  if (vy > 0.55) return "launch";
  if (vy < -0.45) return "land";
  return "hang";
}

export function oneLegPose(opts: {
  missing: "left" | "right";
  y: number;
  vy: number;
  hopCool: number;
  now: number;
  id: number;
  moving: boolean;
  punching: boolean;
  feel: CasteFeel;
}) {
  const n = nuance(opts.id, opts.now);
  const panic = 0.45 + opts.feel.fidget * 0.55;
  const heavy = Math.min(1.2, opts.feel.weight);
  const hole = opts.missing === "left" ? -1 : 1;
  const stage = hopStage(opts.y, opts.vy, opts.moving, opts.hopCool);
  const t = opts.now;
  const wob = Math.sin(t * (2.1 + panic) + opts.id) * panic;
  const mill = stage === "hang" || stage === "launch" ? 1.35 : stage === "land" || stage === "wobble" ? 0.9 : 0.45;
  let plantThighX = -0.12;
  let plantShinX = 0.28;
  let torsoX = 0.06;
  let rec = 0;
  if (stage === "crouch") {
    plantThighX = 0.55;
    plantShinX = 0.95;
    torsoX = 0.28;
  } else if (stage === "launch") {
    plantThighX = -0.35;
    plantShinX = 0.12;
    torsoX = -0.08;
  } else if (stage === "hang") {
    plantThighX = 0.42;
    plantShinX = 0.72;
    torsoX = 0.04;
  } else if (stage === "land") {
    plantThighX = 0.62;
    plantShinX = 1.05;
    torsoX = 0.32;
  } else if (stage === "wobble") {
    rec = Math.sin(t * 7 + opts.id) * 0.18 * panic;
    plantThighX = 0.18 + rec;
    plantShinX = 0.4 + Math.abs(rec);
    torsoX = 0.1 + rec;
  } else {
    plantThighX = -0.08 + Math.sin(t * 1.2 + opts.id) * 0.05;
    plantShinX = 0.24 + Math.abs(Math.sin(t * 1.2)) * 0.06;
  }
  const plantSlide = opts.punching ? 0.1 : 0;
  return {
    n,
    stage,
    plantThighX,
    plantThighZ: hole * (0.12 + plantSlide) + (stage === "wobble" ? rec * hole : 0),
    plantShinX,
    plantShinZ: hole * 0.04 * (stage === "wobble" ? 1.4 : 0.6),
    pelvisZ: hole * (0.14 + wob * 0.1 + (stage === "wobble" ? rec * 0.8 : 0)) / heavy,
    pelvisY: hole * -0.06,
    torsoZ: -hole * (0.18 + wob * 0.14) * panic * (stage === "hang" ? 1.2 : 1),
    torsoX,
    headZ: -hole * 0.16 * panic,
    headY: hole * 0.1 * n.glance + (n.glance2 ? hole * 0.22 : 0),
    armCircle: (side: number) => {
      const hz = 2.4 + panic * mill;
      const ellX = Math.sin(t * hz + side * 0.9);
      const ellZ = Math.cos(t * hz * 0.72 + side * 0.9);
      const rush = ellX > 0 ? 1.2 : 0.8;
      return {
        x: -0.22 + ellX * 0.48 * panic * mill * rush,
        z: side * (0.55 + ellZ * 0.36 * panic * mill),
        y: Math.sin(t * 1.9 + side) * 0.12 * mill,
        f: -0.7 + ellX * 0.28 * panic * mill,
      };
    },
    armOut: 0.48 + panic * 0.22,
    hole,
    rec,
  };
}
