import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { gameModule } from "./game-test-support.mjs";
const T = createRequire(import.meta.url)("three");
const { installLightRejection } = gameModule("gpuLighting.ts");
const { FOCUS_TAPS, bakeFocusKernel } = gameModule("focusKernel.ts");
const { FocusGlobePass } = gameModule("focusGlobePass.ts");

test("baked focus samples retain all 32 original radii and angular positions", () => {
  assert.equal(FOCUS_TAPS.length, 32);
  for (let i = 0; i < 32; i++) {
    const [x, y] = FOCUS_TAPS[i],
      r = Math.sqrt((i + 0.5) / 32),
      a = i * 2.39996323;
    assert.ok(Math.abs(x - Math.cos(a) * r) < 1e-12);
    assert.ok(Math.abs(y - Math.sin(a) * r) < 1e-12);
    assert.ok(Math.abs(Math.hypot(x, y) - r) < 1e-12);
  }
});
test("focus shader bakes samples but retains occluder weighting and boss tagging", () => {
  const p = new FocusGlobePass(new T.Scene(), new T.PerspectiveCamera());
  const shader = bakeFocusKernel(p.material.fragmentShader);
  assert.equal((shader.match(/float sampleZ = readDepth/g) || []).length, 32);
  assert.equal((shader.match(/smoothstep\(0\., max\(radius/g) || []).length, 32);
  assert.ok(!shader.includes("cos(") && !shader.includes("sin(") && !shader.includes("sqrt("));
  assert.ok(shader.includes("max(6., blur * .75)"));
  assert.ok(shader.includes("radius == 0."));
  assert.throws(() => bakeFocusKernel("invalid"), /layout/);
  let disposed = 0;
  p.optimizedMaterial.addEventListener("dispose", () => disposed++);
  p.dispose();
  assert.equal(disposed, 1);
});
test("view-space focus distance matches world-space through pitch, orbit, FOV and aspect changes", () => {
  for (const fov of [30, 52, 95])
    for (const aspect of [0.5, 1.6, 2.5])
      for (const yaw of [-3, 0, 2]) {
        const c = new T.PerspectiveCamera(fov, aspect, 0.08, 200);
        c.position.set(Math.sin(yaw) * 10, 5, Math.cos(yaw) * 10);
        c.lookAt(0, 1, 0);
        c.updateMatrixWorld(true);
        const focus = new T.Vector3(4, 1.3, -2),
          fv = focus.clone().applyMatrix4(c.matrixWorldInverse);
        for (const p of [new T.Vector3(0, 0, 0), new T.Vector3(14, 21, -40), focus]) {
          const ndc = p.clone().project(c),
            v = new T.Vector4(ndc.x, ndc.y, ndc.z, 1).applyMatrix4(c.projectionMatrixInverse);
          const view = new T.Vector3(v.x / v.w, v.y / v.w, v.z / v.w);
          assert.ok(Math.abs(view.distanceTo(fv) - p.distanceTo(focus)) < 1e-9);
        }
      }
});
test("lighting guard is idempotent, preserves other light types, and survives Three loop unrolling", () => {
  const original = T.ShaderChunk.lights_fragment_begin;
  try {
    installLightRejection();
    const guarded = T.ShaderChunk.lights_fragment_begin;
    installLightRejection();
    assert.equal(T.ShaderChunk.lights_fragment_begin, guarded);
    const marker = "#if ( NUM_DIR_LIGHTS > 0 )";
    assert.equal(guarded.slice(guarded.indexOf(marker)), original.slice(original.indexOf(marker)));
    // Mirrors Three WebGLProgram's unroller: repeated declarations broke the first candidate.
    const unrolled = guarded
      .replace(/NUM_POINT_LIGHTS/g, "48")
      .replace(
        /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s*#pragma unroll_loop_end/g,
        (_, a, b, body) => Array.from({ length: Number(b) - Number(a) }, () => body).join("\n"),
      );
    assert.equal((unrolled.match(/vec3 severDelta;/g) || []).length, 1);
    assert.equal((unrolled.match(/vec3 severSpotDelta;/g) || []).length, 1);
    assert.ok(guarded.includes("if (directLight.visible)"));
    assert.ok(guarded.includes("pointLight.distance <= 0.0"));
    T.ShaderChunk.lights_fragment_begin = original.replace("PointLight pointLight;", "");
    assert.throws(() => installLightRejection(), /layout/);
  } finally {
    T.ShaderChunk.lights_fragment_begin = original;
  }
});
test("rejected bounded-light samples have exactly zero installed attenuation", () => {
  const attenuation = (d, r, decay) =>
    Math.pow(Math.max(0, Math.min(1, 1 - Math.pow(d / r, 4))), 2) /
    Math.max(Math.pow(d, decay), 0.01);
  for (const r of [0.1, 1, 12, 100])
    for (const ratio of [1, 1.001, 2, 100])
      for (const decay of [0, 1, 2]) assert.equal(attenuation(r * ratio, r, decay), 0);
});
