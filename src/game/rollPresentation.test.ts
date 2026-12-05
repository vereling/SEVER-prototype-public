import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as THREE from "three";
import { makeRollSample, RollPresentation, sampleRoll } from "./rollPresentation.ts";
import type { RollVisualUnit } from "./rollPresentation.ts";
import type { RobotRig } from "./robot.ts";

const duration = 0.58;
const near = (a: number, b: number, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);

/** Real hierarchy and scaled parent matrices, without DOM/renderer dependencies. */
function fixture(yaw = 0, scale = 1) {
  const root = new THREE.Group(), pelvis = new THREE.Group(), hips = new THREE.Group();
  const torso = new THREE.Group(), head = new THREE.Group();
  root.position.set(3, 0.04, -2); root.rotation.y = yaw; root.scale.setScalar(scale);
  root.add(pelvis); pelvis.position.y = 0.9; pelvis.add(hips, torso);
  torso.position.y = 0.3; torso.add(head); head.position.y = 0.5;
  const limb = (parent: THREE.Object3D, x: number, y: number) => {
    const upper = new THREE.Group(), lower = new THREE.Group();
    upper.position.set(x, y, 0); parent.add(upper); upper.add(lower); lower.position.y = -0.45;
    upper.rotation.set(0.11, -0.06, 0.13, "ZYX"); lower.rotation.x = 0.2;
    return [upper, lower];
  };
  const [leftArm, leftFore] = limb(torso, -0.34, 0.2);
  const [rightArm, rightFore] = limb(torso, 0.34, 0.2);
  const [leftLeg, leftShin] = limb(hips, -0.19, 0);
  const [rightLeg, rightShin] = limb(hips, 0.19, 0);
  const rig = { root, pelvis, hips, torso, head, leftArm, leftFore, rightArm, rightFore,
    leftLeg, leftShin, rightLeg, rightShin } as RobotRig;
  const u: RollVisualUnit = {
    rig, yaw, dodgeT: 0, rollDx: 0, rollDz: 1, alive: true,
    limbs: { head: { attached: true }, torso: { attached: true }, leftArm: { attached: true },
      rightArm: { attached: true }, leftLeg: { attached: true }, rightLeg: { attached: true } },
    slamT: 0, downT: 0, getupT: 0, flipGetup: false,
    left: { kind: "idle" }, right: { kind: "idle" }, leftKick: { kind: "idle" }, rightKick: { kind: "idle" },
  };
  root.updateWorldMatrix(true, true);
  return u;
}
function snapshots(u: RollVisualUnit) {
  u.rig.root.updateWorldMatrix(true, true);
  const result: { node: THREE.Object3D; values: number[]; order: THREE.EulerOrder }[] = [];
  u.rig.root.traverse(node => result.push({ node, order: node.rotation.order,
    values: [...node.position.toArray(), ...node.quaternion.toArray(), ...node.scale.toArray(),
      ...node.matrix.elements, ...node.matrixWorld.elements] }));
  return result;
}
function unchanged(before: ReturnType<typeof snapshots>, u: RollVisualUnit) {
  const after = snapshots(u);
  assert.equal(after.length, before.length);
  for (let i = 0; i < before.length; i++) {
    assert.equal(after[i].node, before[i].node);
    assert.equal(after[i].order, before[i].order);
    after[i].values.forEach((v, j) => near(v, before[i].values[j], 1e-12));
  }
}
function gameplay(u: RollVisualUnit) {
  const { rig: _rig, ...rest } = u;
  return JSON.stringify(rest);
}
function start(p: RollPresentation, u: RollVisualUnit, dx = 0, dz = 1) {
  p.begin(u, dx, dz, duration);
  u.dodgeT = duration; u.rollDx = dx; u.rollDz = dz;
  p.observe(u);
}
function at(p: RollPresentation, u: RollVisualUnit, phase: number) {
  u.dodgeT = duration * (1 - phase);
  p.observe(u); p.observe(u);
}
function visible(p: RollPresentation, u: RollVisualUnit, alpha = 1) {
  p.apply(u, alpha, 0.08);
  const result = snapshots(u);
  p.restore();
  return result;
}

