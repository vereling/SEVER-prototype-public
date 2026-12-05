import { stillCurrent } from "./auditMath";
import { HitAudio, type HitKind } from "./hitAudio";
import { RunMusic } from "./runMusic";
import { RunMusicRotation } from "./runMusicRotation";
import { claimTitleBoot, TITLE_MUSIC_FILES } from "./titleAudioBoot";
import { LimbBreakAudio } from "./limbBreakAudio";
import { HijackAudio } from "./hijackAudio";
import { CueAudio } from "./cueAudio";
import { BossBeamAudio } from "./bossBeamAudio";
import { BOSS_IMPACT_RATE, renderBossImpact, type BossImpactKind } from "./bossImpactAudio";
import { BossConsumeAudio } from "./bossConsumeAudio";
import { SpatialAudioPool, type SpatialLease } from "./spatialAudio";

export type SoundPoint = { x: number; y: number; z: number };
export type AudioPreparation = "ready" | "fallback";
export const AUDIO_PREPARE_TIMEOUT_MS = 5000;
export const REVERB_LOW_CUT_HZ = 180;
export const REVERB_SECONDS = 1.6;
export const REVERB_RETURN_GAIN = 0.65;
/** 100 on the Effects slider. Another ten percent under the 146g bus. */
export const SFX_BUS = 0.8505;
/** 100 on the Music slider. Ten percent under the 145c bus. */
export const MUSIC_BUS = 0.648;
export { TITLE_MUSIC_FILES } from "./titleAudioBoot";

export function mixGain(bus: number, slider: number) {
  const t = Math.min(100, Math.max(0, slider)) / 100;
  return bus * t;
}

/** A gigantic floor hit transmits pressure through the whole arena. Preserve
 * stereo direction, but keep its direct signal forward instead of washing it out
 * at the camera's distance from the contact point. */
export function bossSlamMix(distance: number) {
  const t = Math.min(1, Math.max(0, (distance - 4) / 32));
  return { lowpass: 16000 - 2500 * t, dry: 1 - .035 * t, send: .13 + .11 * t, pressure: true as const };
}

/** Distance still adds space, but never turns the direct impact into a muffled thud. */
export function roomMix(distance: number) {
  const t = Math.min(1, Math.max(0, (distance - 0.8) / 18));
  const k = t * t * (3 - 2 * t);
  return { lowpass: 16000 + (10500 - 16000) * k, dry: 1 - k * 0.42, send: 0.12 + k * 1.05 };
}

