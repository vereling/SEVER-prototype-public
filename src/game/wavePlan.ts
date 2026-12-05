import { WAVES } from "./tuning.ts";
import type { RobotKind } from "./types.ts";

const CASTES = ["epsilon", "delta", "gamma", "beta", "alpha"] as const satisfies readonly RobotKind[];

export function waveSize(wave: number) {
  if (wave <= 5) return Math.max(0, wave);
  if (wave <= 10) return 5;
  if (wave <= 15) return 6;
  if (wave <= 20) return 7;
  if (wave <= 30) return 8;
  if (wave <= 40) return 9;
  return 10;
}

export const MASTERMIND_GLOW_WAVE = 10;
export const MASTERMIND_BOSS_INTERVAL = 15;

export function hasBossBeforeWave(wave: number) {
  return Number.isSafeInteger(wave) && wave > 1 && (wave - 1) % MASTERMIND_BOSS_INTERVAL === 0;
}

function mix32(x: number) {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

/** Each roster was decided at the start of the run, without storing an infinite queue.
 * Independent from the timing/order of prewarming, and from combat's own random draws. */
export function planWave(seed: number, wave: number): readonly RobotKind[] {
  if (wave < 1 || !Number.isSafeInteger(wave)) return [];
  if (wave <= WAVES.length) return WAVES[wave - 1]!;
  const low = wave >>> 0;
  const high = Math.floor(wave / 0x1_0000_0000);
  const waveKey = mix32((seed >>> 0) ^ mix32(low) ^ Math.imul(high, 0x9e3779b1));
  return Array.from({ length: waveSize(wave) }, (_, i) => CASTES[mix32(waveKey + i) % CASTES.length]!);
}

export function newRunSeed() {
  return Math.floor(Math.random() * 0x1_0000_0000) >>> 0;
}