describe("authored roll channels", () => {
  it("reuses the provided sample and handles boundaries/nonfinite phase", () => {
    const out = makeRollSample();
    assert.equal(sampleRoll(0.5, out), out);
    assert.deepEqual(sampleRoll(-1), sampleRoll(0));
    assert.deepEqual(sampleRoll(2), sampleRoll(1));
    assert.deepEqual(sampleRoll(NaN), sampleRoll(0));
    near(sampleRoll(0).turn, 0); near(sampleRoll(1).turn, 1);
    for (const key of ["curl", "trailingCurl", "shoulder", "plant", "settle", "weight"] as const) {
      near(sampleRoll(0)[key], 0); near(sampleRoll(1)[key], 0);
    }
  });
  it("has monotone rotation with one acceleration/deceleration, not per-key stops", () => {
    let previous = 0;
    for (let i = 0; i <= 1000; i++) {
      const p = sampleRoll(i / 1000);
      assert.ok(p.turn >= previous - 1e-12 && p.turn <= 1);
      for (const value of Object.values(p)) assert.ok(Number.isFinite(value) && value >= 0 && value <= 1);
      previous = p.turn;
    }
    const speed = (t: number) => (sampleRoll(t + 1e-5).turn - sampleRoll(t - 1e-5).turn) / 2e-5;
    assert.ok(speed(0.375) > speed(0.1) * 4);
    assert.ok(speed(0.375) > speed(0.67) * 4);
    for (const t of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6]) assert.ok(speed(t) > 0);
    for (const t of [0.025, 0.15, 0.25, 0.45, 0.48, 0.54, 0.70, 0.72, 0.725, 0.73, 0.80, 0.83, 0.84, 0.88, 0.89]) {
      const a = sampleRoll(t - 1e-7), b = sampleRoll(t + 1e-7);
      for (const key of Object.keys(a) as (keyof typeof a)[]) near(a[key], b[key], 5e-6);
    }
  });
  it("delays the trailing leg and finishes most rotation before chain eligibility", () => {
    assert.ok(sampleRoll(0.15).curl > sampleRoll(0.15).trailingCurl);
    assert.ok(sampleRoll(0.6).trailingCurl > sampleRoll(0.6).curl);
    assert.ok(sampleRoll(0.4 / duration).turn > 0.96);
    assert.ok(sampleRoll(0.8).settle > 0);
  });
});

