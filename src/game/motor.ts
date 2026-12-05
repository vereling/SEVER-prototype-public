/**
 * Combat motor. One 60 Hz clock, coordinated tracks, authored snaps.
 * Collision is law. The old accel/sine/quadratic blender is not used here.
 */
const TICK = 1 / 60;
export const SNAP_FRAMES = 3;
export const SNAP_SEC = SNAP_FRAMES * TICK;

export const HITSTOP = {
  jab: 2 * TICK,
  heavy: 12 * TICK,
  sever: 10 * TICK,
  kill: 12 * TICK,
  shove: 4 * TICK,
} as const;

export const LUNGE = {
  jabDist: 0.92,
  jabFrames: 6,
  hookDist: 0.45,
  hookFrames: 5,
  heavyDist: 0.55,
  heavyFrames: 4,
} as const;

export const KNOCK = {
  jabDist: 0.42,
  jabFrames: 5,
  heavyDist: 1.15,
  heavyFrames: 8,
} as const;

export type BodyMode =
  | "planted"
  | "walking"
  | "sprinting"
  | "lunging"
  | "rolling"
  | "knocked"
  | "airborne"
  | "downed";

export type ArmPhase = "ready" | "cocked" | "striking" | "holding" | "recovering";
export type Condition = "normal" | "stunned" | "downed" | "dead";

export type PoseKey = {
  t: number;
  ax: number;
  az: number;
  ay: number;
  f: number;
  twist: number;
  lean: number;
};

/** Close `current` toward `target` in about `frames` ticks. A step, not a drift. */
export function approach(current: number, target: number, dt: number, frames = SNAP_FRAMES): number {
  if (dt <= 0) return current;
  const gap = target - current;
  if (Math.abs(gap) < 1e-5) return target;
  const maxStep = 10 * (dt / (frames * TICK));
  if (Math.abs(gap) <= maxStep) return target;
  return current + Math.sign(gap) * maxStep;
}

export function approach2(vx: number, vz: number, tx: number, tz: number, dt: number, frames = SNAP_FRAMES) {
  return { vx: approach(vx, tx, dt, frames), vz: approach(vz, tz, dt, frames) };
}

/** Hold the from-pose until the last `snap` of the segment, then snap. */
export function snapBlend(k: number, snap = 0.22): number {
  const u = Math.min(1, Math.max(0, k));
  if (u >= 0.999) return 1;
  if (u <= 1 - snap) return 0;
  const s = (u - (1 - snap)) / snap;
  return s * s;
}

export function sampleKeys(keys: PoseKey[], t01: number): PoseKey {
  const u01 = Math.min(1, Math.max(0, t01));
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (u01 > b.t) continue;
    const k = (u01 - a.t) / Math.max(0.0001, b.t - a.t);
    const s = snapBlend(k);
    return {
      t: u01,
      ax: a.ax + (b.ax - a.ax) * s,
      az: a.az + (b.az - a.az) * s,
      ay: a.ay + (b.ay - a.ay) * s,
      f: a.f + (b.f - a.f) * s,
      twist: a.twist + (b.twist - a.twist) * s,
      lean: a.lean + (b.lean - a.lean) * s,
    };
  }
  return keys[keys.length - 1];
}

export function armPhase(t01: number): ArmPhase {
  if (t01 <= 0) return "ready";
  if (t01 < 0.28) return "cocked";
  if (t01 < 0.42) return "striking";
  if (t01 < 0.68) return "holding";
  if (t01 < 1) return "recovering";
  return "ready";
}

export function armsBusy(leftKind: string, rightKind: string): boolean {
  const busy = (k: string) => k === "punch" || k === "jab" || k === "heavy";
  return busy(leftKind) || busy(rightKind);
}

export function gaitAllowed(opts: {
  idle: boolean;
  leftKind: string;
  rightKind: string;
  stun: number;
  dodgeT: number;
  downT: number;
  getupT: number;
  shoveT?: number;
  y: number;
  plantedStrike?: boolean;
}): boolean {
  if (opts.idle) return false;
  if (opts.plantedStrike) return false;
  if (opts.stun > 0 || opts.dodgeT > 0 || opts.downT > 0 || opts.getupT > 0) return false;
  if ((opts.shoveT ?? 0) > 0) return false;
  if (opts.y > 0.08) return false;
  return true;
}

