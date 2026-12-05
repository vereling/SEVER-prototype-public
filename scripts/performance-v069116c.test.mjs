import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const { GameAudio, roomMix } = gameModule("audio.ts");
const { SpatialAudioPool, SPATIAL_AUDIO_CAPACITY } = gameModule("spatialAudio.ts");
const { HitAudio } = gameModule("hitAudio.ts");
const { warmRenderVariants } = gameModule("warmRender.ts");

function context() {
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
  const node = () => ({ connections: new Set(), connect(n) { this.connections.add(n); }, disconnect() { this.connections.clear(); } });
  const ctx = { state: "running", currentTime: 0, sampleRate: 1000, panners: [], sources: [], convolvers: [],
    createGain: () => ({ ...node(), gain: param() }),
    createBiquadFilter: () => ({ ...node(), frequency: param(), Q: param() }),
    createPanner() { const n = { ...node(), positionX: param(), positionY: param(), positionZ: param() }; this.panners.push(n); return n; },
    createConvolver() { const n = node(); this.convolvers.push(n); return n; },
    createBuffer: (channels, length, sampleRate) => ({ duration: length / sampleRate, getChannelData: () => new Float32Array(length) }),
    createBufferSource() {
      const n = { ...node(), playbackRate: { value: 1 }, frequency: param(),
        start() { if (ctx.failStart) throw Error("start rejected"); },
        stop(time) { if (time === undefined) this.onended?.(); }, onended: null };
      this.sources.push(n); return n;
    },
    createOscillator() { return this.createBufferSource(); },
  };
  return ctx;
}
function fixture() {
  const a = new GameAudio(), ctx = context();
  a.ctx = ctx; a.sfx = ctx.createGain(); a.noise = {}; a.buildRoom();
  a.hitAudio = new HitAudio(ctx, a.sfx);
  a.hitAudio.buffers.jabber = [{}]; a.hitAudio.buffers.hammer = [{}];
  return { a, ctx };
}

test("muted, suspended and budget-rejected synths allocate no spatial graph or sources", () => {
  const { a, ctx } = fixture();
  for (const mode of ["muted", "suspended", "full"]) {
    a.muted = mode === "muted"; ctx.state = mode === "suspended" ? "suspended" : "running"; a.voices = mode === "full" ? 19 : 0;
    for (let i = 0; i < 100; i++) a.at(i, 1, 0).swing();
    assert.equal(ctx.panners.length, 0); assert.equal(ctx.sources.length, 0); assert.equal(a.cue, null);
  }
});

test("pool is bounded, holds a slot for every source, reuses it and preserves the valley mix", () => {
  const ctx = context(), output = ctx.createGain(), room = ctx.createGain(), pool = new SpatialAudioPool(ctx, output, room);
  const leases = Array.from({ length: SPATIAL_AUDIO_CAPACITY }, (_, i) => pool.acquire({ x: i, y: 2, z: -3 }, roomMix(20)));
  assert.ok(leases.every(Boolean));
  assert.equal(pool.acquire({ x: 99, y: 2, z: 0 }, roomMix(1)), null);
  const sourceDone = leases[0].retain(); leases[0].release(); leases[0].release();
  assert.equal(pool.acquire({ x: 99, y: 2, z: 0 }, roomMix(1)), null, "a playing source still owns the slot");
  sourceDone(); sourceDone();
  const next = pool.acquire({ x: 99, y: 2, z: 0 }, roomMix(1));
  assert.equal(next.input, leases[0].input);
  assert.equal(ctx.panners.length, SPATIAL_AUDIO_CAPACITY);
  const slot = pool.slots[0], mix = roomMix(1);
  assert.equal(slot.panner.positionX.value, 99); assert.equal(slot.panner.rolloffFactor, .25);
  assert.equal(slot.panner.panningModel, "HRTF"); assert.equal(slot.filter.frequency.value, mix.lowpass);
  assert.equal(slot.dry.gain.value, mix.dry); assert.equal(slot.send.gain.value, mix.send);
  next.release(); for (const lease of leases) lease.release();
  assert.ok(pool.slots.every(s => s.refs === 0 && s.dry.connections.size === 0 && s.send.connections.size === 0));
});

