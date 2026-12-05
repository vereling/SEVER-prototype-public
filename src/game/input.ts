import { PAD_BACK } from "./padMenu";
import { HapticMix, QUIET, type HapticCue, type Rumble } from "./haptics";
import {
  type ActionId,
  type Bind,
  actionHas,
  applyBind,
  defaultBinds,
  loadBinds,
  saveBinds,
  stockBinds,
} from "./binds";
import { dualSenseEffects, isDualSensePad, readControllerPads, type ControllerPad } from "./dualsense";

function radialDeadzone(x: number, y: number, dz = 0.18) {
  const m = Math.hypot(x, y);
  if (m < dz) return { x: 0, y: 0 };
  const scale = (m - dz) / (1 - dz) / m;
  return { x: x * scale, y: y * scale };
}

/** Right-stick look per frame at full deflection. Doubled from 22 / 16. */
export const STICK_LOOK_X = 44;
export const STICK_LOOK_Y = 32;

export class Input {
  keys = new Set<string>();
  private override: string[] | null = null;
  mouseDx = 0;
  mouseDy = 0;
  touchMoveX = 0;
  touchMoveY = 0;
  touchLookX = 0;
  touchLookY = 0;
  lookDrag = false;
  pointerLocked = false;
  binds = loadBinds();
  listening: ActionId | null = null;
  uiBlock = false;

  private downX = 0;
  private downY = 0;
  private downT = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dragging = false;
  private lookPointer: number | null = null;
  private midDown = false;

  attackEdge = false;
  attackRelease = false;
  attackDown = false;
  heavyEdge = false;
  heavyRelease = false;
  heavyDown = false;
  dodgeEdge = false;
  jumpEdge = false;
  sprintDown = false;
  pauseEdge = false;
  pauseHeld = false;
  lockExitEdge = false;
  leavePreviewEdge = false;
  startEdge = false;
  confirmEdge = false;
  laserDown = false;
  laserEdge = false;
  useEdge = false;
  useDown = false;
  useSide: "left" | "right" | null = null;
  testBodySlot = 0;

  private lmbDown = false;
  private rmbDown = false;
  private touchLeft = false;
  private touchHeavy = false;
  private touchLaser = false;
  private prevAttack = false;
  private prevHeavy = false;
  private prevDodge = false;
  private prevJump = false;
  private prevPause = false;
  private lockExit = false;
  private leavePreview = false;
  private prevStart = false;
  private prevConfirm = false;
  private prevLaser = false;
  private prevUse = false;
  private prevDigits = 0;
  private touchUse = false;
  private touchUseLeft = false;
  private touchSprint = false;
  private padDown = new Set<number>();
  private padBindCancel = false;
  consumePadBindCancel() {
    const canceled = this.padBindCancel;
    this.padBindCancel = false;
    return canceled;
  }
  private activePad?: ControllerPad;
  private sensePad?: ControllerPad;
  private padFocused = false;
  private rumbleAt = -Infinity;
  private rumbleStrength = 0.7;
  private haptics = new HapticMix();
  private lastRumble: Rumble = QUIET;
  private lastActuator?: GamepadHapticActuator;
  private directRumble = false;
  private manualRumbleUntil = 0;
  private padBrand: "ps" | "xbox" | "both" = "both";
  private readonly padFlavorListeners = new Set<() => void>();
  padFlavor = () => this.padBrand;
  subscribePadFlavor = (fn: () => void) => {
    this.padFlavorListeners.add(fn);
    return () => { this.padFlavorListeners.delete(fn); };
  };

  private setPadFlavor(flavor: "ps" | "xbox" | "both") {
    if (flavor === this.padBrand) return;
    this.padBrand = flavor;
    for (const fn of this.padFlavorListeners) fn();
  }

  restoreControllerRumble() {
    try {
      const value = localStorage.getItem("sever.rumbleStrength");
      if (value !== null && Number.isFinite(Number(value))) this.rumbleStrength = Math.max(0, Math.min(1, Number(value)));
    } catch { /* settings can remain session-only */ }
  }
  controllerRumble = () => this.rumbleStrength;
  setControllerRumble(value: number) {
    if (!Number.isFinite(value)) return;
    this.rumbleStrength = Math.max(0, Math.min(1, value));
    try { localStorage.setItem("sever.rumbleStrength", String(this.rumbleStrength)); } catch { /* unavailable */ }
    if (!this.rumbleStrength) this.stopHaptics();
  }

