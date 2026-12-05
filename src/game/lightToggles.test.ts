import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { defaultLightFlags, LIGHT_SWITCHES } from "./lightToggles.ts";

describe("light switches", () => {
  it("defaults match the live pit, buster on the bank", () => {
    const flags = defaultLightFlags();
    assert.equal(LIGHT_SWITCHES.length, 16);
    assert.equal(flags.buster, true);
    assert.equal(flags.furnace, true);
    assert.equal(flags.skate, true);
    assert.equal(flags.edge, true);
  });

  it("keeps a fixed skate lamp pool instead of mounting on first strafe", () => {
    const skate = readFileSync(new URL("./skate.ts", import.meta.url), "utf8");
    assert.equal(skate.includes("LIGHT_BANK_CAP = 64"), true);
    assert.equal(skate.includes("fillLightBank"), true);
    assert.equal(skate.includes("this.light.removeFromParent"), false);
    assert.equal(skate.includes("this.group.add(this.light)"), false);
  });
});
