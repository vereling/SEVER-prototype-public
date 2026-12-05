import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const { LASER, laserBoltInterval, laserHeatPerShot } = gameModule("tuning.ts");
const { KINDS, isHero } = gameModule("kinds.ts");
// Execute the production dispatch, eligibility, target classification and entire
// spawn method. Stub only world/render/audio boundaries, not spawn semantics.
const Probe = engineMethods(["tryBoltFire", "tryArmBolt", "spawnBolt", "onlyHeadTarget"], {
  THREE, LASER, KINDS, isHero, laserBoltInterval, laserHeatPerShot,
  _hit: new THREE.Vector3(), _look: new THREE.Vector3(),
  _aimDir: new THREE.Vector3(), _desired: new THREE.Vector3(),
  setForward: (_yaw, vector) => vector.set(0, 0, 1),
});
function unit(kind, headOnly = false) {
  const limbs = Object.fromEntries(["head", "torso", "leftArm", "rightArm", "leftLeg", "rightLeg"].map(id => [id, { attached: !headOnly || id === "head", source: kind }]));
  return { kind, limbs, yaw: 0, rig: { groups: {} },
    left: { laser: true, cool: 0, kind: "beam", heat: 0, boltQueued: true },
    right: { laser: false, cool: 0, heat: 0 },
  };
}
for (const spec of [
  { name: "Gamma against a body", kind: "gamma", head: false, spread: LASER.enemySpread },
  { name: "Gamma against a lone head", kind: "gamma", head: true, spread: LASER.headSpread },
  { name: "player Buster", kind: "zeta", head: false, spread: LASER.spread },
  { name: "Alpha carrying a Buster", kind: "alpha", head: false, spread: LASER.enemySpread },
]) test(`${spec.name} completes actual bolt spawning with the intended spread and damage`, t => {
  t.mock.method(Math, "random", () => 0.25);
  const p = new Probe();
  const shooter = unit(spec.kind);
  const target = unit("zeta", spec.head);
  let sounds = 0, placements = 0;
  Object.assign(p, {
    player: spec.kind === "zeta" ? shooter : target, screen: "playing",
    bolts: [{ live: false }], beams: [{ userData: { mat: new THREE.MeshBasicMaterial(), core: new THREE.MeshBasicMaterial() } }], steamAcc: 0,
    arms: u => Number(u.limbs.leftArm.attached) + Number(u.limbs.rightArm.attached),
    legs: u => Number(u.limbs.leftLeg.attached) + Number(u.limbs.rightLeg.attached),
    armMuzzle: (_u, _id, out) => out.set(0, 1, 0),
    barrelDir: (_u, _id, out) => out.set(0, 0, 1),
    busterAimPoint: (_u, _muzzle, out) => out.set(0, 1, 10),
    titleZeta: () => false, heatHoldCap: () => null,
    riseHeat() {}, paintHeat() {}, snd: () => ({ laserZap() { sounds++; } }),
    placeBoltMesh() { placements++; },
  });
  assert.doesNotThrow(() => p.tryBoltFire(shooter));
  const bolt = p.bolts[0];
  const hero = spec.kind === "zeta";
  assert.equal(bolt.live, true);
  assert.equal(bolt.from, shooter);
  assert.equal(bolt.hero, hero);
  assert.equal(bolt.dmg, hero ? LASER.playerDmg : LASER.enemyDmg);
  assert.ok(Math.abs(Math.hypot(bolt.dx, bolt.dy) / bolt.dz - spec.spread * 0.5) < 1e-12);
  assert.equal(shooter.left.boltQueued, false);
  assert.equal(shooter.left.cool, laserBoltInterval(0.25));
  assert.equal(shooter.left.heat, laserHeatPerShot(hero));
  assert.equal(sounds, 1); assert.equal(placements, 1);
});
