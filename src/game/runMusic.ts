/** One sample-clock transport: intro once, then a gapless native loop. No timers. */
export const RUN_MUSIC_FILES = ["/audio/music/normal-intro.ogg", "/audio/music/normal-loop.ogg"] as const;
export const RUN_MUSIC_TIMEOUT_MS = 5000;

export class RunMusic {
  private buffer: AudioBuffer | null = null;
  private intro = 0;
  private source: AudioBufferSourceNode | null = null;
  private loading: Promise<boolean> | null = null;
  private abort: AbortController | null = null;
  private wanted = false;
  private offset = 0;
  private startedAt = 0;
  private disposed = false;

  constructor(private readonly ctx: AudioContext, private readonly output: AudioNode,
    private readonly files: readonly [string, string] = RUN_MUSIC_FILES,
    private earlyBytes?: Promise<readonly [ArrayBuffer, ArrayBuffer] | null> | null,
    private readonly timeoutMs = RUN_MUSIC_TIMEOUT_MS,
    private readonly onStart?: () => void) {}

  preload(): Promise<boolean> {
    if (this.disposed) return Promise.resolve(false);
    if (this.buffer) return Promise.resolve(true);
    if (this.loading) return this.loading;
    const abort = this.abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const deadline = new Promise<false>(resolve => {
      timer = setTimeout(() => { abort.abort(); resolve(false); }, this.timeoutMs);
    });
    const early = this.earlyBytes;
    this.earlyBytes = null;
    const decode = Promise.resolve(early).then(bytes => {
      if (!bytes || abort.signal.aborted) return null;
      return Promise.all(bytes.map(buffer => this.ctx.decodeAudioData(buffer)));
    }).catch(() => null).then(decoded => {
      if (decoded) return decoded;
      if (abort.signal.aborted) return null;
      return Promise.all(this.files.map(async url => {
        const response = await fetch(url, { signal: abort.signal });
        if (!response.ok) throw new Error("Music asset unavailable");
        return this.ctx.decodeAudioData(await response.arrayBuffer());
      }));
    }).then(decoded => {
      if (!decoded || abort.signal.aborted || this.disposed) return false;
      const [intro, loop] = decoded;
      if (intro.sampleRate !== loop.sampleRate || intro.numberOfChannels !== loop.numberOfChannels || !intro.length || !loop.length) return false;
      const joined = this.ctx.createBuffer(intro.numberOfChannels, intro.length + loop.length, intro.sampleRate);
      for (let channel = 0; channel < joined.numberOfChannels; channel++) {
        const target = joined.getChannelData(channel);
        target.set(intro.getChannelData(channel));
        target.set(loop.getChannelData(channel), intro.length);
      }
      this.intro = intro.length / intro.sampleRate;
      this.buffer = joined;
      return true;
    }).catch(() => false);
    this.loading = Promise.race([decode, deadline]).finally(() => {
      clearTimeout(timer);
      this.loading = null;
      if (this.abort === abort) this.abort = null;
    });
    return this.loading;
  }

  /** New run. A failed load may retry here or on a later explicit resume. */
  start() { this.stop(); this.resume(); }

  resume() {
    if (this.disposed) return;
    this.wanted = true;
    // Both completion paths check current intent; pause/death cancels late starts.
    void this.preload().then(ready => { if (ready) this.playReady(); });
    this.playReady();
  }

  /** Called after the shared context's gesture-resume settles. */
  contextReady() { this.playReady(); }

  private playReady() {
    if (!this.wanted || this.disposed || !this.buffer || this.source || this.ctx.state !== "running") return;
    let source: AudioBufferSourceNode | null = null;
    try {
      source = this.ctx.createBufferSource();
      source.buffer = this.buffer;
      source.loop = true;
      source.loopStart = this.intro;
      source.loopEnd = this.buffer.duration;
      source.connect(this.output);
      source.start(0, this.offset);
      this.startedAt = this.ctx.currentTime;
      this.source = source;
    } catch {
      try { source?.stop(); } catch { /* not started */ }
      try { source?.disconnect(); } catch { /* unavailable device */ }
      return;
    }
    this.onStart?.();
  }

  /** Schedule the active source's end on the audio clock, not a game timer. */
  endAt(at: number, ended: () => void) {
    const source = this.source;
    if (!source || this.ctx.state !== "running") return false;
    source.onended = () => {
      if (this.source !== source) return;
      this.source = null;
      source.disconnect();
      ended();
    };
    try { source.stop(at); return true; }
    catch { source.onended = null; return false; }
  }

  pause() {
    this.wanted = false;
    if (!this.source) return;
    const position = this.offset + Math.max(0, this.ctx.currentTime - this.startedAt);
    this.offset = this.buffer && position >= this.intro
      ? this.intro + (position - this.intro) % (this.buffer.duration - this.intro) : position;
    const source = this.source;
    this.source = null;
    source.onended = null;
    try { source.stop(); } catch { /* device already stopped */ }
    source.disconnect();
  }

  stop() { this.pause(); this.offset = 0; }
  dispose() { this.stop(); this.disposed = true; this.abort?.abort(); this.buffer = null; }
}

