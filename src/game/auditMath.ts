export function creditKill(t: { scored: boolean }, playerHit: boolean) {
  if (!playerHit || t.scored) return false;
  t.scored = true;
  return true;
}

export function coolPairHeat(armHeat: number, limbHeat: number, dt: number, rate: number) {
  const arm = Math.max(0, armHeat - dt * rate);
  const limb = Math.max(arm, Math.max(0, limbHeat - dt * rate));
  return { arm, limb };
}

export type RollDrive = { f: number; s: number; strafe: boolean };

export function cubeRollDrive(
  spd: number,
  along: number,
  side: number,
  prev: RollDrive,
): RollDrive {
  if (spd > 0.12) {
    return {
      f: Math.sign(along) || prev.f || 1,
      s: Math.sign(side) || prev.s || 1,
      strafe: Math.abs(side) > Math.abs(along),
    };
  }
  return {
    f: prev.f || 1,
    s: prev.s || 1,
    strafe: prev.strafe,
  };
}

export function riseHeatValue(prev: number, nextHeat: number) {
  const prevN = Number.isFinite(prev) ? prev : 0;
  const next = Math.min(1, Math.max(0, nextHeat));
  return Math.max(prevN, next);
}

/** Heat that counts for HP wear after the free floor. */
export function heatWearRose(prev: number, nextHeat: number, floor: number) {
  const prevN = Number.isFinite(prev) ? prev : 0;
  const next = riseHeatValue(prevN, nextHeat);
  const billedFrom = Math.max(prevN, floor);
  return Math.max(0, next - billedFrom);
}

export function advanceCubeRoll(
  rollAng: number,
  spd: number,
  along: number,
  side: number,
  prev: RollDrive,
  dt: number,
  step: number,
): { rollAng: number; drive: RollDrive } {
  const drive = cubeRollDrive(spd, along, side, prev);
  const quarter = Math.PI * 0.5;
  if (spd > 0.35) {
    const dir = drive.strafe ? (drive.s >= 0 ? -1 : 1) : (drive.f >= 0 ? 1 : -1);
    rollAng += dir * (spd / Math.max(0.12, step)) * quarter * dt;
  }
  return { rollAng, drive };
}

export function cubeFace(rollAng: number) {
  const twoPi = Math.PI * 2;
  const quarter = Math.PI * 0.5;
  const wrapped = ((rollAng % twoPi) + twoPi) % twoPi;
  return {
    hinge: Math.floor(wrapped / quarter) % 4,
    tumble: wrapped % quarter,
    angle: rollAng,
  };
}

export type Quat = { x: number; y: number; z: number; w: number };

export function quatId(): Quat {
  return { x: 0, y: 0, z: 0, w: 1 };
}

export function quatAxisAngle(x: number, y: number, z: number, angle: number): Quat {
  const s = Math.sin(angle * 0.5);
  const c = Math.cos(angle * 0.5);
  const len = Math.hypot(x, y, z) || 1;
  return { x: (x / len) * s, y: (y / len) * s, z: (z / len) * s, w: c };
}

export function quatMul(a: Quat, b: Quat): Quat {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

export function quatAngleBetween(a: Quat, b: Quat) {
  const d = Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w);
  return 2 * Math.acos(Math.min(1, Math.max(0, d)));
}

function quatFromAxes(
  x: { x: number; y: number; z: number },
  y: { x: number; y: number; z: number },
  z: { x: number; y: number; z: number },
): Quat {
  const m00 = x.x;
  const m01 = y.x;
  const m02 = z.x;
  const m10 = x.y;
  const m11 = y.y;
  const m12 = z.y;
  const m20 = x.z;
  const m21 = y.z;
  const m22 = z.z;
  const t = m00 + m11 + m22;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    return { w: 0.25 * s, x: (m21 - m12) / s, y: (m02 - m20) / s, z: (m10 - m01) / s };
  }
  if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    return { w: (m21 - m12) / s, x: 0.25 * s, y: (m01 + m10) / s, z: (m02 + m20) / s };
  }
  if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    return { w: (m02 - m20) / s, x: (m01 + m10) / s, y: 0.25 * s, z: (m12 + m21) / s };
  }
  const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
  return { w: (m10 - m01) / s, x: (m02 + m20) / s, y: (m12 + m21) / s, z: 0.25 * s };
}

