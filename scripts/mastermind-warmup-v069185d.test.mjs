import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { gameModule, gameSource } from "./game-test-support.mjs";

const { WarmRobotPrograms } = gameModule("warmRender.ts");
const { trackRenderTree, disposeRenderTree } = gameModule("renderResources.ts");
const { Mastermind, MASTERMIND } = gameModule("mastermind.ts");

test("warm program owner preserves Phong materials but not rigs or other resources", () => {
  const scene = new THREE.Scene(), rig = new THREE.Group();
  const geo = new THREE.BoxGeometry(), phong = new THREE.MeshPhongMaterial(), basic = new THREE.MeshBasicMaterial();
  const calls = { geo: 0, phong: 0, basic: 0 };
  geo.addEventListener("dispose", () => calls.geo++);
  phong.addEventListener("dispose", () => calls.phong++);
  basic.addEventListener("dispose", () => calls.basic++);
  rig.add(new THREE.Mesh(geo, [phong, basic]), new THREE.Mesh(geo, phong));
  scene.add(rig);
  trackRenderTree(rig);
  const keeper = new WarmRobotPrograms();
  keeper.retain(rig);
  keeper.retain(rig); // duplicate geometry/material paths do not need another lease
  disposeRenderTree(rig);
  assert.equal(rig.parent, null);
  assert.deepEqual(calls, { geo: 1, phong: 0, basic: 1 });
  keeper.dispose();
  keeper.dispose();
  assert.deepEqual(calls, { geo: 1, phong: 1, basic: 1 });
});

test("horizon-only update keeps the authored rise gate and does not resample buried limbs", () => {
  const boss = new Mastermind(new THREE.Scene());
  const player = new THREE.Vector3();
  boss.start(.4, 16);
  const originalPose = boss.body.position.clone();
  const reveal = MASTERMIND.wait + MASTERMIND.swell + MASTERMIND.hold;
  for (let i = 0; i < 200; i++) boss.update(.1, player, true, null, true);
  assert.equal(boss.elapsed, reveal);
  assert.equal(boss.body.visible, false);
  assert.ok(boss.body.position.equals(originalPose));
  assert.ok(boss.rim.intensity > 0, "the horizon cue still reaches full brightness");
  boss.update(.1, player);
  assert.equal(boss.body.visible, true);
  boss.dispose();
});

test("loading exercises boss focus and batched/unbatched passes before restoring the title pose", () => {
  const engine = gameSource("engine.ts");
  const boot = engine.slice(engine.indexOf('label: "Warming Mastermind"'), engine.indexOf('label: "Preparing first frame"'));
  assert.ok(boot.includes("this.warmMastermindFrame(false)"));
  assert.ok(boot.includes("this.warmMastermindFrame(true)"));
  const method=engine.slice(engine.indexOf("private warmMastermindFrame"),engine.indexOf("private renderScene"));
  for (const token of [
    "bossStandTime()", "boss.update(0", "warmRenderVariants(this.scene",
    "this.renderScene(pack)", "boss.start(this.camYaw, this.arena.radius)",
  ]) assert.ok(method.includes(token), token);
  assert.ok(method.indexOf("this.dofPass.configure") < method.indexOf("this.renderScene"));
  assert.match(engine, /this\.mastermind\?\.active && this\.mastermind\.body\.visible/);
});
