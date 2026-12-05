export type HitSoundKind = "jabber" | "hammer";
export type HitKind = HitSoundKind;

export const HIT_AUDIO_FILES: Readonly<Record<HitSoundKind, readonly string[]>> = {
  jabber: Array.from({ length: 8 }, (_, i) => `/audio/hits/jabber-${i + 1}.wav`),
  hammer: Array.from({ length: 3 }, (_, i) => `/audio/hits/hammer-${i + 1}.wav`),
};
export const HIT_AUDIO_MAX_VOICES = 8;

/** Short contact samples only: loading never queues/replays a past hit. */
export class HitAudio {
  private readonly buffers: Record<HitSoundKind, AudioBuffer[]> = { jabber: [], hammer: [] };
  private loading: Promise<boolean> | null = null;
  private readonly active = new Map<AudioBufferSourceNode, GainNode>();
  private readonly ended = new Map<AudioBufferSourceNode, () => void>();

  constructor(private readonly ctx: AudioContext, private readonly output: AudioNode) {}

  preload(signal?: AbortSignal): Promise<boolean> {
    if (!this.loading) {
      this.loading = Promise.all((Object.keys(HIT_AUDIO_FILES) as HitSoundKind[]).map(async kind => {
        const decoded = await Promise.all(HIT_AUDIO_FILES[kind].map(async url => {
          try {
            if (signal?.aborted) return null;
            const response = await fetch(url, { signal });
            if (!response.ok) return null;
            const bytes = await response.arrayBuffer();
            if (signal?.aborted) return null;
            const buffer = await this.ctx.decodeAudioData(bytes);
            return signal?.aborted ? null : buffer;
          } catch {
            // Failed individual files do not disable the rest of their pool.
            return null;
          }
        }));
        this.buffers[kind] = decoded.filter((buffer): buffer is AudioBuffer => buffer !== null);
        return this.buffers[kind].length === HIT_AUDIO_FILES[kind].length;
      })).then(ready => ready.every(Boolean));
    }
    return this.loading;
  }

  /** False asks the caller to use its existing synthetic contact fallback. */
  play(kind: HitSoundKind, into?: AudioNode | null, onEnded?: () => void, cueGain = 1): boolean {
    const pool = this.buffers[kind];
    if (!pool.length) return false;
    // Never schedule a stale impact into a suspended/closed context.
    if (this.ctx.state !== "running") { onEnded?.(); return true; }
    const oldest = this.active.keys().next().value;
    if (this.active.size >= HIT_AUDIO_MAX_VOICES && oldest) this.stop(oldest);
    let source: AudioBufferSourceNode | null = null;
    let gain: GainNode | null = null;
    try {
      source = this.ctx.createBufferSource();
      source.buffer = pool[Math.floor(Math.random() * pool.length)];
      // Original sample rate/pitch; the shared SFX bus owns volume and mute.
      gain = this.ctx.createGain();
      // Keep pool baselines intact; only an explicitly scaled cue changes them.
      gain.gain.value = (kind === "hammer" ? 1.4 : 0.7) * cueGain;
      source.connect(gain);
      gain.connect(into ?? this.output);
      const node = source;
      node.onended = () => this.release(node);
      this.active.set(node, gain);
      if (onEnded) this.ended.set(node, onEnded);
      node.start();
      return true;
    } catch {
      if (source) this.stop(source);
      try { gain?.disconnect(); } catch { /* already disconnected */ }
      return false;
    }
  }

  stopAll(): void {
    for (const source of [...this.active.keys()]) this.stop(source);
  }

  private release(source: AudioBufferSourceNode): void {
    source.onended = null;
    const gain = this.active.get(source);
    this.active.delete(source);
    try { gain?.disconnect(); } catch { /* already disconnected */ }
    try { source.disconnect(); } catch { /* already disconnected */ }
    const ended = this.ended.get(source);
    this.ended.delete(source);
    ended?.();
  }

  private stop(source: AudioBufferSourceNode): void {
    try { source.stop(); } catch { /* ended or never started */ }
    this.release(source);
  }
}
