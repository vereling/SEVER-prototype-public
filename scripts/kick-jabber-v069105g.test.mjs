import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { engineMethods } from "./game-test-support.mjs";

test("a connected kick plays one jabber sample and a miss stays silent", () => {
  const sounds = [];
  const Probe = engineMethods(["meleeHitCue", "resolveKickHit"], {
    gameAudio: { weaponHit: (k) => sounds.push(k) },
    isHero: (k) => k === "zeta",
    _fwd: new THREE.Vector3(),
    _right: new THREE.Vector3(),
    _hit: new THREE.Vector3(),
    setForward: (yaw, out) => out.set(Math.sin(yaw), 0, Math.cos(yaw)),
    setRight: (yaw, out) => out.set(Math.cos(yaw), 0, -Math.sin(yaw)),
    CHIP: { kickHp: 1 },
  });
  const p = new Probe();
  const player = { kind: "zeta", x: 0, z: 0, yaw: 0 };
  const enemy = { kind: "alpha", x: 0, z: 0, yaw: 0 };
  Object.assign(p, {
    screen: "playing",
    combo: 0,
    chestY: () => 1,
    footContactWorld() {},
    connectRecoil() {},
    chipOnHit() {},
    pickKickLimb: () => "leftArm",
  });
  let victims = [];
  p.hitTargets = () => victims;
  p.hitBossFist = () => false;
  p.hurtLoose = () => 0;
  const damage = [];
  p.damageLimb = (...args) => {
    damage.push(args[2]);
    args.at(-1)?.();
  };
  p.resolveKickHit(player, "right");
  p.resolveKickHit(enemy, "left");
  assert.deepEqual(sounds, []);
  victims = [{ alive: true, iframes: 0, x: 0, z: 2.2, rig: { radius: 0.5 } }];
  p.hitBossFist = (_a, _r, _d, cue) => {
    cue?.();
    return true;
  };
  p.hurtLoose = (...args) => {
    args.at(-1)?.();
    return 1;
  };
  p.resolveKickHit(player, "right");
  assert.deepEqual(sounds, ["jabber"]);
  assert.equal(damage.at(-1), 22);
  p.resolveKickHit(enemy, "left");
  assert.deepEqual(sounds, ["jabber", "jabber"]);
  assert.equal(damage.at(-1), 22);
});
