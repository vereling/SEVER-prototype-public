// Opt-in Bluetooth input, adaptive triggers and compatible rumble.
import type { Rumble } from "./haptics";
const SONY = 0x054c;
const PRODUCT = [0x0ce6, 0x0df2]; // DualSense and DualSense Edge
const BT_REPORT = 0x31;

type HidCollection = {
  outputReports?: readonly { reportId: number }[];
  inputReports?: readonly { reportId: number }[];
  children?: readonly HidCollection[];
};
type HidDevice = {
  vendorId: number;
  productId: number;
  collections: readonly HidCollection[];
  opened: boolean;
  open(): Promise<void>;
  close(): Promise<void>;
  receiveFeatureReport?(id: number): Promise<DataView>;
  sendReport(id: number, bytes: Uint8Array): Promise<void>;
  addEventListener?(type: string, listener: EventListener): void;
  removeEventListener?(type: string, listener: EventListener): void;
};
type HidProvider = EventTarget & {
  requestDevice(options: { filters: { vendorId: number; productId: number }[] }): Promise<HidDevice[]>;
};
type TriggerPair = readonly [left: number, right: number];
const NEUTRAL: TriggerPair = [0, 0];
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let bit = 0; bit < 8; bit++) i = (i >>> 1) ^ ((i & 1) ? 0xedb88320 : 0);
  return i;
});

/** 77 payload bytes; WebHID sends the report ID separately. Trigger offsets and CRC
 * follow the DualSense Bluetooth report documented by nondebug/dualsense and Linux hid-playstation.
 * With rumble omitted, only trigger flags are set. Audio, microphone and LEDs are untouched.
 */
export function encodeDualSenseTriggers(sequence: number, [left, right]: TriggerPair, rumble?: Rumble, rumbleV2 = false) {
  const bytes = new Uint8Array(77);
  bytes[0] = (sequence & 15) << 4;
  bytes[1] = 0x10;
  bytes[2] = 0x0c;
  if (rumble) {
    // Match SDL and hid-playstation: legacy mode selects bit 0, newer
    // firmware selects flag2 bit 2. Both set haptics-select in flag0.
    bytes[2] |= rumbleV2 ? 0x02 : 0x03;
    if (rumbleV2) bytes[40] |= 0x04;
    const motor = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * (rumbleV2 ? 255 : 127));
    bytes[4] = motor(rumble[1]);
    bytes[5] = motor(rumble[0]);
  }
  const write = (offset: number, strength: number) => {
    if (!(strength > 0)) return;
    bytes[offset] = 0x01;       // continuous resistance
    bytes[offset + 1] = 0x40;   // avoid the resting/dead-zone portion of the pull
    bytes[offset + 2] = Math.min(150, Math.round(strength));
  };
  write(12, right);
  write(23, left);
  let crc = 0xffffffff;
  const add = (byte: number) => { crc = (crc >>> 8) ^ (crcTable[(crc ^ byte) & 255] ?? 0); };
  add(0xa2);
  add(BT_REPORT);
  for (let i = 0; i < 73; i++) add(bytes[i]!);
  new DataView(bytes.buffer).setUint32(73, (crc ^ 0xffffffff) >>> 0, true);
  return bytes;
}

export function isDualSensePad(id: string) {
  // Chromium commonly exposes either the VID/PID pair, or the Sony device name.
  return /dualsense|054c.*(?:0ce6|0df2)/i.test(id);
}

export type ControllerPad = Pick<Gamepad, "id" | "index" | "axes" | "buttons"> & {
  vibrationActuator?: GamepadHapticActuator;
};

const RAW_INDEX = -1;
const rawButtons = (value: number, digital = false): GamepadButton => ({
  value, pressed: digital || value >= 0.5, touched: digital || value > 0,
});

