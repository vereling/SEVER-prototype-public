import type { ArmAbility, LimbId, RobotKind } from "./types";
import { LIMB_ORDER } from "./types";

export type BodyMask = Record<LimbId, boolean>;

export interface TestPreset {
  id: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  name: string;
  keep: BodyMask;
}

const ALL: BodyMask = {
  head: true,
  torso: true,
  leftArm: true,
  rightArm: true,
  leftLeg: true,
  rightLeg: true,
};

function mask(off: LimbId[]): BodyMask {
  const keep = { ...ALL };
  for (const id of off) keep[id] = false;
  return keep;
}

/** Test-only. 1–7 match keyboard Digit keys. One arm keeps the left-of-back socket so LMB still hits. */
export const TEST_PRESETS: TestPreset[] = [
  { id: 1, name: "Full", keep: { ...ALL } },
  { id: 2, name: "No arms", keep: mask(["leftArm", "rightArm"]) },
  { id: 3, name: "One arm", keep: mask(["leftArm"]) },
  { id: 4, name: "Hop", keep: mask(["leftLeg"]) },
  { id: 5, name: "Crawl", keep: mask(["leftLeg", "rightLeg"]) },
  { id: 6, name: "Pancake", keep: mask(["leftArm", "rightArm", "leftLeg", "rightLeg"]) },
  { id: 7, name: "Head", keep: mask(["torso", "leftArm", "rightArm", "leftLeg", "rightLeg"]) },
];

export function maskFromLimbs(limbs: Record<LimbId, { attached: boolean }>): BodyMask {
  const out = {} as BodyMask;
  for (const id of LIMB_ORDER) out[id] = !!limbs[id]?.attached;
  return out;
}

/** Test-only. One-at-a-time spawns from the Test pause panel. */
export const TEST_SPAWN: RobotKind[] = ["epsilon", "delta", "gamma", "beta", "alpha"];

export function testBodyLabel(keep: BodyMask): string {
  const hit = TEST_PRESETS.find((p) => LIMB_ORDER.every((id) => p.keep[id] === keep[id]));
  return hit ? hit.name.toUpperCase() : "TEST BODY";
}


export interface TestPartChoice { key: string; label: string; source: RobotKind; arm?: ArmAbility }
export const TEST_APPENDAGES = ["leftArm", "rightArm", "leftLeg", "rightLeg"] as const;
export const testArmSlot = (id: LimbId) => id === "leftArm" || id === "rightArm";
const CHASSIS: TestPartChoice[] = (["zeta","epsilon","delta","gamma","beta","alpha"] as const)
  .map(source => ({ key:source, label:source.toUpperCase(), source }));
const ARMS: TestPartChoice[] = [
  { key:"zeta", label:"ZETA Jabber", source:"zeta", arm:"punch" },
  { key:"epsilon", label:"EPSILON Jabber", source:"epsilon", arm:"punch" },
  { key:"delta", label:"DELTA Hammer", source:"delta", arm:"hammer" },
  { key:"gamma", label:"GAMMA Buster", source:"gamma", arm:"laser" },
  { key:"gamma-jab", label:"GAMMA Jabber", source:"gamma", arm:"punch" },
  { key:"beta", label:"BETA Shield", source:"beta", arm:"shield" },
  { key:"beta-jab", label:"BETA Jabber", source:"beta", arm:"punch" },
  { key:"alpha", label:"ALPHA Jabber", source:"alpha", arm:"punch" },
];
const HEAD: TestPartChoice[] = [{ key:"zeta", label:"Roger", source:"zeta" }];

export function testPartChoices(id: LimbId): readonly TestPartChoice[] {
  return id === "head" ? HEAD : testArmSlot(id) ? ARMS : CHASSIS;
}

export function testCanRemove(keep: BodyMask, id: LimbId) {
  if (!keep[id]) return false;
  if (id === "head") return keep.torso;
  if (id === "torso") return keep.head && TEST_APPENDAGES.every(slot => !keep[slot]);
  return true;
}
