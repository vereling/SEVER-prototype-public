import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { engineMethods } from "./game-test-support.mjs";

test("a headed Delta turns during a hammer wind and holds facing on the dump", () => {
  const turns = [];
  const Probe = engineMethods(
    ["controlAi", "tickAlphaPartLoss", "tryJabberLock", "anyArm", "windArmor", "hammerCommit", "isHeadless", "titleZeta"],
    { THREE, isHero: (k) => k === "zeta" },
  );
  const g = new Probe();
  const arm = (kind) => ({ kind, hammer: true });
  const e = {
    kind: "delta", alive: true, x: 0, z: 0, vx: 0, vz: 0, y: 0,
    stun: 0, iframes: 0, dodgeT: 0, aiLock: 0, aiTimer: 1, rag: null,
    backrollT: 0, flipDur: 0, downT: 0, getupT: 0, flipGetup: false,
    limbs: { head: { attached: true }, torso: { attached: true }, leftArm: { attached: true }, rightArm: { attached: true }, leftLeg: { attached: true }, rightLeg: { attached: true } },
    left: arm("wind"), right: arm("idle"),
  };
  Object.assign(g, {
    screen: "playing",
    tickKnockdown() {}, tickGravity() {}, syncRoot() {}, titleZeta: () => false,
    deltaHasHammer: () => true, usesAlphaBrain: () => false, controlAlphaHold: () => true,
    aiFocus: () => ({ alive: true, x: 2, z: 0 }),
    steerYaw() { turns.push(e.left.kind); },
  });
  g.controlAi(e, 1 / 60);
  e.left.kind = "press";
  g.controlAi(e, 1 / 60);
  e.left.kind = "heavy";
  g.controlAi(e, 1 / 60);
  e.kind = "alpha";
  e.left.kind = "wind";
  g.controlAi(e, 1 / 60);
  // 137g lets Alpha advance its hammer hold just like a headed Delta.
  assert.deepEqual(turns, ["wind", "press", "wind"]);
});

test("a non-player laser stays inside a forward cone, including a target behind the shoulders", () => {
  const Probe = engineMethods(["cannonAimDir"], {
    THREE,
    _aimFrom: new THREE.Vector3(), _right: new THREE.Vector3(),
    setForward: (yaw, out) => out.set(Math.sin(yaw), 0, Math.cos(yaw)),
    setRight: (yaw, out) => out.set(Math.cos(yaw), 0, -Math.sin(yaw)),
  });
  const g = new Probe();
  g.screen = "playing";
  g.chestY = () => 1.4;
  const aim = (x, y, z) => {
    const enemy = { kind: "alpha", x: 0, y: 0, z: 0, yaw: 0, laserAimX: x, laserAimY: y, laserAimZ: z };
    const out = new THREE.Vector3();
    g.cannonAimDir(enemy, "rightArm", out);
    return out;
  };
  const ahead = aim(0, 1.4, 8);
  assert.ok(Math.abs(Math.atan2(ahead.x, ahead.z)) < 0.05);
  const behind = aim(0, 1.4, -8);
  const yaw = Math.atan2(behind.x, behind.z);
  assert.ok(Math.abs(Math.abs(yaw) - Math.PI / 3) < 1e-4, `behind became ${yaw}`);
  const side = aim(-8, 1.4, -6);
  assert.ok(Math.abs(Math.atan2(side.x, side.z)) <= Math.PI / 3 + 1e-4);
});

