import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { gameModule, engineMethods } from "./game-test-support.mjs";

const { JointGasEffects, JOINT_GAS } = gameModule("jointGas.ts");
const { buildRobot, detachLimb, attachLimb, attachTorso } = gameModule("robot.ts");
const { copyLimbs } = gameModule("unit.ts");
const { KINDS } = gameModule("kinds.ts");

function setup() {
  const scene = new THREE.Scene(), gas = new JointGasEffects(scene);
  const u = { rig: buildRobot("zeta"), limbs: copyLimbs(KINDS.zeta.hp, "zeta") };
  scene.add(u.rig.root);
  return { scene, gas, u };
}

test("121c gas emerges from the broken joint and follows translated/rotated sockets", () => {
  const { scene, gas, u } = setup();
  const anchor = u.rig.stumps.rightArm;
  u.limbs.rightArm.attached = false;
  const loose = detachLimb(u.rig, "rightArm", scene);
  gas.startLimb(u, "rightArm"); gas.tick(1/60);
  const first = gas.puffs.find(p => p.life > 0);
  assert.ok(first.position.distanceTo(anchor.getWorldPosition(new THREE.Vector3())) < 1e-6);
  const previous = first.position.clone();
  u.rig.root.position.set(5, 2, -7); u.rig.root.rotation.y = Math.PI/2;
  loose.position.set(100, 100, 100);
  gas.tick(.1);
  const at = anchor.getWorldPosition(new THREE.Vector3());
  assert.ok(gas.puffs.some(p => p.life > 0 && p.position.distanceTo(at) < 1e-6));
  assert.ok(first.position.distanceTo(previous) < 1, "released puffs must not teleport with the socket");
  assert.ok(gas.puffs.every(p => p.position.distanceTo(loose.position) > 20), "the flying limb is not the emitter");
  gas.dispose();
});

for (const hz of [30, 60, 144]) {
  test(`121c joint emission lasts 2.5 simulation seconds at ${hz} Hz and then clears`, () => {
    const { scene, gas, u } = setup();
    u.limbs.leftLeg.attached = false; detachLimb(u.rig, "leftLeg", scene);
    gas.startLimb(u, "leftLeg");
    const steps = Math.round(2.5 * hz);
    for (let i = 0; i < steps - 1; i++) gas.tick(1/hz);
    assert.equal(gas.activeEmitters, 1);
    gas.tick(0); assert.equal(gas.activeEmitters, 1, "pause must freeze the leak");
    gas.tick(1/hz); assert.equal(gas.activeEmitters, 0);
    for (let i = 0; i < hz; i++) gas.tick(1/hz);
    assert.equal(gas.mesh.count, 0); assert.equal(gas.mesh.visible, false);
    gas.dispose();
  });
}

test("121c grafting, removal and owner disposal stop emission; reset clears every puff", () => {
  const { scene, gas, u } = setup();
  u.limbs.rightArm.attached = false;
  const arm = detachLimb(u.rig, "rightArm", scene);
  gas.startLimb(u, "rightArm"); gas.tick(.1);
  attachLimb(u.rig.sockets.rightArm, arm);
  u.limbs.rightArm.attached = true;
  gas.tick(.1); assert.equal(gas.activeEmitters, 0);
  u.limbs.rightArm.attached = false; detachLimb(u.rig, "rightArm", scene);
  gas.startLimb(u, "rightArm"); gas.stopOwner(u); assert.equal(gas.activeEmitters, 0);
  gas.startLimb(u, "rightArm"); u.rig.root.removeFromParent(); gas.tick(.1);
  assert.equal(gas.activeEmitters, 0);
  gas.clear(); assert.equal(gas.mesh.count, 0); assert.ok(gas.puffs.every(p => p.life === 0));
  gas.dispose();
});

test("121c torso pop vents at the surviving pelvis; neck vents travel with dropped chest", () => {
  const { scene, gas, u } = setup();
  u.limbs.head.attached = false; detachLimb(u.rig, "head", scene);
  gas.startLimb(u, "head");
  u.limbs.torso.attached = false;
  const chest = detachLimb(u.rig, "torso", scene);
  gas.startLimb(u, "torso"); chest.position.x += 8; gas.tick(.1);
  assert.equal(gas.activeEmitters, 2);
  assert.ok(gas.puffs.some(p => p.life > 0 && p.position.x > 7));
  assert.ok(gas.puffs.some(p => p.life > 0 && Math.abs(p.position.x) < 1));
  gas.dispose();
});