  private stopHaptics() {
    this.haptics.clear();
    this.manualRumbleUntil = 0;
    this.clearRumbleRoute();
  }

  private clearRumbleRoute() {
    if (this.directRumble) dualSenseEffects.setRumble(0, 0);
    try { void this.lastActuator?.reset?.().catch(() => {}); } catch { /* unavailable */ }
    this.lastActuator = undefined;
    this.directRumble = false;
    this.lastRumble = QUIET;
    this.rumbleAt = -Infinity;
  }

  clearControllerEffects() {
    this.stopHaptics();
    dualSenseEffects.neutral();
  }

  feedback(kind: HapticCue) {
    if (!this.padFocused || document.hidden || !this.rumbleStrength) return;
    this.haptics.cue(kind, performance.now());
  }

  testControllerRumble() {
    const pad = this.activePad ?? readControllerPads()?.find(pad => !!pad?.vibrationActuator) ?? undefined;
    const now = performance.now();
    this.manualRumbleUntil = now + 270;
    this.feedback("test");
    this.flushHaptics(now, pad);
  }

  menuFeedback(kind: "menu" | "select", pad: ControllerPad | undefined) {
    if (!pad) return;
    this.feedback(kind);
    this.flushHaptics(performance.now(), pad);
  }

  updateControllerHaptics(hammer: Rumble = QUIET) {
    this.haptics.setHammer(hammer);
    this.flushHaptics(performance.now(), this.activePad ?? this.sensePad);
  }

  private flushHaptics(now: number, pad: ControllerPad | undefined) {
    if (!this.padFocused || document.hidden || !this.rumbleStrength) return;
    const manualTest = this.manualRumbleUntil > now;
    const direct = dualSenseEffects.supportsRumble() && (manualTest || (!!pad &&
      (isDualSensePad(pad.id) || pad.id === "Wireless Controller")));
    const actuator = direct ? undefined : pad?.vibrationActuator ??
      (manualTest ? this.lastActuator : undefined);
    if (this.directRumble !== direct || actuator !== this.lastActuator) {
      this.clearRumbleRoute();
      this.directRumble = direct;
      this.lastActuator = actuator;
    }
    if (!direct && !actuator?.playEffect) return;
    const [low, high] = this.haptics.read(now, this.rumbleStrength);
    const [wasLow, wasHigh] = this.lastRumble;
    if (!low && !high) {
      if (!wasLow && !wasHigh) return;
      this.lastRumble = QUIET;
      if (direct) dualSenseEffects.setRumble(0, 0);
      else try { void actuator?.reset?.().catch(() => {}); } catch { /* unavailable */ }
      return;
    }
    const elapsed = now - this.rumbleAt;
    const changed = Math.abs(low - wasLow) >= .012 || Math.abs(high - wasHigh) >= .012;
    if (wasLow || wasHigh) {
      if (elapsed < 28) return;
      if (!changed && elapsed < 65) return;
    }
    this.rumbleAt = now;
    this.lastRumble = [low, high];
    if (direct) dualSenseEffects.setRumble(low, high);
    else try {
      void actuator?.playEffect("dual-rumble", { duration: 90, strongMagnitude: low, weakMagnitude: high }).catch(() => {});
    } catch { /* unsupported haptics never blocks gameplay */ }
  }

  updateAdaptiveTriggers(left: number, right: number, enabled = true) {
    if (dualSenseEffects.getSnapshot() !== "ready") return;
    const pad = this.sensePad;
    if (!enabled || !pad || !this.padFocused || document.hidden) {
      dualSenseEffects.neutralTriggers();
      return;
    }
    const held = (button: number) =>
      !!pad.buttons[button]?.pressed || (pad.buttons[button]?.value ?? 0) >= 0.5;
    const resistance = (button: number) => Math.max(
      this.binds.leftArm.some(b => b.kind === "pad" && b.button === button) ? left : 0,
      this.binds.rightArm.some(b => b.kind === "pad" && b.button === button) ? right : 0,
    );
    dualSenseEffects.update([held(6), held(7)], [resistance(6), resistance(7)]);
  }

