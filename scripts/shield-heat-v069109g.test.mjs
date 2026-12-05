import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gameModule } from "./game-test-support.mjs";

test("a raised door warms from damage and scars only after a real chunk is gone", () => {
  const { SHIELD } = gameModule("tuning.ts");
  const { shieldHeatGain, shieldShownHeat } = gameModule("combat.ts");
  assert.equal(SHIELD.hp, 150);
  assert.equal(shieldHeatGain(37), SHIELD.heatHit);
  assert.ok(shieldHeatGain(1) < 0.03);
  assert.equal(shieldShownHeat(0, SHIELD.hp, SHIELD.hp), 0);
  assert.equal(shieldShownHeat(0, SHIELD.hp * .9, SHIELD.hp), 0);
  const scar = shieldShownHeat(0, SHIELD.hp * .75, SHIELD.hp);
  assert.ok(scar > 0.1 && scar < 0.2, scar);
  const half = shieldShownHeat(0, SHIELD.hp * .5, SHIELD.hp);
  assert.ok(half > 0.4 && half < 0.45, half);
  assert.equal(shieldShownHeat(0.9, SHIELD.hp * .5, SHIELD.hp), 0.9);
});

test("spins share the door's damage cut, and a moving block still walks", () => {
  const src = readFileSync(new URL("../src/game/engine.ts", import.meta.url), "utf8");
  const at = src.indexOf("const shieldHit = this.shieldUp");
  const hit = src.slice(at, src.indexOf("if (isHero(t.kind) && !chip)", at));
  assert.match(hit, /if \(shieldHit\) amount \*= GUARD\.meleeScale/);
  assert.equal(hit.includes("shieldHit && !chip"), false);
  assert.ok(src.includes('(!u.brace || (u.kind === "zeta" && Math.hypot(u.vx, u.vz) > 0.45))'));
  assert.ok(src.includes("if (isHero(u.kind) && Math.hypot(u.vx, u.vz) > 0.45) return;"));
  assert.ok(src.includes("paintShieldDoor"));
});
