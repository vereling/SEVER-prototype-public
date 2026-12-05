import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_HOLD, emptyLookbook, isLookbook, preferLookbook } from "./lookbook.ts";

describe("lookbook", () => {
  it("accepts a version-1 beta book", () => {
    const book = emptyLookbook();
    assert.equal(isLookbook(book), true);
    assert.equal(book.kind, "beta");
    assert.deepEqual(book.hold.shield.arm, DEFAULT_HOLD.shield.arm);
    assert.ok(Math.abs(DEFAULT_HOLD.shield.arm.rz + 0.1) < 1e-9);
    assert.ok(Math.abs(DEFAULT_HOLD.shield.fore.rx + (79 * Math.PI) / 180) < 1e-9);
    assert.ok(Math.abs(DEFAULT_HOLD.sword.arm.rx + Math.PI / 180) < 1e-9);
    assert.ok(Math.abs(DEFAULT_HOLD.sword.fore.rx + Math.PI / 2) < 1e-9);
  });

  it("prefers the newer Zeta book", () => {
    const older = emptyLookbook("zeta");
    older.updatedAt = "2026-09-13T00:00:00.000Z";
    const newer = emptyLookbook("zeta");
    newer.updatedAt = "2026-09-24T00:30:00.000Z";
    newer.parts.waist = { x: 0, y: -0.23, z: 0, sx: 1, sy: 1, sz: 1, rx: 0, ry: 0, rz: 0 };
    assert.equal(preferLookbook(older, newer), newer);
    assert.equal(preferLookbook(newer, older), newer);
    assert.equal(preferLookbook(null, newer), newer);
    assert.equal(preferLookbook(older, null), older);
  });

  it("rejects missing hold", () => {
    assert.equal(isLookbook(null), false);
    assert.equal(isLookbook({ version: 1, kind: "beta", parts: {} }), false);
    assert.equal(isLookbook({ version: 2, kind: "gamma", parts: {}, hold: DEFAULT_HOLD }), true);
  });
});
