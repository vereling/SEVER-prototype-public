import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const tuning = gameModule("tuning.ts"), robot = gameModule("robot.ts");
const rigMath = gameModule("rig.ts"), anim = gameModule("anim.ts");
const lookbook = gameModule("lookbook.ts"), types = gameModule("types.ts");
const kinds = gameModule("kinds.ts"), audit = gameModule("auditMath.ts");
const v = () => new THREE.Vector3();
const near = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
function bindings() {
  return { THREE, ...tuning, ...robot, ...rigMath, ...anim, ...lookbook, ...types, ...kinds, ...audit,
    _camFrom: v(), _cameraRay: v(), _aimAt: v(), _aimFrom: v(), _aimDir: v(),
    _limb: v(), _look: v(), _right: v(), _up: new THREE.Vector3(0, 1, 0),
    _down: new THREE.Vector3(0, -1, 0), _wq: new THREE.Quaternion(),
    _invQ: new THREE.Quaternion(), _rollQ: new THREE.Quaternion(),
    _aimParentInverse: new THREE.Matrix4(),
    setForward: (yaw, out) => out.set(Math.sin(yaw), 0, Math.cos(yaw)),
    setRight: (yaw, out) => out.set(Math.cos(yaw), 0, -Math.sin(yaw)),
  };
}

test("shield rotates horizontally from neutral and returns without changing its elbow, on either socket", () => {
  for (const side of ["left", "right"]) for (const yaw of [0, 1.7, -2.4]) {
    const hold = structuredClone(lookbook.DEFAULT_HOLD.shield);
    // Include an owner-customized neutral grip, not only zero-yaw defaults.
    hold.arm.ry = 0.13; hold.fore.rz = -0.07;
    const C = engineMethods(["poseShieldSweep"], { ...bindings(), loadLocalCached: () => ({ hold: { shield: hold } }) });
    const g = new C(); g.applyShieldDoor = () => {};
    const rig = robot.buildRobot("beta"), arm = rig[side + "Arm"], fore = rig[side + "Fore"];
    rig.root.rotation.y = yaw; rig.pelvis.rotation.set(0.18, 0, 0); rig.torso.rotation.x = 0.3;
    const u = { rig, shoveT: tuning.GUARD.shoveDur };
    lookbook.applyLookbookHold(arm, fore, hold);
    const restArm = arm.quaternion.clone(), restFore = fore.quaternion.clone();
    const localPoint = new THREE.Vector3(0, -0.55, 0.1);
    const restPoint = fore.localToWorld(localPoint.clone());
    let peak;
    for (let i = 0; i <= 120; i++) {
      u.shoveT = tuning.GUARD.shoveDur * (1 - i / 120);
      g.poseShieldSweep(u, arm, fore, side);
      const point = fore.localToWorld(localPoint.clone());
      near(point.y, restPoint.y);
      near(Math.abs(fore.quaternion.dot(restFore)), 1);
      if (i === 84) peak = point.clone();
      if (i === 0 || i === 120) near(Math.abs(arm.quaternion.dot(restArm)), 1);
    }
    const across = peak.sub(restPoint).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
    assert.ok(across.x * (side === "left" ? 1 : -1) > 0.3, "shield must whap inward, not lift or swing outward");
    robot.disposeRobot(rig);
  }
});

function aimFixture() {
  const C = engineMethods(["cameraAim", "busterAimPoint", "traceAlong", "coverAlong", "cannonAimDir", "pointCannon", "armMuzzle", "barrelDir"], bindings());
  const g = Object.assign(new C(), {
    camera: new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 150), screen: "playing",
    arena: { obstacles: [] }, enemies: [], absorbShield: (_, id) => id,
    hitTargets() { return this.enemies; }, chestY: () => 1.4,
  });
  g.camera.position.set(1.2, 2, -3); g.camera.lookAt(0, 1.6, 12);
  const player = { kind: "zeta", rig: robot.buildRobot("zeta"), x: 0, y: 0, z: 0, yaw: 0 };
  g.player = player;
  return { g, player };
}
function targetAt(g, point) {
  const root = new THREE.Group(), torso = new THREE.Group();
  torso.position.copy(point); root.add(torso);
  const target = { alive: true, rig: { root, groups: { torso } },
    limbs: Object.fromEntries(types.LIMB_ORDER.map(id => [id, { attached: id === "torso" }])) };
  g.enemies.push(target); return target;
}