test("121c chest grafts use the replacement shoulder, not stale original stump meshes", () => {
  const { scene, gas, u } = setup(), donor = buildRobot("beta");
  const old = u.rig.sockets.rightArm;
  detachLimb(u.rig, "torso", scene);
  attachTorso(u.rig, donor.torso);
  const socket = u.rig.sockets.rightArm;
  assert.notEqual(socket, old);
  u.limbs.rightArm.attached = false;
  socket.position.x += 4;
  gas.startLimb(u, "rightArm"); gas.tick(.1);
  const at = socket.localToWorld(new THREE.Vector3(0, -.06, 0));
  assert.ok(gas.puffs.some(p => p.life > 0 && p.position.distanceTo(at) < 1e-6));
  u.rig.sockets.rightArm = old;
  gas.tick(.1); assert.equal(gas.activeEmitters, 0);
  gas.dispose();
});

test("121c pool stays bounded under mass breaks and releases all GPU resources", () => {
  const scene = new THREE.Scene(), gas = new JointGasEffects(scene);
  const geometry = gas.mesh.geometry, material = gas.mesh.material, buffer = gas.mesh.instanceMatrix;
  const anchors = Array.from({length: 100}, () => { const a = new THREE.Object3D(); scene.add(a); return a; });
  for (let i = 0; i < 100; i++) { gas.start(anchors[i], anchors[i], () => true); gas.tick(.01); }
  assert.ok(gas.activeEmitters <= JOINT_GAS.emitters);
  assert.ok(gas.mesh.count > 0 && gas.mesh.count <= JOINT_GAS.particles);
  assert.equal(gas.mesh.geometry, geometry); assert.equal(gas.mesh.material, material);
  assert.equal(gas.mesh.instanceMatrix, buffer);
  assert.equal(scene.children.filter(o => o.isMesh).length, 2, "122d adds one bounded spark/glow draw");
  assert.equal(scene.children.filter(o => o.isLight).length, 2, "122d preallocates two shadowless joint lights");
  let freed = 0; geometry.addEventListener("dispose", () => freed++); material.addEventListener("dispose", () => freed++);
  gas.dispose(); gas.dispose(); assert.equal(freed, 2); assert.equal(gas.mesh.parent, null);
});

test("121c boss-sized socket jet stops on reattachment; warming is invisible and resets", () => {
  const scene = new THREE.Scene(), gas = new JointGasEffects(scene), spine = new THREE.Group();
  spine.scale.setScalar(3.2); scene.add(spine);
  let detached = true;
  gas.start(spine, spine, () => detached, 3.2, -2.85, 2.83, 0, -.35, -1, 0);
  gas.tick(.1);
  assert.ok(gas.puffs.some(p => p.life > 0 && Math.abs(p.position.x + 9.12) < 1e-6));
  detached = false; gas.tick(.1); assert.equal(gas.activeEmitters, 0);
  gas.warm(new THREE.PerspectiveCamera(), () => {
    assert.equal(gas.mesh.count, 1); assert.equal(gas.mesh.geometry.getAttribute("gasAlpha").getX(0), 0);
  });
  assert.equal(gas.mesh.count, 0); gas.dispose();
});

test("127g shield capacity is 150 for either equipped side and any carrier", () => {
  const Probe = engineMethods(["carryMax"]), g = new Probe(), player = {}, enemy = {};
  g.player = player;
  for (const u of [player, enemy]) for (const side of ["leftArm", "rightArm"]) {
    assert.equal(g.carryMax(u, side, "shield"), 150);
    assert.equal(g.carryMax(u, side, "punch"), KINDS.zeta.hp[side]);
  }
});

test("138g a flying piece carries a lighter share of the break smoke", () => {
  const { scene, gas, u } = setup();
  u.limbs.rightArm.attached = false;
  const loose = detachLimb(u.rig, "rightArm", scene);
  gas.startLimb(u, "rightArm");
  gas.startPiece(loose, u.rig.root.scale.x);
  gas.tick(0.2);
  assert.equal(gas.activeEmitters, 2);
  const piece = gas.vents.find(v => v.anchor === loose);
  assert.equal(piece.rate, 0.4);
  assert.ok(gas.puffs.some(p => p.life > 0 && p.position.distanceTo(loose.position) < 1e-6));
  scene.remove(loose);
  gas.tick(0.05);
  assert.equal(gas.vents.filter(v => v.anchor).length, 1);
  gas.dispose();
});
