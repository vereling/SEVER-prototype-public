import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
import vm from "node:vm";

const engine = readFileSync("src/game/engine.ts", "utf8");
function methods(names, env) {
  const bodies = names.map((name) => {
    const start = engine.indexOf(`  private ${name}(`);
    assert.notEqual(start, -1, name);
    return engine.slice(start, engine.indexOf("\n  private", start + 10));
  });
  const js = stripTypeScriptTypes(`(new class { ${bodies.join("\n")} })`);
  return vm.runInNewContext(js, env);
}

function fixture() {
  const ai = methods([
    "isEpsilonJabber", "epsilonJabReady", "epsilonJabGap",
    "controlEpsilonHeaded", "controlEpsilonJabberStrike",
  ], {
    approach2: () => ({ vx: 0, vz: 0 }),
    wrapPi: (x) => Math.atan2(Math.sin(x), Math.cos(x)),
    THREE: { MathUtils: { clamp: (x, lo, hi) => Math.max(lo, Math.min(hi, x)) } },
  });
  const e = {
    kind: "epsilon", y: 0, yaw: 0, x: 0, z: 0, aiLock: 0, hitStop: 0, stunLock: 0,
    limbs: { leftArm: { attached: true }, rightArm: { attached: true } },
    left: { kind: "idle", cool: 0 }, right: { kind: "idle", cool: 0 }, epsilonJabRest: 0,
  };
  const player = { y: 0, dodgeT: 0, rig: { radius: .6 } };
  const events = [];
  Object.assign(ai, {
    screen: "playing", isHeadless: (u) => !!u.headless, limbVerb: () => "punch",
    aiCanCommit: () => true, heatSafeArm: () => true, legs: () => 2, punchDur: () => .3,
    startPunch(u, arm, chained) {
      Object.assign(arm, { kind: "punch", t: 0, hitDone: false, landed: false, charge: chained ? .2 : 0 });
      events.push(chained ? "follow" : "lead");
    },
    driveHeaded() { events.push("close"); },
    moveClipped(u, dt) { u.x += u.vx * dt; u.z += u.vz * dt; },
    tickGravity() {}, syncRoot() {},
  });
  return { ai, e, player, events };
}

test("headed Epsilon closes into a real reach envelope; a whiff leaves a planted recovery", () => {
  const { ai, e, player, events } = fixture();
  ai.controlEpsilonHeaded(e, player, 1 / 60, 0, 1, 2.55, 1.14, 3);
  assert.deepEqual(events, ["close"]);
  e.epsilonJabRest = .2;
  ai.controlEpsilonHeaded(e, player, 1 / 60, 0, 1, 1.2, 1.14, 3);
  assert.deepEqual(events, ["close"]);
  e.epsilonJabRest = 0;
  ai.controlEpsilonHeaded(e, player, 1 / 60, 0, 1, 1.2, 1.14, 3);
  assert.deepEqual(events, ["close", "lead"]);
  assert.ok(e.z > 0 && e.z < .06);
  assert.match(engine, /if \(!arm\.landed\) u\.epsilonJabRest = 0\.62/);
});

test("follow-up is conditional on a hit and current lane; pressure does not snap heading", () => {
  const { ai, e, player, events } = fixture();
  Object.assign(e.left, { kind: "punch", t: .22, charge: 0, hitDone: true, landed: false });
  ai.controlEpsilonJabberStrike(e, player, 1 / 60, 0, 1, 1.2);
  assert.deepEqual(events, []);
  e.left.landed = true;
  ai.controlEpsilonJabberStrike(e, player, 1 / 60, 0, 1, 2.2);
  ai.controlEpsilonJabberStrike(e, player, 1 / 60, 1, 0, 1.2);
  assert.deepEqual(events, []);
  assert.equal(e.yaw, 0);
  ai.controlEpsilonJabberStrike(e, player, 1 / 60, 0, 1, 1.2);
  assert.deepEqual(events, ["follow"]);
  assert.equal(e.right.charge, .2);
});

test("special Jabber path excludes title, headless Epsilons and other castes", () => {
  const { ai, e } = fixture();
  assert.equal(ai.isEpsilonJabber(e, e.left), true);
  ai.screen = "title";
  assert.equal(ai.isEpsilonJabber(e, e.left), false);
  ai.screen = "playing";
  e.headless = true;
  assert.equal(ai.isEpsilonJabber(e, e.left), false);
  e.headless = false;
  e.kind = "beta";
  assert.equal(ai.isEpsilonJabber(e, e.left), false);
});
