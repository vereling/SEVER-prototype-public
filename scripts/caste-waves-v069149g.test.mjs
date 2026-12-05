import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { gameModule } from "./game-test-support.mjs";

const { WAVES } = gameModule("tuning.ts");
const engine = fs.readFileSync("src/game/engine.ts", "utf8");

test("160d supersedes single-caste waves 11 through 15 with seeded mixed rosters of six", () => {
  const { planWave } = gameModule("wavePlan.ts");
  assert.equal(WAVES.length, 5);
  for (let wave = 11; wave <= 15; wave++) assert.equal(planWave(42, wave).length, 6);
  assert.ok(new Set(planWave(42, 11)).size > 1);
});

test("a headed delta hammer cools instead of cooking, and a firing buster buzzes", () => {
  assert.match(engine, /u\.kind === "delta" && arm\.hammer && u\.limbs\.head\.attached/);
  assert.match(engine, /headlessDeltaHammer \? null : this\.heatHoldCap\(u\)/);
  assert.match(engine, /fore\.rotateX\(Math\.sin\(buzz \* 0\.14\) \* 0\.032\)/);
});
