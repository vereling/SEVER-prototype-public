import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { beginRag, ragHips, ragSettled, stepRag } from "./ragdoll.ts";

describe("dive ragdoll", () => {
  it("keeps pelvis and torso near each other", () => {
    const rag = beginRag({ x: 0, y: 1, z: 0, vx: 8, vy: 6, vz: 0, yaw: 0 });
    for (let i = 0; i < 20; i++) stepRag(rag, 1 / 60);
    const a = rag.world.bodies[rag.pelvis].p;
    const b = rag.world.bodies[rag.torso].p;
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    assert.ok(d > 0.15 && d < 0.9);
  });
  it("falls to the floor and can settle", () => {
    const rag = beginRag({ x: 0, y: 1.2, z: 0, vx: 2, vy: 1, vz: 0, yaw: 0 });
    for (let i = 0; i < 120; i++) stepRag(rag, 1 / 60);
    const h = ragHips(rag);
    assert.ok(h.y < 1.2);
    assert.ok(rag.grounded > 0 || ragSettled(rag) || h.y < 0.6);
  });
});
