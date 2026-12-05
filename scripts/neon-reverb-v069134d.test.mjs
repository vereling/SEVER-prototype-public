import test from 'node:test';
import assert from 'node:assert/strict';
import { gameModule } from './game-test-support.mjs';
const { GameAudio, roomMix, REVERB_SECONDS, REVERB_RETURN_GAIN, REVERB_LOW_CUT_HZ } = gameModule('audio.ts');

function fixture(rate) {
  const nodes = [], buffers = [];
  const node = (kind, extra = {}) => {
    const n = { kind, outputs: [], connect(to) { this.outputs.push(to); }, ...extra };
    nodes.push(n); return n;
  };
  const ctx = { sampleRate: rate,
    createBuffer(channels, length, sampleRate) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      const b = { duration: length / sampleRate, length, sampleRate, getChannelData: c => data[c] };
      buffers.push(b); return b;
    },
    createConvolver: () => node('convolver'),
    createGain: () => node('gain', { gain: { value: 1 } }),
    createBiquadFilter: () => node('filter', { frequency: { value: 0 }, Q: { value: 0 } }),
  };
  const audio = new GameAudio(); audio.ctx = ctx; audio.sfx = { existing: 'sfx' };
  audio.buildRoom(); return { audio, nodes, buffer: buffers[0] };
}
function seed(t) {
  const old = Math.random; let state = 134;
  Math.random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 2 ** 32; };
  t.after(() => { Math.random = old; });
}
function energy(data, start, end) {
  let sum = 0; for (let i = start; i < end; i++) sum += data[i] ** 2; return sum / (end - start);
}

test('clear distance filtering preserves the existing dry gain and send envelopes', () => {
  for (const distance of [-20, 0, 1, 8, 20, 1000]) {
    const t = Math.min(1, Math.max(0, (distance - .8) / 18));
    const k = t * t * (3 - 2 * t), mix = roomMix(distance);
    assert.equal(mix.dry, 1 - k * .42);
    assert.equal(mix.send, .12 + k * 1.05);
    assert.ok(mix.lowpass >= 10500 && mix.lowpass <= 16000);
  }
  assert.equal(roomMix(20).lowpass, 10500, 'far impacts retain high-frequency definition');
});

test('one wet-only highpass/convolver path with reduced return gain and no direct-bus change', t => {
  seed(t);
  const { audio, nodes, buffer } = fixture(48000);
  const conv = nodes.find(n => n.kind === 'convolver');
  const cut = nodes.find(n => n.kind === 'filter');
  assert.equal(REVERB_LOW_CUT_HZ, 180);
  assert.equal(cut.type, 'highpass'); assert.equal(cut.frequency.value, 180);
  assert.deepEqual(audio.room.outputs, [cut]); assert.deepEqual(cut.outputs, [conv]);
  const out = conv.outputs[0];
  assert.equal(out.gain.value, REVERB_RETURN_GAIN); assert.ok(REVERB_RETURN_GAIN < .85);
  assert.deepEqual(out.outputs, [audio.sfx]); assert.deepEqual(audio.sfx, { existing: 'sfx' });
  assert.equal(conv.buffer, buffer); assert.equal(buffer.duration, REVERB_SECONDS);
  audio.buildRoom(); assert.equal(nodes.filter(n => n.kind === 'convolver').length, 1);
});

test('production impulse is stereo, finite, bounded and decays smoothly at common sample rates', t => {
  seed(t);
  for (const rate of [44100, 48000, 96000]) {
    const { buffer } = fixture(rate);
    assert.equal(buffer.length, Math.floor(rate * 1.6));
    for (let ch = 0; ch < 2; ch++) {
      const d = buffer.getChannelData(ch); let peak = 0;
      for (const v of d) { assert.ok(Number.isFinite(v)); peak = Math.max(peak, Math.abs(v)); }
      assert.ok(peak > .35 && peak <= .480001);
      assert.equal(d[0], 0);
      assert.ok(Math.abs(d.at(-1)) < .000001, 'tail tapers instead of abrupt truncation');
      assert.ok(energy(d, Math.floor(rate * 1.5), d.length) < energy(d, Math.floor(rate * .3), Math.floor(rate * .35)) * .01);
    }
    assert.notDeepEqual(buffer.getChannelData(0), buffer.getChannelData(1), 'stereo time offsets and independent diffusion');
  }
});

test('diffuse tail has substantial treble rather than the former heavily smoothed wash', t => {
  seed(t);
  const rate = 48000, { buffer } = fixture(rate), d = buffer.getChannelData(0);
  // A tap-free tail window isolates diffusion. First-difference energy is a
  // frequency-weighted brightness proxy, not a claim of listening quality.
  let power = 0, differences = 0;
  for (let i = rate * .3; i < rate * .35; i++) { power += d[i] ** 2; differences += (d[i] - d[i - 1]) ** 2; }
  assert.ok(differences / power > .5, `tail brightness proxy ${differences / power}`);
});