describe("reversible roll presentation", () => {
  it("restores locals, Euler order, scales, world matrices and gameplay exactly", () => {
    for (const scale of [0.7, 1, 1.8]) for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const u = fixture(yaw, scale), p = new RollPresentation();
      start(p, u); at(p, u, 0.4);
      const before = snapshots(u), state = gameplay(u);
      p.apply(u, 1, 0.08);
      assert.ok(u.rig.root.quaternion.angleTo(before[0].node === u.rig.root ?
        new THREE.Quaternion(...before[0].values.slice(3, 7) as [number, number, number, number]) : new THREE.Quaternion()) > 0.2);
      assert.equal(gameplay(u), state);
      p.restore(); unchanged(before, u); assert.equal(gameplay(u), state);
      p.restore(); unchanged(before, u);
    }
  });
  it("restores through a failing render and a later unit failure", () => {
    const a = fixture(), b = fixture(0.4), p = new RollPresentation();
    start(p, a); start(p, b); at(p, a, 0.3); at(p, b, 0.6);
    const sa = snapshots(a), sb = snapshots(b);
    assert.throws(() => { try {
      p.apply(a, 1, 0.08); p.apply(b, 1, 0.08); throw Error("render failure");
    } finally { p.restore(); } }, /render failure/);
    unchanged(sa, a); unchanged(sb, b);
  });
  it("interpolates fixed samples rather than running ahead on repeated render frames", () => {
    const a = fixture(), b = fixture(), pa = new RollPresentation(), pb = new RollPresentation();
    start(pa, a); start(pb, b);
    a.dodgeT = duration * 0.5; pa.observe(a);
    at(pb, b, 0.25);
    const interpolated = visible(pa, a, 0.5), exact = visible(pb, b, 1);
    interpolated.forEach((s, i) => s.values.forEach((v, j) => near(v, exact[i].values[j])));
    for (let frame = 0; frame < 10; frame++) {
      const repeated = visible(pa, a, 0.5);
      repeated.forEach((s, i) => s.values.forEach((v, j) => near(v, interpolated[i].values[j])));
    }
    // A paused/hit-stopped fixed observation repeats the same clock, not wall time.
    pa.observe(a);
    const frozen = visible(pa, a, 1);
    for (let i = 0; i < 5; i++) {
      pa.observe(a); const again = visible(pa, a, 1);
      again.forEach((s, n) => s.values.forEach((v, j) => near(v, frozen[n].values[j])));
    }
  });
  it("keeps fixed-step state unchanged at 30, 60 and 144Hz presentation schedules", () => {
    for (const fps of [30, 60, 144]) {
      const u = fixture(), p = new RollPresentation(); start(p, u);
      let accumulated = 0, ticks = 0;
      for (let frame = 0; frame < Math.ceil(fps * duration); frame++) {
        accumulated += 1 / fps;
        while (accumulated + 1e-12 >= 1 / 60) {
          ticks++;
          u.dodgeT = Math.max(0, duration - ticks / 60);
          p.observe(u); accumulated -= 1 / 60;
        }
        const before = snapshots(u), state = gameplay(u);
        p.apply(u, Math.max(0, accumulated * 60), 0.08); p.restore();
        unchanged(before, u); assert.equal(gameplay(u), state);
      }
    }
    // A capped catch-up frame may observe five samples before any drawing.
    const u = fixture(), p = new RollPresentation(); start(p, u);
    for (let tick = 1; tick <= 5; tick++) { u.dodgeT = duration - tick / 60; p.observe(u); }
    const before = snapshots(u), state = gameplay(u);
    visible(p, u, 0.5); unchanged(before, u); assert.equal(gameplay(u), state);
  });
  it("retains the last displayed articulation when chaining at 400ms", () => {
    const u = fixture(), p = new RollPresentation(); start(p, u); at(p, u, 0.4 / duration);
    const prior = visible(p, u);
    p.begin(u, 1, 0, duration); u.dodgeT = duration; u.rollDx = 1; u.rollDz = 0; p.observe(u);
    const chain = visible(p, u);
    // The new path is immediately authoritative; only local articulation carries.
    for (let i = 0; i < prior.length; i++)
      for (let j = 3; j < 7; j++) near(chain[i].values[j], prior[i].values[j]);
    assert.equal(u.rollDx, 1); assert.equal(u.dodgeT, duration);
  });
  it("yields arms/head at 460ms and legs at 520ms without changing action clocks", () => {
    const u = fixture(), p = new RollPresentation(); start(p, u);
    at(p, u, 0.46 / duration); u.dodgeT = 0.12; u.left.kind = "punch";
    const arms = [u.rig.torso, u.rig.head, u.rig.leftArm, u.rig.leftFore, u.rig.rightArm, u.rig.rightFore];
    const rotations = arms.map(b => b.quaternion.clone());
    p.apply(u, 1, 0.08); arms.forEach((b, i) => near(b.quaternion.angleTo(rotations[i]), 0, 1e-7)); p.restore();
    at(p, u, 0.52 / duration); u.dodgeT = 0.06; u.leftKick.kind = "kick";
    const legs = [u.rig.leftLeg, u.rig.leftShin, u.rig.rightLeg, u.rig.rightShin];
    const legRotations = legs.map(b => b.quaternion.clone());
    p.apply(u, 1, 0.08); legs.forEach((b, i) => near(b.quaternion.angleTo(legRotations[i]), 0, 1e-7)); p.restore();
    assert.equal(u.left.kind, "punch"); assert.equal(u.leftKick.kind, "kick"); assert.equal(u.dodgeT, 0.06);
  });
  it("leaves missing parts untouched, tolerates heavy arms and skips non-full-body forms", () => {
    const u = fixture(), p = new RollPresentation();
    u.limbs.leftArm.attached = false; u.limbs.head.attached = false;
    u.limbs.rightArm.arm = "hammer";
    start(p, u); at(p, u, 0.35);
    const arm = u.rig.leftArm.quaternion.clone(), head = u.rig.head.quaternion.clone();
    p.apply(u, 1, 0.08); near(u.rig.leftArm.quaternion.angleTo(arm), 0, 1e-7);
    near(u.rig.head.quaternion.angleTo(head), 0, 1e-7); p.restore();
    for (const flag of ["torso", "leftLeg", "rightLeg"] as const) {
      u.limbs[flag].attached = false;
      const before = snapshots(u); p.apply(u, 1, 0.08); unchanged(before, u); p.restore();
      u.limbs[flag].attached = true;
    }
    for (const mode of ["slamT", "downT", "getupT"] as const) {
      u[mode] = 1; const before = snapshots(u); p.apply(u, 1, 0.08); unchanged(before, u); p.restore(); u[mode] = 0;
    }
    u.alive = false; const before = snapshots(u); p.apply(u, 1, 0.08); unchanged(before, u); p.restore();
  });
  it("defers after same-count rig replacement and resumes on the next roll", () => {
    const u = fixture(), p = new RollPresentation(); start(p, u); at(p, u, 0.3);
    const old = u.rig.leftArm, replacement = new THREE.Group();
    old.removeFromParent(); u.rig.torso.add(replacement); replacement.add(u.rig.leftFore); u.rig.leftArm = replacement;
    const before = snapshots(u); p.apply(u, 1, 0.08); unchanged(before, u); p.restore();
    start(p, u); at(p, u, 0.3); p.apply(u, 1, 0.08);
    assert.ok(Math.abs(replacement.rotation.x) > 0.1); p.restore(); unchanged(before, u);
  });
  it("locks direction family despite camera yaw changes and remains finite in eight directions", () => {
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4, dx = Math.sin(angle), dz = Math.cos(angle);
      const u = fixture(), p = new RollPresentation(); start(p, u, dx, dz); at(p, u, 0.3);
      const prior = visible(p, u); u.yaw = 2.4; const turnedCamera = visible(p, u);
      turnedCamera.forEach((s, n) => s.values.forEach((v, j) => { assert.ok(Number.isFinite(v)); near(v, prior[n].values[j]); }));
    }
  });
  it("settles for 80ms after the gameplay clock ends without advancing on render frames", () => {
    const u = fixture(), p = new RollPresentation(); start(p, u); at(p, u, 0.9);
    const last = visible(p, u);
    u.dodgeT = 0; p.observe(u, 0); const before = snapshots(u), state = gameplay(u);
    const initial = visible(p, u);
    for (let i = 0; i < initial.length; i++)
      for (let j = 3; j < 7; j++) near(initial[i].values[j], last[i].values[j]);
    for (let i = 0; i < 5; i++) {
      const repeated = visible(p, u);
      repeated.forEach((s, n) => s.values.forEach((v, j) => near(v, initial[n].values[j])));
      unchanged(before, u); assert.equal(gameplay(u), state);
    }
    p.observe(u, 0.04); const halfway = visible(p, u);
    assert.ok(halfway.some((s, i) => s.values.some((v, j) => Math.abs(v - initial[i].values[j]) > 1e-5)));
    unchanged(before, u); assert.equal(gameplay(u), state);
    p.observe(u, 0.04);
    for (let i = 0; i < 3; i++) { p.apply(u, 1, 0.08); unchanged(before, u); p.restore(); }
  });
  it("keeps turning through the late recovery instead of hanging at a completed spin", () => {
    const phases = [0.74, 0.80, 0.86, 0.92];
    for (let i = 1; i < phases.length; i++)
      assert.ok(sampleRoll(phases[i]).turn > sampleRoll(phases[i - 1]).turn);
    assert.ok(sampleRoll(0.90).plant < sampleRoll(0.80).plant);
    near(sampleRoll(1).turn, 1);
  });
  it("post-roll settling yields to current attacks and remains reversible through interruptions", () => {
    const u = fixture(), p = new RollPresentation(); start(p, u); at(p, u, 0.9); visible(p, u);
    u.dodgeT = 0; p.observe(u, 0); u.left.kind = "punch"; u.leftKick.kind = "kick";
    const busy = [u.rig.torso, u.rig.head, u.rig.leftArm, u.rig.leftFore,
      u.rig.rightArm, u.rig.rightFore, u.rig.leftLeg, u.rig.leftShin, u.rig.rightLeg, u.rig.rightShin];
    busy.forEach((node, i) => node.rotation.set(0.1 * i, 0.2, -0.3));
    const rotations = busy.map(node => node.quaternion.clone()), before = snapshots(u), state = gameplay(u);
    p.apply(u, 1, 0.08); busy.forEach((node, i) => near(node.quaternion.angleTo(rotations[i]), 0, 1e-7));
    p.restore(); unchanged(before, u); assert.equal(gameplay(u), state);
    for (const mode of ["alive", "rag", "flipGetup", "downT", "getupT", "slamT"] as const) {
      const value = u[mode];
      if (mode === "alive") u.alive = false;
      else if (mode === "rag") u.rag = {};
      else if (mode === "flipGetup") u.flipGetup = true;
      else u[mode] = 1;
      const baseline = snapshots(u); p.apply(u, 1, 0.08); unchanged(baseline, u); p.restore();
      Object.assign(u, { [mode]: value });
    }
  });
  it("uses supplied fixed elapsed time for settlement, including zero and slow-motion steps", () => {
    const a = fixture(), b = fixture(), pa = new RollPresentation(), pb = new RollPresentation();
    for (const [p, u] of [[pa, a], [pb, b]] as const) {
      start(p, u); at(p, u, 0.9); visible(p, u); u.dodgeT = 0; p.observe(u, 0);
    }
    for (let i = 0; i < 12; i++) pa.observe(a, 0);
    const frozen = visible(pa, a), initial = visible(pb, b);
    frozen.forEach((s, i) => s.values.forEach((v, j) => near(v, initial[i].values[j])));
    pa.observe(a, 0.02);
    for (let i = 0; i < 4; i++) pb.observe(b, 0.005);
    const one = visible(pa, a), many = visible(pb, b);
    one.forEach((s, i) => s.values.forEach((v, j) => near(v, many[i].values[j])));
  });
  it("does not rewrite detached limb objects during post-clock settlement", () => {
    const u = fixture(), p = new RollPresentation(); start(p, u); at(p, u, 0.9); visible(p, u);
    u.dodgeT = 0; p.observe(u, 0);
    u.limbs.leftArm.attached = false; u.limbs.head.attached = false;
    u.rig.leftArm.removeFromParent(); u.rig.head.removeFromParent();
    u.rig.leftArm.rotation.set(0.9, -0.4, 0.6); u.rig.head.rotation.set(-0.8, 0.3, -0.2);
    const arm = u.rig.leftArm.quaternion.clone(), head = u.rig.head.quaternion.clone();
    try {
      p.apply(u, 1, 0.08);
      near(u.rig.leftArm.quaternion.angleTo(arm), 0, 1e-7);
      near(u.rig.head.quaternion.angleTo(head), 0, 1e-7);
    } finally { p.restore(); }
    near(u.rig.leftArm.quaternion.angleTo(arm), 0, 1e-7);
    near(u.rig.head.quaternion.angleTo(head), 0, 1e-7);
  });
  it("starts a new roll from the currently displayed post-clock settlement articulation", () => {
    const u = fixture(), p = new RollPresentation(); start(p, u); at(p, u, 0.86); visible(p, u);
    u.dodgeT = 0; p.observe(u, 0); p.observe(u, 0.035);
    const settled = visible(p, u);
    start(p, u, 1, 0); const next = visible(p, u);
    for (let i = 0; i < next.length; i++)
      for (let j = 3; j < 7; j++) near(next[i].values[j], settled[i].values[j]);
    assert.equal(u.dodgeT, duration); assert.equal(u.rollDx, 1);
  });
  it("eases recovery toward live facing along the short yaw arc", () => {
    const u = fixture(), p = new RollPresentation(); start(p, u); u.yaw = 1.8;
    const target = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), u.yaw);
    const errors: number[] = [];
    for (const phase of [0.74, 0.82, 0.90, 0.99]) {
      at(p, u, phase); p.apply(u, 1, 0.08);
      errors.push(u.rig.root.quaternion.angleTo(target)); p.restore();
    }
    for (let i = 1; i < errors.length; i++) assert.ok(errors[i] < errors[i - 1]);
    assert.ok(errors.at(-1)! < 0.01);
    const wrap = fixture(3.1), pw = new RollPresentation(); start(pw, wrap); wrap.yaw = -3.1;
    at(pw, wrap, 0.85); pw.apply(wrap, 1, 0.08);
    const halfway = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), sampleRoll(0.85).turn * Math.PI * 2);
    turn.multiply(halfway); near(wrap.rig.root.quaternion.angleTo(turn), 0, 1e-7); pw.restore();
  });
  it("supports mesh bounds, including large weapons, while restoring simulation transforms", () => {
    for (const scale of [0.7, 1, 1.8]) for (const phase of [0.12, 0.3, 0.5, 0.7, 0.9]) {
      const u = fixture(0.6, scale), p = new RollPresentation(); u.y = 0.18;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.4)); u.rig.torso.add(body);
      const weapon = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.8, 0.5));
      weapon.position.set(0.1, -0.7, 0.15); u.rig.rightFore.add(weapon); u.limbs.rightArm.arm = "hammer";
      start(p, u); at(p, u, phase);
      const before = snapshots(u), state = gameplay(u);
      p.apply(u, 1, 0.08);
      const low = Math.min(new THREE.Box3().setFromObject(body).min.y, new THREE.Box3().setFromObject(weapon).min.y);
      const expected = u.y + 0.037;
      near(low, expected, 1e-7);
      assert.ok(low >= u.y);
      assert.equal(gameplay(u), state);
      p.restore(); unchanged(before, u);
      p.apply(u, 1, 0.08, true);
      const playerLow = Math.min(new THREE.Box3().setFromObject(body).min.y, new THREE.Box3().setFromObject(weapon).min.y);
      near(playerLow, u.y + 0.004, 1e-7);
      assert.ok(playerLow >= u.y);
      p.restore(); unchanged(before, u); assert.equal(gameplay(u), state); assert.equal(gameplay(u), state);
      body.geometry.dispose(); weapon.geometry.dispose();
    }
  });
  it("ignores detached cached meshes and meshes hidden by an ancestor", () => {
    for (const hidden of [false, true]) {
      const a = fixture(), b = fixture(), pa = new RollPresentation(), pb = new RollPresentation();
      const bodyA = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.4));
      const bodyB = new THREE.Mesh(bodyA.geometry);
      a.rig.torso.add(bodyA); b.rig.torso.add(bodyB);
      const holder = new THREE.Group(), huge = new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30));
      holder.add(huge); a.rig.root.add(holder);
      start(pa, a); start(pb, b); // Cache the huge mesh before removing/hiding it.
      if (hidden) holder.visible = false; else holder.removeFromParent();
      at(pa, a, 0.4); at(pb, b, 0.4);
      pa.apply(a, 1, 0.08); pb.apply(b, 1, 0.08);
      near(a.rig.root.position.y, b.rig.root.position.y);
      pa.restore(); pb.restore(); bodyA.geometry.dispose(); huge.geometry.dispose();
    }
  });
  it("captures contact entry for settlement chains without lasting transform or gameplay writes", () => {
    const u = fixture(0.7, 1.3), p = new RollPresentation();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.4)); u.rig.torso.add(body);
    const arms = [u.rig.leftFore, u.rig.rightFore];
    const geometry = new THREE.BoxGeometry(0.3, 1.4, 0.3);
    for (const fore of arms) {
      const equipment = new THREE.Mesh(geometry); equipment.position.y = -0.55; fore.add(equipment);
    }
    start(p, u); at(p, u, 0.88); visible(p, u);
    u.dodgeT = 0; p.observe(u, 0); p.observe(u, 0.035);
    const settlement = visible(p, u), baseline = snapshots(u), state = gameplay(u);
    p.begin(u, 1, 0, duration);
    unchanged(baseline, u); assert.equal(gameplay(u), state);
    u.dodgeT = duration; u.rollDx = 1; u.rollDz = 0; p.observe(u, 0);
    const entry = visible(p, u);
    for (let i = 0; i < entry.length; i++)
      for (let j = 3; j < 7; j++) near(entry[i].values[j], settlement[i].values[j]);
    at(p, u, 0.001); const next = visible(p, u);
    for (let i = 0; i < next.length; i++) {
      const a = new THREE.Quaternion(...entry[i].values.slice(3, 7) as [number, number, number, number]);
      const b = new THREE.Quaternion(...next[i].values.slice(3, 7) as [number, number, number, number]);
      assert.ok(a.angleTo(b) < 0.08, "contact entry must not introduce a forearm flip");
    }
    unchanged(baseline, u);
    body.geometry.dispose(); geometry.dispose();
  });
  it("restores transient chain-entry orientations if contact capture throws", () => {
    const u = fixture(), p = new RollPresentation(); start(p, u); at(p, u, 0.7); visible(p, u);
    const baseline = snapshots(u), state = gameplay(u);
    const original = u.rig.root.updateWorldMatrix;
    let failOnce = true;
    u.rig.root.updateWorldMatrix = function (...args) {
      if (failOnce) { failOnce = false; throw Error("contact entry capture failed"); }
      return original.apply(this, args);
    };
    try {
      assert.throws(() => p.begin(u, 1, 0, duration), /contact entry capture failed/);
    } finally { u.rig.root.updateWorldMatrix = original; }
    unchanged(baseline, u); assert.equal(gameplay(u), state);
  });
  it("starts a later independent roll from the current pose, not an expired settlement", () => {
    const u = fixture(0.7), p = new RollPresentation();
    start(p, u); at(p, u, 0.88); visible(p, u);
    u.dodgeT = 0;
    for (let i = 0; i < 12; i++) p.observe(u, 1 / 60);
    u.yaw = -1.2; u.rig.root.rotation.y = u.yaw;
    u.rig.leftArm.rotation.x = 1.4; u.rig.rightFore.rotation.x = -0.8;
    const current = snapshots(u);
    start(p, u, -1, 0);
    const entry = visible(p, u);
    for (let i = 0; i < entry.length; i++)
      for (let j = 3; j < 7; j++) near(entry[i].values[j], current[i].values[j]);
    unchanged(current, u);
  });

  it("restores carried shield plates and yields their pose to attack exits", () => {
    const u = fixture(0.6), geometry = new THREE.BoxGeometry(.86,1.52,.18);
    const bodyGeometry=new THREE.BoxGeometry(.7,.9,.4);u.rig.torso.add(new THREE.Mesh(bodyGeometry));
    const plate = new THREE.Mesh(geometry); plate.userData.role = "shield"; plate.userData.part = "shield";
    plate.position.y = -.42; plate.rotation.set(.7,-1,.2); u.rig.leftFore.add(plate);
    const p = new RollPresentation(); start(p,u);
    for (const phase of [.001,.2,.45,.7,.85,.99]) {
      at(p,u,phase); const before=snapshots(u), state=gameplay(u);
      p.apply(u,1,.08);
      if (phase===.45) assert.ok(plate.quaternion.angleTo(new THREE.Quaternion(...before.find(x=>x.node===plate)!.values.slice(3,7) as [number,number,number,number]))>.1);
      p.restore(); unchanged(before,u); assert.equal(gameplay(u),state);
    }
    at(p,u,.7); const carried=visible(p,u);
    p.begin(u,1,0,duration); u.dodgeT=duration; p.observe(u,0);
    const chained=visible(p,u);
    const priorPlate=carried.find(x=>x.node===plate)!, nextPlate=chained.find(x=>x.node===plate)!;
    for(let j=3;j<7;j++) near(priorPlate.values[j],nextPlate.values[j]);
    u.left.kind="attack"; at(p,u,.9); const live=plate.quaternion.clone(), before=snapshots(u);
    p.apply(u,1,.08); near(plate.quaternion.angleTo(live),0,1e-7); p.restore(); unchanged(before,u);
    geometry.dispose();bodyGeometry.dispose();
  });

  it("seeds settlement height against the first live root after dodge bob clears", () => {
    const u=fixture(),p=new RollPresentation();start(p,u);at(p,u,.85);
    const last=visible(p,u)[0].values.slice(0,3);
    u.dodgeT=0;u.rig.root.position.y+=.27;u.rig.root.position.x+=.13;u.rig.root.position.z-=.09;p.observe(u,0);
    const baseline=snapshots(u),first=visible(p,u)[0].values;
    near(first[0],last[0]+.13);near(first[1],last[1]);near(first[2],last[2]-.09);
    unchanged(baseline,u);
    for(let i=0;i<12;i++)p.observe(u,1/60);
    near(visible(p,u)[0].values[1],baseline[0].values[1]);
  });

  it("refreshes same-bone equipment caches at a new roll without touching removed gear", () => {
    const u=fixture(),bodyGeometry=new THREE.BoxGeometry(.7,.9,.4),gearGeometry=new THREE.BoxGeometry(.86,1.52,.18);
    u.rig.torso.add(new THREE.Mesh(bodyGeometry));const p=new RollPresentation();
    start(p,u);at(p,u,.4);visible(p,u);u.dodgeT=0;
    const plate=new THREE.Mesh(gearGeometry);plate.userData.role="shield";plate.userData.part="shield";
    plate.rotation.set(.7,-1,.2);u.rig.leftFore.add(plate);
    const before=snapshots(u),live=plate.quaternion.clone();start(p,u);at(p,u,.4);
    p.apply(u,1,.08);assert.ok(plate.quaternion.angleTo(live)>.1);p.restore();unchanged(before,u);
    plate.removeFromParent();const removed=plate.quaternion.clone();u.dodgeT=0;start(p,u);at(p,u,.4);visible(p,u);
    near(plate.quaternion.angleTo(removed),0,1e-7);bodyGeometry.dispose();gearGeometry.dispose();
  });

  it("preserves a released shield shoulder mount at entry and restores its live state", () => {
    const u=fixture(),mount=new THREE.Group();mount.userData.role="shoulderL";
    u.rig.torso.add(mount);mount.add(u.rig.leftArm);mount.rotation.set(-.43,.05,.35);
    const p=new RollPresentation(),entry=mount.quaternion.clone();p.begin(u,0,1,duration);
    mount.rotation.set(0,0,0);u.dodgeT=duration;p.observe(u);const live=snapshots(u);
    p.apply(u,1,.08);near(mount.quaternion.angleTo(entry),0,1e-7);p.restore();unchanged(live,u);
    at(p,u,.9);u.left.kind="attack";p.apply(u,1,.08);near(mount.quaternion.angleTo(new THREE.Quaternion()),0,1e-7);p.restore();unchanged(live,u);
  });

});
