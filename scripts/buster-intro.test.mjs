import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const robot = gameModule("robot.ts"), tuning = gameModule("tuning.ts");
const kinds = gameModule("kinds.ts"), unit = gameModule("unit.ts");
const { LASER } = tuning;
const near = (a, b, tolerance = 1e-8) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);

function weapon(kind = "gamma", side = "left") {
  let seed = 42;
  const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  const C = engineMethods([
    "spawnBolt", "placeBoltMesh", "tickBolts", "tickLaser", "tryBoltFire", "tryArmBolt",
    "armMuzzle", "barrelDir", "killBolt", "makeLaserBeam", "makeLaserSizzle", "laserGlowTex",
    "resolveLaserHits", "titleZeta",
    "cameraAim", "busterAimPoint",
  ], {
    THREE, ...tuning, ...kinds,
    Math: Object.assign(Object.create(Math), { random }),
    laserBoltInterval: () => tuning.laserBoltInterval(random()),
    _hit: new THREE.Vector3(), _aimDir: new THREE.Vector3(),
    _desired: new THREE.Vector3(), _look: new THREE.Vector3(),
    _camFrom: new THREE.Vector3(), _cameraRay: new THREE.Vector3(),
    setForward: (yaw, out) => out.set(Math.sin(yaw), 0, Math.cos(yaw)),
    tagLight() {}, gameAudio: { laserZap() {} },
  });
  const rig = robot.buildRobot(kind), id = `${side}Arm`;
  robot.dressBuster(side === "left" ? rig.leftFore : rig.rightFore, rig.palette, side === "left" ? -1 : 1);
  const u = { rig, kind, x: 0, y: 0, z: 0, yaw: 0, alive: true,
    limbs: unit.copyLimbs(kinds.KINDS[kind].hp, kind),
    left: unit.idleArm(false), right: unit.idleArm(false) };
  u.limbs[id].source = "gamma";
  Object.assign(u[side], { laser: true, kind: "beam", boltQueued: true });
  const g = Object.assign(new C(), { scene: new THREE.Scene(), beams: [], bolts: [],
    screen: "playing", player: kind === "zeta" ? u : null, enemies: kind === "zeta" ? [] : [u], steamAcc: 0, combo: 0,
    camera: new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 100),
    heatHoldCap: () => 0.5, riseHeat() {}, paintHeat() {}, puffSteam() {}, claimBank() {},
    overheatLimb() {}, popBolt() {}, burst() {}, hurtLoose() {}, damageLimb() {},
    hitTargets: () => [], traceAlong: (p, d, near, distance) => ({
      point: p.clone().addScaledVector(d, distance), along: distance, target: null, limb: null,
    }),
  });
  g.camera.position.set(0, 2, -3); g.camera.lookAt(0, 1.5, 10);
  g.scene.add(rig.root);
  const beam = g.makeLaserBeam(); g.scene.add(beam); g.beams.push(beam); g.bolts.push({ live: false });
  return { g, u, id, arm: u[side], beam, bolt: g.bolts[0] };
}

test("Buster tracer trails its collision tip and begins at the barrel, on either arm and rotated rigs", () => {
  for (const kind of ["zeta", "gamma"]) for (const side of ["left", "right"]) {
    const { g, u, id, arm, beam, bolt } = weapon(kind, side);
    u.rig.root.position.set(2, 3, -4);
    u.rig.root.rotation.set(0.2, 1.4, -0.1);
    u.rig[id].rotation.set(-1.2, 0.45, -0.3);
    let glow;
    (side === "left" ? u.rig.leftFore : u.rig.rightFore).traverse(o => { if (o.userData.role === "muzzleGlow") glow = o; });
    // Inspect the actual mesh face, not the helper's answer.
    glow.geometry.computeBoundingBox();
    const face = glow.localToWorld(new THREE.Vector3(0, glow.geometry.boundingBox.min.y, 0));
    const muzzle = new THREE.Vector3(); g.armMuzzle(u, id, muzzle);
    near(muzzle.distanceTo(face), 0);
    g.spawnBolt(u, arm, id);
    near(new THREE.Vector3(bolt.x, bolt.y, bolt.z).distanceTo(face), 0);
    g.tickBolts(1 / 60);
    beam.updateMatrixWorld(true);
    const rear = beam.localToWorld(new THREE.Vector3(0, 0, 0));
    const front = beam.localToWorld(new THREE.Vector3(0, 0, 1));
    near(front.distanceTo(new THREE.Vector3(bolt.x, bolt.y, bolt.z)), 0);
    assert.ok(rear.distanceTo(face) < 0.03, "first visible bolt left a muzzle gap");
    near(front.distanceTo(rear), LASER.boltLen);
    robot.disposeRobot(u.rig);
  }
});

test("short steps grow outward from the muzzle; recycled slots never draw behind the barrel", () => {
  const { g, u, id, arm, beam, bolt } = weapon();
  for (let cycle = 0; cycle < 3; cycle++) {
    u.rig.root.position.set(cycle, 3, 0);
    g.spawnBolt(u, arm, id);
    const muzzle = new THREE.Vector3(bolt.x, bolt.y, bolt.z);
    near(beam.scale.z, 0);
    g.tickBolts(1 / 240);
    beam.updateMatrixWorld(true);
    near(beam.position.distanceTo(muzzle), 0);
    near(beam.scale.z, LASER.boltSpeed / 240);
    near(beam.localToWorld(new THREE.Vector3(0, 0, 1)).distanceTo(new THREE.Vector3(bolt.x, bolt.y, bolt.z)), 0);
  }
  robot.disposeRobot(u.rig);
});

