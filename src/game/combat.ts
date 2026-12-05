import { DUMP, HAMMER, HEAT, SHIELD } from "./tuning.ts";
import type { LimbId } from "./types";

export function fillHeat(heat: number, dt: number, sec: number) {
  return Math.min(1, heat + dt / sec);
}

export function hammerSpinSpeed(windup: number) {
  return (6.5 + Math.min(Math.max(0, windup), 2.4) * 7) * HAMMER.windMul;
}

export function hammerSpinMax() {
  return (6.5 + 2.4 * 7) * HAMMER.windMul;
}

/** Real seconds of wind. `windup` is scaled by HAMMER.windMul. */
export function hammerWindSec(windup: number) {
  return windup / HAMMER.windMul;
}

/** No divine glow until 2s of wind. Dump always glows. */
export const HAMMER_GLOW_SEC = 2;

export function hammerDivine(spinning: boolean, windup: number, dumping = false) {
  if (!spinning) return false;
  if (dumping) return true;
  return hammerWindSec(windup) >= HAMMER_GLOW_SEC;
}

/** Extra dump damage after 2s of wind. Stacks on HAMMER.dmgMul. */
export function hammerDumpMul(windup: number) {
  return hammerWindSec(windup) >= HAMMER_GLOW_SEC ? 3 : 1;
}

/** Full 2s charged hammer dump. Player 612, enemy 336.6. */
export function hammerDumpHit(player: boolean) {
  const raw = 30 + 72;
  const dmg = raw * HAMMER.dmgMul * hammerDumpMul(HAMMER.windMul * HAMMER_GLOW_SEC);
  return player ? dmg : dmg * 0.55;
}

/** Visual only. Swing speed drives glow; 50% max spin ≈ 92% white-gold. Fill is still 4s. */
export function hammerShowHeat(real: number, spinning: boolean, windup = 0, dumping = false) {
  if (!hammerDivine(spinning, windup, dumping)) return real;
  const u = hammerSpinSpeed(windup) / hammerSpinMax();
  const visual = u <= 0.5 ? 0.92 * (u / 0.5) : 0.92 + 0.03 * Math.min(1, (u - 0.5) / 0.5);
  return Math.max(real, visual);
}

export const HAMMER_LAVA = { r: 1, g: 0.92, b: 0.62 };

/** Heat added by one hit on a raised shield. Capped so a single dump only warms it. */
export function shieldHeatGain(amount: number) {
  return Math.min(SHIELD.heatHit, Math.max(0, amount) * SHIELD.heatPerDmg);
}

/** Live heat, plus a dull scar once a real chunk of the door is gone. */
export function shieldShownHeat(heat: number, hp: number, max: number) {
  const missing = max > 0 ? 1 - hp / max : 0;
  const wear = missing <= SHIELD.wearStart ? 0 : (missing - SHIELD.wearStart) / (1 - SHIELD.wearStart);
  return Math.min(1, Math.max(0, heat, wear));
}

export function coolHeat(heat: number, dt: number, rate: number) {
  return Math.max(0, heat - dt * rate);
}

export function isLoft(charge: number) {
  return charge >= DUMP.loftCharge;
}

export function lastSecond(heat: number, fillSec: number, warnSec = 3) {
  if (!(heat > 0) || fillSec <= 0) return false;
  return (1 - heat) * fillSec <= warnSec;
}

export const HEAT_ARM = HEAT.armSec;
export const HEAT_HEAD = HEAT.headSec;
export const HEAT_SPRINT = HEAT.sprintSec;

/** A roll is low. The near leg takes it. No legs, the torso does. */
export function pickRollLimb(
  has: { leftLeg: boolean; rightLeg: boolean; torso: boolean },
  side: number,
): LimbId | null {
  if (has.leftLeg && has.rightLeg) return side < 0 ? "leftLeg" : "rightLeg";
  if (has.leftLeg) return "leftLeg";
  if (has.rightLeg) return "rightLeg";
  if (has.torso) return "torso";
  return null;
}

/** A sprint tackle leads with the chest. Then the head, then a leg. */
export function pickTackleLimb(has: {
  torso: boolean;
  head: boolean;
  leftLeg: boolean;
  rightLeg: boolean;
}): LimbId | null {
  if (has.torso) return "torso";
  if (has.head) return "head";
  if (has.leftLeg) return "leftLeg";
  if (has.rightLeg) return "rightLeg";
  return null;
}
