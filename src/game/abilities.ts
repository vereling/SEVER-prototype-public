/**
 * Verbs as data. Modes are empty until Alpha (hammer up/down, laser alt).
 */
import { DUMP, HEAT } from "./tuning";

export type AbilityId = "punch" | "hammer" | "laser" | "sword" | "shield" | "kick" | "sprint" | "roll" | "slam" | "carry";
export type ArmAbility = "punch" | "hammer" | "laser" | "sword" | "shield";
export type HeadAbility = "none";
export type TorsoAbility = "none";
export type BrainId = "hero" | "cut" | "dump" | "guard" | "scavenge" | "sentient" | "boss" | "idle";
export type HammerMode = "up" | "down";
export type LaserMode = "beam" | "alt";

export const ABILITY = {
  punch: { id: "punch" as const, slot: "arm" as const, wind: false },
  hammer: {
    id: "hammer" as const,
    slot: "arm" as const,
    wind: true,
    heatSec: HEAT.armSec,
    loftSec: DUMP.loftSec,
    /** Air dump only. Ground slam is out. */
    modes: ["up"] as HammerMode[],
  },
  laser: {
    id: "laser" as const,
    slot: "arm" as const,
    heatSec: HEAT.headSec,
    modes: ["beam"] as LaserMode[],
  },
  sword: { id: "sword" as const, slot: "arm" as const, wind: false },
  shield: { id: "shield" as const, slot: "arm" as const, wind: false },
  kick: { id: "kick" as const, slot: "leg" as const, wind: false },
  sprint: { id: "sprint" as const, slot: "leg" as const, heatSec: HEAT.sprintSec },
  roll: { id: "roll" as const, slot: "torso" as const },
  slam: { id: "slam" as const, slot: "torso" as const },
  carry: { id: "carry" as const, slot: "hands" as const, wind: false },
} as const;

export const ALPHA_HAMMER_MODES: HammerMode[] = ["up", "down"];
export const ALPHA_LASER_MODES: LaserMode[] = ["beam", "alt"];
