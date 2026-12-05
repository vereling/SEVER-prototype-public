import type { BossBeamKind } from "./bossBeam";
import type { SoundPoint, SpatialLease } from "./spatialAudio";

type Stage = Extract<BossBeamKind, "charge" | "lock" | "fire">;
type Controls = ReturnType<typeof beamFoleyControls>;
const smooth = (x: number) => x * x * (3 - 2 * x);

/** Separate, evolving layers: loaded motor, a rising resonant coil, and an
 * asymmetrical iron rasp, amplitude-modulated as if it were bolted to the head. */
export function beamFoleyControls(stage: Stage, u: number) {
  const t = Math.max(0, Math.min(u, 1));
  const charge = stage === "charge" ? smooth(t) : 1;
  const flood = stage === "fire" ? smooth(Math.min(1, t * 22)) : 0;
  const droop = stage === "fire" ? t : 0;
  return {
    motorHz: 47 + 37 * charge + 8 * flood - 5 * droop,
    motor: .11 + .22 * charge + .08 * flood,
    coilHz: 146 + charge * charge * 490 + 27 * flood - 104 * droop,
    coil: .018 + .075 * charge - .053 * flood,
    millHz: 61 + 39 * charge + 8 * flood - 7 * droop,
    raspHz: 420 + 520 * charge - 105 * droop,
    rasp: .04 + .13 * charge + .17 * flood,
    tremorHz: 13 + 17 * charge - 5 * flood + 2 * droop,
    // Keep the bass/low mids under the existing ignition impact.
    level: .84 * (.44 + .40 * charge + .16 * flood - .12 * Math.sin(Math.PI * flood)),
  };
}

class BeamVoice {
  readonly output: GainNode;
  private readonly motor: OscillatorNode;
  private readonly motorBody: GainNode;
  private readonly coil: OscillatorNode;
  private readonly coilBody: GainNode;
  private readonly milling: [OscillatorNode, OscillatorNode];
  private readonly spectralRasp: BiquadFilterNode;
  private readonly raspBody: GainNode;
  private readonly tremor: OscillatorNode;
  private readonly oscillators: OscillatorNode[];
  private readonly graph: AudioNode[];

  constructor(private readonly ctx: BaseAudioContext, readonly lease: SpatialLease, first: Controls) {
    const oscillator = (type: OscillatorType) => {
      const o = ctx.createOscillator(); o.type = type; return o;
    };
    this.output = ctx.createGain();
    this.output.gain.value = 0;
    this.output.connect(lease.input);
    this.motor = oscillator("triangle");
    this.motorBody = ctx.createGain();
    this.motor.connect(this.motorBody).connect(this.output);
    this.coil = oscillator("sine");
    this.coilBody = ctx.createGain();
    this.coil.connect(this.coilBody).connect(this.output);
    this.milling = [oscillator("sawtooth"), oscillator("square")];
    this.spectralRasp = ctx.createBiquadFilter();
    this.spectralRasp.type = "bandpass";
    this.spectralRasp.Q.value = 1.15;
    const millingDepth = ctx.createGain();
    millingDepth.gain.value = .43;
    this.milling[0].connect(this.spectralRasp);
    this.milling[1].connect(millingDepth).connect(this.spectralRasp);
    const shudder = ctx.createGain();
    shudder.gain.value = .62;
    this.tremor = oscillator("triangle");
    const excursion = ctx.createGain();
    excursion.gain.value = .31;
    this.tremor.connect(excursion).connect(shudder.gain);
    this.raspBody = ctx.createGain();
    this.spectralRasp.connect(shudder).connect(this.raspBody).connect(this.output);
    this.oscillators = [this.motor, this.coil, ...this.milling, this.tremor];
    this.graph = [this.motorBody, this.coilBody, millingDepth, this.spectralRasp, shudder, excursion, this.raspBody, this.output];
    this.shape(first, true);
    for (const osc of this.oscillators) osc.start();
  }

  shape(c: Controls, instant = false) {
    const t = this.ctx.currentTime;
    const slide = (param: AudioParam, value: number, tau = .018) => {
      if (instant) param.value = value;
      else {
        // Collapse older control events even through a busy game/frame catch-up.
        // Preserve the active interpolation when the browser supports hold.
        if (typeof param.cancelAndHoldAtTime === "function") param.cancelAndHoldAtTime(t);
        else param.cancelScheduledValues(t);
        param.setTargetAtTime(value, t, tau);
      }
    };
    slide(this.motor.frequency, c.motorHz);
    slide(this.motorBody.gain, c.motor);
    slide(this.coil.frequency, c.coilHz);
    slide(this.coilBody.gain, c.coil);
    slide(this.milling[0].frequency, c.millHz);
    slide(this.milling[1].frequency, c.millHz * 1.038 + .7);
    slide(this.spectralRasp.frequency, c.raspHz);
    slide(this.raspBody.gain, c.rasp);
    slide(this.tremor.frequency, c.tremorHz);
    if (!instant) slide(this.output.gain, c.level, .019);
  }

  release() {
    const t = this.ctx.currentTime;
    const volume = this.output.gain;
    if (typeof volume.cancelAndHoldAtTime === "function") volume.cancelAndHoldAtTime(t);
    else volume.cancelScheduledValues(t);
    volume.setTargetAtTime(0, t, .017);
  }

  dispose() {
    for (const osc of this.oscillators) { osc.stop(); osc.disconnect(); }
    for (const node of this.graph) node.disconnect();
    this.lease.release();
  }
}

/** Exactly one live mono foley voice. Re-use it through rapid pause/resume or
 * attack restart during release, rather than cross-spawning another motor. */
export class BossBeamAudio {
  private voice: BeamVoice | null = null;
  private ending: ReturnType<typeof setTimeout> | undefined;
  constructor(private readonly ctx: BaseAudioContext) {}

  sync(stage: Stage, u: number, at: SoundPoint,
       acquire: () => SpatialLease | null, mix: Parameters<SpatialLease["move"]>[1]) {
    const c = beamFoleyControls(stage, u);
    if (!this.voice) {
      const lease = acquire();
      if (!lease) return;
      this.voice = new BeamVoice(this.ctx, lease, c);
    }
    if (this.ending !== undefined) {
      clearTimeout(this.ending);
      this.ending = undefined;
    }
    this.voice.lease.move(at, mix);
    this.voice.shape(c);
  }

  stop() {
    if (!this.voice || this.ending !== undefined) return;
    if (this.ctx.state === "closed") { this.voice.dispose(); this.voice = null; return; }
    this.voice.release();
    this.ending = setTimeout(() => {
      this.ending = undefined;
      this.voice?.dispose();
      this.voice = null;
    }, 120);
  }
}
