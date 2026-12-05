import assert from "node:assert/strict";
import { test } from "node:test";
import { crc32 } from "node:zlib";
import { DualSenseEffects, encodeDualSenseTriggers } from "../src/game/dualsense.ts";
import { HapticMix, hammerRumble } from "../src/game/haptics.ts";

test("legacy and modern Bluetooth reports combine triggers + motors with correct CRC and no audio/light writes", () => {
  for (const modern of [false, true]) {
    const report = encodeDualSenseTriggers(3, [32, 58], [.8, .4], modern);
    assert.equal(report[2], modern ? 0x0e : 0x0f);
    assert.equal(report[40], modern ? 4 : 0);
    assert.deepEqual([...report.slice(4, 6)], modern ? [102, 204] : [51, 102]);
    assert.equal(report[14], 58);
    assert.equal(report[25], 32);
    assert.equal(new DataView(report.buffer).getUint32(73, true), crc32(Uint8Array.from([0xa2, 0x31, ...report.slice(0, 73)])));
    assert.equal(report[3], 0);
    assert.deepEqual([...report.slice(6, 12)], [0,0,0,0,0,0]);
  }
});

test("hammer grows from a light spin to a sustained low rumble; footstep cannot erase it", () => {
  const mix = new HapticMix();
  const initial = hammerRumble(0, 0);
  const charged = hammerRumble(2.8, Math.PI);
  assert.ok(charged[0] > initial[0] * 3);
  assert.ok(charged[1] > initial[1] * 3);
  assert.deepEqual(hammerRumble(-1, 0), [0, 0]);
  mix.setHammer(charged);
  mix.cue("step", 100);
  assert.deepEqual(mix.read(100, .7), charged.map(x => x * .7));
  assert.deepEqual(mix.read(160, 1), charged);
  mix.setHammer(hammerRumble(-1, 0));
  assert.deepEqual(mix.read(180, 1), [0, 0]); // cancel
  mix.cue("release", 185);
  assert.ok(mix.read(185, 1)[0] > .6); // real launch
  assert.deepEqual(mix.read(185, 0), [0, 0]);
  assert.deepEqual(mix.read(310, 1), [0, 0]);
});

const turn = () => new Promise(resolve => setImmediate(resolve));
test("raw input does not require a Gamepad actuator; reset motors without dropping resistance and clear both on disconnect", async () => {
  const reports = [];
  const hid = new EventTarget();
  const device = {
    vendorId: 0x054c, productId: 0x0ce6, opened: false,
    collections: [{ outputReports: [{ reportId: 0x31 }] }],
    async receiveFeatureReport(id) {
      assert.equal(id, 0x20);
      const view = new DataView(new ArrayBuffer(63));
      view.setUint16(43, 0x0224, true);
      return view;
    },
    async open() { this.opened = true; },
    async close() { this.opened = false; },
    async sendReport(id, bytes) { assert.equal(id, 0x31); reports.push(bytes); },
  };
  hid.requestDevice = async () => [device];
  const effects = new DualSenseEffects(() => hid);
  await effects.connect();
  assert.ok(effects.supportsRumble());
  effects.update([false, false], [0, 0]);
  effects.update([true, false], [110, 0]);
  effects.setRumble(.55, .28);
  await turn();
  assert.equal(reports.at(-1)[40], 4);
  assert.equal(reports.at(-1)[25], 110);
  assert.ok(reports.at(-1)[5] > 130);
  effects.setRumble(0, 0);
  await turn();
  assert.equal(reports.at(-1)[25], 110);
  assert.equal(reports.at(-1)[5], 0);
  effects.setRumble(.55, .28);
  effects.neutralTriggers();
  await turn();
  assert.equal(reports.at(-1)[25], 0);
  assert.ok(reports.at(-1)[5] > 130);
  await effects.disconnect();
  assert.equal(reports.at(-1)[25], 0);
  assert.equal(reports.at(-1)[5], 0);
  assert.equal(device.opened, false);
});
