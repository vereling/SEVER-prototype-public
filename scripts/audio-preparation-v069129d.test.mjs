import test from "node:test";
import assert from "node:assert/strict";
import { gameModule } from "./game-test-support.mjs";

const { GameAudio, AUDIO_PREPARE_TIMEOUT_MS, REVERB_LOW_CUT_HZ, roomMix } = gameModule("audio.ts");

function context() {
  const param = () => ({ value: 0, setTargetAtTime(value) { this.value = value; },
    setValueAtTime(value) { this.value = value; }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ connections: new Set(), connect(n) { this.connections.add(n); }, disconnect() { this.connections.clear(); } });
  const events = new Map();
  const ctx = { addEventListener(name, f) { events.set(name, f); }, removeEventListener(name, f) { if (events.get(name) === f) events.delete(name); },
    dispatch(name) { events.get(name)?.(); }, state: "suspended", currentTime: 0, sampleRate: 1000, destination: {},
    resumes: 0, decodes: 0, buffers: [], filters: [], convolvers: [], sources: [], panners: [],
    createGain: () => ({ ...node(), gain: param() }),
    createBiquadFilter() { const n = { ...node(), frequency: param(), Q: param() }; this.filters.push(n); return n; },
    createPanner() { const n = { ...node(), positionX: param(), positionY: param(), positionZ: param() }; this.panners.push(n); return n; },
    createConvolver() { const n = node(); this.convolvers.push(n); return n; },
    createBuffer(channels, length, sampleRate) {
      const data = Array.from({ length: channels }, () => new Float32Array(length).fill(.25));
      const buffer = { length, numberOfChannels: channels, sampleRate, duration: length / sampleRate, getChannelData: c => data[c] };
      this.buffers.push(buffer); return buffer;
    },
    async decodeAudioData() { this.decodes++; return this.createBuffer(2, 16, 1000); },
    createBufferSource() {
      const n = { ...node(), frequency: param(), playbackRate: { value: 1 },
        start() { n.started = true; }, stop(time) { if (time === undefined) { n.stopped = true; this.onended?.(); } } };
      this.sources.push(n); return n;
    },
    createOscillator() { return this.createBufferSource(); },
    resume() { this.resumes++; this.state = "running"; return Promise.resolve(); },
    close() { this.closed = true; return Promise.resolve(); },
  };
  return ctx;
}

function fixture(t, ctx = context()) {
  const previousWindow = globalThis.window, previousFetch = globalThis.fetch;
  const calls = [];
  let contexts = 0;
  globalThis.window = { AudioContext: class { constructor() { contexts++; return ctx; } } };
  globalThis.fetch = async (url, options) => { calls.push({ url, signal: options?.signal }); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; };
  t.after(() => { globalThis.window = previousWindow; globalThis.fetch = previousFetch; });
  return { audio: new GameAudio(), ctx, calls, contexts: () => contexts };
}

test("preparation is silent and idempotent; first gesture reuses buffers/graph without starting title music", async t => {
  const { audio, ctx, calls, contexts } = fixture(t);
  const preparation = audio.prepare();
  assert.equal(audio.prepare(), preparation);
  assert.equal(await preparation, "ready");
  assert.equal(await audio.prepare(), "ready");
  assert.equal(contexts(), 1);
  assert.equal(calls.length, 30); assert.equal(ctx.decodes, 30);
  assert.equal(ctx.sources.length, 0); assert.equal(ctx.resumes, 0);
  audio.resume(); audio.setMuted(false);
  assert.equal(ctx.resumes, 0, "visibility resume does not bypass first gesture");
  assert.equal(audio.master.gain.value, 0, "a browser with autoplay enabled still has a silent master");
  const buffers = ctx.buffers.length;
  audio.unlock(); audio.unlock();
  assert.equal(ctx.resumes, 1); assert.equal(ctx.sources.length, 0);
  assert.equal(ctx.buffers.length, buffers); assert.equal(ctx.decodes, 30); assert.equal(calls.length, 30);
  assert.equal(audio.master.gain.value, 1);
  assert.equal(audio.sfx.gain.value, 0.8505); assert.equal(audio.music.gain.value, 0.648);
  assert.ok(ctx.sources.every(n => n.started));
});

