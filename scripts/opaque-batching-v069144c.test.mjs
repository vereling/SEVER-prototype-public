import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
// gameModule transpiles to CJS; use that same Three instance for callback identity.
const T = createRequire(import.meta.url)("three");
import { gameModule, engineMethods } from "./game-test-support.mjs";
const { OpaqueBatcher } = gameModule("opaqueBatcher.ts");
const { blendPose, capturePose, restorePose, makePoseSnap } = gameModule("poseBlend.ts");
const { warmArenaVariants } = gameModule("warmRender.ts");
function fixture() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.1, 100);
  camera.position.z = 12;
  camera.updateMatrixWorld();
  const geometry = new T.BoxGeometry(),
    material = new T.MeshPhongMaterial({ color: 0x468ace, emissive: 0x321000 });
  const a = new T.Mesh(geometry, material),
    b = new T.Mesh(geometry, material.clone());
  b.position.x = 2;
  scene.add(a, b);
  const batcher = new OpaqueBatcher(scene);
  return { scene, camera, geometry, a, b, batcher };
}
const proxy = (f) => f.scene.children.find((o) => o.userData.opaqueRenderBatch && o.visible);
const close = (a, b, eps = 1e-5) => {
  assert.equal(a.length, b.length);
  a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < eps, `${i}: ${x} != ${b[i]}`));
};

