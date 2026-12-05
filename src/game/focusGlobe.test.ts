import { it } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  FOCUS_DEFAULTS as s,
  focusBlur,
  normalizeFocus,
  loadFocus,
  saveFocus,
  FOCUS_STORAGE,
} from "./focusGlobe.ts";
import { FocusGlobePass } from "./focusGlobePass.ts";
import { BossLayerPass } from "./bossLayerPass.ts";

it("protects the player with a flat clear core and continuous gradual defocus", () => {
  assert.equal(focusBlur(0, s), 0);
  assert.equal(focusBlur(s.size, s), 0);
  assert.ok(focusBlur(s.size + 0.01, s) < 0.00001);
  let last = 0;
  for (let d = 0; d < 120; d += 0.1) {
    const v = focusBlur(d, s);
    assert.ok(v >= last && v <= s.blur);
    assert.ok(v - last < 0.25);
    last = v;
  }
  assert.ok(focusBlur(s.size + s.softness, s) > s.blur * 0.94);
});
it("every control has one predictable direction and the boss never becomes focused", () => {
  assert.ok(focusBlur(12, { ...s, size: 8 }) < focusBlur(12, s));
  assert.ok(focusBlur(12, { ...s, softness: 30 }) < focusBlur(12, s));
  assert.ok(focusBlur(12, { ...s, blur: 25 }) > focusBlur(12, s));
  for (let d = 0; d < 120; d++)
    assert.ok(focusBlur(d, { size: 14, softness: 40, blur: 4 }, true) >= 6);
});
it("ignores old settings and safely persists the three new controls", () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const data = new Map<string, string>([["sever-dof-settings-v1", '{"focusMode":"mastermind"}']]);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
    },
  });
  try {
    assert.deepEqual(loadFocus(), s);
    const value = { size: 8, softness: 26, blur: 12 };
    saveFocus(value);
    assert.deepEqual(loadFocus(), value);
    data.set(FOCUS_STORAGE, "broken");
    assert.deepEqual(loadFocus(), s);
    assert.deepEqual(normalizeFocus({ size: -9, softness: NaN, blur: 900 }), {
      size: 2.5,
      softness: 18,
      blur: 28,
    });
  } finally {
    if (old) Object.defineProperty(globalThis, "localStorage", old);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
it("reconstructs the same world positions after camera orbit, pitch, resize and translation", () => {
  const p = new THREE.Vector3(4, 1.3, -2),
    target = new THREE.Vector3(0, 1.3, 0);
  for (const aspect of [0.6, 1.78, 2.5])
    for (const yaw of [0, 1.5, 3]) {
      const c = new THREE.PerspectiveCamera(52, aspect, 0.08, 200);
      c.position.set(Math.sin(yaw) * 10, 5, Math.cos(yaw) * 10);
      c.lookAt(target);
      c.updateMatrixWorld(true);
      const ndc = p.clone().project(c),
        view = new THREE.Vector4(ndc.x, ndc.y, ndc.z, 1).applyMatrix4(c.projectionMatrixInverse);
      view.divideScalar(view.w).applyMatrix4(c.matrixWorld);
      assert.ok(new THREE.Vector3(view.x, view.y, view.z).distanceTo(p) < 1e-10);
    }
});
it("reuses render targets and releases the focus resources", () => {
  const pass = new FocusGlobePass(new THREE.Scene(), new THREE.PerspectiveCamera());
  const target = pass.depth;
  pass.setSize(800, 400);
  pass.setSize(400, 200);
  assert.equal(pass.depth, target);
  assert.equal(pass.bossDepth.width, 400);
  assert.equal(pass.material.uniforms.resolution.value.y, 200);
  let released = 0;
  pass.depth.addEventListener("dispose", () => released++);
  pass.bossDepth.addEventListener("dispose", () => released++);
  pass.material.addEventListener("dispose", () => released++);
  pass.dispose();
  assert.equal(released, 3);
});

it("renders only Mastermind with his original lighting layer, then restores visibility", () => {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera();
  const player = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  player.layers.enable(1);
  scene.add(player);
  const boss = new THREE.Group(),
    mesh = new THREE.Mesh(player.geometry, player.material);
  mesh.layers.set(1);
  boss.add(mesh);
  scene.add(boss);
  const lamp = new THREE.PointLight();
  lamp.layers.set(1);
  scene.add(lamp);
  const pass = new BossLayerPass(scene, camera);
  pass.configure(boss);
  const buffer = new THREE.WebGLRenderTarget(10, 10);
  let seen = 0;
  const renderer = {
    autoClear: true,
    getRenderTarget: () => null,
    setRenderTarget() {},
    render() {
      seen++;
      assert.equal(player.visible, false);
      assert.equal(mesh.visible, true);
      assert.equal(lamp.visible, true);
      assert.equal(camera.layers.mask, 2);
    },
  } as unknown as THREE.WebGLRenderer;
  pass.render(renderer, buffer, buffer);
  assert.equal(seen, 1);
  assert.equal(player.visible, true);
  assert.equal(camera.layers.mask, 1);
  assert.equal(renderer.autoClear, true);
  renderer.render = () => {
    throw Error("test draw failure");
  };
  assert.throws(() => pass.render(renderer, buffer, buffer));
  assert.equal(player.visible, true);
  assert.equal(camera.layers.mask, 1);
  pass.dispose();
  buffer.dispose();
  player.geometry.dispose();
  (player.material as THREE.Material).dispose();
});
