export const CUE_FILES = {
  headJump: "/audio/cues/head-jump.wav",
  ejectBoom: "/audio/cues/eject-explosion.wav",
} as const;

export type CueName = keyof typeof CUE_FILES;

/** Two supplied clips. A missed load can try again. A past cue is not replayed. */
export class CueAudio {
  private readonly buffers: Partial<Record<CueName, AudioBuffer>> = {};
  private loading: Promise<boolean> | null = null;
  private settled = false;
  private readonly voices: { source: AudioBufferSourceNode; gain: GainNode; release?: () => void }[] = [];

  constructor(private readonly ctx: AudioContext, private readonly output: AudioNode) {}

  preload(signal?: AbortSignal): Promise<boolean> {
    if (this.ready()) return Promise.resolve(true);
    if (!this.loading) this.loading = (async () => {
      const names = Object.keys(CUE_FILES) as CueName[];
      const loaded = await Promise.all(names.map(async name => {
        try {
          if (signal?.aborted) return false;
          const response = await fetch(CUE_FILES[name], { signal });
          if (!response.ok || signal?.aborted) return false;
          const bytes = await response.arrayBuffer();
          if (signal?.aborted) return false;
          const buffer = await this.ctx.decodeAudioData(bytes);
          if (signal?.aborted) return false;
          this.buffers[name] = buffer;
          return true;
        } catch {
          return false;
        }
      }));
      this.settled = true;
      return loaded.every(Boolean);
    })();
    return this.loading;
  }

  play(name: CueName, into?: AudioNode | null, release?: () => void): boolean {
    const buffer = this.buffers[name];
    if (!buffer) {
      if (this.settled) {
        this.loading = null;
        this.settled = false;
        void this.preload();
      }
      return false;
    }
    if (this.ctx.state !== "running") { release?.(); return true; }
    let source: AudioBufferSourceNode | undefined;
    let gain: GainNode | undefined;
    try {
      source = this.ctx.createBufferSource();
      source.buffer = buffer;
      gain = this.ctx.createGain();
      gain.gain.value = 1;
      source.connect(gain);
      gain.connect(into ?? this.output);
      const voice = { source, gain, release };
      this.voices.push(voice);
      source.onended = () => this.finish(source!);
      source.start();
      return true;
    } catch {
      try { source?.disconnect(); } catch { /* incomplete node */ }
      try { gain?.disconnect(); } catch { /* incomplete node */ }
      return false;
    }
  }

  private ready() {
    return (Object.keys(CUE_FILES) as CueName[]).every(name => this.buffers[name]);
  }

  private finish(source: AudioBufferSourceNode) {
    const i = this.voices.findIndex(voice => voice.source === source);
    if (i < 0) return;
    const voice = this.voices[i];
    this.voices.splice(i, 1);
    try { voice.source.disconnect(); } catch { /* already gone */ }
    try { voice.gain.disconnect(); } catch { /* already gone */ }
    voice.release?.();
  }
}
