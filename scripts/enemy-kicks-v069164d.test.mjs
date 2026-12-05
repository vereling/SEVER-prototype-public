import test from "node:test";
import assert from "node:assert/strict";
import { engineMethods } from "./game-test-support.mjs";

function rig(la, ra, ll, rl) {
  return {
    kind: "epsilon", stun: 0, dodgeT: 0, aiLock: 0,
    left: { kind: "idle" }, right: { kind: "idle" },
    leftKick: { kind: "idle" }, rightKick: { kind: "idle" },
    limbs: {
      leftArm: { attached: la }, rightArm: { attached: ra },
      leftLeg: { attached: ll, heat: 0 }, rightLeg: { attached: rl, heat: 0 },
    },
  };
}
function setup(random = 0) {
  const Probe = engineMethods(["tryEnemyKick", "driveKick", "tickKick", "anyArm"], {
    CHIP: { kickHeat: 0.025 },
    Math: Object.assign(Object.create(Math), { random: () => random }),
  });
  const g = new Probe();
  const contacts = [];
  g.sndU = () => ({ swing() {} });
  g.riseHeat = (u, id, next) => { u.limbs[id].heat = next; };
  g.resolveKickHit = (_u, side) => contacts.push(side);
  return { g, contacts };
}
test("a single sever kicks only with the matching attached leg, if the arm attack yields", () => {
  const { g } = setup(0.2);
  for (const side of ["left", "right"]) {
    const u = rig(side !== "left", side !== "right", true, true);
    assert.equal(g.tryEnemyKick(u, true), true);
    assert.equal(u[side + "Kick"].kind, "kick");
    assert.equal(u.limbs[side + "Leg"].heat, 0.025);
    assert.equal(u[side === "left" ? "rightKick" : "leftKick"].kind, "idle");
  }
  assert.equal(setup(0.8).g.tryEnemyKick(rig(false, true, true, true), true), false);
  assert.equal(g.tryEnemyKick(rig(false, true, false, true), false), false);
  assert.equal(g.tryEnemyKick(rig(true, false, true, false), false), false);
  assert.equal(g.tryEnemyKick(rig(true, true, true, true), false), false);
});
test("with both arms gone either remaining leg works and matches player kick timings", () => {
  const { g, contacts } = setup(0.99);
  for (const side of ["left", "right"]) {
    const u = rig(false, false, side === "left", side === "right");
    const kick = u[side + "Kick"];
    assert.equal(g.tryEnemyKick(u, false), true);
    assert.equal(g.tryEnemyKick(u, false), false, "do not chain while committed");
    g.tickKick(u, kick, side, 0.10);
    assert.notEqual(contacts.at(-1), side);
    g.tickKick(u, kick, side, 0.02);
    assert.equal(contacts.at(-1), side);
    g.tickKick(u, kick, side, 0.23);
    assert.equal(kick.kind, "idle");
    assert.equal(g.tryEnemyKick(u, false), false, "leave a punish window after recovery");
    u.aiLock = 0;
    assert.equal(g.tryEnemyKick(u, false), true);
  }
  assert.deepEqual(contacts, ["left", "right"]);
  assert.equal(g.tryEnemyKick(rig(false, false, false, false), false), false);
  const stunned = rig(false, false, true, true);
  stunned.stun = 0.2;
  assert.equal(g.tryEnemyKick(stunned, false), false);
});
