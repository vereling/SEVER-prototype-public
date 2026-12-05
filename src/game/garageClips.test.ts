import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyDumpShotRipple, applyGarageClip, applyShotBlend, CLIP_SECONDS, dumpLegJoints, dumpShotIsBody, GARAGE_CLIPS } from "./garageClips.ts";
import { buildRobot } from "./robot.ts";

describe("garage snapshots", () => {
  it("has clip durations", () => {
    for (const clip of GARAGE_CLIPS) assert.ok(CLIP_SECONDS[clip] > 0);
  });

  it("pulls a dump through an authored shot", () => {
    const rig = buildRobot("zeta");
    rig.leftLeg.rotation.set(0.1, 0, 0);
    applyShotBlend(
      rig,
      [{ t: 0.5, joints: { leftLeg: { rx: 0.8, ry: 0, rz: 0 } } }],
      0.5,
    );
    assert.ok(Math.abs(rig.leftLeg.rotation.x - 0.8) < 1e-6);
  });

  it("holds the last dump shot instead of fading it out", () => {
    const rig = buildRobot("zeta");
    applyShotBlend(
      rig,
      [{ t: 1, joints: { leftLeg: { rx: 0.9, ry: 0, rz: 0 } } }],
      1,
    );
    assert.ok(Math.abs(rig.leftLeg.rotation.x - 0.9) < 1e-6);
  });

  it("dump shots keep only legs", () => {
    const joints = dumpLegJoints({
      leftLeg: { rx: 0.2, ry: 0, rz: 0 },
      rightArm: { rx: 1, ry: 0, rz: 0 },
      torso: { rx: 0.4, ry: 0, rz: 0 },
    });
    assert.equal("leftLeg" in joints, true);
    assert.equal("rightArm" in joints, false);
    assert.equal("torso" in joints, false);
  });

  it("a dump key is full at its time and gone at both ends", () => {
    const shot = { t: 0.22, joints: { torso: { rx: 0.8, ry: 0, rz: 0 } } };
    assert.equal(dumpShotIsBody(shot.joints), true);
    assert.equal(dumpShotIsBody({ leftLeg: { rx: 1, ry: 0, rz: 0 } }), false);
    const at = (t: number) => {
      const rig = buildRobot("beta");
      rig.torso.rotation.x = 0.1;
      applyDumpShotRipple(rig, [shot], t);
      return rig.torso.rotation.x;
    };
    assert.ok(Math.abs(at(0) - 0.1) < 1e-6);
    assert.ok(Math.abs(at(0.22) - 0.8) < 1e-6);
    assert.ok(at(0.11) > 0.1 && at(0.11) < 0.8);
    assert.ok(Math.abs(at(1) - 0.1) < 1e-6);
    const legs = buildRobot("beta");
    legs.torso.rotation.x = 0.1;
    applyDumpShotRipple(legs, [{ t: 0.22, joints: { leftLeg: { rx: 1.2, ry: 0, rz: 0 } } }], 0.22);
    assert.ok(Math.abs(legs.torso.rotation.x - 0.1) < 1e-6);
  });

  it("two dump keys blend, then the uppercut returns", () => {
    const shots = [
      { t: 0.2, joints: { torso: { rx: 0.2, ry: 0, rz: 0 } } },
      { t: 0.6, joints: { torso: { rx: 0.8, ry: 0, rz: 0 } } },
    ];
    const mid = buildRobot("beta");
    applyDumpShotRipple(mid, shots, 0.4);
    assert.ok(Math.abs(mid.torso.rotation.x - 0.5) < 1e-6);
    const end = buildRobot("beta");
    end.torso.rotation.x = 0.05;
    applyDumpShotRipple(end, shots, 1);
    assert.ok(Math.abs(end.torso.rotation.x - 0.05) < 1e-6);
  });

  it("garage dump leaps for every caste", () => {
    const z = buildRobot("zeta");
    applyGarageClip(z, "dump", 0.22, "zeta");
    assert.ok(z.root.position.y > 0.05);
    const b = buildRobot("beta");
    applyGarageClip(b, "dump", 0.22, "beta");
    assert.ok(b.root.position.y > 0.05);
    assert.ok(Math.abs(b.root.rotation.y) > 1, "Beta still turns through its uppercut");
    const a = buildRobot("alpha");
    applyGarageClip(a, "dump", 0.22, "alpha");
    assert.ok(a.root.position.y > 0.05);
  });
});
