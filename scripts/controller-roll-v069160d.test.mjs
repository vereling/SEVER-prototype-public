import assert from "node:assert/strict";
import { test } from "node:test";
import { engineMethods, gameModule, gameSource } from "./game-test-support.mjs";

const { FIXED, LOOK, MOVE } = gameModule("tuning.ts");
const { SNAP_SEC, approach2 } = gameModule("motor.ts");
const { mouseViewPitch } = gameModule("cameraLook.ts");

test("right-stick rate gets asymmetric multipliers while mouse deltas retain original sensitivity", () => {
  const source = gameSource("engine.ts");
  const yaw = source.match(/this\.camYaw -= ([^;]+);/g).find(s => s.includes("sample.rateX"));
  const pitch = source.match(/this\.camPitch = mouseViewPitch\([^;]+;/g).find(s => s.includes("sample.rateY"));
  assert.ok(yaw && pitch);
  const route = new Function("LOOK", "mouseViewPitch", "THREE", "sample", "const mouseX = THREE.MathUtils.clamp(sample.lookX - sample.rateX, -72, 72);" + yaw + pitch);
  const math = {MathUtils:{clamp:(x,lo,hi)=>Math.max(lo,Math.min(hi,x))}};
  const state = { camYaw: 0, camPitch: 0, lookScale: 1.6, stickScale: 1.3 };
  route.call(state, LOOK, mouseViewPitch, math, {lookX: 200, lookY: -200, rateX: 0, rateY: 0});
  assert.equal(state.camYaw, -72 * 1.6 * LOOK.camSens);
  assert.equal(state.camPitch, -72 * 1.6 * LOOK.camSens);
  state.camYaw = state.camPitch = 0;
  route.call(state, LOOK, mouseViewPitch, math, {lookX: 20, lookY: 20, rateX: 20, rateY: 20});
  assert.ok(Math.abs(state.camYaw / (-20 * 1.3 * LOOK.camSens) - 1.25) < 1e-12);
  assert.ok(Math.abs(state.camPitch / (20 * 1.3 * LOOK.camSens) - 0.75) < 1e-12);
});

test("unobstructed player roll covers exactly 15% more in fixed steps, including the brake tail", () => {
  for (const [rollDx, rollDz] of [[1, 0], [0, -1], [Math.SQRT1_2,Math.SQRT1_2]]) {
    const sim = scale => {
      const Probe = engineMethods(["updatePlayerRollVelocity"], {
        MOVE: {...MOVE,playerRollDistanceScale:scale}, SNAP_SEC, approach2,
      });
      const g = new Probe(), p = {rollDx, rollDz, dodgeT: MOVE.rollDur, vx:0, vz:0};
      let x = 0, z = 0, steps = 0;
      while ((p.dodgeT = Math.max(0, p.dodgeT - FIXED)) > 0) {
        g.updatePlayerRollVelocity(p, FIXED);
        x += p.vx * FIXED; z += p.vz * FIXED; steps++;
      }
      return { distance: Math.hypot(x,z), steps };
    };
    const before = sim(1), after = sim(MOVE.playerRollDistanceScale);
    assert.equal(after.steps, before.steps);
    assert.ok(Math.abs(after.distance / before.distance - 1.15) < 1e-12);
  }
});