test("multi-source cues, completed samples, stealing and reset release slots exactly once", () => {
  const { a, ctx } = fixture();
  a.at(1, 2, 3).glass();
  const sources = [...ctx.sources], slot = a.spatialPool.slots[0];
  assert.ok(sources.length > 2); assert.equal(slot.refs, sources.length);
  for (const s of sources.slice(0, -1)) s.onended();
  assert.equal(slot.refs, 1, "delayed last component retains the position");
  sources.at(-1).onended(); assert.equal(slot.refs, 0); assert.equal(a.voices, 0);
  for (let i = 0; i < 100; i++) { a.at(i, 0, 0).swing(); ctx.sources.at(-1).onended(); }
  assert.equal(ctx.panners.length, 1);
  for (let i = 0; i < 30; i++) a.at(i, 0, 0).weaponHit("jabber");
  assert.equal(a.hitAudio.active.size, 8);
  assert.equal(a.spatialPool.slots.filter(s => s.refs > 0).length, 8);
  assert.ok(ctx.panners.length <= 9, "one spare is sufficient while the oldest sample is stolen");
  a.at(0, 0, 0).heavy(); a.stopWeaponHits(); a.stopWeaponHits();
  assert.equal(a.voices, 0); assert.equal(a.activeSynths.size, 0); assert.equal(a.hitAudio.active.size, 0);
  assert.ok(a.spatialPool.slots.every(s => s.refs === 0));
  assert.equal(ctx.convolvers.length, 1, "all cues share the authored room tail");
});

test("failed source starts, fallback and mute cannot leak references or replay stale sound", () => {
  const { a, ctx } = fixture();
  ctx.failStart = true;
  a.at(1, 2, 3).heavy(); a.at(1, 2, 3).weaponHit("hammer");
  assert.equal(a.voices, 0); assert.equal(a.activeSynths.size, 0);
  assert.ok(a.spatialPool.slots.every(s => s.refs === 0));
  ctx.failStart = false; a.hitAudio.buffers.hammer = [];
  a.at(1, 2, 3).weaponHit("hammer");
  assert.equal(a.voices, 2, "unloaded sample uses the original two-component heavy synth");
  assert.equal(a.spatialPool.slots.filter(s => s.refs > 0).length, 1);
  a.setMuted(true); assert.equal(a.voices, 0);
  const count = ctx.sources.length; a.at(0, 0, 0).weaponHit("hammer"); a.setMuted(false);
  assert.equal(ctx.sources.length, count); assert.ok(a.spatialPool.slots.every(s => s.refs === 0));
});

test("warm-up visits hidden surfaces without changing lights, poses or final visibility, even on failure", () => {
  const root = new THREE.Group(), body = new THREE.Group(), mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()), light = new THREE.PointLight(0xff0000, 40);
  root.add(body, light); body.add(mesh); body.visible = false; mesh.visible = false; light.visible = false; body.position.y = -40;
  const original = root.toJSON();
  assert.throws(() => warmRenderVariants(root, () => {
    assert.ok(body.visible && mesh.visible); assert.equal(mesh.frustumCulled, false);
    assert.equal(light.visible, false); assert.equal(light.intensity, 40); assert.equal(body.position.y, -40);
    throw Error("draw failed");
  }), /draw failed/);
  assert.deepEqual(root.toJSON(), original);
  mesh.geometry.dispose(); mesh.material.dispose();
});

test("title listener uses the final orbit camera before draw, including return from gameplay", () => {
  const calls = [], Probe = engineMethods(["present", "updateAudioListener"], {
    THREE, pulseSteam() {}, gameAudio: { hear(p, f, u) { calls.push({ p: p.clone(), f: f.clone(), u: u.clone() }); } },
  });
  const e = Object.assign(new Probe(), { screen: "title", hasBody: () => false, camera: new THREE.PerspectiveCamera(),
    bossListenerForward: new THREE.Vector3(), bossListenerUp: new THREE.Vector3(),
    renderGovernor: { scale: 1 }, timer: { getElapsed: () => 0 }, steamPhase: 0,
    driveTitleCamera() { this.camera.position.set(4, 9, -13); this.camera.lookAt(0, 0, 0); },
    draw() { assert.deepEqual(calls.at(-1).p.toArray(), this.camera.position.toArray()); },
  });
  e.camera.position.set(90, 1, 90); e.present(1 / 60);
  assert.equal(calls.length, 1); assert.ok(calls[0].f.distanceTo(e.camera.getWorldDirection(new THREE.Vector3())) < 1e-9);
});
