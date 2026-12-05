import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { makeBody, makeWorld, stepWorld, vec } from "./phys.ts";

describe("rigid world", () => {
  it("a sphere falls onto the floor and stays up", () => {
    const w = makeWorld(20);
    w.bodies.push(makeBody({ p: vec(0, 2, 0), mass: 2, shape: { kind: "sphere", r: 0.2 } }));
    for (let i = 0; i < 90; i++) stepWorld(w, 1 / 60);
    assert.ok(w.bodies[0].p.y > 0.12);
    assert.ok(w.bodies[0].p.y < 0.5);
  });
  it("a joint keeps two bodies from separating", () => {
    const w = makeWorld(20);
    w.bodies.push(makeBody({ p: vec(0, 1, 0), mass: 4, shape: { kind: "sphere", r: 0.15 } }));
    w.bodies.push(makeBody({ p: vec(0, 1.4, 0), mass: 2, shape: { kind: "sphere", r: 0.12 } }));
    w.joints.push({ a: 0, b: 1, aL: vec(0, 0.2, 0), bL: vec(0, -0.2, 0), cone: 0.4 });
    for (let i = 0; i < 40; i++) stepWorld(w, 1 / 60);
    const d = Math.hypot(
      w.bodies[0].p.x - w.bodies[1].p.x,
      w.bodies[0].p.y - w.bodies[1].p.y,
      w.bodies[0].p.z - w.bodies[1].p.z,
    );
    assert.ok(d < 0.7);
  });
});
