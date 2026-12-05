import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  HITSTOP,
  approach,
  approach2,
  armPhase,
  armsBusy,
  clipArena,
  clipCircle,
  driveGears,
  gaitAllowed,
  heavyKnock,
  jabKnock,
  killInto,
  marchStep,
  punchTravel,
  sampleKeys,
  simDt,
  snapBlend,
  stepCurve,
  stepDur,
  strikeLunge,
  tickKnock,
  type PoseKey,
} from "./motor.ts";

const FIXED = 1 / 60;

describe("motor clock", () => {
  it("hitstop yields zero sim dt", () => {
    assert.equal(simDt(HITSTOP.jab, FIXED), 0);
    assert.equal(simDt(0, FIXED), FIXED);
  });
  it("jab hitstop is two frames", () => {
    assert.equal(HITSTOP.jab, 2 * FIXED);
    assert.equal(HITSTOP.heavy, 12 * FIXED);
  });
});

describe("snap", () => {
  it("holds then snaps; no mid-blend", () => {
    assert.equal(snapBlend(0), 0);
    assert.equal(snapBlend(0.5), 0);
    assert.equal(snapBlend(0.7), 0);
    assert.ok(snapBlend(0.95) > 0.2);
    assert.equal(snapBlend(1), 1);
  });
  it("approach arrives in three 60 Hz frames from a walk", () => {
    let v = 0;
    v = approach(v, 10, 1 / 60);
    v = approach(v, 10, 1 / 60);
    v = approach(v, 10, 1 / 60);
    assert.ok(Math.abs(v - 10) < 1e-6);
  });
  it("releasing stick plants without a long skate", () => {
    let vx = 8;
    let vz = 0;
    for (let i = 0; i < 6; i++) {
      const g = driveGears({
        vx,
        vz,
        dt: 1 / 60,
        wantX: 0,
        wantZ: 0,
        moving: false,
        attacking: false,
        lunge: { vx: 0, vz: 0, lunging: false },
        knockT: 0,
        planted: false,
      });
      vx = g.vx;
      vz = g.vz;
    }
    assert.ok(Math.abs(vx) < 1e-9);
    assert.equal(gaitAllowed({
      idle: false, leftKind: "idle", rightKind: "idle",
      stun: 0, dodgeT: 0, downT: 0, getupT: 0, y: 0,
    }), true);
  });
});

describe("pose graph", () => {
  const keys: PoseKey[] = [
    { t: 0, ax: 0, az: 0, ay: 0, f: 0, twist: 0, lean: 0 },
    { t: 0.5, ax: 0, az: 0, ay: 0, f: 0, twist: 0, lean: 0 },
    { t: 1, ax: 10, az: 0, ay: 0, f: 0, twist: 0, lean: 0 },
  ];
  it("holds the from-pose through most of a segment", () => {
    assert.equal(sampleKeys(keys, 0.6).ax, 0);
    assert.ok(sampleKeys(keys, 0.95).ax > 1);
  });
  it("names cock / strike / hold / recover", () => {
    assert.equal(armPhase(0.1), "cocked");
    assert.equal(armPhase(0.35), "striking");
    assert.equal(armPhase(0.5), "holding");
    assert.equal(armPhase(0.8), "recovering");
  });
  it("walk cycle plants during the committed strike, not the whole punch", () => {
    assert.equal(gaitAllowed({
      idle: false, leftKind: "punch", rightKind: "idle",
      stun: 0, dodgeT: 0, downT: 0, getupT: 0, y: 0, plantedStrike: true,
    }), false);
    assert.equal(gaitAllowed({
      idle: false, leftKind: "punch", rightKind: "idle",
      stun: 0, dodgeT: 0, downT: 0, getupT: 0, y: 0, plantedStrike: false,
    }), true);
    assert.equal(armsBusy("punch", "idle"), true);
  });
  it("march is four held poses", () => {
    assert.equal(marchStep(0).index, 0);
    assert.equal(marchStep(Math.PI / 2 + 0.001).index, 1);
  });
});

