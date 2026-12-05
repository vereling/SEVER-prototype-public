export const SPATIAL_AUDIO_CAPACITY = 28; // 19 synth sources + 8 samples, with one cue being admitted.

export type SoundPoint = { x: number; y: number; z: number };
type Mix = { lowpass: number; dry: number; send: number; pressure?: true };
type Slot = { input: GainNode; panner: PannerNode; filter: BiquadFilterNode; dry: GainNode; send: GainNode; refs: number };

// Preserve the impact body without hard-clipping the crest at a hard-pan angle.
const pressureKnee = new Float32Array(129).map((_, i) => {
  const x = (i - 64) / 64, a = Math.abs(x), k = .73;
  return a <= k ? x : Math.sign(x) * (k + (1 - k) * 2 / Math.PI * Math.sin((a - k) / (1 - k) * Math.PI / 2));
});

export type SpatialLease = {
  input: AudioNode;
  /** Each source owns a reference until it ends or is stopped. */
  retain(): () => void;
  release(): void;
  /** Reserved moving sources retain ownership while updating their origin. */
  move(at: SoundPoint, mix: Mix): void;
};

/** One shared room keeps its tail after a cue ends. Idle slots have no output
 * connection, and cannot be repositioned while an old source still owns them. */
export class SpatialAudioPool {
  private readonly slots: Slot[] = [];
  private pressureSlot: Slot | null = null;
  constructor(private readonly ctx: AudioContext, private readonly output: AudioNode, private readonly room: AudioNode) {}

  acquire(at: SoundPoint, mix: Mix): SpatialLease | null {
    const pressure = mix.pressure === true;
    if (pressure && this.pressureSlot?.refs) return null;
    let slot = pressure ? this.pressureSlot : this.slots.find(s => s.refs === 0);
    if (!slot) {
      if (!pressure && this.slots.length >= SPATIAL_AUDIO_CAPACITY) return null;
      const input = this.ctx.createGain(), panner = this.ctx.createPanner();
      const filter = this.ctx.createBiquadFilter(), dry = this.ctx.createGain(), send = this.ctx.createGain();
      panner.panningModel = pressure ? "equalpower" : "HRTF";
      panner.distanceModel = "inverse";
      panner.refDistance = 4;
      panner.maxDistance = 36;
      panner.rolloffFactor = pressure ? .035 : .25;
      filter.type = "lowpass";
      input.connect(panner); panner.connect(filter);
      let body: AudioNode = filter;
      if (pressure) {
        const knee = this.ctx.createWaveShaper();
        knee.curve = pressureKnee;
        filter.connect(knee); body = knee;
      }
      body.connect(dry); body.connect(send);
      slot = { input, panner, filter, dry, send, refs: 0 };
      if (pressure) this.pressureSlot = slot;
      else this.slots.push(slot);
    }
    const s = slot;
    const move = (at: SoundPoint, mix: Mix) => {
      if (s.panner.positionX) {
        s.panner.positionX.value = at.x; s.panner.positionY.value = at.y; s.panner.positionZ.value = at.z;
      } else s.panner.setPosition(at.x, at.y, at.z);
      s.filter.frequency.value = mix.lowpass;
      s.dry.gain.value = mix.dry; s.send.gain.value = mix.send;
    };
    move(at, mix);
    s.dry.connect(this.output); s.send.connect(this.room);
    const retain = () => {
      s.refs++;
      let live = true;
      return () => {
        if (!live) return;
        live = false;
        if (--s.refs === 0) { s.dry.disconnect(); s.send.disconnect(); }
      };
    };
    return { input: s.input, retain, release: retain(), move };
  }
}
