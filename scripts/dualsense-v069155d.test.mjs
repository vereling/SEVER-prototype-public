import assert from "node:assert/strict";
import { test } from "node:test";
import { crc32 } from "node:zlib";
import { DualSenseEffects, encodeDualSenseTriggers, isDualSensePad } from "../src/game/dualsense.ts";

const turn = () => new Promise(resolve => setImmediate(resolve));
function mock(selected = true, reportId = 0x31) {
  const reports = [];
  const device = {
    vendorId: 0x054c, productId: 0x0ce6,
    collections: [{ outputReports: [], children: [{ outputReports: [{ reportId }] }] }],
    opened: false,
    async open() { this.opened = true; },
    async close() { this.opened = false; },
    async sendReport(id, bytes) { assert.equal(id, 0x31); reports.push(bytes); },
  };
  const hid = new EventTarget();
  hid.requestDevice = async ({ filters }) => {
    assert.deepEqual(filters, [{ vendorId: 0x054c, productId: 0x0ce6 }, { vendorId: 0x054c, productId: 0x0df2 }]);
    return selected ? [device] : [];
  };
  return { hid, device, reports };
}
const trigger = (bytes) => [bytes[23], bytes[12]];
test("Bluetooth output has correct CRC, sequence wrap, trigger offsets, and no unrelated flags", () => {
  const bytes = encodeDualSenseTriggers(17, [55, 400]);
  assert.equal(bytes.length, 77);
  assert.deepEqual([...bytes.slice(0, 4)], [0x10, 0x10, 0x0c, 0]);
  assert.deepEqual([...bytes.slice(12, 15)], [1, 0x40, 150]);
  assert.deepEqual([...bytes.slice(23, 26)], [1, 0x40, 55]);
  assert.equal(new DataView(bytes.buffer).getUint32(73, true),
    crc32(Uint8Array.from([0xa2, 0x31, ...bytes.slice(0, 73)])));
});
test("safe no-op if unavailable, canceled, or a wired-only collection is selected", async () => {
  const missing = new DualSenseEffects(() => undefined);
  assert.equal(missing.supported(), false);
  await missing.connect();
  assert.equal(missing.getSnapshot(), "off");
  const canceled = mock(false);
  const none = new DualSenseEffects(() => canceled.hid);
  await none.connect();
  assert.equal(none.getSnapshot(), "off");
  const wired = mock(true, 2);
  const notBluetooth = new DualSenseEffects(() => wired.hid);
  await notBluetooth.connect();
  assert.equal(notBluetooth.getSnapshot(), "unavailable");
  assert.equal(wired.device.opened, false);
});
test("neutral before connection, arm independently after release, clear on reset and reconnect", async () => {
  const { hid, device, reports } = mock();
  const effects = new DualSenseEffects(() => hid);
  await effects.connect();
  assert.equal(effects.getSnapshot(), "ready");
  assert.deepEqual(reports.map(trigger), [[0, 0]]);
  effects.update([true, true], [110, 110]); // held across connect: never arm
  await turn();
  assert.equal(reports.length, 1);
  effects.update([false, false], [0, 0]);
  effects.update([true, false], [110, 110]);
  await turn();
  assert.deepEqual(trigger(reports.at(-1)), [1, 0]);
  effects.update([true, false], [110, 0]); // no redundant writes
  await turn();
  assert.equal(reports.length, 2);
  effects.neutral();
  effects.update([true, true], [110, 110]); // held across pause: still neutral
  await turn();
  assert.deepEqual(trigger(reports.at(-1)), [0, 0]);
  effects.update([false, false], [0, 0]);
  effects.update([false, true], [110, 90]);
  await turn();
  assert.deepEqual(trigger(reports.at(-1)), [0, 1]);
  const disconnection = Object.assign(new Event("disconnect"), { device });
  hid.dispatchEvent(disconnection);
  await turn();
  assert.equal(effects.getSnapshot(), "disconnected");
  assert.deepEqual(trigger(reports.at(-1)), [0, 0]);
  await effects.connect();
  assert.equal(effects.getSnapshot(), "ready");
  assert.deepEqual(trigger(reports.at(-1)), [0, 0]);
  await effects.disconnect();
});
test("recognizes standard PlayStation pad labels without misidentifying others", () => {
  assert.equal(isDualSensePad("DualSense Wireless Controller"), true);
  assert.equal(isDualSensePad("Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)"), true);
  assert.equal(isDualSensePad("Xbox Wireless Controller"), false);
  assert.equal(isDualSensePad("Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 05c4)"), false);
});
