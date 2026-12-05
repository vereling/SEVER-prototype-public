import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gameModule } from "./game-test-support.mjs";

test("a roll hits the near leg and a tackle hits the chest", () => {
  const { pickRollLimb, pickTackleLimb } = gameModule("combat.ts");
  const { MOVE } = gameModule("tuning.ts");
  assert.equal(MOVE.rollDmg, 16);
  assert.equal(MOVE.tackleDmg, 52);
  assert.equal(pickRollLimb({ leftLeg: true, rightLeg: true, torso: true }, -1), "leftLeg");
  assert.equal(pickRollLimb({ leftLeg: true, rightLeg: true, torso: true }, 1), "rightLeg");
  assert.equal(pickRollLimb({ leftLeg: false, rightLeg: false, torso: true }, 1), "torso");
  assert.equal(pickRollLimb({ leftLeg: false, rightLeg: false, torso: false }, 0), null);
  assert.equal(pickTackleLimb({ torso: true, head: true, leftLeg: true, rightLeg: true }), "torso");
  assert.equal(pickTackleLimb({ torso: false, head: true, leftLeg: true, rightLeg: false }), "head");
  assert.equal(pickTackleLimb({ torso: false, head: false, leftLeg: false, rightLeg: true }), "rightLeg");
  const engine = readFileSync(new URL("../src/game/engine.ts", import.meta.url), "utf8");
  const audio = readFileSync(new URL("../src/game/spatialAudio.ts", import.meta.url), "utf8");
  assert.equal(engine.includes("if (p.dodgeT > 0) this.checkRollHits(p)"), true);
  assert.equal(engine.includes("MOVE.tackleDmg"), true);
  assert.equal(engine.includes("const dump = 30 + 72"), false);
  assert.equal(engine.includes("(this.player.stunLock || 0) <= 0 && (this.player.left.piston || this.player.right.piston)) this.tryPlayerAttack()"), true);
  assert.equal(audio.includes("rolloffFactor = 0.25"), true);
});
