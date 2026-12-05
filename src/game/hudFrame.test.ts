import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { chamferPath } from "./hudFrame.ts";

describe("hud chamfer", () => {
  it("cuts equal px so the slant is 45 degrees", () => {
    const d = chamferPath(200, 80, 12, "tlbr");
    assert.match(d, /^M12,0 /);
    assert.match(d, / V68 L188,80 /);
    assert.match(d, / V12 Z$/);
  });
  it("cuts the opposite corners at 45 degrees for rows", () => {
    const d = chamferPath(160, 48, 10, "trbl");
    assert.match(d, / H150 L160,10 /);
    assert.match(d, / H10 L0,38 Z$/);
  });
  it("cuts all four corners at 45 degrees", () => {
    const d = chamferPath(100, 100, 20, "all");
    assert.equal(d, "M20,0 H80 L100,20 V80 L80,100 H20 L0,80 V20 Z");
  });
});
