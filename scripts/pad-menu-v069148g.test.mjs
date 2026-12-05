import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { gameModule } from "./game-test-support.mjs";

const { menuIndex, sliderStep } = gameModule("padMenu.ts");
const input = fs.readFileSync("src/game/input.ts", "utf8");
const engine = fs.readFileSync("src/game/engine.ts", "utf8");

test("right stick look is twice the old 22 and 16", () => {
  assert.match(input, /STICK_LOOK_X = 44/);
  assert.match(input, /STICK_LOOK_Y = 32/);
  assert.match(input, /look\.x \* STICK_LOOK_X \* frames/);
  assert.match(input, /look\.y \* STICK_LOOK_Y \* frames/);
});

test("a menu confirm cannot queue a roll while the game is stopped", () => {
  assert.match(engine, /this\.screen === "playing" && \(input\.dodgeEdge \|\| input\.jumpEdge\)/);
});

test("d-pad index wraps and a slider steps inside its range", () => {
  assert.equal(menuIndex(0, 6, -1), 5);
  assert.equal(menuIndex(5, 6, 1), 0);
  assert.equal(sliderStep(50, 0, 100, 1, 1), 51);
  assert.equal(sliderStep(0, 0, 100, 1, -1), 0);
  assert.equal(sliderStep(100, 0, 100, 1, 1), 100);
  assert.equal(sliderStep(1, 0.25, 3, 0.05, 1), 1.05);
});