test("wet-input low cut leaves dry routing and pool reuse intact with134d clear-room tuning", async t => {
  const { audio, ctx } = fixture(t);
  await audio.prepare();
  assert.equal(ctx.filters.length, 1);
  const cut = ctx.filters[0], convolver = ctx.convolvers[0];
  assert.equal(cut.type, "highpass"); assert.equal(cut.frequency.value, REVERB_LOW_CUT_HZ);
  assert.equal(REVERB_LOW_CUT_HZ, 180); assert.equal(cut.Q.value, Math.SQRT1_2);
  assert.deepEqual([...audio.room.connections], [cut]); assert.deepEqual([...cut.connections], [convolver]);
  assert.equal(convolver.buffer.duration, 1.6);
  const wetOut = [...convolver.connections][0];
  assert.equal(wetOut.gain.value, .65); assert.deepEqual([...wetOut.connections], [audio.sfx]);
  const mix = roomMix(20), lease = audio.spatialPool.acquire({ x: 1, y: 2, z: 3 }, mix);
  const slot = audio.spatialPool.slots[0];
  assert.deepEqual([...slot.dry.connections], [audio.sfx]); assert.deepEqual([...slot.send.connections], [audio.room]);
  assert.equal(slot.dry.gain.value, mix.dry); assert.equal(slot.send.gain.value, mix.send);
  lease.release();
  const reused = audio.spatialPool.acquire({ x: 4, y: 2, z: 3 }, mix);
  assert.equal(reused.input, lease.input); reused.release();
  assert.equal(ctx.convolvers.length, 1);
});

test("an autoplay-enabled context cannot schedule silent title cues before the first gesture", async t => {
  const ctx = context(); ctx.state = "running";
  const { audio } = fixture(t, ctx);
  await audio.prepare();
  for (let i = 0; i < 20; i++) {
    audio.at(i, 1, 0).weaponHit("hammer"); audio.at(i, 1, 0).swing(); audio.ui();
  }
  assert.equal(ctx.sources.length, 0);
  assert.equal(audio.spatialPool.slots.length, 0);
  audio.unlock(); audio.at(0, 1, 0).weaponHit("hammer");
  assert.equal(ctx.sources.length, 1, "no title drone; first requested hit only");
});

test("individual sample failure is a completed fallback, preserving loaded pools without queued replay", async t => {
  const { audio, ctx } = fixture(t);
  const fetch = globalThis.fetch;
  globalThis.fetch = (url, options) => url.endsWith("jabber-1.wav") ? Promise.resolve({ ok: false }) : fetch(url, options);
  assert.equal(await audio.prepare(), "fallback");
  assert.equal(audio.hitAudio.buffers.jabber.length, 7); assert.equal(audio.hitAudio.buffers.hammer.length, 3);
  assert.equal(ctx.sources.length, 0);
  audio.unlock();
  audio.weaponHit("jabber");
  const source = ctx.sources.at(-1);
  assert.equal(source.playbackRate.value, 1); assert.equal([...source.connections][0].gain.value, .7);
});

test("decode that waits for a gesture cannot hang boot or publish late buffers/downmix after timeout", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { audio, ctx, calls } = fixture(t);
  const pending = [];
  ctx.decodeAudioData = () => new Promise(resolve => pending.push(resolve));
  const preparing = audio.prepare();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(pending.length, 30);
  const before = ctx.buffers.length;
  t.mock.timers.tick(AUDIO_PREPARE_TIMEOUT_MS);
  assert.equal(await preparing, "fallback");
  assert.ok(calls.every(call => call.signal.aborted));
  for (const resolve of pending) resolve({ length: 128, numberOfChannels: 2, sampleRate: 1000, getChannelData: () => new Float32Array(128) });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ctx.buffers.length, before, "no delayed mono allocation/conversion after boot abandoned decoding");
  assert.equal(audio.consumeVoice.buffer, null);
  assert.deepEqual(audio.hitAudio.buffers, { jabber: [], hammer: [] });
  assert.equal(ctx.sources.length, 0);
  audio.unlock(); audio.weaponHit("hammer");
  assert.equal(audio.voices, 2, "missing samples retain the existing two-component synthetic impact");
});

test("gesture-only context creation fails safely during prepare and retries from unlock", async t => {
  const { audio, ctx } = fixture(t);
  const warn = console.warn; console.warn = () => {}; t.after(() => { console.warn = warn; });
  let allowed = false, attempts = 0;
  globalThis.window.AudioContext = class { constructor() { attempts++; if (!allowed) throw Error("gesture required"); return ctx; } };
  assert.equal(await audio.prepare(), "fallback"); assert.equal(await audio.prepare(), "fallback");
  assert.equal(attempts, 1); assert.equal(audio.ctx, null);
  allowed = true; audio.unlock();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(attempts, 2); assert.equal(ctx.resumes, 1); assert.equal(ctx.sources.length, 0);
});

