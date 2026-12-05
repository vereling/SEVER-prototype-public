export const HIJACK_FILE = "/audio/hijack/sever-hijack.mp3";

/** One supplied clip. A missed load can try again later. A past cue is not replayed. */
export class HijackAudio {
  private buffer: AudioBuffer | null = null;
  private loading: Promise<boolean> | null = null;
  private settled = false;
  private voice: { source: AudioBufferSourceNode; gain: GainNode; release?: () => void } | null = null;

  constructor(private readonly ctx: AudioContext, private readonly output: AudioNode) {}

  preload(signal?: AbortSignal): Promise<boolean> {
    if (this.buffer) return Promise.resolve(true);
    if (!this.loading) this.loading = (async () => {
      try {
        if (signal?.aborted) return false;
        const response = await fetch(HIJACK_FILE, { signal });
        if (!response.ok || signal?.aborted) return false;
        const bytes = await response.arrayBuffer();
        if (signal?.aborted) return false;
        const buffer = await this.ctx.decodeAudioData(bytes);
        if (signal?.aborted) return false;
        this.buffer = buffer;
        return true;
      } catch {
        return false;
      } finally {
        this.settled = true;
      }
    })();
    return this.loading;
  }

  /** False leaves the caller's fallback and lease in place. */
  play(into?: AudioNode | null, release?: () => void): boolean {
    if (!this.buffer) {
      if (this.settled) {
        this.loading = null;
        this.settled = false;
        void this.preload();
      }
      return false;
    }
    if (this.ctx.state !== "running") { release?.(); return true; }
    this.stop();
    let source: AudioBufferSourceNode | undefined;
    let gain: GainNode | undefined;
    try {
      source = this.ctx.createBufferSource();
      source.buffer = this.buffer;
      gain = this.ctx.createGain();
      gain.gain.value = 1;
      source.connect(gain);
      gain.connect(into ?? this.output);
      const node = source;
      this.voice = { source: node, gain, release };
      node.onended = () => this.finish(node);
      node.start();
      return true;
    } catch {
      if (source) {
        source.onended = null;
        try { source.stop(); } catch { /* never started */ }
        try { source.disconnect(); } catch { /* incomplete node */ }
      }
      try { gain?.disconnect(); } catch { /* incomplete graph */ }
      this.voice = null;
      return false;
    }
  }

  stop() {
    const voice = this.voice;
    if (!voice) return;
    try { voice.source.stop(); } catch { /* already ended */ }
    this.finish(voice.source);
  }

  private finish(source: AudioBufferSourceNode) {
    const voice = this.voice;
    if (!voice || voice.source !== source) return;
    this.voice = null;
    source.onended = null;
    try { source.disconnect(); } catch { /* already ended */ }
    try { voice.gain.disconnect(); } catch { /* already ended */ }
    voice.release?.();
  }
}
