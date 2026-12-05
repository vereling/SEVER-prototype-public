import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const dt = 1 / 120;
const kast = ["epsilon", "delta", "gamma", "beta", "alpha"];
function unit(kind, head = true, side = "right") {
  const limb = attached => ({ attached, heat: 0 });
  return {
    kind, alive: true, x: 0, z: 0, y: 0, yaw: 0, vx: 0, vz: 0,
    stun: 0, knockT: 0, downT: 0, getupT: 0, dodgeT: 0, shoveT: 0,
    iframes: 0, aiLock: 0, aiTimer: 0, backrollT: 0, headlessT: head ? 0 : 1,
    left: { kind: "idle" }, right: { kind: "idle" },
    leftKick: { kind: "idle" }, rightKick: { kind: "idle" },
    limbs: {
      head: limb(head), torso: limb(true), leftArm: limb(false), rightArm: limb(false),
      leftLeg: limb(side === "left"), rightLeg: limb(side === "right"),
    },
  };
}
function game(target = { alive: true, x: 0, z: 1.15 }) {
  const { approach2 } = gameModule("motor.ts");
  const methods = ["controlAi", "controlArmlessKick", "tryEnemyKick", "driveKick", "tickKick", "anyArm", "isHeadless", "beginAttack"];
  const Probe = engineMethods(methods, { THREE, approach2, wrapPi:a=>Math.atan2(Math.sin(a),Math.cos(a)), CHIP: { kickHeat: 0.025 } });
  const g = new Probe();
  const events = [];
  Object.assign(g, {
    screen: "playing", aiFocus: () => target,
    tickAlphaPartLoss() {}, tickKnockdown() {}, tickGravity() {}, syncRoot() {}, moveClipped() {},
    titleZeta: () => false, windArmor: () => false, hammerCruise: () => false,
    steerYaw() {}, tryJabberLock() {}, dropExtraShield() {},
    controlHeadless() { events.push("blind strategy"); },
    controlBeta() { events.push("beta strategy"); },
    usesAlphaBrain: e => e.kind === "alpha",
    controlAlphaScav() { events.push("alpha strategy"); return true; },
    controlAlphaHold() { events.push("normal strategy"); return true; },
    deltaHasHammer: e => e.kind === "delta" && e.limbs.leftArm.attached,
    startDeltaWind() { events.push("blind hammer"); },
    pickEnemyArm: () => null,
    sndU: () => ({ swing() {} }),
    riseHeat: (u, id, heat) => { u.limbs[id].heat = heat; },
    resolveKickHit: (_u, side) => events.push(side),
  });
  return { g, events, target };
}
test("grounded armless bodies in all five castes use actual shared kick and contact timing", () => {
  for (const kind of kast) for (const head of [true, false]) for (const side of ["left", "right"]) {
    const { g, events } = game();
    const e = unit(kind, head, side);
    g.controlAi(e, dt);
    const k = e[side + "Kick"];
    assert.equal(k.kind, "kick", `${kind}/${head ? "headed" : "headless"}/${side}`);
    assert.equal(e.limbs[side + "Leg"].heat, 0.025);
    assert.deepEqual(events, []);
    g.tickKick(e, k, side, 0.1);
    assert.deepEqual(events, []);
    g.tickKick(e, k, side, 0.02);
    assert.deepEqual(events, [side]);
    g.tickKick(e, k, side, 0.23);
    assert.equal(k.kind, "idle");
    g.controlAi(e, dt);
    assert.equal(k.kind, "idle", "normal AI must respect the post-strike cooldown");
  }
});
test("headless proximity is opportunistic, never changes yaw, and normal blind routines still run", () => {
  const { g, events, target } = game();
  const e = unit("epsilon", false);
  for (const [x, z] of [[0, -1], [1, 0], [0, 3]]) {
    target.x = x; target.z = z;
    g.controlAi(e, dt);
    assert.equal(e.yaw, 0);
    assert.equal(e.rightKick.kind, "idle");
  }
  assert.deepEqual(events, Array(3).fill("blind strategy"));
  target.x = 0; target.z = 1;
  g.controlAi(e, dt);
  assert.equal(e.rightKick.kind, "kick");
  assert.equal(e.yaw, 0);
});
test("armless commitment requires a grounded combat-ready torso with a leg", () => {
  const { g } = game();
  for (const block of [
    e => { e.limbs.rightLeg.attached = false; }, e => { e.limbs.torso.attached = false; },
    e => { e.y = 0.1; }, e => { e.stun = 0.1; }, e => { e.dodgeT = 0.1; },
    e => { e.downT = 0.1; }, e => { e.getupT = 0.1; }, e => { e.knockT = 0.1; },
    e => { e.shoveT = 0.1; }, e => { e.aiLock = 0.1; },
  ]) {
    const e = unit("gamma", false);
    block(e);
    g.controlAi(e, dt);
    assert.equal(e.rightKick.kind, "idle");
  }
  const e = unit("alpha", false);
  g.beginAttack(e);
  assert.equal(e.rightKick.kind, "idle", "generic arm attack does not bypass the armless gates");
});
test("remaining weapons retain their current caste path", () => {
  const { g, events } = game();
  const shielded = unit("beta");
  shielded.limbs.leftArm.attached = true;
  g.controlAi(shielded, dt);
  const hammer = unit("delta", false);
  hammer.limbs.leftArm.attached = true;
  g.controlAi(hammer, dt);
  g.beginAttack(hammer);
  assert.equal(shielded.rightKick.kind, "idle");
  assert.equal(hammer.rightKick.kind, "idle");
  assert.deepEqual(events, ["beta strategy", "blind strategy", "blind hammer"]);
});

test("repair ownership precedes a new kick for a headless Alpha in the actual AI dispatcher",()=>{
  const {g,events}=game();
  const e=unit("alpha",false);
  e.alphaScavenge={missing:3,reaction:0,target:null};
  g.controlAlphaScav=(_e,_dt,_nx,_nz,_dist,repairOnly)=>{
    assert.equal(repairOnly,true);events.push("repair");return true;
  };
  g.controlAi(e,dt);
  assert.deepEqual(events,["repair"]);
  assert.equal(e.rightKick.kind,"idle");
});
