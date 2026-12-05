/**
 * Slots and abilities as data. A new class is a row, not a rewrite.
 */
import type { RobotKind } from "./types";
import { armAbility, torsoHasLaser } from "./types";
import { KINDS, isHero } from "./kinds";

export type Slot = "head" | "torso" | "arm" | "leg" | "hands";
export type { AbilityId } from "./abilities";
export { ABILITY } from "./abilities";

export const KIND_JOB = Object.fromEntries(
  (Object.keys(KINDS) as RobotKind[]).map((k) => [
    k,
    { arm: KINDS[k].arm, laser: false, job: KINDS[k].job },
  ]),
) as Record<RobotKind, { arm: "punch" | "hammer" | "laser" | "sword" | "shield"; laser: boolean; job: string }>;

export function kindArmAbility(kind: RobotKind) {
  return KINDS[kind].arm;
}

export function kindHasLaser(_kind: RobotKind) {
  return false;
}

export function assertLoadout() {
  for (const k of Object.keys(KINDS) as RobotKind[]) {
    if (armAbility(k) !== KINDS[k].arm) throw new Error(`loadout arm drift: ${k}`);
    if (torsoHasLaser(k)) throw new Error(`loadout laser drift: ${k}`);
  }
  if (isHero("zeta") !== true) throw new Error("hero must be zeta");
}
