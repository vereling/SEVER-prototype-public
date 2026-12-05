/**
 * Oversized parts (Alpha) are CARRIED, not grafted.
 * One at a time. Own HP. Breaks. Swings like a giant warhammer — still the limb.
 */
import type { RobotKind } from "./types";
import { canGraftSource } from "./kinds";

export interface CarryState {
  source: RobotKind;
  slot: "arm" | "head" | "leg";
  side: "left" | "right";
  hp: number;
  max: number;
}

export function canGraft(source: RobotKind) {
  return canGraftSource(source);
}

export function canCarry(source: RobotKind) {
  return !canGraftSource(source);
}

export function emptyCarry(): CarryState | null {
  return null;
}