test("a muzzle-adjacent target is swept on the birth tick and takes half the previous damage", () => {
  for (const [kind, expected] of [["zeta", 25], ["gamma", 3.125]]) {
    const { g, u, id, arm, bolt } = weapon(kind);
    u.rig.root.position.y = 2;
    let origin, hitDamage;
    const muzzle = new THREE.Vector3(); g.armMuzzle(u, id, muzzle);
    g.traceAlong = (p, d, near, distance) => {
      if (p.distanceTo(muzzle) > 1e-6) {
        return { target: null, limb: null, point: p.clone().addScaledVector(d, distance), along: distance };
      }
      origin = p.clone();
      assert.ok(near <= 0.1 && distance > 0.1);
      return { target: {}, limb: "torso", point: p.clone().addScaledVector(d, 0.1), along: 0.1 };
    };
    g.damageLimb = (target, limb, damage) => { hitDamage = damage; };
    g.tickLaser(1 / 60);
    near(origin.distanceTo(muzzle), 0);
    assert.equal(bolt.live, false);
    assert.equal(hitDamage, expected);
    assert.equal(bolt.dmg, expected);
    robot.disposeRobot(u.rig);
  }
});

test("both Buster wielders have bounded per-shot timing/spread variation and unchanged heat per shot", () => {
  const nominal = 60 / 864;
  near(tuning.laserBoltInterval(0), nominal * 0.80);
  near(tuning.laserBoltInterval(0.5), nominal);
  near(tuning.laserBoltInterval(1), nominal * 1.20);
  for (const kind of ["zeta", "gamma"]) {
    const { g, u, id, arm, bolt } = weapon(kind);
    const intervals = new Set(), offsets = new Set();
    const axis = new THREE.Vector3(); g.barrelDir(u, id, axis);
    if (kind === "zeta") {
      const muzzle = new THREE.Vector3(); g.armMuzzle(u, id, muzzle);
      g.busterAimPoint(u, muzzle, axis); axis.sub(muzzle).normalize();
    }
    for (let i = 0; i < 100; i++) {
      arm.heat = 0;
      g.spawnBolt(u, arm, id);
      intervals.add(arm.cool); offsets.add(bolt.dx);
      assert.ok(arm.cool >= nominal * 0.80 && arm.cool <= nominal * 1.20);
      const direction = new THREE.Vector3(bolt.dx, bolt.dy, bolt.dz);
      near(direction.length(), 1);
      // 139g retains the player's tight cone and widens enemy fire deliberately.
      assert.ok(direction.angleTo(axis) <= Math.atan(kinds.isHero(kind) ? LASER.spread : LASER.enemySpread) + 1e-8);
      near(arm.heat, tuning.laserHeatPerShot(kinds.isHero(kind)));
    }
    assert.ok(intervals.size > 90 && offsets.size > 90);
    robot.disposeRobot(u.rig);
  }
});

test("intro starts and refills to four enemies; normal gameplay does not title-refill", () => {
  const C = engineMethods(["seedAttract", "titleFill"]);
  const g = Object.assign(new C(), { screen: "title", enemies: [],
    clearEnemies() { this.enemies = []; },
    spawnEnemy(kind, x, z) { this.enemies.push({ kind, x, z, alive: true }); },
  });
  g.seedAttract();
  assert.equal(g.enemies.length, 4);
  g.titleFill(); assert.equal(g.enemies.length, 4);
  g.enemies[0].alive = false;
  g.titleFill(); assert.equal(g.enemies.filter(e => e.alive).length, 4);
  g.screen = "playing"; g.enemies = [];
  g.titleFill(); assert.equal(g.enemies.length, 0);
});

test("DOF is fixed at arena center only in the intro, including after mode changes", () => {
  const C = engineMethods(["draw"], { THREE, FIXED: tuning.FIXED, _look: new THREE.Vector3(), gameAudio: {updateLimbBreaks(){}} });
  let focus;
  const g = Object.assign(new C(), { screen: "title", player: { x: 6, y: 2, z: -9 },
    acc: 0, hasBody: () => false,
    rollPresentation: new (gameModule("rollPresentation.ts").RollPresentation)(),
    getupPresentation: new (gameModule("getupPresentation.ts").GetupPresentation)(),
    jointGas: new (gameModule("jointGas.ts").JointGasEffects)(new THREE.Scene()),
    dofOn: true, smaaOn: false, reducedMotion: false, focusGlobe: { size: 3.5, softness: 18, blur: 18 },
    dofPass: { configure(settings, center) { focus = center.clone(); } },
    bossPass: { configure() {} }, smaaPass: {},
    composer: { passes: [{ enabled: true }], render() {} }, updateMotionTrails() {},
  });
  for (const screen of ["title", "playing", "paused", "dead", "title"]) {
    g.screen = screen; g.draw();
    assert.deepEqual(focus.toArray(), screen === "title" ? [0, 1.3, 0] : [6, 3.3, -9]);
  }
});