test("batching preserves sheared world transforms and exact inverse-transpose normals", () => {
  const f = fixture(),
    parent = new T.Group();
  parent.scale.set(2, 0.7, 1.3);
  parent.rotation.y = 0.4;
  f.scene.add(parent);
  parent.add(f.a, f.b);
  f.a.rotation.set(0.6, 0.2, -0.3);
  f.b.rotation.set(-0.2, 0.5, 0.3);
  f.batcher.begin(f.camera);
  assert.equal(f.batcher.sourceCount, 2);
  const p = proxy(f),
    mat = new T.Matrix4();
  for (const [i, m] of [f.a, f.b].entries()) {
    p.getMatrixAt(i, mat);
    close(mat.elements, m.matrixWorld.elements);
    const n = new T.Matrix3().getNormalMatrix(m.matrixWorld);
    close([...p.geometry.attributes.instanceNormal.array.slice(i * 9, i * 9 + 9)], n.elements);
  }
  assert.equal(f.a.layers.mask, 0);
  f.batcher.end();
  assert.equal(f.a.layers.mask, 1);
  assert.equal(p.visible, false);
  f.batcher.dispose();
});
test("independent color, heat and emissive intensity update without reallocating the batch", () => {
  const f = fixture();
  f.a.material.emissiveIntensity = 3;
  f.b.material.emissive.setRGB(0.1, 0.2, 0.3);
  f.b.material.emissiveIntensity = 5;
  f.batcher.begin(f.camera);
  const p = proxy(f),
    g = p.geometry,
    c = new T.Color();
  p.getColorAt(0, c);
  close(c.toArray(), f.a.material.color.toArray());
  close([...g.attributes.instanceEmissive.array.slice(3, 6)], [0.5, 1, 1.5]);
  f.batcher.end();
  f.a.material.color.setRGB(0.7, 0.2, 0.4);
  f.b.material.emissiveIntensity = 2;
  f.batcher.begin(f.camera);
  assert.equal(proxy(f).geometry, g);
  p.getColorAt(0, c);
  close(c.toArray(), [0.7, 0.2, 0.4]);
  close([...g.attributes.instanceEmissive.array.slice(3, 6)], [0.2, 0.4, 0.6]);
  f.batcher.dispose();
});
test("visibility, camera layers, mirroring, custom callbacks and unsupported materials fall back", () => {
  for (const change of [
    (m) => (m.material.transparent = true),
    (m) => (m.material.alphaTest = 0.2),
    (m) => (m.scale.x = -1),
    (m) => (m.onBeforeRender = () => {}),
    (m) => (m.material.onBeforeCompile = () => {}),
    (m) => m.layers.set(1),
    (m) => (m.visible = false),
    (m) => (m.material = new T.MeshStandardMaterial()),
    (m) => (m.material.stencilWrite = true),
  ]) {
    const f = fixture();
    change(f.b);
    f.batcher.begin(f.camera);
    assert.equal(f.batcher.sourceCount, 0);
    assert.equal(f.a.layers.mask, 1);
    f.batcher.dispose();
  }
  const f = fixture(),
    hidden = new T.Group();
  hidden.visible = false;
  hidden.add(f.b);
  f.scene.add(hidden);
  f.batcher.begin(f.camera);
  assert.equal(f.batcher.sourceCount, 0);
  f.batcher.dispose();
});
test("frustum rejection and source hierarchy are preserved without hiding child decorations", () => {
  const f = fixture(),
    label = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial());
  f.a.add(label);
  f.batcher.begin(f.camera);
  assert.equal(label.visible, true);
  assert.equal(label.layers.mask, 1);
  f.batcher.end();
  f.b.position.x = 1000;
  f.batcher.begin(f.camera);
  assert.equal(f.batcher.sourceCount, 0);
  assert.equal(f.a.layers.mask, 1);
  f.batcher.end();
  f.b.frustumCulled = false;
  f.batcher.begin(f.camera);
  assert.equal(f.batcher.sourceCount, 2);
  f.batcher.dispose();
});
test("same-count graft replacements and material edits are observed on the next draw", () => {
  const f = fixture();
  f.batcher.begin(f.camera);
  f.batcher.end();
  const old = f.b;
  const next = new T.Mesh(f.geometry, f.a.material.clone());
  next.position.x = -2;
  old.removeFromParent();
  f.scene.add(next);
  f.batcher.begin(f.camera);
  const p = proxy(f),
    mat = new T.Matrix4();
  p.getMatrixAt(1, mat);
  assert.equal(mat.elements[12], -2);
  f.batcher.end();
  next.material.shininess = 99;
  f.batcher.begin(f.camera);
  assert.equal(f.batcher.sourceCount, 0);
  f.batcher.end();
  next.material.shininess = f.a.material.shininess;
  f.batcher.begin(f.camera);
  assert.equal(f.batcher.sourceCount, 2);
  f.batcher.dispose();
});
test("unused proxies release their owned buffers without disposing source assets or shared textures", () => {
  const f = fixture(),
    texture = new T.Texture();
  f.a.material.map = f.b.material.map = texture;
  let original = 0,
    owned = 0;
  for (const r of [f.geometry, f.a.material, f.b.material, texture])
    r.addEventListener("dispose", () => original++);
  f.batcher.begin(f.camera);
  const p = proxy(f);
  p.geometry.addEventListener("dispose", () => owned++);
  p.material.addEventListener("dispose", () => owned++);
  f.batcher.end();
  f.a.removeFromParent();
  f.b.removeFromParent();
  f.batcher.begin(f.camera);
  f.batcher.end();
  assert.equal(owned, 2);
  assert.equal(original, 0);
  assert.equal(f.scene.children.filter((o) => o.userData.opaqueRenderBatch).length, 0);
  f.batcher.dispose();
  assert.equal(original, 0);
});
test("composer exceptions restore source masks, proxy visibility and matrix update settings", () => {
  const f = fixture(),
    C = engineMethods(["renderScene"]),
    e = new C();
  e.camera = f.camera;
  e.screen = "title";
  e.opaqueBatches = f.batcher;
  e.composer = {
    render() {
      assert.equal(f.a.layers.mask, 0);
      assert.equal(f.scene.matrixWorldAutoUpdate, false);
      throw Error("render probe");
    },
  };
  assert.throws(() => e.renderScene(), /render probe/);
  assert.equal(f.a.layers.mask, 1);
  assert.equal(f.scene.matrixWorldAutoUpdate, true);
  assert.equal(f.camera.matrixWorldAutoUpdate, true);
  assert.equal(proxy(f), undefined);
  f.batcher.dispose();
});
test("comparison bypass leaves sources alone and avoids creating proxy resources", () => {
  const f = fixture(),
    disabled = new OpaqueBatcher(f.scene, false);
  disabled.begin(f.camera);
  assert.equal(f.a.layers.mask, 1);
  assert.equal(proxy(f), undefined);
  disabled.dispose();
  f.batcher.dispose();
});
test("arena warmup excludes boss lights, exposes pooled effects and restores everything on failure", () => {
  const scene = new T.Scene(),
    boss = new T.Group(),
    lamp = new T.PointLight(),
    pool = new T.Mesh();
  boss.add(lamp);
  scene.add(boss, pool);
  pool.visible = false;
  const before = [];
  scene.traverse((o) => before.push([o, o.visible, o.frustumCulled]));
  assert.throws(
    () =>
      warmArenaVariants(scene, boss, () => {
        assert.equal(boss.visible, false);
        assert.equal(pool.visible, true);
        assert.equal(pool.frustumCulled, false);
        assert.equal(lamp.visible, true);
        throw Error("probe");
      }),
    /probe/,
  );
  for (const [o, visible, culled] of before) {
    assert.equal(o.visible, visible);
    assert.equal(o.frustumCulled, culled);
  }
});
test("unchanged rigid poses avoid Euler callbacks while changed and externally edited poses still restore", () => {
  const a = new T.Object3D(),
    prev = makePoseSnap(1),
    sim = makePoseSnap(1);
  a.rotation.set(0.2, 0.4, 0.1);
  capturePose([a], prev, 0, 0, 0, 0);
  capturePose([a], sim, 0, 0, 0, 0);
  const expected = a.quaternion.clone();
  let writes = 0;
  const original = a.quaternion._onChangeCallback;
  a.quaternion._onChange(() => {
    writes++;
    original();
  });
  for (let i = 0; i < 60; i++) {
    blendPose([a], prev, sim, i / 60);
    restorePose([a], sim);
  }
  assert.equal(writes, 0);
  a.rotation.z += 0.5;
  restorePose([a], sim);
  assert.ok(a.quaternion.angleTo(expected) < 1e-7);
  a.rotation.x += 0.7;
  capturePose([a], sim, 0, 0, 0, 0);
  const end = a.quaternion.clone();
  blendPose([a], prev, sim, 0.5);
  assert.ok(a.quaternion.angleTo(expected.clone().slerp(end, 0.5)) < 1e-7);
});
