import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { FocusGlobePass } from "../src/game/focusGlobePass.ts";
import { ArenaLayerPass, BossLayerPass } from "../src/game/bossLayerPass.ts";
import { FOCUS_DEFAULTS, type FocusGlobeSettings } from "../src/game/focusGlobe.ts";

// Real color/depth/pixel checks. Isolated from the game; no production debug hooks.
const report = document.querySelector("#result")!;
try {
  const w = 960,
    h = 540;
  const renderer = new THREE.WebGLRenderer();
  renderer.setSize(w, h);
  document.body.append(renderer.domElement);
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(60, w / h, 0.08, 200);
  camera.position.set(0, 2, 12);
  camera.lookAt(0, 2, 0);
  const image = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const v = (x + y) % 2 ? 240 : 15;
      image.set([v, v, v, 255], (y * 64 + x) * 4);
    }
  const texture = new THREE.DataTexture(image, 64, 64);
  texture.needsUpdate = true;
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  const mat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
  function plane(x: number, z: number, size = 2) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    p.position.set(x, 2, z);
    scene.add(p);
    return p;
  }
  const player = plane(0, 0),
    side = plane(8, 0),
    far = plane(-8, -20, 5);
  player.layers.enable(1);
  side.layers.enable(1); // Actual game's shared robot layer.
  const boss = plane(3, 0);
  boss.layers.set(1);
  const occluder = plane(3, 1, 1);
  occluder.visible = false;
  const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType });
  const composer = new EffectComposer(renderer, target);
  composer.renderToScreen = false;
  const bossColor = new BossLayerPass(scene, camera);
  composer.addPass(new ArenaLayerPass(scene, camera, bossColor));
  bossColor.configure(boss);
  composer.addPass(bossColor);
  const pass = new FocusGlobePass(scene, camera);
  composer.addPass(pass);
  const center = new THREE.Vector3(0, 2, 0);
  function render(settings: Partial<FocusGlobeSettings> = {}, enabled = true, hasBoss = true) {
    pass.enabled = enabled;
    pass.configure({ ...FOCUS_DEFAULTS, ...settings }, center, hasBoss ? boss : null);
    composer.render();
    const data = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(composer.readBuffer, 0, 0, w, h, data);
    return data;
  }
  function difference(a: Uint8Array, b: Uint8Array, point: THREE.Vector3, radius = 12) {
    camera.updateMatrixWorld(true);
    const uv = point.clone().project(camera);
    const x0 = Math.round((uv.x * 0.5 + 0.5) * w),
      y0 = Math.round((uv.y * 0.5 + 0.5) * h);
    let sum = 0,
      count = 0;
    for (let y = y0 - radius; y <= y0 + radius; y++)
      for (let x = x0 - radius; x <= x0 + radius; x++) {
        if (x < 0 || x >= w || y < 0 || y >= h) continue;
        for (let c = 0; c < 3; c++) {
          const i = (y * w + x) * 4 + c;
          sum += Math.abs(a[i] - b[i]);
          count++;
        }
      }
    return count ? sum / count : NaN;
  }
  const checks: Record<string, boolean> = {},
    metrics: Record<string, number> = {};
  const sharp = render({}, false),
    blurred = render({ softness: 5 });
  metrics.playerDifference = difference(sharp, blurred, player.position);
  metrics.sideDifference = difference(sharp, blurred, side.position);
  metrics.bossDifference = difference(sharp, blurred, boss.position);
  checks["Player remains sharp despite sharing layer 1 with boss"] = metrics.playerDifference < 1;
  checks["Sideways distance blurs at identical camera depth"] = metrics.sideDifference > 10;
  checks["Boss stays blurred inside the clear globe"] = metrics.bossDifference > 10;
  const large = render({ size: 14, softness: 40, blur: 4 });
  checks["Largest globe / softest transition / lowest blur cannot focus boss"] =
    difference(sharp, large, boss.position) > 8;
  checks["Large focus area sharpens sideways object"] = difference(sharp, large, side.position) < 1;
  const noBoss = render({ size: 14 }, true, false);
  checks["Boss tag clears on scene exit"] = difference(sharp, noBoss, boss.position) < 1;
  occluder.visible = true;
  const occludedSharp = render({}, false),
    occluded = render({ size: 14 });
  checks["Boss behind a clear foreground object cannot blur it"] =
    difference(occludedSharp, occluded, occluder.position) < 1;
  occluder.visible = false;
  const soft = render({ softness: 40 }),
    hard = render({ softness: 5 });
  checks["Softness broadens the transition"] =
    difference(sharp, soft, side.position) < difference(sharp, hard, side.position);
  const weak = render({ blur: 4 }),
    strong = render({ blur: 28 });
  checks["Blur strength changes distant rendering"] = difference(weak, strong, far.position) > 1;
  let orbitPass = true;
  for (const yaw of [-0.6, 0, 0.6]) {
    camera.position.set(Math.sin(yaw) * 12, 5, Math.cos(yaw) * 12);
    camera.lookAt(center);
    const a = render({}, false),
      b = render();
    orbitPass &&= difference(a, b, player.position) < 1;
  }
  checks["Player remains sharp while orbiting and pitching"] = orbitPass;
  camera.position.set(0, 2, 12);
  camera.lookAt(center);
  const masks = [player.layers.mask, boss.layers.mask, camera.layers.mask];
  render();
  checks["Render preserves object and camera layers"] =
    masks.join() === [player.layers.mask, boss.layers.mask, camera.layers.mask].join();
  // Reproduce the split color passes at real GPU depth, using the production
  // Buster material settings and an unusually large boss silhouette.
  const bolt = new THREE.Group();
  function boltPart(size: number, color: number, opacity: number, focusDepth = false) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, size, size),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity,
        depthWrite: false, blending: THREE.AdditiveBlending }));
    mesh.userData.deferUntilBossDepth = true;
    if (focusDepth) mesh.userData.focusDepth = true;
    bolt.add(mesh);
    return mesh;
  }
  const sheath = boltPart(0.11, 0x7dff8a, 0.72),
    core = boltPart(0.045, 0xe8ffe8, 0.95, true);
  // Use modest light intensity so the ambient panel doesn't saturate green.
  const bossMat = new THREE.MeshBasicMaterial({ color: 0x331111 });
  boss.material = bossMat;
  bolt.position.set(3, 2, 0.7);
  scene.add(bolt);
  function greenSignal(data: Uint8Array, excess = true) {
    const uv = bolt.position.clone().project(camera);
    const x = Math.round((uv.x * 0.5 + 0.5) * w), y = Math.round((uv.y * 0.5 + 0.5) * h);
    let max = 0;
    for (let dy = -3; dy <= 3; dy++) {
      const i = ((y + dy) * w + x) * 4;
      max = Math.max(max, data[i + 1] - (excess ? data[i] : 0));
    }
    return max;
  }
  metrics.frontBuster = greenSignal(render({}, false));
  metrics.frontBusterWithFocus = greenSignal(render(), false);
  sheath.userData.deferUntilBossDepth = core.userData.deferUntilBossDepth = false;
  metrics.legacyBust = greenSignal(render({}, false));
  sheath.userData.deferUntilBossDepth = core.userData.deferUntilBossDepth = true;
  bolt.position.z = -0.7;
  metrics.hiddenBuster = greenSignal(render({}, false));
  metrics.hiddenBusterWithFocus = greenSignal(render());
  bolt.position.z = 0.7;
  occluder.visible = true;
  const occluderMat = new THREE.MeshBasicMaterial({ color: 0x331111 });
  occluder.material = occluderMat;
  metrics.arenaHiddenBuster = greenSignal(render());
  occluder.visible = false;
  checks["A Buster in front stays green over the boss, including with DoF"] =
    metrics.frontBuster > 15 && metrics.frontBusterWithFocus > 180 && metrics.legacyBust < 3;
  checks["The boss (and foreground arena geometry) still occlude a Buster behind them"] =
    metrics.hiddenBuster < 3 && metrics.hiddenBusterWithFocus < 3 && metrics.arenaHiddenBuster < 3;
  checks["Deferred Buster visibility is restored each frame"] = sheath.visible && core.visible;
  scene.remove(bolt);
  boss.material = occluder.material = mat;
  for (const part of [sheath, core]) {
    part.geometry.dispose();
    part.material.dispose();
  }
  bossMat.dispose();
  occluderMat.dispose();
  // Warm the shader, then synchronously finish each sample so timings include GPU work.
  function timing(enabled: boolean) {
    pass.enabled = enabled;
    const gl = renderer.getContext();
    composer.render();
    gl.finish();
    const samples: number[] = [];
    for (let i = 0; i < 12; i++) {
      const start = performance.now();
      composer.render();
      gl.finish();
      samples.push(performance.now() - start);
    }
    return samples.sort((a, b) => a - b)[6];
  }
  metrics.sharpFrameMs = timing(false);
  metrics.focusFrameMs = timing(true);
  renderer.info.autoReset = false;
  renderer.info.reset();
  composer.render();
  metrics.focusDrawCalls = renderer.info.render.calls;
  checks["Fixed small pass budget"] = metrics.focusDrawCalls <= 11;
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
  report.textContent = JSON.stringify(
    { passed: Object.values(checks).every(Boolean), checks, metrics },
    null,
    2,
  );
} catch (error) {
  report.textContent = String(error);
  throw error;
}