// Bluetooth packet layouts: compact 0x01 and full 0x31. WebHID strips the
// report ID from data. Only read gameplay fields, not motion, battery or mic.
export function decodeDualSenseBluetoothInput(id: number, data: DataView): ControllerPad | undefined {
  const compact = id === 0x01 && data.byteLength === 9;
  if (!compact && !(id === BT_REPORT && data.byteLength === 77)) return;
  const direction = data.getUint8(compact ? 4 : 8);
  const shoulders = data.getUint8(compact ? 5 : 9);
  const system = data.getUint8(compact ? 6 : 10);
  const hat = direction & 15;
  const digital = (x: number | boolean) => rawButtons(x ? 1 : 0);
  const axis = (i: number) => {
    const b = data.getUint8(i + (compact ? 0 : 1));
    return b >= 128 ? (b - 128) / 127 : (b - 128) / 128;
  };
  return {
    id: "DualSense Bluetooth (direct)", index: RAW_INDEX,
    axes: [axis(0), axis(1), axis(2), axis(3)],
    buttons: [
      digital(direction & 0x20), digital(direction & 0x40),
      digital(direction & 0x10), digital(direction & 0x80),
      digital(shoulders & 1), digital(shoulders & 2),
      rawButtons(data.getUint8(compact ? 7 : 5) / 255, !!(shoulders & 4)),
      rawButtons(data.getUint8(compact ? 8 : 6) / 255, !!(shoulders & 8)),
      digital(shoulders & 16), digital(shoulders & 32), digital(shoulders & 64), digital(shoulders & 128),
      digital(hat === 0 || hat === 1 || hat === 7), digital(hat >= 3 && hat <= 5),
      digital(hat >= 5 && hat <= 7), digital(hat >= 1 && hat <= 3),
      digital(system & 1), digital(system & 2),
    ],
  };
}

function isBluetoothCollection(collection: HidCollection): boolean {
  return !!collection.outputReports?.some((r) => r.reportId === BT_REPORT)
    || !!collection.inputReports?.some((r) => r.reportId === BT_REPORT)
    || (collection.children?.some(isBluetoothCollection) ?? false);
}

function padActive(pad: ControllerPad) {
  return pad.buttons.some((b) => b?.pressed || (b?.value ?? 0) >= 0.5)
    || pad.axes.some((axis) => Math.abs(axis) > 0.18);
}

/** Replace the one matching idle native feed, never sum both Sony feeds. */
export function mergeDualSenseInput(
  native: readonly (ControllerPad | null)[] | undefined, raw: ControllerPad | undefined,
): readonly (ControllerPad | null)[] | undefined {
  if (!raw) return native;
  const matches = (native ?? []).filter((p): p is ControllerPad =>
    !!p && (isDualSensePad(p.id) || p.id === "Wireless Controller"));
  if (matches.length > 1 || (matches[0] && padActive(matches[0]))) return native;
  if (!matches[0]) return [...(native ?? []), raw];
  return (native ?? []).map(p => p === matches[0] ? { ...raw, vibrationActuator: p.vibrationActuator } : p);
}

function provider(): HidProvider | undefined {
  return typeof navigator === "undefined" ? undefined : (navigator as Navigator & { hid?: HidProvider }).hid;
}

export type DualSenseStatus = "off" | "connecting" | "ready" | "unavailable" | "disconnected";

export class DualSenseEffects {
  private device?: HidDevice;
  private status: DualSenseStatus = "off";
  private listeners = new Set<() => void>();
  private sequence = 0;
  private revision = 0;
  private queue: Promise<void> = Promise.resolve();
  private desired: TriggerPair = NEUTRAL;
  private motors?: Rumble;
  private motorAt = 0;
  private rumbleV2 = false;
  private eligible: [boolean, boolean] = [false, false];
  private provider?: HidProvider;
  private timer?: ReturnType<typeof setTimeout>;
  private activeAt = 0;
  private outputReady = false;
  private latestInput?: ControllerPad;
  private latestAt = -Infinity;
  private seenInput = false;

  private readonly getProvider: () => HidProvider | undefined;
  constructor(getProvider = provider) { this.getProvider = getProvider; }

