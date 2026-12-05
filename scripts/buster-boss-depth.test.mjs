import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const { ArenaLayerPass, BossLayerPass } = gameModule("bossLayerPass.ts");
const { FocusGlobePass } = gameModule("focusGlobePass.ts");
const Engine = engineMethods(["makeLaserBeam"], { THREE: T, tagLight() {} });

function fixture() {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera();
  const bossRoot = new T.Group(), actor = new T.Mesh(new T.BoxGeometry(2, 2, 1), new T.MeshBasicMaterial());
  const bossPlate = new T.Mesh(actor.geometry, actor.material);
  actor.position.z = -3;
  actor.visible = false;
  bossPlate.layers.set(1);
  bossPlate.position.z = -6;
  bossRoot.add(bossPlate);
  scene.add(bossRoot, actor);
  const engine = new Engine();
  engine.scene = scene;
  engine.makeLaserSizzle = () => new T.Group();
  const bolt = engine.makeLaserBeam(), [sheath, core] = bolt.children;
  scene.add(bolt);
  const boss = new BossLayerPass(scene, camera), arena = new ArenaLayerPass(scene, camera, boss);
  const target = new T.WebGLRenderTarget(32, 32);
  boss.configure(bossRoot);
  bolt.visible = true;
  const release = () => {
    target.dispose(); boss.dispose();
    for (const mesh of [actor, sheath, core]) {
      mesh.geometry.dispose(); mesh.material.dispose();
    }
  };
  return { scene, camera, bossRoot, actor, bossPlate, bolt, sheath, core, boss, arena, target, release };
}

test("real Buster draws after both opaque layers and only passes at its true depth", () => {
  const f = fixture();
  const { scene, camera, bolt, sheath, core, boss, arena, target, actor, bossRoot, bossPlate } = f;
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1));
  ray.layers.enableAll(); // Camera masks have already been applied per pass.
  let depth, drawn, log, currentTarget;
  // Render just the center ray with the actual Three geometry, visibility and
  // camera layer masks. Model the shared render target's standard depth test.
  const renderer = {
    autoClear: true, autoClearColor: true, autoClearDepth: true, autoClearStencil: true,
    getRenderTarget: () => currentTarget, setRenderTarget: t => currentTarget = t,
    clear() { depth = Infinity; },
    render() {
      scene.updateMatrixWorld(true);
      const objects = [];
      scene.traverseVisible(o => { if (o.isMesh && o.layers.test(camera.layers)) objects.push(o); });
      log.push(objects);
      assert.equal(currentTarget, target);
      for (const { object: { material, id }, distance } of ray.intersectObjects(objects, false)) {
        if (material.depthTest && distance > depth + 1e-7) continue;
        if (material.depthWrite) depth = distance;
        drawn.add(id);
      }
    },
  };
  const frame = (z) => {
    bolt.position.z = z;
    drawn = new Set(); log = []; depth = Infinity;
    arena.render(renderer, target, target); boss.render(renderer, target, target);
    return [drawn.has(sheath.id), drawn.has(core.id)];
  };
  try {
    assert.ok(sheath.material.depthTest && core.material.depthTest);
    assert.ok(!sheath.material.depthWrite && !core.material.depthWrite);
    assert.deepEqual(frame(-4), [true, true]);
    assert.deepEqual(log, [[], [bossPlate], [sheath, core]], "Buster must draw once with combined depth");
    assert.deepEqual(frame(-8), [false, false]);
    actor.visible = true;
    assert.deepEqual(frame(-4), [false, false], "arena foreground remains an occluder");
    assert.ok(sheath.visible && core.visible && bossPlate.visible);
    bossRoot.visible = false;
    actor.visible = false;
    assert.deepEqual(frame(-4), [true, true]);
    assert.deepEqual(log, [[sheath, core]], "no extra draw with inactive boss");
  } finally { f.release(); }
});

test("only the actual Buster core participates in the scene focus depth, not the boss mask", () => {
  const f = fixture();
  const { scene, camera, bossRoot, target, sheath, core, bossPlate } = f;
  const focus = new FocusGlobePass(scene, camera);
  focus.configure({ size: 3.5, softness: 18, blur: 18 }, new T.Vector3(), bossRoot);
  let currentTarget;
  const draws = [];
  const renderer = {
    autoClear: true,
    getClearAlpha: () => 1, getClearColor: c => c.set(0), setClearColor() {},
    getRenderTarget: () => currentTarget, setRenderTarget: t => currentTarget = t, clear() {},
    render(s, c) {
      if (currentTarget === target) return; // full-screen focus quad
      const visible = [];
      s.traverseVisible(o => { if (o.isMesh && o.layers.test(c.layers)) visible.push(o); });
      draws.push(visible);
    },
  };
  try {
    focus.render(renderer, target, target);
    assert.deepEqual(draws, [[bossPlate], [bossPlate, core]]);
    assert.ok(sheath.visible && core.visible && bossPlate.visible);
  } finally { focus.dispose(); f.release(); }
});