  attach(canvas: HTMLCanvasElement) {
    this.padFocused = document.hasFocus();
    this.restoreControllerRumble();
    const onFocus = () => { this.padFocused = true; };
    const onKeyDown = (e: KeyboardEvent) => {
      if (this.listening) {
        e.preventDefault();
        if (e.code === "Escape" && this.listening !== "pause") {
          this.listening = null;
          return;
        }
        this.commit({ kind: "key", code: e.code });
        return;
      }
      this.keys.add(e.code);
      if (this.shouldBlock(e.code)) e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };
    const clear = () => {
      this.keys.clear();
      this.lmbDown = false;
      this.rmbDown = false;
      this.midDown = false;
      this.touchLeft = false;
      this.touchHeavy = false;
      this.touchLaser = false;
      this.touchUse = false;
      this.touchUseLeft = false;
    };

    const onBlur = () => {
      this.padFocused = false;
      dualSenseEffects.clearInput();
      this.clearControllerEffects();
      this.leavePreview = true;
      clear();
    };
    const onVis = () => {
      if (document.hidden) {
        dualSenseEffects.clearInput();
        this.clearControllerEffects();
        this.leavePreview = true;
        this.keys.clear();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    const onPadDisconnect = (event: GamepadEvent) => {
      if (this.activePad?.index === event.gamepad.index) this.clearControllerEffects();
    };
    window.addEventListener("gamepaddisconnected", onPadDisconnect);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVis);

    const onLockChange = () => {
      const locked = document.pointerLockElement === canvas;
      if (this.pointerLocked && !locked) this.lockExit = true;
      this.pointerLocked = locked;
    };
    document.addEventListener("pointerlockchange", onLockChange);

    canvas.addEventListener("mousemove", (e) => {
      if (this.pointerLocked) {
        this.mouseDx += e.movementX;
        this.mouseDy += e.movementY;
      }
    });

    const syncMouse = (e: PointerEvent | MouseEvent) => {
      this.lmbDown = (e.buttons & 1) !== 0;
      this.rmbDown = (e.buttons & 2) !== 0;
      this.midDown = (e.buttons & 4) !== 0;
    };

    const onMouseCapture = (e: MouseEvent) => {
      if (!this.listening) return;
      if (e.button !== 0 && e.button !== 1 && e.button !== 2) return;
      e.preventDefault();
      this.commit({ kind: "mouse", button: e.button as 0 | 1 | 2 });
    };
    window.addEventListener("mousedown", onMouseCapture, true);

    canvas.addEventListener("pointerdown", (e) => {
      if (this.listening) return;
      syncMouse(e);
      if (e.button === 0 && !this.pointerLocked) {
        this.lookPointer = e.pointerId;
        this.downX = e.clientX;
        this.downY = e.clientY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.downT = performance.now();
        this.dragging = false;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          /* pointer already gone or lock stole it */
        }
      }
    });

    canvas.addEventListener("pointermove", (e) => {
      if (e.buttons & 3) syncMouse(e);
      if (this.pointerLocked) return;
      if (this.lookPointer !== e.pointerId) return;
      const dx = e.clientX - this.downX;
      const dy = e.clientY - this.downY;
      if (!this.dragging && Math.hypot(dx, dy) > 8) this.dragging = true;
      if (this.dragging) {
        // Embedded browsers can report zero movementX/Y without pointer lock.
        this.mouseDx += e.clientX - this.lastPointerX;
        this.mouseDy += e.clientY - this.lastPointerY;
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    });

    const onUp = (e: PointerEvent) => {
      syncMouse(e);
      if (this.lookPointer === e.pointerId) {
        try {
          canvas.releasePointerCapture(e.pointerId);
        } catch {
          /* already released */
        }
        this.lookPointer = null;
        this.dragging = false;
      }
    };
    canvas.addEventListener("pointerup", onUp);
    window.addEventListener("pointerup", onUp);

    canvas.addEventListener("pointercancel", () => {
      this.lookPointer = null;
      this.dragging = false;
      this.lmbDown = false;
      this.rmbDown = false;
      this.midDown = false;
      this.touchLeft = false;
      this.touchHeavy = false;
      this.touchLaser = false;
      this.touchUse = false;
      this.touchUseLeft = false;
    });

    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    canvas.addEventListener("mousedown", (e) => syncMouse(e));
    canvas.addEventListener("mouseup", (e) => syncMouse(e));

    this.detach = () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("gamepaddisconnected", onPadDisconnect);
      window.removeEventListener("focus", onFocus);
      this.clearControllerEffects();
      void dualSenseEffects.disconnect();
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("mousedown", onMouseCapture, true);
      document.removeEventListener("visibilitychange", onVis);
      document.removeEventListener("pointerlockchange", onLockChange);
    };
  }

  detach: () => void = () => {};