test("camera ray projects onto the actual HUD reticle across FOV, aspect, pitch and shoulder positions", () => {
  const { g, player } = aimFixture();
  for (const fov of [35, 55, 95]) for (const aspect of [0.6, 16 / 9, 2.4]) for (const y of [0.7, 2, 5]) {
    g.camera.fov = fov; g.camera.aspect = aspect; g.camera.position.set(-1.3, y, -3);
    g.camera.lookAt(0.6, 1.4, 10); g.camera.rotateZ(0.04); g.camera.updateProjectionMatrix();
    const from = v(), dir = v(); g.cameraAim(from, dir);
    const ndc = from.clone().addScaledVector(dir, 9).project(g.camera);
    near(ndc.x, 0); near(ndc.y, tuning.LOOK.reticleNdcY); near(dir.length(), 1);
  }
  robot.disposeRobot(player.rig);
});

test("either muzzle converges at near/far crosshair targets without mutating the muzzle or selecting off-reticle enemies", () => {
  const { g, player } = aimFixture();
  for (const distance of [4.2, 7, 14]) for (const side of [-1, 1]) {
    g.enemies = [];
    const from = v(), ray = v(); g.cameraAim(from, ray);
    const point = from.clone().addScaledVector(ray, distance);
    const target = targetAt(g, point);
    targetAt(g, point.clone().add(new THREE.Vector3(2, 0, -0.5)));
    const muzzle = new THREE.Vector3(side * 0.6, 1.4, 0.5), before = muzzle.clone(), aim = v();
    g.busterAimPoint(player, muzzle, aim);
    near(aim.distanceTo(point), 0); near(muzzle.distanceTo(before), 0);
    const dir = aim.clone().sub(muzzle).normalize();
    const hit = g.traceAlong(muzzle, dir, 0.02, 16, g.enemies);
    assert.equal(hit.target, target);
    const projected = muzzle.clone().addScaledVector(dir, aim.distanceTo(muzzle)).project(g.camera);
    near(projected.x, 0); near(projected.y, tuning.LOOK.reticleNdcY);
  }
  robot.disposeRobot(player.rig);
});

test("camera cover and muzzle-only cover block shots, floor remains targetable, and no target behind the gun causes backward aim", () => {
  const { g, player } = aimFixture();
  g.camera.position.set(0, 1.5, -3); g.camera.lookAt(0, 1.5, 10);
  const from = v(), ray = v(); g.cameraAim(from, ray);
  const target = targetAt(g, from.clone().addScaledVector(ray, 13));
  const muzzle = new THREE.Vector3(1, 1.3, 0), aim = v();
  g.arena.obstacles = [{ x: 0, z: 4, r: 0.6, h: 4 }];
  g.busterAimPoint(player, muzzle, aim);
  assert.ok(aim.z < 4); // camera sees the cover, not the target beyond it
  g.arena.obstacles = [{ x: 0.9, z: 0.8, r: 0.27, h: 4 }];
  g.busterAimPoint(player, muzzle, aim);
  const direction = aim.clone().sub(muzzle).normalize();
  const blocked = g.traceAlong(muzzle, direction, 0.02, 15.6, g.enemies);
  assert.equal(blocked.target, null); assert.ok(blocked.along < 2);
  g.arena.obstacles = []; g.enemies = [];
  g.camera.lookAt(0, -3, 8);
  g.busterAimPoint(player, muzzle, aim); near(aim.y, 0.04);
  g.camera.lookAt(0, 1.5, 10); g.cameraAim(from, ray);
  targetAt(g, from.clone().addScaledVector(ray, 1));
  g.busterAimPoint(player, muzzle, aim);
  assert.ok(aim.clone().sub(muzzle).dot(ray) > 0);
  assert.notEqual(target, null);
  robot.disposeRobot(player.rig);
});

test("player arms keep parallel forward firing poses while projectile targeting converges; enemy tracking stays independent", () => {
  const { g, player } = aimFixture();
  const origin = v(), view = v(); g.cameraAim(origin, view);
  targetAt(g, origin.clone().addScaledVector(view, 4));
  player.rig.pelvis.scale.set(1.1, 0.85, 1.04);
  player.rig.torso.rotation.set(0.25, 0.12, -0.06);
  for (const side of ["left", "right"]) {
    const id = side + "Arm";
    g.pointCannon(player, id);
    const barrel = v(); g.barrelDir(player, id, barrel);
    near(barrel.angleTo(view), 0, 1e-7);
    const enemy = { ...player, kind: "gamma", laserAimX: 5, laserAimY: 2, laserAimZ: 8 };
    const aim = v(); g.cannonAimDir(enemy, id, aim);
    const expected = new THREE.Vector3(5 - (side === "left" ? -0.3 : 0.3), 0.6, 8).normalize();
    near(aim.distanceTo(expected), 0);
  }
  robot.disposeRobot(player.rig);
});