function noiseBuffer(ctx: AudioContext, seconds = 1.2) {
  const n = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export class GameAudio {
  ctx: AudioContext | null = null;
  muted = false;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private music: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private runMusic: RunMusicRotation | null = null;
  private runTrack: string | null = null;
  private readonly runTrackListeners = new Set<() => void>();
  readonly getRunTrack = () => this.runTrack;
  readonly subscribeRunTrack = (listener: () => void) => {
    this.runTrackListeners.add(listener);
    return () => { this.runTrackListeners.delete(listener); };
  };
  private setRunTrack(name: string | null) {
    if (this.runTrack === name) return;
    this.runTrack = name;
    for (const listener of this.runTrackListeners) listener();
  }
  private musicPlaying = false;
  private titleMusic: RunMusic | null = null;
  private titleMusicPlaying = false;
  private voices = 0;
  private deathBuf: AudioBuffer | null = null;
  private deathSrc: AudioBufferSourceNode | null = null;
  private deathNodes: AudioNode[] = [];
  private deathToken = 0;
  private hitAudio: HitAudio | null = null;
  private limbBreakAudio: LimbBreakAudio | null = null;
  private hijackAudio: HijackAudio | null = null;
  private cueAudio: CueAudio | null = null;
  private bossImpacts: Partial<Record<BossImpactKind, AudioBuffer>> = {};
  private beamFoley: BossBeamAudio | null = null;
  private consumeVoice: BossConsumeAudio | null = null;
  private room: GainNode | null = null;
  private cue: SoundPoint | null = null;
  private held: AudioNode | null = null;
  private spatialPool: SpatialAudioPool | null = null;
  private lease: SpatialLease | null = null;
  private effectsMix = 100;
  private musicMix = 100;
  private readonly activeSynths = new Map<AudioScheduledSourceNode, () => void>();
  private depth = 0;
  private ear: SoundPoint = { x: 0, y: 1.6, z: 0 };
  private preparation: Promise<AudioPreparation> | null = null;
  private unlocked = false;
  private quietUntilGesture = false;
  private titleBoot: ReturnType<typeof claimTitleBoot> = null;

  /** Silent, shared preparation. A missing asset/device must never trap loading. */
  prepare(): Promise<AudioPreparation> {
    if (!this.preparation) {
      this.preparation = this.prepareAudio();
    }
    return this.preparation;
  }

  private async prepareAudio(): Promise<AudioPreparation> {
    if (!this.prepareGraph()) return "fallback";
    return this.prepareAssets();
  }

  private prepareGraph(): boolean {
    if (this.ctx) return true;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = this.titleBoot?.takeContext() ?? new Ctx({ latencyHint: "interactive" });
      this.quietUntilGesture = true;
      this.master = this.ctx.createGain();
      // Audible only after unlock or the browser reports a running context.
      this.master.gain.value = 0;
      this.sfx = this.ctx.createGain();
      this.music = this.ctx.createGain();
      this.applyMix();
      this.sfx.connect(this.master);
      this.music.connect(this.master);
      this.runMusic = new RunMusicRotation(this.ctx, this.music, Math.random, name => this.setRunTrack(name));
      this.titleMusic = new RunMusic(this.ctx, this.music, TITLE_MUSIC_FILES, this.titleBoot?.takeBytes());
      this.master.connect(this.ctx.destination);
      this.noise = noiseBuffer(this.ctx);
      this.buildRoom();
      this.prepareBossImpacts();
      // Reserve the pressure path during boot, not on the contact frame.
      if (typeof this.ctx.createWaveShaper === "function") {
        try { this.spatialPool?.acquire({ x: 0, y: 0, z: 0 }, bossSlamMix(0))?.release(); } catch { /* optional path */ }
      }
      this.consumeVoice = new BossConsumeAudio(this.ctx, this.sfx);
      this.hitAudio = new HitAudio(this.ctx, this.sfx);
      this.limbBreakAudio = new LimbBreakAudio(this.ctx, this.sfx);
      this.hijackAudio = new HijackAudio(this.ctx, this.sfx);
      this.cueAudio = new CueAudio(this.ctx, this.sfx);
      const ctx = this.ctx;
      const onRunning = () => {
        if (ctx !== this.ctx || ctx.state === "closed") {
          ctx.removeEventListener("statechange", onRunning);
        } else if (ctx.state === "running") {
          ctx.removeEventListener("statechange", onRunning);
          this.unlockIfRunning();
        }
      };
      // Covers a resume requested by a trusted gesture before hydration.
      if (ctx.state !== "running") ctx.addEventListener("statechange", onRunning);
      return true;
    } catch (error) {
      // Some devices only permit context creation from a user gesture. Retry
      // once from unlock, not every loading frame; a failed graph owns no output.
      try { this.master?.disconnect(); } catch { /* incomplete graph */ }
      try { void this.ctx?.close().catch(() => {}); } catch { /* unavailable device */ }
      this.ctx = null;
      this.master = this.sfx = this.music = this.room = null;
      this.noise = null;
      this.spatialPool = null;
      this.bossImpacts = {};
      this.consumeVoice = null;
      this.hitAudio = null;
      this.limbBreakAudio = null;
      this.hijackAudio = null;
      this.cueAudio = null;
      this.runMusic?.dispose();
      this.runMusic = null;
      this.titleMusic?.dispose();
      this.titleMusic = null;
      console.warn("Audio preparation unavailable; continuing without audio", error);
      return false;
    }
  }

  private async prepareAssets(): Promise<AudioPreparation> {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<AudioPreparation>((resolve) => {
      timer = setTimeout(() => { abort.abort(); resolve("fallback"); }, AUDIO_PREPARE_TIMEOUT_MS);
    });
    const loading = Promise.all([
      this.consumeVoice?.preload(abort.signal),
      this.hitAudio?.preload(abort.signal),
      this.limbBreakAudio?.preload(abort.signal),
      this.hijackAudio?.preload(abort.signal),
      this.cueAudio?.preload(abort.signal),
      this.runMusic?.preload(),
      this.titleMusic?.preload(),
    ]).then((ready): AudioPreparation => ready.every(Boolean) ? "ready" : "fallback")
      .catch((): AudioPreparation => "fallback");
    const result = await Promise.race([loading, deadline]);
    clearTimeout(timer);
    return result;
  }

  unlock() {
    const missingGraph = !this.ctx;
    if (!this.prepareGraph()) return;
    this.unlocked = true;
    this.quietUntilGesture = false;
    // Usually already finished under the boot curtain. A gesture-only device
    // gets the same bounded fallback, without awaiting it or replaying old cues.
    if (missingGraph) void this.prepareAssets();
    this.resume();
    if (this.titleMusicPlaying && !this.muted) this.titleMusic?.resume();
    this.applyMute();
  }

  /** Browsers that already allowed audio can play the title fight before a click. */
  unlockIfRunning() {
    if (this.ctx?.state === "running") this.unlock();
  }

  resume() {
    if (this.unlocked && this.ctx?.state === "suspended") {
      void this.ctx.resume().then(() => {
        this.runMusic?.contextReady();
        this.titleMusic?.contextReady();
      }).catch(() => { /* gesture/device denied; remain silent */ });
    }
  }

  hear(eye: SoundPoint, forward: SoundPoint, up: SoundPoint) {
    this.ear.x = eye.x;
    this.ear.y = eye.y;
    this.ear.z = eye.z;
    const listener = this.ctx?.listener;
    if (!listener) return;
    if (listener.positionX) {
      listener.positionX.value = eye.x;
      listener.positionY.value = eye.y;
      listener.positionZ.value = eye.z;
      listener.forwardX.value = forward.x;
      listener.forwardY.value = forward.y;
      listener.forwardZ.value = forward.z;
      listener.upX.value = up.x;
      listener.upY.value = up.y;
      listener.upZ.value = up.z;
      return;
    }
    listener.setPosition(eye.x, eye.y, eye.z);
    listener.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
  }

  at(x: number, y: number, z: number) {
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) this.cue = { x, y, z };
    return this;
  }

  private buildRoom() {
    if (!this.ctx || !this.sfx || this.room) return;
    const ctx = this.ctx;
    const seconds = REVERB_SECONDS;
    const rate = ctx.sampleRate;
    const n = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, n, rate);
    // Clear, separated reflections suggest a large electronic space. The
    // diffuse field is much brighter than the old ~300 Hz smoothed wash.
    const early = [0.014, 0.037, 0.071];
    const echoes = [0.131, 0.229, 0.389, 0.613, 0.887, 1.231];
    const highPass = Math.exp(-2 * Math.PI * 650 / rate);
    const lowPass = 1 - Math.exp(-2 * Math.PI * 10000 / rate);
    let peak = 0;
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      data.fill(0);
      early.forEach((tap, i) => {
        const at = Math.floor((tap + ch * 0.0023) * rate);
        if (at < n) data[at] += Math.pow(0.61, i) * 0.35;
      });
      echoes.forEach((tap, i) => {
        const at = Math.floor((tap + ch * 0.0071) * rate);
        if (at < n) data[at] += Math.pow(0.59, i) * 0.45;
      });
      let previous = 0, high = 0, diffuse = 0;
      for (let i = 0; i < n; i++) {
        const time = i / rate;
        const noise = Math.random() * 2 - 1;
        high = highPass * (high + noise - previous);
        previous = noise;
        diffuse += lowPass * (high - diffuse);
        const opening = Math.min(1, time / 0.025);
        // Fade the last100ms to zero instead of truncating a live tail.
        const ending = Math.min(1, (seconds - time) / 0.1);
        data[i] = (data[i] + diffuse * 0.009 * opening) * Math.exp(-time * 2.8) * ending;
        peak = Math.max(peak, Math.abs(data[i]));
      }
    }
    if (peak > 0) {
      const gain = 0.48 / peak;
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        for (let i = 0; i < n; i++) data[i] *= gain;
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = buf;
    const into = ctx.createGain();
    const lowCut = ctx.createBiquadFilter();
    lowCut.type = "highpass";
    lowCut.frequency.value = REVERB_LOW_CUT_HZ;
    lowCut.Q.value = Math.SQRT1_2;
    const out = ctx.createGain();
    out.gain.value = REVERB_RETURN_GAIN;
    // Only the shared wet send is filtered. Dry impacts and source gains stay intact.
    into.connect(lowCut);
    lowCut.connect(conv);
    conv.connect(out);
    out.connect(this.sfx);
    this.room = into;
    this.spatialPool = new SpatialAudioPool(ctx, this.sfx, into);
  }

  private open(sample = false, perspective: (distance: number) => ReturnType<typeof roomMix> = roomMix) {
    if (this.depth === 0) {
      const at = this.cue;
      this.cue = null;
      if (this.quietUntilGesture || this.muted || this.ctx?.state !== "running" || (!sample && this.voices > 18)) return false;
      this.lease = at && this.spatialPool ? this.spatialPool.acquire(at,
        perspective(Math.hypot(at.x - this.ear.x, at.y - this.ear.y, at.z - this.ear.z))) : null;
      // Saturation drops the cue instead of playing a non-positional hit.
      if (at && this.spatialPool && !this.lease) return false;
      this.held = this.lease?.input ?? null;
    }
    this.depth += 1;
    return true;
  }

  private close() {
    this.depth = Math.max(0, this.depth - 1);
    if (this.depth === 0) {
      this.lease?.release();
      this.lease = null;
      this.held = null;
    }
  }

  getMix() {
    return { effects: this.effectsMix, music: this.musicMix };
  }

  setEffects(slider: number) {
    this.effectsMix = Math.min(100, Math.max(0, slider));
    this.applyMix();
  }

  setMusic(slider: number) {
    this.musicMix = Math.min(100, Math.max(0, slider));
    this.applyMix();
  }

  private applyMix() {
    if (this.sfx) this.sfx.gain.value = mixGain(SFX_BUS, this.effectsMix);
    if (this.music) this.music.gain.value = mixGain(MUSIC_BUS, this.musicMix);
  }

  syncBossConsume(...args: Parameters<BossConsumeAudio["sync"]>) {
    if (!this.quietUntilGesture) this.consumeVoice?.sync(...args);
  }
  pauseBossConsume() { this.consumeVoice?.pause(); }
  stopBossConsume() { this.consumeVoice?.stop(); }

  /** Startup is independent of WebGL, run audio and loading progress.
   * Idempotence is intentional: completing boot does not visit a new title. */
  beginTitle() {
    if (this.titleMusicPlaying) return;
    this.titleMusicPlaying = true;
    this.titleBoot ??= claimTitleBoot();
    if (!this.prepareGraph()) return;
    if (this.ctx?.state === "running" && !this.unlocked) this.unlockIfRunning();
    else if (this.unlocked && !this.muted) this.titleMusic?.resume();
    else void this.titleMusic?.preload();
  }

  /** New title visit: original opening once, then the authored sample-clock loop. */
  startTitleMusic() {
    this.titleMusicPlaying = true;
    this.titleMusic?.stop();
    // Respect autoplay policy, while allowing already-unlocked browser sessions.
    this.unlockIfRunning();
    if (this.unlocked && !this.muted) this.titleMusic?.resume();
  }
  stopTitleMusic() {
    this.titleMusicPlaying = false;
    this.titleMusic?.stop();
  }

  startRunMusic() {
    this.stopTitleMusic();
    this.musicPlaying = true;
    this.runMusic?.start(!this.muted);
  }
  prepareRunMusicAfterBoss() { this.runMusic?.prepareAfterBoss(); }
  advanceRunMusicAfterBoss() {
    this.musicPlaying = true;
    this.resume();
    this.runMusic?.advanceAfterBoss(!this.muted);
  }
  pauseRunMusic() { this.musicPlaying = false; this.runMusic?.pause(); }
  resumeRunMusic() {
    this.musicPlaying = true;
    this.resume();
    if (!this.muted) this.runMusic?.resume();
  }
  stopRunMusic() { this.musicPlaying = false; this.runMusic?.stop(); }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) this.runMusic?.pause();
    if (muted) this.titleMusic?.pause();
    else if (this.titleMusicPlaying && this.unlocked) this.titleMusic?.resume();
    else if (this.musicPlaying) this.runMusic?.resume();
    if (muted) { this.stopWeaponHits(); this.stopBossBeam(); }
    this.applyMute();
  }

  private applyMute() {
    if (!this.master || !this.ctx) return;
    this.master.gain.setTargetAtTime(this.muted || !this.unlocked ? 0 : 1, this.ctx.currentTime, 0.04);
  }

  private envGain(peak: number, attack: number, decay: number, delay = 0) {
    const dest = this.held ?? this.sfx;
    if (!this.ctx || !dest) return null;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    g.connect(dest);
    const t = this.ctx.currentTime + delay;
    try {
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(Math.max(0.0001, peak), t + Math.max(0.001, attack));
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.001, attack) + Math.max(0.01, decay));
    } catch {
      g.disconnect();
      return null;
    }
    return { g, t };
  }

  /** Each source keeps its spatial slot until completion, including delayed cues. */
  private trackSynth(source: AudioScheduledSourceNode, nodes: AudioNode[]) {
    const releaseSlot = this.lease?.retain();
    let live = true;
    const release = () => {
      if (!live) return;
      live = false;
      source.onended = null;
      this.activeSynths.delete(source);
      this.voices--;
      for (const node of [source, ...nodes]) {
        try { node.disconnect(); } catch { /* already disconnected */ }
      }
      releaseSlot?.();
    };
    this.voices++;
    this.activeSynths.set(source, release);
    source.onended = release;
    return release;
  }

  private burst(filterType: BiquadFilterType, freq: number, q: number, peak: number, decay: number, rate = 1, delay = 0) {
    if (this.quietUntilGesture || !this.ctx || !this.noise || this.muted || this.ctx.state !== "running" || this.voices > 18) return;
    const eg = this.envGain(peak, 0.004, decay, delay);
    if (!eg) return;
    let src: AudioBufferSourceNode | undefined, filter: BiquadFilterNode | undefined, release: (() => void) | undefined;
    try {
      src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      src.playbackRate.value = rate * (0.92 + Math.random() * 0.16);
      filter = this.ctx.createBiquadFilter();
      filter.type = filterType; filter.frequency.value = freq; filter.Q.value = q;
      src.connect(filter); filter.connect(eg.g);
      release = this.trackSynth(src, [filter, eg.g]);
      src.start(eg.t); src.stop(eg.t + decay + 0.05);
    } catch {
      try { src?.stop(); } catch { /* failed start */ }
      if (release) release();
      else { src?.disconnect(); filter?.disconnect(); eg.g.disconnect(); }
    }
  }

  private tone(type: OscillatorType, freq: number, peak: number, decay: number, slide?: number, delay = 0) {
    if (this.quietUntilGesture || !this.ctx || this.muted || this.ctx.state !== "running" || this.voices > 18) return;
    const eg = this.envGain(peak, 0.003, decay, delay);
    if (!eg) return;
    let source: OscillatorNode | undefined, release: (() => void) | undefined;
    try {
      source = this.ctx.createOscillator();
      source.type = type; source.frequency.value = freq * (0.97 + Math.random() * 0.06);
      if (slide) source.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), eg.t + decay);
      source.connect(eg.g);
      release = this.trackSynth(source, [eg.g]);
      source.start(eg.t); source.stop(eg.t + decay + 0.02);
    } catch {
      try { source?.stop(); } catch { /* failed start */ }
      if (release) release();
      else { source?.disconnect(); eg.g.disconnect(); }
    }
  }

  stopWeaponHits() {
    this.hitAudio?.stopAll();
    this.limbBreakAudio?.stopAll();
    for (const [source, release] of this.activeSynths) {
      try { source.stop(); } catch { /* already ended */ }
      release();
    }
    this.cue = null;
  }

  weaponHit(kind: HitKind, gain = 1) {
    if (this.muted || !this.ctx || this.ctx.state !== "running") {
      this.cue = null;
      return;
    }
    if (!this.open(true)) return;
    const release = this.lease?.retain();
    if (this.hitAudio?.play(kind, this.held, release, gain)) {
      this.close();
      return;
    }
    release?.();
    if (kind === "hammer") this.heavy(gain);
    else this.hit(gain);
    this.close();
  }

  hijack() {
    if (!this.open(true)) return;
    const release = this.lease?.retain();
    if (this.hijackAudio?.play(this.held, release)) {
      this.close();
      return;
    }
    release?.();
    this.heavy();
    this.close();
  }

  headJump() {
    if (!this.open(true)) return;
    const release = this.lease?.retain();
    if (this.cueAudio?.play("headJump", this.held, release)) {
      this.close();
      return;
    }
    release?.();
    this.swing();
    this.close();
  }

  ejectBoom() {
    if (!this.open(true)) return;
    const release = this.lease?.retain();
    if (this.cueAudio?.play("ejectBoom", this.held, release)) {
      this.close();
      return;
    }
    release?.();
    this.explode();
    this.close();
  }

  swing() { this.swingBurst(0.2); }

  /** Once-per-rotation hammer tick, +12 dB over the ordinary swing. */
  hammerSpinTick() { this.swingBurst(0.8); }

  private swingBurst(peak: number) {
    if (!this.open()) return;
    this.burst("bandpass", 520, 0.7, peak, 0.1, 0.95);
    this.close();
  }

  hit(gain = 1) {
    if (!this.open()) return;
    this.burst("bandpass", 900, 1.4, 0.45 * gain, 0.14, 0.8);
    this.tone("sine", 140, 0.28 * gain, 0.12, 0.5);
    this.close();
  }

  heavy(gain = 1) {
    if (!this.open()) return;
    this.burst("lowpass", 500, 0.8, 0.55 * gain, 0.22, 0.55);
    this.tone("sine", 80, 0.4 * gain, 0.2, 0.4);
    this.close();
  }

  /** Replaces only an actual break event, not voluntary eject/death shattering. */
  limbBreak(fallback: "glass" | "sever" | "explode" | "bossDischarge" = "sever") {
    if (!this.open(true)) return;
    const release = this.lease?.retain();
    if (this.limbBreakAudio?.play(this.held, release)) {
      this.close();
      return;
    }
    release?.();
    if (fallback === "bossDischarge") this.bossBreakFallback();
    else this[fallback]();
    this.close();
  }

  sever() {
    if (!this.open()) return;
    this.burst("bandpass", 1400, 0.9, 0.6, 0.28, 0.7);
    this.tone("sawtooth", 320, 0.12, 0.25, 0.2);
    this.tone("sine", 70, 0.35, 0.3, 0.35);
    this.close();
  }

  glass() {
    if (!this.open()) return;
    this.burst("highpass", 4200, 0.35, 0.62, 0.07, 2.4);
    this.burst("bandpass", 2600, 1.4, 0.48, 0.11, 1.9);
    this.burst("bandpass", 5100, 0.9, 0.28, 0.16, 2.8);
    this.burst("highpass", 7000, 0.5, 0.16, 0.22, 3.1, 0.03);
    this.tone("sine", 2480, 0.09, 0.18, 0.62);
    this.tone("sine", 3120, 0.07, 0.24, 0.5);
    this.tone("triangle", 1860, 0.08, 0.2, 0.42);
    this.tone("sine", 3940, 0.05, 0.32, 0.38, 0.025);
    this.tone("sine", 1580, 0.05, 0.28, 0.55, 0.05);
    this.tone("sine", 88, 0.26, 0.18, 0.48);
    this.burst("bandpass", 1800, 1.1, 0.22, 0.2, 1.5, 0.08);
    this.close();
  }

  explode() {
    if (!this.open()) return;
    this.burst("lowpass", 280, 0.5, 0.7, 0.45, 0.4);
    this.tone("sine", 55, 0.45, 0.4, 0.3);
    this.close();
  }

  dodge() {
    if (!this.open()) return;
    this.burst("highpass", 2400, 0.6, 0.18, 0.1, 1.8);
    this.close();
  }

  jump() {
    if (!this.open()) return;
    this.burst("highpass", 1600, 0.5, 0.12, 0.08, 1.5);
    this.tone("sine", 220, 0.08, 0.1, 0.6);
    this.close();
  }

  graft() {
    if (!this.open()) return;
    this.burst("bandpass", 1100, 1.1, 0.35, 0.16, 1.1);
    this.tone("square", 420, 0.1, 0.12, 1.4);
    this.tone("sine", 180, 0.16, 0.18, 0.7);
    this.close();
  }

  laserCharge() {
    if (!this.open()) return;
    this.tone("sawtooth", 380, 0.09, 0.18, 2.4);
    this.burst("highpass", 1800, 0.5, 0.12, 0.12, 1.6);
    this.close();
  }

  laserZap() {
    if (!this.open()) return;
    this.burst("bandpass", 2200, 0.7, 0.76, 0.16, 1.4);
    this.tone("square", 880, 0.16, 0.1, 0.3);
    this.tone("sine", 110, 0.44, 0.16, 0.45);
    this.close();
  }

  syncBossBeam(stage: "charge" | "lock" | "fire", u: number, at: SoundPoint) {
    if (!this.ctx || this.ctx.state !== "running" || this.muted || this.quietUntilGesture || this.effectsMix === 0) {
      this.stopBossBeam();
      return;
    }
    const pool = this.spatialPool;
    if (!pool) return;
    const mix = roomMix(Math.hypot(at.x - this.ear.x, at.y - this.ear.y, at.z - this.ear.z));
    // The long motor is mostly direct; let the existing discharge throw the
    // bright transient into the shared room without a competing wet tail.
    mix.send *= .20;
    this.beamFoley ??= new BossBeamAudio(this.ctx);
    this.beamFoley.sync(stage, u, at, () => pool.acquire(at, mix), mix);
  }

  stopBossBeam() { this.beamFoley?.stop(); }

  private prepareBossImpacts() {
    if (!this.ctx) return;
    for (const kind of ["slam", "ignition"] as const) {
      try {
        const pcm = renderBossImpact(kind);
        const buffer = this.ctx.createBuffer(1, pcm.length, BOSS_IMPACT_RATE);
        buffer.getChannelData(0).set(pcm);
        this.bossImpacts[kind] = buffer;
      } catch { /* a device without this buffer uses the existing synth below */ }
    }
  }

  private playBossImpact(kind: BossImpactKind) {
    const at = this.cue;
    try {
      if (!this.open(true, kind === "slam" ? bossSlamMix : roomMix)) return true;
    } catch {
      // A device missing the optional slam DSP can still use the normal world mix.
      this.cue = at;
      if (!this.open(true)) return true;
    }
    let source: AudioBufferSourceNode | undefined, release: (() => void) | undefined;
    try {
      const buffer = this.bossImpacts[kind], target = this.held ?? this.sfx;
      if (!this.ctx || !buffer || !target) return false;
      source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(target);
      release = this.trackSynth(source, []);
      source.start();
      return true;
    } catch {
      try { source?.stop(); } catch { /* never started */ }
      if (release) release();
      else source?.disconnect();
      return false;
    } finally {
      this.close();
    }
  }

  bossSlam() {
    const at = this.cue;
    if (!this.playBossImpact("slam")) { this.cue = at; this.heavy(); }
  }

  bossDischarge() {
    const at = this.cue;
    if (!this.playBossImpact("ignition")) { this.cue = at; this.bossBreakFallback(); }
  }

  /** Preserve the formerly shared limb-break fallback unchanged. */
  private bossBreakFallback() {
    if (!this.open()) return;
    this.burst("highpass", 2600, .7, .38, .08, 1.9);
    this.burst("lowpass", 360, .8, .48, .30, .6);
    this.tone("sawtooth", 520, .075, .24, .12);
    this.tone("sine", 65, .35, .32, .5);
    this.close();
  }

  bossBlock() {
    if (!this.open()) return;
    this.burst("bandpass", 1700, 2.8, .35, .16, 1.2);
    this.tone("triangle", 280, .13, .2, .6);
    this.close();
  }

  ui() {
    this.tone("square", 660, 0.06, 0.08);
  }

  stopDeathDream() {
    this.deathToken += 1;
    const src = this.deathSrc;
    this.deathSrc = null;
    if (src) {
      try {
        src.onended = null;
        src.stop();
      } catch {
        /* already stopped */
      }
      try {
        src.disconnect();
      } catch {
        /* already gone */
      }
    }
    for (const n of this.deathNodes) {
      try {
        n.disconnect();
      } catch {
        /* already gone */
      }
    }
    this.deathNodes = [];
  }

  deathDream() {
    this.unlock();
    if (this.muted || !this.ctx || !this.sfx) return;
    this.stopDeathDream();
    void this.playDeathDream();
  }

  private async playDeathDream() {
    const ctx = this.ctx;
    const sfx = this.sfx;
    const token = this.deathToken;
    if (!stillCurrent(token, this.deathToken, this.muted) || !ctx || !sfx) return;
    try {
      if (!this.deathBuf) {
        const res = await fetch("/sfx/death-love.mp3");
        if (!res.ok || !stillCurrent(token, this.deathToken)) return;
        const arr = await res.arrayBuffer();
        if (!stillCurrent(token, this.deathToken)) return;
        this.deathBuf = await ctx.decodeAudioData(arr.slice(0));
      }
      if (!stillCurrent(token, this.deathToken, this.muted) || !this.deathBuf || !this.sfx) return;
      const src = ctx.createBufferSource();
      src.buffer = this.deathBuf;
      src.playbackRate.value = 1;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 380;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1350;
      bp.Q.value = 1.1;
      const g = ctx.createGain();
      const t = ctx.currentTime + 0.28;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.95, t + 0.12);
      src.connect(hp);
      hp.connect(bp);
      bp.connect(g);
      g.connect(sfx);
      if (!stillCurrent(token, this.deathToken)) {
        try {
          src.disconnect();
          hp.disconnect();
          bp.disconnect();
          g.disconnect();
        } catch {
          /* stale graph */
        }
        return;
      }
      this.deathSrc = src;
      this.deathNodes = [hp, bp, g];
      src.onended = () => {
        if (!stillCurrent(token, this.deathToken)) return;
        this.stopDeathDream();
      };
      src.start(t);
    } catch {
      if (stillCurrent(token, this.deathToken)) this.stopDeathDream();
    }
  }


}

export const gameAudio = new GameAudio();


