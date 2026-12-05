export const LIMB_BREAK_FILES = Array.from({ length: 11 }, (_, i) => `/audio/limb-breaks/shatter-${i + 1}.mp3`);
export const LIMB_BREAK_MAX_VOICES = 8;

/** Damage-break clips only. Loading never queues a past cue. */
export class LimbBreakAudio {
  private buffers: AudioBuffer[] = [];
  private loading: Promise<boolean> | null = null;
  private settled = false;
  private last: AudioBuffer | null = null;
  private active = new Map<AudioBufferSourceNode, { gain: GainNode; release?: () => void }>();
  constructor(private readonly ctx: AudioContext, private readonly output: AudioNode) {}

  preload(signal?: AbortSignal): Promise<boolean> {
    if (!this.loading) this.loading = Promise.all(LIMB_BREAK_FILES.map(async url => {
      try {
        if (signal?.aborted) return null;
        const response = await fetch(url, { signal });
        if (!response.ok) return null;
        const bytes = await response.arrayBuffer();
        if (signal?.aborted) return null;
        const buffer = await this.ctx.decodeAudioData(bytes);
        return signal?.aborted ? null : buffer;
      } catch { return null; }
    })).then(decoded => {
      this.buffers = decoded.filter((buffer): buffer is AudioBuffer => buffer !== null);
      this.settled = true;
      return this.buffers.length === LIMB_BREAK_FILES.length;
    });
    return this.loading;
  }

  /** False requests the caller's original cue; callback ownership transfers only on true. */
  play(into?: AudioNode | null, release?: () => void): boolean {
    if (!this.buffers.length) {
      if (this.settled) this.preloadAgain();
      return false;
    }
    if (this.ctx.state !== "running") { release?.(); return true; }
    const choices = this.buffers.length > 1 ? this.buffers.filter(b => b !== this.last) : this.buffers;
    const buffer = choices[Math.floor(Math.random() * choices.length)];
    const oldest = this.active.keys().next().value;
    if (this.active.size >= LIMB_BREAK_MAX_VOICES && oldest) this.stop(oldest);
    let source: AudioBufferSourceNode | undefined;
    let gain: GainNode | undefined;
    try {
      source = this.ctx.createBufferSource();
      source.buffer = buffer;
      gain = this.ctx.createGain();
      gain.gain.value = 0.7;
      source.connect(gain); gain.connect(into ?? this.output);
      const node = source;
      this.active.set(node, { gain, release });
      node.onended = () => this.finish(node);
      node.start();
      this.last = buffer;
      return true;
    } catch {
      // Caller still owns its retained spatial lease on failure.
      if (source) {
        source.onended = null; this.active.delete(source);
        try { source.stop(); } catch { /* never started */ }
        try { source.disconnect(); } catch { /* incomplete node */ }
      }
      try { gain?.disconnect(); } catch { /* incomplete graph */ }
      return false;
    }
  }

  /** A finished empty load can try once more. A cue already missed is not replayed. */
  private preloadAgain() {
    this.loading = null;
    this.settled = false;
    void this.preload();
  }

  stopAll(): void { for (const source of [...this.active.keys()]) this.stop(source); }
  private finish(source: AudioBufferSourceNode): void {
    const voice = this.active.get(source);
    this.active.delete(source); source.onended = null;
    try { source.disconnect(); } catch { /* already ended */ }
    try { voice?.gain.disconnect(); } catch { /* already ended */ }
    voice?.release?.();
  }
  private stop(source: AudioBufferSourceNode): void {
    try { source.stop(); } catch { /* ended or never started */ }
    this.finish(source);
  }
}
