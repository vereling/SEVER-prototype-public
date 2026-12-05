import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { engineMethods, gameModule } from "./game-test-support.mjs";

test("119c doubles enemy hammer contacts while retaining caste bonuses and player hammer health", () => {
  const { HAMMER } = gameModule("tuning.ts");
  const { KINDS } = gameModule("kinds.ts");
  assert.equal(HAMMER.enemyMul, 1.5);
  assert.equal(HAMMER.enemyDamageMul, 2);
  assert.equal(HAMMER.enemyDumpMul, 2);
  assert.equal(HAMMER.playerHpMul, 2);
  assert.equal(KINDS.zeta.hp.leftArm * HAMMER.playerHpMul, 168);
  const src = readFileSync(new URL("../src/game/engine.ts", import.meta.url), "utf8");
  assert.ok(src.includes("this.enemyHammerMul(attacker, arm.hammer, isPlayer, heavy)"));
  assert.ok(src.includes("this.enemyHammerMul(attacker, hammer, isPlayer)"));
  assert.ok(src.includes('verb === "hammer" && u === this.player'));
  const Probe = engineMethods(["enemyHammerMul"], { HAMMER });
  const g = new Probe();
  for (const kind of ["zeta", "epsilon", "delta", "gamma", "beta", "alpha"]) {
    for (const dump of [false, true]) {
      const previous = kind === "delta" || kind === "alpha" ? (dump ? 3 : 1.5) : 1;
      assert.equal(g.enemyHammerMul({ kind }, true, false, dump), previous * 2, `${kind} enemy hammer`);
      assert.equal(g.enemyHammerMul({ kind }, true, true, dump), 1, `${kind} player hammer`);
      assert.equal(g.enemyHammerMul({ kind }, false, false, dump), 1, `${kind} other weapon`);
    }
  }
});