  listen(action: ActionId | null) {
    this.listening = action;
    if (action) this.padBindCancel = false;
  }

  resetBinds() {
    this.binds = defaultBinds();
    saveBinds(this.binds);
    this.listening = null;
  }

  restoreStock() {
    this.binds = stockBinds();
    saveBinds(this.binds);
    this.listening = null;
  }

  private commit(bind: Bind) {
    if (!this.listening) return;
    this.binds = applyBind(this.binds, this.listening, bind);
    saveBinds(this.binds);
    this.listening = null;
  }

  private shouldBlock(code: string) {
    if (/^Digit[1-7]$/.test(code) || /^Numpad[1-7]$/.test(code)) return true;
    for (const list of Object.values(this.binds)) {
      for (const b of list) if (b.kind === "key" && b.code === code) return true;
    }
    return false;
  }

  setOverride(codes: string[] | null) {
    this.override = codes;
  }

  setTouchMove(x: number, y: number) {
    this.touchMoveX = x;
    this.touchMoveY = y;
  }

  setTouchLook(x: number, y: number) {
    this.touchLookX = x;
    this.touchLookY = y;
  }

  tapAttack() {
    this.touchLeft = true;
  }

  setLeft(on: boolean) {
    this.touchLeft = on;
  }

  tapHeavy() {
    this.touchHeavy = true;
  }

  setHeavy(on: boolean) {
    this.touchHeavy = on;
  }

  setLaser(on: boolean) {
    this.touchLaser = on;
  }

  tapUse() {
    this.touchUse = true;
  }

  setUse(on: boolean, side: "left" | "right" = "right") {
    if (side === "left") this.touchUseLeft = on;
    else this.touchUse = on;
  }

  tapDodge() {
    this.keys.add("_TouchDodge");
  }

  setSprint(on: boolean) {
    this.touchSprint = on;
  }

  tapJump() {
    this.keys.add("_TouchJump");
  }

  private has(code: string) {
    if (this.override) return this.override.includes(code);
    return this.keys.has(code);
  }

  private bindHeld(b: Bind, padButtons: Set<number>) {
    if (b.kind === "key") return this.has(b.code);
    if (b.kind === "mouse") {
      if (b.button === 0) return this.lmbDown;
      if (b.button === 2) return this.rmbDown;
      return this.midDown;
    }
    return padButtons.has(b.button);
  }

  private action(id: ActionId, padButtons: Set<number>) {
    return actionHas(this.binds, id, (b) => this.bindHeld(b, padButtons));
  }

