import assert from "node:assert/strict";
import test from "node:test";
import { MENU_BUTTONS, PAD_ACCEPT, PAD_BACK, PAD_DOWN, menuCommand, menuIndex, sliderStep } from "../src/game/padMenu.ts";

test("PlayStation Cross / Circle are standard gamepad confirm/back, independent of gameplay binds", () => {
  const up = new Set();
  assert.deepEqual(MENU_BUTTONS, [0, 1, 12, 13, 14, 15]);
  assert.equal(menuCommand(new Set([PAD_ACCEPT]), up), "confirm");
  assert.equal(menuCommand(new Set([PAD_BACK]), up), "back");
  assert.equal(menuCommand(new Set([PAD_ACCEPT, PAD_BACK]), up), "back");
  assert.equal(menuCommand(new Set([PAD_DOWN]), up), null);
});

test("held face buttons never repeat; newly pressed Circle overrides held Cross", () => {
  const cross = new Set([PAD_ACCEPT]);
  const circle = new Set([PAD_BACK]);
  assert.equal(menuCommand(cross, cross), null);
  assert.equal(menuCommand(circle, circle), null);
  assert.equal(menuCommand(new Set([PAD_ACCEPT, PAD_BACK]), cross), "back");
  assert.equal(menuCommand(new Set(), cross), null);
  assert.equal(menuCommand(cross, new Set()), "confirm");
});

test("directional focus wraps and setting adjustments respect track bounds", () => {
  assert.equal(menuIndex(0, 4, -1), 3);
  assert.equal(menuIndex(3, 4, 1), 0);
  assert.equal(menuIndex(0, 0, 1), 0);
  assert.equal(sliderStep(0, 0, 100, 5, -1), 0);
  assert.equal(sliderStep(100, 0, 100, 5, 1), 100);
  assert.equal(sliderStep(50, 0, 100, 5, 1), 55);
});
