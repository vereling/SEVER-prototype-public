/**
 * Rigid-body world. Sequential-impulse contacts + ball/cone joints.
 * Gravity, floor, arena walls, body-vs-body. 60 Hz.
 */

export type Vec = { x: number; y: number; z: number };
export type Quat = { x: number; y: number; z: number; w: number };

export type Shape =
  | { kind: "sphere"; r: number }
  | { kind: "capsule"; r: number; hh: number }
  | { kind: "box"; hx: number; hy: number; hz: number };

export type Body = {
  p: Vec;
  q: Quat;
  v: Vec;
  w: Vec;
  invM: number;
  invI: Vec;
  shape: Shape;
  rest: number;
  fric: number;
};

export type Joint = {
  a: number;
  b: number;
  aL: Vec;
  bL: Vec;
  cone: number;
};

type Contact = {
  a: number;
  b: number;
  px: number;
  py: number;
  pz: number;
  nx: number;
  ny: number;
  nz: number;
  pen: number;
  staticB: boolean;
};

export type World = {
  bodies: Body[];
  joints: Joint[];
  contacts: Contact[];
  g: number;
  arenaR: number;
};

const V0 = (): Vec => ({ x: 0, y: 0, z: 0 });
const Q1 = (): Quat => ({ x: 0, y: 0, z: 0, w: 1 });

export function vec(x = 0, y = 0, z = 0): Vec {
  return { x, y, z };
}

export function quatId(): Quat {
  return Q1();
}