  sample(dt = 1 / 60) {
    // Sticks are angular rates; mouse events are displacement and are never time-scaled.
    const frames = Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0)) * 60;
    let rateX = 0, rateY = 0;
    const pads = readControllerPads();
    const padButtons = new Set<number>();
    let ix = this.touchMoveX;
    let iy = this.touchMoveY;
    let nextActive: ControllerPad | undefined;
    let latestMovement: ControllerPad | undefined;
    let oneSense: ControllerPad | undefined;
    let senseCount = 0;
    if (pads) {
      for (const pad of pads) {
        if (!pad) continue;
        if (this.activePad?.index === pad.index) nextActive = pad;
        if (isDualSensePad(pad.id)) { oneSense = pad; senseCount++; }
        const stick = radialDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
        ix += stick.x;
        iy -= stick.y;
        const look = radialDeadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, 0.12);
        rateX += look.x * STICK_LOOK_X * frames;
        rateY += look.y * STICK_LOOK_Y * frames;
        if (stick.x || stick.y || look.x || look.y) latestMovement = pad;
        pad.buttons.forEach((btn, i) => {
          if (!btn?.pressed && (btn?.value ?? 0) < 0.5) return;
          latestMovement = pad;
          padButtons.add(i);
        });
      }
    }
    this.activePad = latestMovement ?? nextActive;
    this.sensePad = senseCount === 1 ? oneSense : undefined;
    this.setPadFlavor(this.activePad ? (isDualSensePad(this.activePad.id) ? "ps" : "xbox")
      : this.sensePad ? "ps" : "both");
    if (this.listening) {
      if (padButtons.has(PAD_BACK) && !this.padDown.has(PAD_BACK)) {
        this.listen(null);
        this.padBindCancel = true;
      } else {
        const justPressed = [...padButtons].find(button => !this.padDown.has(button));
        if (justPressed !== undefined) this.commit({ kind: "pad", button: justPressed });
      }
    }
    this.padDown = padButtons;

    if (this.listening || this.uiBlock) {
      this.attackEdge = false;
      this.attackRelease = false;
      this.attackDown = false;
      this.heavyEdge = false;
      this.heavyRelease = false;
      this.heavyDown = false;
      this.dodgeEdge = false;
      this.pauseEdge = false;
      this.pauseHeld = false;
      this.startEdge = false;
      this.confirmEdge = false;
      this.laserEdge = false;
      this.laserDown = false;
      this.useEdge = false;
      this.useDown = false;
      this.useSide = null;
      this.sprintDown = false;
      this.testBodySlot = 0;
      const lookX = this.mouseDx + rateX;
      const lookY = this.mouseDy + rateY;
      this.mouseDx = 0;
      this.mouseDy = 0;
      return { ix: 0, iy: 0, lookX, lookY, rateX, rateY };
    }

    if (this.action("right", padButtons)) ix += 1;
    if (this.action("left", padButtons)) ix -= 1;
    if (this.action("forward", padButtons)) iy += 1;
    if (this.action("back", padButtons)) iy -= 1;

    const mag = Math.hypot(ix, iy);
    if (mag > 1) {
      ix /= mag;
      iy /= mag;
    }

    rateX += this.touchLookX * 18 * frames;
    rateY += this.touchLookY * 14 * frames;

    const attack = this.action("leftArm", padButtons) || this.touchLeft;
    const heavy = this.action("rightArm", padButtons) || this.touchHeavy;
    const dodge = this.action("roll", padButtons) || this.has("_TouchDodge") || this.has("_TouchJump");
    const jump = false;
    const sprint = this.action("sprint", padButtons) || this.touchSprint;
    const pause = this.action("pause", padButtons);
    const start = this.has("Enter") || this.has("Space");
    const confirm = this.has("Enter");
    const laser = this.action("eject", padButtons) || this.touchLaser;
    const rightUse = this.action("swap", padButtons) || this.touchUse;
    const leftUse = this.action("swapLeft", padButtons) || this.touchUseLeft;
    const use = rightUse || leftUse;
    // Simultaneous conflicting requests never silently choose a socket.
    this.useSide = rightUse === leftUse ? null : leftUse ? "left" : "right";

    this.attackEdge = attack && !this.prevAttack;
    this.attackRelease = !attack && this.prevAttack;
    this.attackDown = attack;
    this.heavyEdge = heavy && !this.prevHeavy;
    this.heavyRelease = !heavy && this.prevHeavy;
    this.heavyDown = heavy;
    this.dodgeEdge = dodge && !this.prevDodge;
    this.jumpEdge = jump && !this.prevJump;
    this.pauseEdge = pause && !this.prevPause;
    this.pauseHeld = pause;
    this.lockExitEdge = this.lockExit;
    this.lockExit = false;
    this.leavePreviewEdge = this.leavePreview;
    this.leavePreview = false;
    this.startEdge = start && !this.prevStart;
    this.confirmEdge = confirm && !this.prevConfirm;
    this.laserEdge = laser && !this.prevLaser;
    this.laserDown = laser;
    this.useEdge = use && !this.prevUse;
    this.useDown = use;
    this.sprintDown = sprint;
    this.testBodySlot = this.readTestSlot();

    this.prevAttack = attack;
    this.prevHeavy = heavy;
    this.prevDodge = dodge;
    this.prevJump = jump;
    this.prevPause = pause;
    this.prevStart = start;
    this.prevConfirm = confirm;
    this.prevLaser = laser;
    this.prevUse = use;

    this.keys.delete("_TouchDodge");
    this.keys.delete("_TouchJump");

    const lookX = this.mouseDx + rateX;
    const lookY = this.mouseDy + rateY;
    this.mouseDx = 0;
    this.mouseDy = 0;

    return { ix, iy, lookX, lookY, rateX, rateY };
  }

  private readTestSlot() {
    let bits = 0;
    let slot = 0;
    for (let i = 1; i <= 7; i++) {
      const on = this.has(`Digit${i}`) || this.has(`Numpad${i}`);
      if (!on) continue;
      bits |= 1 << i;
      if (!(this.prevDigits & (1 << i))) slot = i;
    }
    this.prevDigits = bits;
    return slot;
  }

  consumeLook() {
    const x = this.mouseDx;
    const y = this.mouseDy;
    this.mouseDx = 0;
    this.mouseDy = 0;
    return { x, y };
  }
}

export const input = new Input();
