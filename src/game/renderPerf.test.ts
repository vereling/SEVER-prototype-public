import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as THREE from "three";
import { buildArena } from "./arena.ts";
import { RenderScaleGovernor, renderPixelRatio, TARGET_FRAME_SECONDS, PRESSURE_FRAME_SECONDS, RECOVERY_FRAME_SECONDS } from "./renderPerf.ts";

describe("browser render governor", () => {
  it("caps high-DPI work and keeps the emergency floor bounded", () => {
    assert.equal(renderPixelRatio(2, 1), 1.5);
    assert.ok(Math.abs(renderPixelRatio(2, 0.8) - 1.2) < 1e-9);
    assert.equal(renderPixelRatio(1, 0.8), 0.8);
    assert.equal(renderPixelRatio(Number.NaN, 1), 1);
  });

  it("batches the repeated arena shell into a small static draw set", () => {
    const arena = buildArena(new THREE.Scene());
    let drawables = 0;
    let batches = 0;
    let instances = 0;
    arena.group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      drawables += 1;
      const batch = object as THREE.InstancedMesh;
      if (!batch.isInstancedMesh) return;
      batches += 1;
      instances += batch.count;
    });
    assert.ok(drawables <= 60);
    assert.ok(batches >= 12);
    assert.ok(instances >= 150);
  });
});

function feed(g: RenderScaleGovernor, dt: number, seconds: number, active = true) {
  for (let i = 0; i < Math.ceil(seconds / dt); i++) g.sample(dt, active);
}
function window(g: RenderScaleGovernor, dt: number) {
  for (let i = 0; i < Math.ceil((0.5 - 1e-9) / dt); i++) g.sample(dt, true);
}

it("requires two sustained target-relative pressure windows, including 55/57fps", () => {
  for (const dt of [3 / 165, .0175, 1 / 57, .02, .03, .1]) {
    const g = new RenderScaleGovernor();
    window(g, dt); assert.equal(g.scale, 1);
    window(g, dt); assert.equal(g.scale, .9);
    feed(g, dt, 4); assert.equal(g.scale, .8);
  }
});
it("never promotes sub60fps or merely vsync-limited60fps as recovery", () => {
  for (const dt of [.0175, 3 / 165, TARGET_FRAME_SECONDS]) {
    const g = new RenderScaleGovernor(); feed(g, .03, 3);
    feed(g, dt, 12); assert.equal(g.scale, .8);
  }
});
it("recovers only after ten consecutive headroom windows, independent of high refresh", () => {
  for (const dt of [RECOVERY_FRAME_SECONDS, 1 / 90, 1 / 120, 1 / 144, 1 / 165]) {
    const g = new RenderScaleGovernor(); window(g, .03); window(g, .03);
    for (let i = 0; i < 9; i++) window(g, dt);
    assert.equal(g.scale, .9); window(g, dt); assert.equal(g.scale, 1);
  }
});
it("keeps stable60Hz with balanced jitter and high-refresh cadence at full scale", () => {
  for (const pattern of [[TARGET_FRAME_SECONDS], [.0156, .0178], [1 / 120], [1 / 144], [1 / 165], [1 / 165, 2 / 165], [2 / 165, 3 / 165, 3 / 165, 3 / 165]]) {
    const g = new RenderScaleGovernor();
    for (let i = 0; i < 3000; i++) g.sample(pattern[i % pattern.length], true);
    assert.equal(g.scale, 1);
  }
});
it("ignores isolated misses/stalls without discarding repeated active stalls", () => {
  const g = new RenderScaleGovernor();
  for (let j = 0; j < 20; j++) { g.sample(.1, true); feed(g, TARGET_FRAME_SECONDS, 2); }
  assert.equal(g.scale, 1);
  window(g, .1); window(g, .1); assert.equal(g.scale, .9);
});
it("inactive or invalid samples clear partial windows and pressure/recovery streaks", () => {
  for (const [dt, active] of [[.1, false], [NaN, true], [Infinity, true], [0, true], [-1, true]] as const) {
    const g = new RenderScaleGovernor(); window(g, .03); g.sample(dt, active);
    window(g, .03); assert.equal(g.scale, 1); window(g, .03); assert.equal(g.scale, .9);
    for (let i = 0; i < 9; i++) window(g, .01);
    g.sample(dt, active); window(g, .01); assert.equal(g.scale, .9);
  }
});
it("has explicit pressure and recovery deadbands without boundary drift", () => {
  const g = new RenderScaleGovernor(); feed(g, PRESSURE_FRAME_SECONDS, 10); assert.equal(g.scale, 1);
  feed(g, PRESSURE_FRAME_SECONDS + .00001, 2.1); assert.equal(g.scale, .8);
  feed(g, RECOVERY_FRAME_SECONDS + .00001, 10); assert.equal(g.scale, .8);
});
it("reference retains old thresholds, 18/300 counts and80ms exclusion exactly", () => {
  const g = new RenderScaleGovernor(true);
  feed(g, .02, 5); feed(g, .1, 5); assert.equal(g.scale, 1);
  for (let i = 0; i < 17; i++) g.sample(.03, true);
  assert.equal(g.scale, 1); g.sample(.03, true); assert.equal(g.scale, .9);
  for (let i = 0; i < 299; i++) g.sample(.0175, true);
  assert.equal(g.scale, .9); g.sample(.0175, true); assert.equal(g.scale, 1);
});