  getSnapshot = () => this.status;
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  supported = () => !!this.getProvider();
  hasDirectInput = () => this.seenInput;
  hasTriggerOutput = () => this.outputReady;
  supportsRumble = () => !!this.device && this.status === "ready" && this.outputReady;

  setRumble(strong: number, weak: number) {
    if (!this.supportsRumble()) return;
    const last = this.motors;
    if (!strong && !weak && !last) return;
    if (strong || weak) this.motorAt = performance.now();
    if (last?.[0] === strong && last?.[1] === weak) return;
    this.motors = [strong, weak];
    void this.enqueue(this.desired, strong === 0 && weak === 0);
    this.watchdog();
  }
  getDirectInput(now = performance.now()) {
    return this.device && now - this.latestAt <= 250 ? this.latestInput : undefined;
  }
  clearInput = () => {
    this.latestInput = undefined;
    this.latestAt = -Infinity;
  };
  private onInput = (event: Event) => {
    const { device, reportId, data } = event as Event & {device: HidDevice; reportId: number; data: DataView};
    if (device !== this.device || !data || (typeof document !== "undefined" && (document.hidden || !document.hasFocus()))) return;
    const sample = decodeDualSenseBluetoothInput(reportId, data);
    if (!sample) return;
    this.latestInput = sample;
    this.latestAt = performance.now();
    if (!this.seenInput) {
      this.seenInput = true;
      this.setStatus(this.status);
    }
  };

  private setStatus(status: DualSenseStatus) {
    this.status = status;
    for (const listener of this.listeners) listener();
  }

  private onDisconnect = (event: Event) => {
    if ((event as Event & { device: HidDevice }).device !== this.device) return;
    void this.detach("disconnected");
  };

  async connect() {
    const hid = this.getProvider();
    if (!hid || this.status === "connecting" || this.device) return;
    this.setStatus("connecting");
    const generation = ++this.revision;
    try {
      const devices = await hid.requestDevice({ filters: PRODUCT.map(productId => ({ vendorId: SONY, productId })) });
      if (generation !== this.revision) return;
      const selected = devices.find((d) => d.vendorId === SONY && PRODUCT.includes(d.productId)
        && d.collections.some(isBluetoothCollection));
      if (!selected) {
        this.setStatus(devices.length ? "unavailable" : "off");
        return;
      }
      await this.queue; // an earlier disconnect may still be resetting and closing
      if (generation !== this.revision) return;
      if (!selected.opened) await selected.open();
      if (generation !== this.revision) { await selected.close(); return; }
      this.provider = hid;
      hid.addEventListener("disconnect", this.onDisconnect);
      this.device = selected;
      this.outputReady = true;
      this.rumbleV2 = selected.productId === 0x0df2;
      // Feature report 0x20 has firmware at byte 43 with WebHID's report ID stripped.
      // Legacy remains the safe fallback when feature reads are unavailable.
      if (!this.rumbleV2 && selected.receiveFeatureReport) {
        try {
          const fw = await selected.receiveFeatureReport(0x20);
          if (this.device !== selected || generation !== this.revision) return;
          this.rumbleV2 = fw.byteLength >= 45 && fw.getUint16(43, true) >= 0x0224;
        } catch { /* the classic flag is still usable */ }
      }
      selected.addEventListener?.("inputreport", this.onInput);
      this.sequence = 0;
      this.eligible = [false, false];
      // Always neutralize before reporting connected, including after a reconnect.
      await this.enqueue(NEUTRAL, true);
      if (this.device === selected && generation === this.revision) this.setStatus("ready");
    } catch {
      if (generation === this.revision) await this.detach("unavailable");
    }
  }

