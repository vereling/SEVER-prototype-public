// Two-channel, intentionally short cues; channels are low/high frequency, not left/right.
export type Rumble = readonly [strong: number, weak: number];
export const QUIET: Rumble = [0, 0];
const cues = {
  menu: [32, .09, .29], select: [56, .24, .43], step: [38, .17, .22],
  sprint: [45, .30, .30], land: [90, .50, .24], roll: [100, .31, .43],
  dive: [117, .50, .39], jab: [46, .17, .34], kick: [55, .32, .25],
  laser: [45, .14, .43], shield: [70, .31, .21], release: [115, .68, .47],
  hit: [55, .28, .39], heavy: [100, .59, .37], hurt: [105, .65, .32],
  break: [165, .86, .53], graft: [76, .26, .52], eject: [180, .76, .66],
  head: [55, .22, .44], hijack: [125, .57, .46],
  warning: [105, .33, .38], discharge: [150, .65, .58], test: [260, .67, .78],
} as const;
export type HapticCue = keyof typeof cues;

/** Only the active simulation phase may call this with windup. */
export function hammerRumble(windup: number, angle: number): Rumble {
  if (!(windup >= 0)) return QUIET;
  const charge = Math.min(1, windup / 2.8);
  return [.14 + .51 * charge, .12 + .31 * charge + .07 * (1 + Math.cos(angle)) * charge];
}

export class HapticMix {
  private expires = new Map<HapticCue, number>();
  private hammer = QUIET;
  cue(kind: HapticCue, now: number) {
    // Repeated active hit callbacks do not retrigger or elongate the same pulse indefinitely.
    if ((this.expires.get(kind) ?? 0) <= now) this.expires.set(kind, now + cues[kind][0]);
  }
  setHammer(rumble: Rumble) { this.hammer = rumble; }
  read(now: number, strength: number): Rumble {
    let [strong, weak] = this.hammer;
    for (const [key, expiration] of this.expires) {
      if (expiration <= now) { this.expires.delete(key); continue; }
      const [duration, low, high] = cues[key];
      const envelope = .55 + .45 * (expiration - now) / duration;
      strong = Math.max(strong, low * envelope);
      weak = Math.max(weak, high * envelope);
    }
    return [strong * strength, weak * strength];
  }
  clear() { this.expires.clear(); this.hammer = QUIET; }
}
