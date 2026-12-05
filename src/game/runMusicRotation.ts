import { RunMusic, RUN_MUSIC_FILES } from "./runMusic.ts";

type TrackFiles = readonly [string, string];
const root = "/audio/music/rotation";
const alternateIds = [0, 1, 2, 4, 5, 6, 7, 8] as const;
export const RUN_ROTATION: readonly TrackFiles[] = [
  RUN_MUSIC_FILES,
  ...alternateIds.map(i => {
    const track = `alt-${String(i).padStart(2, "0")}`;
    // Use fresh URLs for changed audio so an existing browser cache cannot
    // combine one older file with its replacement. Unchanged tracks keep URLs.
    const introCut = i === 2 || i === 5 ? "-v176d" : "";
    const loopCut = i === 6 ? "-v209d" : i === 2 || i === 4 || i === 5 ? "-v176d" : "";
    return [`${root}/${track}-intro${introCut}.ogg`, `${root}/${track}-loop${loopCut}.ogg`] as const;
  }),
];

/** Uniformly select each available entry without rerolls or repeated boss music. */
export function pickRunTrack(size: number, exclude: number | null, roll: number) {
  const skip = exclude !== null && exclude >= 0 && exclude < size && size > 1 ? exclude : null;
  const count = skip === null ? size : size - 1;
  const index = Math.min(count - 1, Math.max(0, Math.floor(roll * count)));
  return skip !== null && index >= skip ? index + 1 : index;
}

/** The original file's short name, then the exact numbering on the supplied loops. */
export const RUN_TRACK_NAMES = ["SEVER VGM (Original)", ...alternateIds.map(i => `SEVER LOOP ${i}`)] as const;

type Track = { index: number; transport: RunMusic; gain: GainNode };
export const BOSS_TRACK_FADE_SECONDS = 0.85;

/** Only the original is warmed at boot (as before). One selected alternate
 * plays at a time; a prepared successor may decode silently during a boss. */
export class RunMusicRotation {
  private readonly original: Track;
  private active: Track | null = null;
  private prepared: Track | null = null;
  private playing = false;
  private fading: Track | null = null;
  private exclude: number | null = null;
  constructor(private readonly ctx: AudioContext, private readonly output: AudioNode,
    private readonly random: () => number = Math.random,
    private readonly onTrack?: (name: string | null) => void) {
    this.original = this.makeTrack(0);
  }

  preload() { return this.original.transport.preload(); }
  contextReady() { this.active?.transport.contextReady(); }

  private makeTrack(index: number): Track {
    const gain = this.ctx.createGain();
    gain.connect(this.output);
    const onStart = () => { if (this.active?.index === index) this.onTrack?.(RUN_TRACK_NAMES[index]!); };
    return {
      index, gain,
      transport: index === 0
        ? new RunMusic(this.ctx, gain, undefined, undefined, undefined, onStart)
        : new RunMusic(this.ctx, gain, RUN_ROTATION[index]!, undefined, 15000, onStart),
    };
  }
  private create(index: number): Track { return index === 0 ? this.original : this.makeTrack(index); }
  private select(exclude: number | null): Track {
    return this.create(pickRunTrack(RUN_ROTATION.length, exclude, this.random()));
  }
  private release(track: Track | null) {
    if (track === this.original) {
      track.transport.stop();
      track.gain.gain.cancelScheduledValues(this.ctx.currentTime);
      track.gain.gain.setValueAtTime(1, this.ctx.currentTime);
    } else if (track) {
      track.transport.dispose();
      track.gain.disconnect();
    }
  }

  start(audible: boolean) {
    this.stop();
    this.active = this.select(null);
    if (audible) this.play(this.active, null, true);
  }

  prepareAfterBoss() {
    if (!this.active || this.prepared) return;
    this.prepared = this.select(this.active.index);
    void this.prepared.transport.preload();
  }

  advanceAfterBoss(audible: boolean) {
    const old = this.active;
    if (!old || !this.prepared || this.fading) return;
    this.fading = old;
    this.playing = audible;
    const start = this.ctx.currentTime;
    const end = start + BOSS_TRACK_FADE_SECONDS;
    if (!audible || !old.transport.endAt(end, () => this.finishFade(old))) {
      this.finishFade(old);
      return;
    }
    const gain = old.gain.gain;
    gain.cancelScheduledValues(start);
    gain.setValueAtTime(gain.value, start);
    gain.linearRampToValueAtTime(0, end);
  }

  private finishFade(old: Track) {
    if (this.fading !== old || this.active !== old || !this.prepared) return;
    const next = this.prepared;
    this.fading = this.prepared = null;
    this.active = next;
    this.exclude = old.index;
    this.release(old);
    this.onTrack?.(null);
    if (this.playing) this.play(next, this.exclude, true);
  }

  private play(track: Track, exclude: number | null, recover: boolean) {
    this.playing = true;
    track.transport.resume();
    if (!recover) return;
    void track.transport.preload().then(ready => {
      if (ready || !this.playing || this.active !== track || this.fading) return;
      // A missing variant shouldn't leave the arena silent. Don't fall back
      // to the song that preceded the boss, even when that song was original.
      const fallback = RUN_ROTATION.findIndex((_, i) =>
        i !== track.index && i !== exclude && i !== this.prepared?.index);
      if (fallback < 0) return;
      this.release(track);
      this.active = this.create(fallback);
      this.play(this.active, exclude, false);
    });
  }
  resume() {
    if (this.fading || !this.active) return;
    this.play(this.active, this.exclude, true);
  }
  pause() {
    this.playing = false;
    if (this.fading) this.finishFade(this.fading);
    else {
      this.active?.transport.pause();
      this.onTrack?.(null);
    }
  }
  stop() {
    this.playing = false;
    this.fading = this.exclude = null;
    this.release(this.active);
    this.release(this.prepared);
    this.active = this.prepared = null;
    this.onTrack?.(null);
  }
  dispose() { this.stop(); this.original.transport.dispose(); this.original.gain.disconnect(); }
}