  private enqueue(pair: TriggerPair, mustSend = false) {
    const device = this.device;
    const revision = this.revision;
    const motors = this.motors;
    if (!device) return Promise.resolve();
    this.queue = this.queue.then(async () => {
      if (this.device !== device || revision !== this.revision ||
          (!mustSend && (pair !== this.desired || motors !== this.motors))) return;
      await device.sendReport(BT_REPORT, encodeDualSenseTriggers(this.sequence++, pair, motors, this.rumbleV2));
    }).catch(() => {
      // Some environments expose input but refuse writes. Do not drop working
      // controls when adaptive trigger output itself is unavailable.
      if (this.device === device && revision === this.revision) {
        this.outputReady = false;
        this.setStatus(this.status);
      }
    });
    return this.queue;
  }

  private setTriggers(pair: TriggerPair) {
    if (pair[0] === this.desired[0] && pair[1] === this.desired[1]) return;
    this.desired = pair;
    // Mandatory resets cannot be coalesced past a later gameplay effect.
    void this.enqueue(pair, pair[0] === 0 && pair[1] === 0);
  }

  update(held: readonly [boolean, boolean], resistance: TriggerPair) {
    if (this.status !== "ready" || !this.outputReady) return;
    if (!held[0]) this.eligible[0] = true;
    if (!held[1]) this.eligible[1] = true;
    this.setTriggers([
      held[0] && this.eligible[0] ? resistance[0] : 0,
      held[1] && this.eligible[1] ? resistance[1] : 0,
    ]);
    // Watchdog is refreshed by live samples without recreating a timer every frame.
    if (this.desired[0] || this.desired[1]) {
      this.activeAt = performance.now();
      this.watchdog();
    }
  }

  private watchdog() {
    if (this.timer === undefined) this.timer = setTimeout(this.checkActive, 130);
  }

  private checkActive = () => {
    this.timer = undefined;
    const now = performance.now();
    if (this.motors?.some(Boolean) && now - this.motorAt >= 120) this.setRumble(0, 0);
    if (this.desired.some(Boolean) && now - this.activeAt >= 290) this.neutralTriggers();
    if (this.desired.some(Boolean) || this.motors?.some(Boolean)) this.watchdog();
  };

  neutralTriggers() {
    this.eligible = [false, false];
    this.setTriggers(NEUTRAL);
  }

  neutral() {
    this.eligible = [false, false];
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    if (!this.desired.some(Boolean) && !this.motors?.some(Boolean)) return;
    this.desired = NEUTRAL;
    if (this.motors) this.motors = NEUTRAL;
    void this.enqueue(NEUTRAL, true);
  }

  disconnect = () => this.detach("off");

  private async detach(status: DualSenseStatus) {
    const device = this.device;
    const last = this.queue;
    this.device = undefined;
    device?.removeEventListener?.("inputreport", this.onInput);
    this.clearInput();
    this.seenInput = false;
    this.outputReady = false;
    ++this.revision;
    const rumbleWasUsed = this.motors !== undefined;
    const rumbleV2 = this.rumbleV2;
    this.neutral();
    this.motors = undefined;
    this.provider?.removeEventListener("disconnect", this.onDisconnect);
    this.provider = undefined;
    this.setStatus(status);
    if (!device?.opened) return;
    // Serialize reset behind any pending write. Chain it into the live queue
    // so a quick reconnect cannot arm triggers before the old handle is closed.
    const sequence = this.sequence++;
    const finish = last.then(async () => {
      try { await device.sendReport(BT_REPORT, encodeDualSenseTriggers(sequence, NEUTRAL, rumbleWasUsed ? NEUTRAL : undefined, rumbleV2)); } catch { /* absent */ }
      try { if (device.opened) await device.close(); } catch { /* absent */ }
    });
    this.queue = finish;
    await finish;
  }
}

export const dualSenseEffects = new DualSenseEffects();

/** Shared by the engine and controller-operated menus. */
export function readControllerPads() {
  if (typeof navigator === "undefined") return undefined;
  let native: readonly (Gamepad | null)[] | undefined;
  try { native = navigator.getGamepads?.(); } catch { /* embedded context may deny Gamepad */ }
  const focused = typeof document === "undefined" || (!document.hidden && document.hasFocus());
  return mergeDualSenseInput(native, focused ? dualSenseEffects.getDirectInput() : undefined);
}