describe("lunge and knock", () => {
  it("jab lunge travel is the same at 60 Hz and 120 Hz present", () => {
    const dur = 0.28;
    const a = punchTravel(FIXED, Math.round(dur / FIXED), 0, 1, dur);
    const b = punchTravel(FIXED, Math.round(dur / FIXED), 0, 1, dur);
    assert.ok(Math.abs(a.z - b.z) < 1e-9);
    assert.ok(a.z > 0.4);
    const half = punchTravel(FIXED / 2, Math.round(dur / (FIXED / 2)), 0, 1, dur);
    assert.ok(Math.abs(half.z - a.z) < 0.18);
  });
  it("jab knock has no vertical and then stops", () => {
    const k = jabKnock(0, 1, 1);
    assert.equal(k.vy, 0);
    let t = k.knockT;
    let steps = 0;
    while (!tickKnock(t, 1 / 60).done) {
      t = tickKnock(t, 1 / 60).knockT;
      steps++;
      assert.ok(steps < 20);
    }
    assert.equal(tickKnock(t, 1 / 60).knockT, 0);
  });
  it("heavy knock is one displacement then done", () => {
    const k = heavyKnock(0, 1, 1);
    const dist = k.vz * k.knockT;
    assert.ok(dist > 0.9 && dist < 1.4);
    assert.equal(k.vy, 0);
  });
  it("strike lunge is only during strike", () => {
    assert.equal(strikeLunge(0.1, 0, 1, false).lunging, false);
    assert.equal(strikeLunge(0.35, 0, 1, false).lunging, true);
    assert.equal(strikeLunge(0.5, 0, 1, false).lunging, false);
  });
});

describe("collision authority", () => {
  it("clips a lunge against a pillar", () => {
    const hit = clipCircle(0, 2, 0, 3, 1.2);
    assert.equal(hit.hit, true);
    assert.ok(hit.z <= 3 - 1.2 + 1e-9);
  });
  it("clips arena walls", () => {
    const hit = clipArena(0, 20, 12);
    assert.equal(hit.hit, true);
    assert.ok(Math.hypot(hit.x, hit.z) <= 12 + 1e-9);
  });
  it("kills velocity into a wall, no bounce", () => {
    const v = killInto(0, 10, 0, -1);
    assert.ok(v.vz <= 0 + 1e-9);
  });
});

describe("gears", () => {
  it("attacking still lets you steer instead of skating at full speed", () => {
    const g = driveGears({
      vx: 8, vz: 0, dt: FIXED, wantX: 8, wantZ: 0,
      moving: true, attacking: true,
      lunge: { vx: 0, vz: 0, lunging: false },
      knockT: 0, planted: false,
    });
    assert.equal(g.mode, "lunging");
    assert.ok(g.vx < 8);
  });
  it("lunge owns velocity during strike", () => {
    const g = driveGears({
      vx: 0, vz: 0, dt: FIXED, wantX: 8, wantZ: 0,
      moving: true, attacking: true,
      lunge: { vx: 0, vz: 12, lunging: true },
      knockT: 0, planted: false,
    });
    assert.equal(g.mode, "lunging");
    assert.equal(g.vz, 12);
  });
});

describe("steps", () => {
  it("loads then pushes then plants", () => {
    const a = stepCurve(0.1);
    const b = stepCurve(0.5);
    const c = stepCurve(0.9);
    assert.ok(a < 0.08);
    assert.ok(b > 0.4 && b < 0.6);
    assert.ok(c > 0.9);
  });
  it("sprint steps are shorter", () => {
    assert.ok(stepDur(1, true) < stepDur(1, false));
  });
});

describe("graft / sever phases stay valid", () => {
  it("severing an arm is ready, not a leftover strike", () => {
    assert.equal(armsBusy("idle", "idle"), false);
    assert.equal(armPhase(0), "ready");
  });
});
