/**
 * Caste as data. Zeta is the hero. Alpha scavenges. Mastermind is later.
 */
import type { LimbId, RobotKind } from "./types";
import type { ArmAbility, BrainId, HeadAbility, TorsoAbility } from "./abilities";

export function isHero(kind: RobotKind) {
  return kind === "zeta";
}

export interface KindRow {
  name: string;
  job: string;
  scale: number;
  speed: number;
  hunch: number;
  fists: number;
  /** Starting arm verb. Graft can replace. */
  arm: ArmAbility;
  head: HeadAbility;
  torso: TorsoAbility;
  brain: BrainId;
  /** Too big to graft; Zeta may CARRY instead. */
  oversized: boolean;
  hp: Record<LimbId, number>;
  colors: { armor: number; dark: number; accent: number; visor: number };
}

export const KINDS: Record<RobotKind, KindRow> = {
  zeta: {
    name: "ZETA",
    job: "training body — start Epsilon, steal complexity",
    scale: 1,
    speed: 4.5,
    hunch: 0,
    fists: 1.12,
    arm: "punch",
    head: "none",
    torso: "none",
    brain: "hero",
    oversized: false,
    hp: { head: 520, torso: 203, leftArm: 84, rightArm: 84, leftLeg: 92, rightLeg: 92 },
    colors: { armor: 0xd0d6dc, dark: 0x5a626a, accent: 0x4fb8b0, visor: 0x7ff5ea },
  },
  epsilon: {
    name: "EPSILON",
    job: "cut, roll off windup, leave parts",
    scale: 1,
    speed: 4.25,
    hunch: 0.16,
    fists: 0.92,
    arm: "punch",
    head: "none",
    torso: "none",
    brain: "cut",
    oversized: false,
    hp: { head: 300, torso: 223, leftArm: 95, rightArm: 95, leftLeg: 95, rightLeg: 95 },
    colors: { armor: 0xc4a882, dark: 0x5a4634, accent: 0xb8895a, visor: 0xe8c89a },
  },
  delta: {
    name: "DELTA",
    job: "one dump after 1s wind, then give the floor",
    scale: 1,
    speed: 2.7,
    hunch: 0.1,
    fists: 1.7,
    arm: "hammer",
    head: "none",
    torso: "none",
    brain: "dump",
    oversized: false,
    hp: { head: 380, torso: 338, leftArm: 149, rightArm: 149, leftLeg: 169, rightLeg: 169 },
    colors: { armor: 0x3a6aa8, dark: 0x1a2a48, accent: 0x6ab0ff, visor: 0x8ad4ff },
  },
  gamma: {
    name: "GAMMA",
    job: "one buster, one jabber — side is random",
    scale: 1,
    speed: 4.25,
    hunch: 0.16,
    fists: 0.92,
    arm: "punch",
    head: "none",
    torso: "none",
    brain: "cut",
    oversized: false,
    hp: { head: 300, torso: 203, leftArm: 95, rightArm: 95, leftLeg: 95, rightLeg: 95 },
    colors: { armor: 0x3d8a4a, dark: 0x1c3a22, accent: 0x7dff8a, visor: 0xa8ffb0 },
  },
  beta: {
    name: "BETA",
    job: "the door — walk, brace, ram",
    scale: 1,
    speed: 1.4,
    hunch: 0.1,
    fists: 0.92,
    arm: "punch",
    head: "none",
    torso: "none",
    brain: "guard",
    oversized: false,
    hp: { head: 380, torso: 338, leftArm: 149, rightArm: 149, leftLeg: 169, rightLeg: 169 },
    colors: { armor: 0xb42828, dark: 0x3a1010, accent: 0xff6a3a, visor: 0xff8866 },
  },
  alpha: {
    name: "ALPHA",
    job: "scavenge — 1 shield, 1 hammer, hunt with the hammer",
    scale: 1,
    speed: 4.25,
    hunch: 0.16,
    fists: 0.92,
    arm: "punch",
    head: "none",
    torso: "none",
    brain: "scavenge",
    oversized: false,
    hp: { head: 300, torso: 223, leftArm: 95, rightArm: 95, leftLeg: 95, rightLeg: 95 },
    colors: { armor: 0x121216, dark: 0x070709, accent: 0x6a3a9a, visor: 0xb46aff },
  },
};

export const HERO: RobotKind = "zeta";
export const HERO_START: RobotKind = "epsilon";

export function armAbility(source: RobotKind): ArmAbility {
  return KINDS[source].arm;
}

export function torsoHasLaser(_source: RobotKind) {
  return false;
}

export function headHasLaser(_source: RobotKind) {
  return false;
}

export function canGraftSource(source: RobotKind) {
  return !KINDS[source].oversized;
}

/** Floor loot rank. Jabber < hammer < shield < buster. */
export function armLootRank(verb: ArmAbility) {
  if (verb === "laser") return 3;
  if (verb === "shield") return 2;
  if (verb === "hammer" || verb === "sword") return 1;
  return 0;
}
