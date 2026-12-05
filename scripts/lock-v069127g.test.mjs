import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gameModule } from "./game-test-support.mjs";

const engine = readFileSync(new URL("../src/game/engine.ts", import.meta.url), "utf8");
const tuning = gameModule("tuning.ts");
const kinds = gameModule("kinds.ts");

test("heads are doubled and the shield is 150", () => {
  assert.equal(kinds.KINDS.zeta.hp.head, 520);
  assert.equal(kinds.KINDS.epsilon.hp.head, 300);
  assert.equal(kinds.KINDS.delta.hp.head, 380);
  assert.equal(kinds.KINDS.gamma.hp.head, 300);
  assert.equal(kinds.KINDS.beta.hp.head, 380);
  assert.equal(kinds.KINDS.alpha.hp.head, 300);
  assert.equal(tuning.SHIELD.hp, 150);
  assert.equal(tuning.PISTON.stop, 0.4);
  assert.equal(tuning.MOVE.tackleDmg, 52);
});

test("jabber lock is victim-only, a roll breaks it, and winding is immune", () => {
  assert.equal(engine.includes("if ((u.stunLock || 0) > 0) return;"), true);
  assert.equal(engine.includes("if (victim) this.jabLock(victim, PISTON.stop)"), true);
  assert.equal(engine.includes("this.player.stunLock = 0;"), true);
  assert.equal(engine.includes("return winding && (isHero(u.kind) || u.kind === \"delta\");"), true);
  assert.equal(engine.includes("arm.hold = 1.44"), true);
  assert.equal(engine.includes("this.tryJabberLock(e, dist)"), true);
  assert.equal(engine.includes("this.limbVerb(t, id) === \"punch\") return id;"), true);
  assert.equal(engine.includes("this.meleeHitCue?.(\"punch\", false, { x: e.x, y: this.chestY(e), z: e.z })"), true);
});