const CUBE_RESTS: Quat[] = (() => {
  const dirs = [
    { x: 1, y: 0, z: 0 },
    { x: -1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: -1, z: 0 },
    { x: 0, y: 0, z: 1 },
    { x: 0, y: 0, z: -1 },
  ];
  const out: Quat[] = [];
  for (const x of dirs) {
    for (const y of dirs) {
      if (Math.abs(x.x * y.x + x.y * y.y + x.z * y.z) > 0.5) continue;
      const z = { x: x.y * y.z - x.z * y.y, y: x.z * y.x - x.x * y.z, z: x.x * y.y - x.y * y.x };
      if (Math.hypot(z.x, z.y, z.z) < 0.5) continue;
      out.push(quatFromAxes(x, y, z));
    }
  }
  return out;
})();

export function nearestCubeRest(q: Quat) {
  let best = CUBE_RESTS[0]!;
  let bestAng = 99;
  for (const rest of CUBE_RESTS) {
    const ang = quatAngleBetween(q, rest);
    if (ang < bestAng) {
      bestAng = ang;
      best = rest;
    }
  }
  return best;
}

export function quatSlerp(a: Quat, b: Quat, t: number): Quat {
  let ax = a.x;
  let ay = a.y;
  let az = a.z;
  let aw = a.w;
  let dot = ax * b.x + ay * b.y + az * b.z + aw * b.w;
  if (dot < 0) {
    ax = -ax;
    ay = -ay;
    az = -az;
    aw = -aw;
    dot = -dot;
  }
  if (dot > 0.9995) {
    const x = ax + (b.x - ax) * t;
    const y = ay + (b.y - ay) * t;
    const z = az + (b.z - az) * t;
    const w = aw + (b.w - aw) * t;
    const n = Math.hypot(x, y, z, w) || 1;
    return { x: x / n, y: y / n, z: z / n, w: w / n };
  }
  const th = Math.acos(Math.min(1, dot));
  const s = Math.sin(th);
  const wa = Math.sin((1 - t) * th) / s;
  const wb = Math.sin(t * th) / s;
  return { x: ax * wa + b.x * wb, y: ay * wa + b.y * wb, z: az * wa + b.z * wb, w: aw * wa + b.w * wb };
}

export function settleCube(q: Quat, dt: number) {
  const target = nearestCubeRest(q);
  const ang = quatAngleBetween(q, target);
  if (ang < 0.012) return target;
  const t = Math.min(1, (8 * dt) / ang);
  return quatSlerp(q, target, t);
}

export function settleRollAng(ang: number, dt: number) {
  const qtr = Math.PI * 0.5;
  const nearest = Math.round(ang / qtr) * qtr;
  const d = nearest - ang;
  const max = 8 * dt;
  if (Math.abs(d) <= max) return nearest;
  return ang + Math.sign(d) * max;
}

export function quatRotate(q: Quat, vx: number, vy: number, vz: number) {
  const tx = 2 * (q.y * vz - q.z * vy);
  const ty = 2 * (q.z * vx - q.x * vz);
  const tz = 2 * (q.x * vy - q.y * vx);
  return {
    x: vx + q.w * tx + (q.y * tz - q.z * ty),
    y: vy + q.w * ty + (q.z * tx - q.x * tz),
    z: vz + q.w * tz + (q.x * ty - q.y * tx),
  };
}

export function cubeHalfHeight(q: Quat, along: number, up: number) {
  const hx = along * 0.5;
  const hy = up * 0.5;
  const hz = along * 0.5;
  const x = quatRotate(q, hx, 0, 0);
  const y = quatRotate(q, 0, hy, 0);
  const z = quatRotate(q, 0, 0, hz);
  return Math.abs(x.y) + Math.abs(y.y) + Math.abs(z.y);
}

