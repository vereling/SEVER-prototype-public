/** Ragdoll skeleton on the rigid-body world. */

import { makeBody, makeWorld, stepWorld, vec, worldEnergy, type Body, type World } from "./phys.ts";

export type Rag = {
  world: World;
  pelvis: number;
  torso: number;
  head: number;
  lArm: number;
  lFore: number;
  rArm: number;
  rFore: number;
  lThigh: number;
  lShin: number;
  rThigh: number;
  rShin: number;
  age: number;
  grounded: number;
};

export const RAG = {
  HIPS: 0,
  CHEST: 1,
  HEAD: 2,
  LS: 3,
  LE: 4,
  LH: 4,
  RS: 5,
  RE: 6,
  RH: 6,
  LHP: 7,
  LK: 8,
  LF: 8,
  RHP: 9,
  RK: 10,
  RF: 10,
};

function add(w: World, p: { x: number; y: number; z: number }, v: { x: number; y: number; z: number }, mass: number, shape: Body["shape"], omega?: { x: number; y: number; z: number }) {
  w.bodies.push(makeBody({ p: vec(p.x, p.y, p.z), v: vec(v.x, v.y, v.z), w: omega, mass, shape }));
  return w.bodies.length - 1;
}

function link(w: World, a: number, b: number, aL: { x: number; y: number; z: number }, bL: { x: number; y: number; z: number }, cone: number) {
  w.joints.push({ a, b, aL, bL, cone });
}

export function beginRag(opts: {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  dt?: number;
}): Rag {
  const fx = Math.sin(opts.yaw);
  const fz = Math.cos(opts.yaw);
  const rx = Math.cos(opts.yaw);
  const rz = -Math.sin(opts.yaw);
  const put = (ox: number, oy: number, oz: number) => ({
    x: opts.x + fx * oz + rx * ox,
    y: Math.max(0.35, opts.y) + oy,
    z: opts.z + fz * oz + rz * ox,
  });
  const v = { x: opts.vx, y: opts.vy, z: opts.vz };
  const spin = { x: -fz * 6, y: 1.4, z: fx * 6 };
  const w = makeWorld(18);
  const pelvis = add(w, put(0, 0.15, 0), v, 8, { kind: "box", hx: 0.18, hy: 0.1, hz: 0.14 }, spin);
  const torso = add(w, put(0, 0.5, 0.08), v, 7, { kind: "box", hx: 0.2, hy: 0.18, hz: 0.12 }, spin);
  const head = add(w, put(0, 0.88, 0.16), v, 2.2, { kind: "sphere", r: 0.16 }, spin);
  const lArm = add(w, put(-0.32, 0.52, 0.04), v, 2, { kind: "capsule", r: 0.07, hh: 0.16 }, { x: spin.x, y: spin.y, z: spin.z - 3 });
  const lFore = add(w, put(-0.4, 0.22, -0.08), v, 1.4, { kind: "capsule", r: 0.06, hh: 0.14 }, { x: spin.x, y: spin.y, z: spin.z - 4 });
  const rArm = add(w, put(0.32, 0.52, 0.04), v, 2, { kind: "capsule", r: 0.07, hh: 0.16 }, { x: spin.x, y: spin.y, z: spin.z + 3 });
  const rFore = add(w, put(0.4, 0.22, -0.08), v, 1.4, { kind: "capsule", r: 0.06, hh: 0.14 }, { x: spin.x, y: spin.y, z: spin.z + 4 });
  const lThigh = add(w, put(-0.12, -0.12, -0.04), v, 3.2, { kind: "capsule", r: 0.09, hh: 0.18 }, spin);
  const lShin = add(w, put(-0.12, -0.5, -0.18), v, 2.2, { kind: "capsule", r: 0.07, hh: 0.16 }, spin);
  const rThigh = add(w, put(0.12, -0.12, -0.04), v, 3.2, { kind: "capsule", r: 0.09, hh: 0.18 }, spin);
  const rShin = add(w, put(0.12, -0.5, -0.18), v, 2.2, { kind: "capsule", r: 0.07, hh: 0.16 }, spin);
  link(w, pelvis, torso, vec(0, 0.1, 0), vec(0, -0.18, 0), 0.45);
  link(w, torso, head, vec(0, 0.2, 0.04), vec(0, -0.14, 0), 0.55);
  link(w, torso, lArm, vec(-0.22, 0.12, 0), vec(0, 0.16, 0), 1.1);
  link(w, lArm, lFore, vec(0, -0.16, 0), vec(0, 0.14, 0), 0.7);
  link(w, torso, rArm, vec(0.22, 0.12, 0), vec(0, 0.16, 0), 1.1);
  link(w, rArm, rFore, vec(0, -0.16, 0), vec(0, 0.14, 0), 0.7);
  link(w, pelvis, lThigh, vec(-0.1, -0.08, 0), vec(0, 0.18, 0), 0.9);
  link(w, lThigh, lShin, vec(0, -0.18, 0), vec(0, 0.16, 0), 0.35);
  link(w, pelvis, rThigh, vec(0.1, -0.08, 0), vec(0, 0.18, 0), 0.9);
  link(w, rThigh, rShin, vec(0, -0.18, 0), vec(0, 0.16, 0), 0.35);
  return {
    world: w,
    pelvis,
    torso,
    head,
    lArm,
    lFore,
    rArm,
    rFore,
    lThigh,
    lShin,
    rThigh,
    rShin,
    age: 0,
    grounded: 0,
  };
}

export function stepRag(rag: Rag, dt: number) {
  stepWorld(rag.world, dt);
  rag.age += dt;
  let hits = 0;
  for (const c of rag.world.contacts) if (c.staticB && c.ny > 0.7) hits++;
  rag.grounded = hits > 3 ? rag.grounded + dt : Math.max(0, rag.grounded - dt * 0.4);
}

export function ragHips(rag: Rag) {
  const p = rag.world.bodies[rag.pelvis].p;
  return { x: p.x, y: p.y, z: p.z };
}

export function ragVel(rag: Rag) {
  return rag.world.bodies[rag.pelvis].v;
}

export function ragBody(rag: Rag, id: number) {
  return rag.world.bodies[id];
}

export function ragSettled(rag: Rag) {
  const v = rag.world.bodies[rag.pelvis].v;
  const spd = Math.hypot(v.x, v.y, v.z);
  return rag.age > 0.5 && rag.grounded > 0.14 && spd < 1.2 && worldEnergy(rag.world) < 40;
}