export function vAdd(a: Vec, b: Vec): Vec {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function vSub(a: Vec, b: Vec): Vec {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function vScale(a: Vec, s: number): Vec {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function vDot(a: Vec, b: Vec) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function vLen(a: Vec) {
  return Math.hypot(a.x, a.y, a.z);
}

export function vNorm(a: Vec): Vec {
  const d = vLen(a) || 1;
  return vScale(a, 1 / d);
}

export function vCross(a: Vec, b: Vec): Vec {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

function qMul(a: Quat, b: Quat): Quat {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

export function qRotate(q: Quat, v: Vec): Vec {
  const t = vCross({ x: q.x, y: q.y, z: q.z }, v);
  const t2 = { x: t.x * 2, y: t.y * 2, z: t.z * 2 };
  return {
    x: v.x + q.w * t2.x + (q.y * t2.z - q.z * t2.y),
    y: v.y + q.w * t2.y + (q.z * t2.x - q.x * t2.z),
    z: v.z + q.w * t2.z + (q.x * t2.y - q.y * t2.x),
  };
}

function qNorm(q: Quat): Quat {
  const d = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / d, y: q.y / d, z: q.z / d, w: q.w / d };
}

function qIntegrate(q: Quat, w: Vec, dt: number): Quat {
  const dq = qMul({ x: w.x, y: w.y, z: w.z, w: 0 }, q);
  return qNorm({
    x: q.x + dq.x * 0.5 * dt,
    y: q.y + dq.y * 0.5 * dt,
    z: q.z + dq.z * 0.5 * dt,
    w: q.w + dq.w * 0.5 * dt,
  });
}

function radius(s: Shape) {
  if (s.kind === "sphere") return s.r;
  if (s.kind === "capsule") return s.r + s.hh;
  return Math.hypot(s.hx, s.hy, s.hz);
}

function worldIinv(b: Body, v: Vec): Vec {
  const loc = qRotate({ x: -b.q.x, y: -b.q.y, z: -b.q.z, w: b.q.w }, v);
  const il = { x: loc.x * b.invI.x, y: loc.y * b.invI.y, z: loc.z * b.invI.z };
  return qRotate(b.q, il);
}

export function makeBody(opts: {
  p: Vec;
  v?: Vec;
  w?: Vec;
  mass: number;
  shape: Shape;
  rest?: number;
  fric?: number;
}): Body {
  const m = Math.max(0.0001, opts.mass);
  let invI = vec(1, 1, 1);
  const s = opts.shape;
  if (s.kind === "sphere") {
    const i = 2.5 / (m * s.r * s.r);
    invI = vec(i, i, i);
  } else if (s.kind === "capsule") {
    const h = s.hh * 2;
    const ix = 12 / (m * (3 * s.r * s.r + h * h));
    const iy = 2.5 / (m * s.r * s.r);
    invI = vec(ix, iy, ix);
  } else {
    const ix = 12 / (m * (s.hy * s.hy * 4 + s.hz * s.hz * 4));
    const iy = 12 / (m * (s.hx * s.hx * 4 + s.hz * s.hz * 4));
    const iz = 12 / (m * (s.hx * s.hx * 4 + s.hy * s.hy * 4));
    invI = vec(ix, iy, iz);
  }
  return {
    p: { ...opts.p },
    q: Q1(),
    v: opts.v ? { ...opts.v } : V0(),
    w: opts.w ? { ...opts.w } : V0(),
    invM: 1 / m,
    invI,
    shape: opts.shape,
    rest: opts.rest ?? 0.25,
    fric: opts.fric ?? 0.55,
  };
}

export function makeWorld(arenaR = 18): World {
  return { bodies: [], joints: [], contacts: [], g: 26, arenaR };
}

function pointVel(b: Body, r: Vec): Vec {
  return vAdd(b.v, vCross(b.w, r));
}

function applyImpulse(b: Body, r: Vec, j: Vec) {
  b.v = vAdd(b.v, vScale(j, b.invM));
  b.w = vAdd(b.w, worldIinv(b, vCross(r, j)));
}

function kn(b: Body, r: Vec, n: Vec) {
  const rn = vCross(r, n);
  return b.invM + vDot(n, vCross(worldIinv(b, rn), r));
}

function solveContact(w: World, c: Contact) {
  const a = w.bodies[c.a];
  const n = { x: c.nx, y: c.ny, z: c.nz };
  const pa = { x: c.px, y: c.py, z: c.pz };
  const rA = vSub(pa, a.p);
  let rel: Vec;
  let denom = kn(a, rA, n);
  let rB = V0();
  let b: Body | null = null;
  if (!c.staticB) {
    b = w.bodies[c.b];
    rB = vSub(pa, b.p);
    rel = vSub(pointVel(a, rA), pointVel(b, rB));
    denom += kn(b, rB, n);
  } else {
    rel = pointVel(a, rA);
  }
  const vn = vDot(rel, n);
  const bias = (0.2 * Math.max(0, c.pen - 0.004)) / (1 / 60);
  const rest = vn < -0.4 ? a.rest : 0;
  const jn = -(vn + bias + rest * vn) / Math.max(denom, 1e-6);
  if (jn < 0 && vn > 0.05) return;
  const j = vScale(n, Math.max(0, jn));
  applyImpulse(a, rA, j);
  if (b) applyImpulse(b, rB, vScale(j, -1));
  const rel2 = b ? vSub(pointVel(a, rA), pointVel(b, rB)) : pointVel(a, rA);
  const vt = vSub(rel2, vScale(n, vDot(rel2, n)));
  const tl = vLen(vt);
  if (tl > 1e-5) {
    const t = vScale(vt, 1 / tl);
    let td = kn(a, rA, t);
    if (b) td += kn(b, rB, t);
    const jt = Math.max(-a.fric * Math.max(0, jn), Math.min(a.fric * Math.max(0, jn), -tl / Math.max(td, 1e-6)));
    const jf = vScale(t, jt);
    applyImpulse(a, rA, jf);
    if (b) applyImpulse(b, rB, vScale(jf, -1));
  }
}

function solveJoint(w: World, jn: Joint) {
  const a = w.bodies[jn.a];
  const b = w.bodies[jn.b];
  const wa = vAdd(a.p, qRotate(a.q, jn.aL));
  const wb = vAdd(b.p, qRotate(b.q, jn.bL));
  const err = vSub(wa, wb);
  const d = vLen(err);
  if (d < 1e-5) return;
  const n = vScale(err, 1 / d);
  const rA = vSub(wa, a.p);
  const rB = vSub(wb, b.p);
  const rel = vSub(pointVel(a, rA), pointVel(b, rB));
  const denom = kn(a, rA, n) + kn(b, rB, n);
  const bias = (0.35 * d) / (1 / 60);
  const j = -(vDot(rel, n) + bias) / Math.max(denom, 1e-6);
  const imp = vScale(n, j);
  applyImpulse(a, rA, imp);
  applyImpulse(b, rB, vScale(imp, -1));
  if (jn.cone > 0) {
    const axisA = qRotate(a.q, { x: 0, y: 1, z: 0 });
    const axisB = qRotate(b.q, { x: 0, y: 1, z: 0 });
    const c = Math.max(-1, Math.min(1, vDot(axisA, axisB)));
    const ang = Math.acos(c);
    if (ang > jn.cone) {
      const ax = vNorm(vCross(axisA, axisB));
      const corr = (ang - jn.cone) * 4;
      a.w = vAdd(a.w, vScale(ax, -corr * 0.5));
      b.w = vAdd(b.w, vScale(ax, corr * 0.5));
    }
  }
}

function supportRadius(b: Body) {
  return radius(b.shape);
}

function collectFloor(w: World, i: number) {
  const b = w.bodies[i];
  const r = supportRadius(b);
  const pen = r - b.p.y;
  if (pen > 0) {
    w.contacts.push({
      a: i,
      b: -1,
      px: b.p.x,
      py: 0,
      pz: b.p.z,
      nx: 0,
      ny: 1,
      nz: 0,
      pen,
      staticB: true,
    });
  }
}

function collectWall(w: World, i: number) {
  const b = w.bodies[i];
  const r = supportRadius(b);
  const d = Math.hypot(b.p.x, b.p.z);
  const max = w.arenaR - r;
  if (d > max && d > 1e-5) {
    const nx = b.p.x / d;
    const nz = b.p.z / d;
    w.contacts.push({
      a: i,
      b: -1,
      px: nx * w.arenaR,
      py: b.p.y,
      pz: nz * w.arenaR,
      nx: -nx,
      ny: 0,
      nz: -nz,
      pen: d - max,
      staticB: true,
    });
  }
}

function collectPair(w: World, i: number, j: number) {
  const a = w.bodies[i];
  const b = w.bodies[j];
  const ra = supportRadius(a);
  const rb = supportRadius(b);
  const d = vSub(a.p, b.p);
  const dist = vLen(d);
  const min = ra + rb;
  if (dist < min && dist > 1e-5) {
    const n = vScale(d, 1 / dist);
    w.contacts.push({
      a: i,
      b: j,
      px: (a.p.x * rb + b.p.x * ra) / min,
      py: (a.p.y * rb + b.p.y * ra) / min,
      pz: (a.p.z * rb + b.p.z * ra) / min,
      nx: n.x,
      ny: n.y,
      nz: n.z,
      pen: min - dist,
      staticB: false,
    });
  }
}

export function stepWorld(w: World, dt: number) {
  const n = w.bodies.length;
  for (const b of w.bodies) {
    b.v.y -= w.g * dt;
    b.v.x *= 0.999;
    b.v.z *= 0.999;
    b.w.x *= 0.992;
    b.w.y *= 0.992;
    b.w.z *= 0.992;
  }
  w.contacts.length = 0;
  for (let i = 0; i < n; i++) {
    collectFloor(w, i);
    collectWall(w, i);
    for (let j = i + 1; j < n; j++) collectPair(w, i, j);
  }
  for (let k = 0; k < 10; k++) {
    for (const c of w.contacts) solveContact(w, c);
    for (const j of w.joints) solveJoint(w, j);
  }
  for (const b of w.bodies) {
    b.p = vAdd(b.p, vScale(b.v, dt));
    b.q = qIntegrate(b.q, b.w, dt);
  }
}

export function worldEnergy(w: World) {
  let e = 0;
  for (const b of w.bodies) e += (vDot(b.v, b.v) + vDot(b.w, b.w)) / Math.max(b.invM, 1e-6);
  return e;
}