export function spinCube(
  q: Quat,
  spd: number,
  along: number,
  side: number,
  prev: RollDrive,
  dt: number,
  step: number,
): { q: Quat; drive: RollDrive; rollAngDelta: number } {
  const drive = cubeRollDrive(spd, along, side, prev);
  let rollAngDelta = 0;
  if (spd > 0.35 && dt !== 0) {
    const dir = drive.strafe ? (drive.s >= 0 ? -1 : 1) : (drive.f >= 0 ? 1 : -1);
    rollAngDelta = dir * (spd / Math.max(0.12, step)) * (Math.PI * 0.5) * dt;
    const inc = drive.strafe ? quatAxisAngle(0, 0, 1, rollAngDelta) : quatAxisAngle(1, 0, 0, rollAngDelta);
    q = quatMul(inc, q);
  }
  return { q, drive, rollAngDelta };
}

export function stillCurrent(token: number, live: number, muted = false) {
  return token === live && !muted;
}

export function dumpNeedsBrick(u: {
  flipDur: number;
  flipGetup: boolean;
  downT: number;
  getupT: number;
  y: number;
  vy: number;
  hero?: boolean;
}) {
  if (!(u.flipDur > 0) || !u.flipGetup) return false;
  if (u.downT > 0 || u.getupT > 0) return false;
  return u.y <= 0.04 && u.vy <= 0.08;
}

/** First t along an XZ ray vs a circle, or null. */
export function rayCircleT(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  cx: number,
  cz: number,
  r: number,
  near: number,
  maxT: number,
): number | null {
  const px = ox - cx;
  const pz = oz - cz;
  const a = dx * dx + dz * dz;
  if (a < 1e-10) return null;
  const b = 2 * (px * dx + pz * dz);
  const c = px * px + pz * pz - r * r;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const inv = 0.5 / a;
  const t1 = (-b - s) * inv;
  const t2 = (-b + s) * inv;
  let best: number | null = null;
  if (t1 >= near && t1 <= maxT) best = t1;
  if (t2 >= near && t2 <= maxT && (best === null || t2 < best)) best = t2;
  return best;
}

export function frontDot(yaw: number, x: number, z: number, fromX: number, fromZ: number) {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const dx = fromX - x;
  const dz = fromZ - z;
  const m = Math.hypot(dx, dz) || 1;
  return (fx * dx + fz * dz) / m;
}

export function isFrontal(dot: number, min = 0.25) {
  return dot >= min;
}

/** Shorten a ray so it never goes under the grate. */
export function clipAboveFloor(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxT: number,
  minY = 0.08,
) {
  void ox;
  void oz;
  void dx;
  void dz;
  if (dy >= -1e-8) return maxT;
  const hit = (minY - oy) / dy;
  if (hit <= 0) return maxT;
  return Math.min(maxT, hit);
}

const MOLTEN = [
  { t: 0, r: 0.22, g: 0.03, b: 0.01, i: 0.2 },
  { t: 0.28, r: 0.55, g: 0.05, b: 0.01, i: 0.85 },
  { t: 0.55, r: 0.92, g: 0.18, b: 0.02, i: 1.7 },
  { t: 0.78, r: 1, g: 0.48, b: 0.08, i: 2.5 },
  { t: 1, r: 1, g: 0.95, b: 0.72, i: 3.6 },
];

/** Dull red → orange → yellow-white. */
export function moltenLook(heat: number) {
  const t = Math.pow(Math.min(1, Math.max(0, heat)), 1.05);
  let a = MOLTEN[0];
  let b = MOLTEN[MOLTEN.length - 1];
  for (let i = 0; i < MOLTEN.length - 1; i++) {
    if (t >= MOLTEN[i].t && t <= MOLTEN[i + 1].t) {
      a = MOLTEN[i];
      b = MOLTEN[i + 1];
      break;
    }
  }
  const span = Math.max(1e-6, b.t - a.t);
  const k = (t - a.t) / span;
  return {
    r: a.r + (b.r - a.r) * k,
    g: a.g + (b.g - a.g) * k,
    b: a.b + (b.b - a.b) * k,
    i: a.i + (b.i - a.i) * k,
  };
}

export function alphaTakesLoot(missingLeg: boolean, slot: "arm" | "leg" | "torso" | "head", hasLegLoot = true) {
  if (slot === "head") return false;
  if (slot === "leg") return missingLeg;
  if (missingLeg && slot === "arm" && hasLegLoot) return false;
  return true;
}
