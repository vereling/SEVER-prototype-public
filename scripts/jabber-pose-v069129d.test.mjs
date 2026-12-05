import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const kinds = gameModule("kinds.ts"), unit = gameModule("unit.ts");
const rig = gameModule("rig.ts"), math = gameModule("auditMath.ts");
const boneNames = ["pelvis", "torso", "head", "leftArm", "leftFore", "rightArm", "rightFore",
  "leftLeg", "leftShin", "rightLeg", "rightShin"];
const Probe = engineMethods([
  "poseFlinch", "pairStop", "jabLock", "dropLockedAttacks", "windImmune",
  "shieldPlanted", "shieldLimb", "shieldArms", "shieldUp", "limbVerb",
], { ...kinds, ...unit, ...rig, ...math, ...gameModule("types.ts"),
  _fwd: new THREE.Vector3(), _right: new THREE.Vector3() });

function fixture({ y = 0, reducedMotion = false, kind = "zeta" } = {}) {
  const root = new THREE.Group();
  const bones = Object.fromEntries(boneNames.map(name => [name, new THREE.Group()]));
  root.add(...Object.values(bones));
  const u = {
    kind, id: 3, y, yaw: .3, hitStop: 0, stunLock: 0, stun: 0, flash: 0,
    spinX: 0, spinZ: 0, flopZ: 0, dodgeT: 0, slamT: 0, downT: 0, getupT: 0, flipDur: 0,
    limbs: unit.copyLimbs(kinds.KINDS[kind].hp, kind), rig: { root, ...bones },
    left: unit.idleArm(), right: unit.idleArm(), leftKick: unit.idleKick(), rightKick: unit.idleKick(),
  };
  // Geometry is irrelevant to this pose layer; use real Three rotations and
  // production hanging-pose math without constructing a renderer or a robot mesh.
  u.limbs.leftArm.arm = u.limbs.rightArm.arm = "punch";
  const g = Object.assign(new Probe(), { reducedMotion, clock: .25 });
  g.timer = { getElapsed: () => g.clock };
  const pose = () => boneNames.map(name => u.rig[name].rotation.toArray());
  return { g, u, pose };
}

test("outgoing contact hit-stop cannot overwrite a held jabber or wind with victim wobble", () => {
  for (const y of [0, 1.2]) for (const reducedMotion of [false, true]) {
    for (const attack of ["punch", "wind", "heavy", "kick"]) {
      const { g, u, pose } = fixture({ y, reducedMotion });
      if (attack === "kick") u.leftKick.kind = "kick";
      else Object.assign(u.left, { kind: attack, piston: attack === "punch" });
      // A contact stop can remain after a motion-setting toggle. It is not
      // evidence that this body received damage or a jabber stun lock.
      g.pairStop(u, null, .11);
      u.hitStop = .11;
      const before = pose();
      g.poseFlinch(u);
      assert.deepEqual(pose(), before, `${attack}, y=${y}, reduced=${reducedMotion}`);
      assert.equal(u.stunLock, 0);
    }
  }
});

test("received jabber lock still cancels the victim's piston and adds grounded or airborne feedback", () => {
  for (const y of [0, 1.2]) for (const reducedMotion of [false, true]) {
    const { g, u, pose } = fixture({ y, reducedMotion });
    Object.assign(u.left, { kind: "punch", piston: true, hold: 1, t: .2 });
    Object.assign(u, { stun: .22, flash: 1 }); // ordinary damage precedes jabLock
    g.jabLock(u, .4);
    assert.equal(u.stunLock, .4);
    assert.equal(u.hitStop, reducedMotion ? 0 : .4);
    assert.equal(u.left.kind, "idle");
    assert.equal(u.left.piston, false);
    assert.equal(u.left.hold, 0);
    const before = pose();
    g.poseFlinch(u);
    assert.notDeepEqual(pose(), before);
    assert.equal(u.rig.head.rotation.x, .5, "real received-hit feedback remains visible");
    assert.notEqual(u.rig.leftArm.rotation.z, 0);
    assert.notEqual(u.rig.leftLeg.rotation.x, 0);
    if (y > 0) assert.ok(u.rig.leftShin.rotation.x > 0, "airborne flinch curls the legs");
  }
});

test("reduced motion retains ordinary damage flinch without introducing the fast lock wobble", () => {
  const sample = (reducedMotion, clock, locked) => {
    const { g, u, pose } = fixture({ reducedMotion });
    Object.assign(u, { stun: .22, flash: 1 });
    if (locked) g.jabLock(u, .4);
    g.clock = clock;
    g.poseFlinch(u);
    return pose();
  };
  assert.notDeepEqual(sample(false, .1, true), sample(false, .2, true),
    "normal-motion true victims keep the animated lock wobble");
  assert.deepEqual(sample(true, .1, true), sample(true, .2, true));
  assert.deepEqual(sample(true, .1, true), sample(true, .1, false),
    "reduced-motion true victims retain exactly the existing ordinary-hit pose");
});

test("flinch still leaves roll, slam, downed/getup, flip and planted-shield poses alone", () => {
  for (const guard of ["dodgeT", "slamT", "downT", "getupT", "flipDur", "shield"]) {
    const { g, u, pose } = fixture();
    Object.assign(u, { stun: .22, flash: 1 });
    g.jabLock(u, .4);
    if (guard === "shield") {
      u.limbs.leftArm.arm = "shield";
      u.left.planted = true;
    } else u[guard] = .2;
    const before = pose();
    g.poseFlinch(u);
    assert.deepEqual(pose(), before, guard);
  }
});

test("the flinch correction does not change player or Delta wind immunity", () => {
  for (const kind of ["zeta", "delta"]) {
    const { g, u, pose } = fixture({ kind });
    u.left.kind = "wind";
    g.jabLock(u, .4);
    assert.equal(u.stunLock, 0);
    assert.equal(u.hitStop, 0);
    assert.equal(u.left.kind, "wind");
    const before = pose();
    g.poseFlinch(u);
    assert.deepEqual(pose(), before);
  }
});