export function marchStep(walk: number): { from: number; to: number; blend: number; index: number } {
  const cycle = ((walk % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const quarter = Math.PI / 2;
  const raw = cycle / quarter;
  const index = Math.floor(raw) % 4;
  const blend = snapBlend(raw - Math.floor(raw));
  return { from: index, to: (index + 1) % 4, blend, index };
}

/** Thigh X for a 4-pose fighter step. */
export const MARCH_THIGH = [0.42, 0.08, -0.46, 0.08];
export const MARCH_SHIN = [0.16, 0.82, 0.22, 0.12];

export function marchPose(walk: number, side: "left" | "right") {
  const m = marchStep(side === "left" ? walk : walk + Math.PI);
  const thigh = MARCH_THIGH[m.from] + (MARCH_THIGH[m.to] - MARCH_THIGH[m.from]) * m.blend;
  const shin = MARCH_SHIN[m.from] + (MARCH_SHIN[m.to] - MARCH_SHIN[m.from]) * m.blend;
  return { thigh, shin };
}

export function strikeLunge(t01: number, fx: number, fz: number, heavy: boolean, hook = false) {
  const phase = armPhase(t01);
  if (phase !== "striking") return { vx: 0, vz: 0, lunging: false };
  const dist = heavy ? LUNGE.heavyDist : hook ? LUNGE.hookDist : LUNGE.jabDist;
  const frames = heavy ? LUNGE.heavyFrames : hook ? LUNGE.hookFrames : LUNGE.jabFrames;
  const spd = dist / (frames * TICK);
  return { vx: fx * spd, vz: fz * spd, lunging: true };
}

export function startKnock(fx: number, fz: number, dist: number, frames: number) {
  const len = Math.hypot(fx, fz) || 1;
  const spd = dist / (frames * TICK);
  return {
    vx: (fx / len) * spd,
    vz: (fz / len) * spd,
    knockT: frames * TICK,
    vy: 0,
  };
}

export function jabKnock(fx: number, fz: number, weight: number) {
  return startKnock(fx, fz, KNOCK.jabDist * weight, KNOCK.jabFrames);
}

export function heavyKnock(fx: number, fz: number, weight: number) {
  return startKnock(fx, fz, KNOCK.heavyDist * weight, KNOCK.heavyFrames);
}

export function tickKnock(knockT: number, dt: number): { knockT: number; done: boolean } {
  const next = Math.max(0, knockT - dt);
  return { knockT: next, done: knockT > 0 && next <= 0 };
}

export function driveGears(opts: {
  vx: number;
  vz: number;
  dt: number;
  wantX: number;
  wantZ: number;
  moving: boolean;
  attacking: boolean;
  lunge: { vx: number; vz: number; lunging: boolean };
  knockT: number;
  planted: boolean;
}): { vx: number; vz: number; mode: BodyMode } {
  if (opts.knockT > 0) return { vx: opts.vx, vz: opts.vz, mode: "knocked" };
  if (opts.lunge.lunging) return { vx: opts.lunge.vx, vz: opts.lunge.vz, mode: "lunging" };
  if (opts.planted || !opts.moving) {
    const v = approach2(opts.vx, opts.vz, 0, 0, opts.dt, 4);
    return { ...v, mode: "planted" };
  }
  if (opts.attacking) {
    const v = approach2(opts.vx, opts.vz, opts.wantX * 0.42, opts.wantZ * 0.42, opts.dt, 5);
    return { ...v, mode: "lunging" };
  }
  const v = approach2(opts.vx, opts.vz, opts.wantX, opts.wantZ, opts.dt, 7);
  const spd = Math.hypot(opts.wantX, opts.wantZ);
  return { ...v, mode: spd > 7 ? "sprinting" : "walking" };
}

/** 0-1 travel. Cosine so speed is 0 at load and plant. */
export function stepCurve(t01: number) {
  const t = Math.min(1, Math.max(0, t01));
  return 0.5 - 0.5 * Math.cos(t * Math.PI);
}

export function stepDur(bounce: number, sprint: boolean) {
  const b = Math.min(1.45, Math.max(0.75, bounce));
  return (sprint ? 0.3 : 0.4) / b;
}

export function clipCircle(
  nx: number,
  nz: number,
  cx: number,
  cz: number,
  min: number,
): { x: number; z: number; hit: boolean; nx: number; nz: number } {
  const dx = nx - cx;
  const dz = nz - cz;
  const d = Math.hypot(dx, dz) || 0.0001;
  if (d >= min) return { x: nx, z: nz, hit: false, nx: 0, nz: 0 };
  const px = dx / d;
  const pz = dz / d;
  return { x: cx + px * min, z: cz + pz * min, hit: true, nx: px, nz: pz };
}

export function clipArena(
  nx: number,
  nz: number,
  radius: number,
): { x: number; z: number; hit: boolean; nx: number; nz: number } {
  const d = Math.hypot(nx, nz);
  if (d <= radius) return { x: nx, z: nz, hit: false, nx: 0, nz: 0 };
  const px = nx / d;
  const pz = nz / d;
  return { x: px * radius, z: pz * radius, hit: true, nx: -px, nz: -pz };
}

/** Remove velocity into a surface. No bounce, no loft. */
export function killInto(vx: number, vz: number, nx: number, nz: number) {
  const into = vx * nx + vz * nz;
  if (into >= 0) return { vx, vz };
  return { vx: vx - nx * into, vz: vz - nz * into };
}

export function freezeActive(freeze: number): boolean {
  return freeze > 0;
}

export function simDt(freeze: number, dt: number): number {
  return freeze > 0 ? 0 : dt;
}

export function punchTravel(dt: number, steps: number, fx: number, fz: number, dur: number) {
  let x = 0;
  let z = 0;
  let t = 0;
  for (let i = 0; i < steps; i++) {
    t += dt;
    const l = strikeLunge(t / dur, fx, fz, false);
    if (l.lunging) {
      x += l.vx * dt;
      z += l.vz * dt;
    }
  }
  return { x, z, t };
}