test("rejected resume is handled and cannot force playback or crash startup", async t => {
  const { audio, ctx } = fixture(t);
  await audio.prepare();
  ctx.resume = () => Promise.reject(Error("not allowed"));
  assert.doesNotThrow(() => audio.unlock());
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ctx.state, "suspended");
  assert.doesNotThrow(() => audio.at(1, 2, 3).weaponHit("hammer"));
  assert.equal(audio.voices, 0);
});

test("a running context can open the title fight; a suspended one stays quiet until a gesture", async t => {
  const running = context();
  running.state = "running";
  const { audio } = fixture(t, running);
  await audio.prepare();
  assert.equal(audio.master.gain.value, 0);
  audio.unlockIfRunning();
  assert.equal(audio.master.gain.value, 1);
  const suspended = context();
  const second = fixture(t, suspended);
  await second.audio.prepare();
  second.audio.unlockIfRunning();
  assert.equal(second.audio.master.gain.value, 0);
  second.audio.unlock();
  assert.equal(second.audio.master.gain.value, 1);
});


test("150d title waits for the first gesture, starts once, and late resume honors menu exit", async t => {
  const { audio, ctx } = fixture(t);
  await audio.prepare();
  audio.startTitleMusic();
  assert.equal(ctx.sources.length, 0);
  audio.unlock(); audio.unlock();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ctx.sources.length, 1);
  assert.equal(ctx.sources[0].loop, true);
  audio.stopTitleMusic();
  audio.setMuted(true); audio.setMuted(false); audio.resume();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ctx.sources.length, 1);
  assert.equal(ctx.sources[0].stopped, true);
});
test("150d autoplay-enabled title begins only after the explicit title start, not preparation", async t => {
  const ctx = context(); ctx.state = "running";
  const { audio } = fixture(t, ctx);
  await audio.prepare();
  assert.equal(ctx.sources.length, 0);
  audio.startTitleMusic();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ctx.sources.length, 1);
  audio.setMuted(true);
  assert.equal(ctx.sources[0].stopped, true);
  audio.setMuted(false);
  assert.equal(ctx.sources.length, 2);
  audio.stopTitleMusic();
});

test("155d title starts during boot before unrelated audio finishes and never restarts on boot completion", async t => {
  const running = context(); running.state = "running";
  const { audio, ctx, calls } = fixture(t, running);
  const mockFetch = globalThis.fetch;
  let unrelatedReady;
  const wait = new Promise(resolve => { unrelatedReady = resolve; });
  globalThis.fetch = async (...args) => {
    if (!args[0].includes("sever-title")) await wait;
    return mockFetch(...args);
  };

  audio.beginTitle();
  const loading = audio.prepare();
  let loaded = false; void loading.then(() => { loaded = true; });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(loaded, false);
  assert.equal(ctx.sources.length, 1);
  assert.ok(calls.every(({ url }) => url.includes("sever-title")));
  const first = ctx.sources[0];
  assert.equal(first.loop, true);
  unrelatedReady();
  assert.equal(await loading, "ready");
  audio.beginTitle(); // React/engine preparation may resume, not revisit title.
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(ctx.sources, [first]);
  assert.equal(first.stopped, undefined);
});

test("155d cold profile remains silent; a real browser-resume path can start during boot", async t => {
  const { audio, ctx } = fixture(t);
  audio.beginTitle();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ctx.sources.length, 0);
  assert.equal(ctx.resumes, 0, "startup does not force the browser to resume");
  audio.unlock();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ctx.sources.length, 1);
  audio.beginTitle();
  await audio.prepare();
  assert.equal(ctx.sources.length, 1);
  audio.stopTitleMusic();
  assert.equal(ctx.sources[0].stopped, true);
});

test("155d adopts a pre-hydration context and buffers; pending gesture resume starts the same title", async t => {
  const { audio, ctx, calls, contexts } = fixture(t);
  globalThis.window.__severTitleBoot = {
    takeContext: () => ctx,
    takeBytes: () => Promise.resolve([new ArrayBuffer(8), new ArrayBuffer(8)]),
  };
  audio.beginTitle();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ctx.sources.length, 0);
  assert.equal(contexts(), 0);
  assert.equal(calls.length, 0);
  assert.equal(ctx.decodes, 2);
  assert.equal(globalThis.window.__severTitleBoot, undefined);
  ctx.state = "running";
  ctx.dispatch("statechange");
  assert.equal(ctx.sources.length, 1);
  assert.equal(ctx.sources[0].loop, true);
});
