import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import { gameModule } from "./game-test-support.mjs";

const { HijackAudio, HIJACK_FILE } = gameModule("hijackAudio.ts");
const { MUSIC_BUS } = gameModule("audio.ts");

test("the supplied hijack clip is the packaged file", () => {
  const bytes = fs.readFileSync("public/audio/hijack/sever-hijack.mp3");
  assert.equal(bytes.length, 68098);
  assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), "8ec8796989b3e98fba4f083eee93aaf5d27452f0e283d478264afedcfdf75702");
  assert.equal(HIJACK_FILE, "/audio/hijack/sever-hijack.mp3");
});

test("hijack plays the clip once at native pitch; a miss falls through", async t => {
  const calls = [];
  const ctx = {
    state: "running",
    sources: [],
    async decodeAudioData() { return { id: 1 }; },
    createGain() { const gain = { gain: { value: 0 }, connect(node) { this.into = node; }, disconnect() { this.dead = true; } }; return gain; },
    createBufferSource() {
      const source = { playbackRate: { value: 1 }, connect(node) { this.gain = node; }, disconnect() { this.dead = true; }, start() { this.started = true; }, stop() { this.onended?.(); } };
      this.sources.push(source);
      return source;
    },
  };
  const old = globalThis.fetch;
  globalThis.fetch = async url => { calls.push(url); return { ok: true, arrayBuffer: async () => new ArrayBuffer(4) }; };
  t.after(() => { globalThis.fetch = old; });
  const audio = new HijackAudio(ctx, {});
  assert.equal(audio.play({}, () => {}), false);
  assert.equal(await audio.preload(), true);
  assert.deepEqual(calls, [HIJACK_FILE]);
  let released = 0;
  const into = {};
  assert.equal(audio.play(into, () => { released++; }), true);
  const source = ctx.sources[0];
  assert.equal(source.started, true);
  assert.equal(source.playbackRate.value, 1);
  assert.equal(source.gain.gain.value, 1);
  assert.equal(source.gain.into, into);
  source.onended();
  assert.equal(released, 1);
  assert.equal(MUSIC_BUS, 0.648);
});

test("only the hijack uses the clip; the tackle keeps the thud", () => {
  const engine = fs.readFileSync("src/game/engine.ts", "utf8");
  const possess = engine.slice(engine.indexOf("private possessBody"), engine.indexOf("private startSlam"));
  assert.match(possess, /this\.sndU\(p\)\.hijack\(\)/);
  assert.equal(possess.includes(".heavy()"), false);
  const slam = engine.slice(engine.indexOf("private startSlam"), engine.indexOf("private enterRag"));
  assert.match(slam, /this\.sndU\(p\)\.heavy\(\)/);
  assert.equal(slam.includes(".hijack()"), false);
});
