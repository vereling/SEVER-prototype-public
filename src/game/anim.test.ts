import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  attackAim,
  blend2,
  casteFeel,
  committedStrike,
  footHeight,
  gaitLeg,
  hopStage,
  humanTwist,
  moveFrame,
  nuance,
  oneLegPose,
  plantLeg,
  punchJoint,
  punchShape,
  heavyJoint,
  uppercutSpin,
  uppercutYawSigned,
  dumpFromTorso,
  dumpApexWeight,
  DUMP_APEX_T,
  UPPERCUT_YAW,
  rollTuck,
  softPush,
  wrapPi,
} from "./anim.ts";

describe("v0.26 motion brain", () => {
  it("wraps angles onto -pi..pi", () => {
    assert.ok(Math.abs(wrapPi(Math.PI * 3) - Math.PI) < 1e-9);
  });
  it("moveFrame reads strafe vs forward from yaw", () => {
    const f = moveFrame(0, 1, 0);
    assert.ok(Math.abs(f.side) > Math.abs(f.fwd));
    const run = moveFrame(0, 0, 4);
    assert.ok(run.fwd > 3);
  });
  it("attackAim pulls the punch toward velocity", () => {
    const a = attackAim(0, 4, 0);
    assert.ok(a !== 0);
  });
  it("gait legs oppose and change with heading", () => {
    const l = gaitLeg(0, "left", 0, 1);
    const r = gaitLeg(0, "right", 0, 1);
    assert.ok(Math.abs(l.thighX - r.thighX) > 0.05);
  });
  it("planted shin is flatter than airborne", () => {
    const air = gaitLeg(0, "left", 0, 1);
    const plant = gaitLeg(Math.PI, "left", 0, 1);
    assert.ok(plant.shinX < air.shinX);
  });
  it("human twist never turrets", () => {
    const t = humanTwist(Math.PI);
    assert.ok(Math.abs(t.torsoY) <= 0.32 + 1e-9);
  });
  it("plantLeg keeps the sole on the floor", () => {
    const p = plantLeg(1.01, -0.6, 0.1, 0.03);
    assert.ok(p.footY >= 0.03 - 1e-6 || p.sink >= 0);
    assert.ok(footHeight(1.01, p.thighX, p.shinX) >= 0.03 - 0.02);
  });
  it("punch winds then reaches then recovers", () => {
    const a = punchShape(0.1);
    const b = punchShape(0.32);
    const c = punchShape(0.8);
    assert.ok(a.cock > 0 && a.strike === 0);
    assert.ok(b.reach > 0.4);
    assert.ok(c.recover > 0.4 && c.reach < 0.35);
    assert.equal(committedStrike(0.1), false);
    assert.equal(committedStrike(0.3), true);
    const j = punchJoint(0.32, 1, 0.4);
    assert.ok(j.forward > 0);
  });
  it("hammer dump slams forward instead of cocking behind", () => {
    const start = heavyJoint(0, 1, 0);
    const hit = heavyJoint(0.18, 1, 0);
    assert.ok(start.forward < 0.4);
    assert.ok(start.lean < 0);
    assert.ok(hit.forward > 2);
    assert.ok(hit.lean > start.lean);
  });
  it("uppercut spin is 80 degrees at the peak", () => {
    assert.equal(uppercutSpin(0), 0);
    assert.ok(Math.abs(uppercutSpin(0.22) - UPPERCUT_YAW) < 1e-5);
    assert.ok(uppercutSpin(1) < 0.02);
  });
  it("left dump yaws right and right dump yaws left", () => {
    assert.ok(uppercutYawSigned(0.22, true) > 1.2);
    assert.ok(uppercutYawSigned(0.22, false) < -1.2);
    assert.equal(uppercutYawSigned(0, true), 0);
  });
  it("dump hop is the same air uppercut for every caste", () => {
    assert.equal(dumpFromTorso("alpha"), "high");
    assert.equal(dumpFromTorso("beta"), "high");
    assert.equal(dumpFromTorso("delta"), "high");
    assert.equal(dumpFromTorso("zeta"), "high");
    assert.equal(dumpFromTorso("epsilon"), "high");
    assert.equal(dumpFromTorso("gamma"), "high");
  });
  it("dump apex weight peaks at jump height", () => {
    assert.equal(dumpApexWeight(0), 0);
    assert.ok(dumpApexWeight(DUMP_APEX_T) > 0.99);
    assert.ok(dumpApexWeight(1) < 0.02);
  });
  it("roll tucks then opens", () => {
    const a = rollTuck(0.1);
    const b = rollTuck(0.9);
    assert.ok(a.tuck > 0.3);
    assert.ok(b.open > 0.4);
    assert.ok(b.tuck < a.tuck);
  });
  it("softPush does not hard-flip at the hold", () => {
    const a = softPush(3, 3, 0.3, 0.45);
    const b = softPush(3.2, 3, 0.3, 0.45);
    assert.ok(Math.abs(a) < 0.2);
    assert.ok(b >= 0);
  });
  it("blend2 eases without a snap", () => {
    const b = blend2(0, 0, 4, 0, 1 / 60, 0.2);
    assert.ok(b.x > 0 && b.x < 1);
  });
  it("each caste has its own bounce", () => {
    assert.ok(casteFeel("epsilon").bounce > casteFeel("beta").bounce);
    assert.ok(casteFeel("delta").stomp > casteFeel("gamma").stomp);
  });
  it("nuance is stable for the same id and time", () => {
    const a = nuance(3, 1.5);
    const b = nuance(3, 1.5);
    assert.equal(a.phaseOff, b.phaseOff);
    assert.ok(a.cadence > 0.8 && a.cadence < 1.2);
  });
  it("one-leg leans away from the hole and windmills", () => {
    const p = oneLegPose({
      missing: "left",
      y: 0.4,
      vy: 0.1,
      hopCool: 0.2,
      now: 1,
      id: 4,
      moving: true,
      punching: false,
      feel: casteFeel("epsilon"),
    });
    assert.equal(p.stage, "hang");
    assert.ok(p.pelvisZ < 0);
    const c = p.armCircle(-1);
    assert.ok(Number.isFinite(c.x) && Number.isFinite(c.z));
  });
  it("hop stages follow crouch launch hang land", () => {
    assert.equal(hopStage(0, 0, true, 0), "crouch");
    assert.equal(hopStage(0.3, 2, true, 0.2), "launch");
    assert.equal(hopStage(0.4, 0, true, 0.2), "hang");
    assert.equal(hopStage(0.2, -1, true, 0.2), "land");
  });
});
