import test from "node:test";
import assert from "node:assert/strict";
import { engineMethods, gameModule } from "./game-test-support.mjs";

test("close hits keep a little air, far hits stay clear in the electronic space", () => {
  const { roomMix } = gameModule("audio.ts");
  const near = roomMix(1);
  const mid = roomMix(8);
  const far = roomMix(20);
  assert.ok(near.send > 0.05 && near.send < 0.22, near.send);
  assert.ok(near.dry > 0.9);
  assert.ok(near.lowpass > 10000);
  assert.ok(mid.send > near.send);
  assert.ok(far.send > mid.send);
  assert.ok(far.send > near.send * 4, far.send);
  assert.ok(far.dry > 0.45 && far.dry < 0.75, far.dry);
  assert.equal(far.lowpass, 10500, "134d preserves brightness at distance");
});

test("a dropped part steps away from a part already on the ground", () => {
  const Probe = engineMethods(["separatePickup"], {});
  const g = new Probe();
  g.bounceXZ = (pos) => pos;
  g.pickups = [{
    carrier: undefined,
    root: { parent: {}, position: { x: 0, z: 0 } },
  }];
  const pos = { x: 0, z: 0 };
  g.separatePickup(pos);
  assert.ok(Math.hypot(pos.x, pos.z) >= 0.85, `stayed stacked at ${pos.x},${pos.z}`);
  const alone = { x: 4, z: 4 };
  g.separatePickup(alone);
  assert.ok(Math.hypot(alone.x - 4, alone.z - 4) < 0.01);
});
