import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const { LIMB_ORDER } = gameModule("types.ts");
const { MOVE } = gameModule("tuning.ts");

function fixture() {
  const input = { sprintDown: false };
  const Probe = engineMethods(["tryBeginRoll", "beginRollFrom", "applyDiveRecoil"], {
    LIMB_ORDER, MOVE, input, _fwd: new THREE.Vector3(), _right: new THREE.Vector3(),
    _limb: new THREE.Vector3(), limbWorldPos(_rig, _id, out) { out.set(0, 0, 0); },
    setForward(yaw, out) { out.set(Math.sin(yaw), 0, Math.cos(yaw)); },
    setRight(yaw, out) { out.set(Math.cos(yaw), 0, -Math.sin(yaw)); },
    noteVerb() {},
  });
  const p = {
    alive: true, y: 0, dodgeT: 0, slamT: 0, downT: 0, getupT: 0, stun: 0,
    left: {}, right: {}, rig: {}, slamDx: 0, slamDz: 1,
    limbs: Object.fromEntries(LIMB_ORDER.map(id => [id, { attached: true, hp: 10, max: 10, heat: 0.2 }])),
  };
  const g = Object.assign(new Probe(), {
    player: p, screen: "playing", camYaw: 0, rollBuf: 0.1, noRollT: 0, trauma: 0,
    rollHitIds: new Set(), rollPresentation: { begin() {} },
    legs: u => Number(u.limbs.leftLeg.attached) + Number(u.limbs.rightLeg.attached),
    startSlam(u) { u.slamT = MOVE.slamDur; },
    cancelWind() {}, resetLaser() {}, sndU: () => ({ dodge() {}, hit() {} }), burst() {}, addFloater() {}, pushHud() {},
  });
  const hps = () => LIMB_ORDER.map(id => p.limbs[id].hp);
  return { g, p, input, hps };
}

test("one accepted normal roll chips only attached body parts, once and without heat", () => {
  const { g, p, hps } = fixture();
  p.limbs.leftArm.attached = false;
  g.tryBeginRoll(0, 1, 1 / 60);
  assert.equal(p.dodgeT, MOVE.rollDur);
  assert.deepEqual(hps(), [10, 9.5, 10, 9.5, 9.5, 9.5]);
  assert.ok(LIMB_ORDER.every(id => p.limbs[id].heat === 0.2));
  g.tryBeginRoll(0, 1, 1 / 60);
  assert.deepEqual(hps(), [10, 9.5, 10, 9.5, 9.5, 9.5]);
});

test("normal roll wear cannot self-sever or heal a part already below 1 HP", () => {
  const { g, p, hps } = fixture();
  p.limbs.torso.hp = 1.25;
  p.limbs.leftArm.hp = 0.8;
  g.tryBeginRoll(0, 0, 1 / 60);
  assert.deepEqual(hps(), [10, 1, 0.8, 9.5, 9.5, 9.5]);
});

test("blocked rolls and Test invulnerability do not apply wear", () => {
  const { g, p, hps } = fixture();
  p.y = 1;
  g.tryBeginRoll(0, 1, 1 / 60);
  assert.equal(p.dodgeT, 0);
  p.y = 0;
  g.testInvincible = true;
  g.tryBeginRoll(0, 1, 1 / 60);
  assert.equal(p.dodgeT, MOVE.rollDur);
  assert.deepEqual(hps(), Array(6).fill(10));
});

test("sprint dive and its automatic recovery retain only the existing torso cost", () => {
  const { g, p, input, hps } = fixture();
  input.sprintDown = true;
  g.tryBeginRoll(0, 1, 1 / 60);
  assert.equal(p.slamT, MOVE.slamDur);
  assert.deepEqual(hps(), Array(6).fill(10));
  g.applyDiveRecoil(p);
  g.beginRollFrom(p, 0, 1);
  assert.deepEqual(hps(), [10, 6, 10, 10, 10, 10]);
});
