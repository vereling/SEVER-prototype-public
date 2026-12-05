/**
 * Packs in one pit. Not an overworld.
 * spawnFx is a hook — light/stamp/drop later.
 */
import type { RobotKind } from "./types";

export interface Pack {
  kinds: RobotKind[];
  banner?: string;
}

/** Packs. Alpha scavenges. Mastermind later. */
export const PACKS: Pack[] = [
  { kinds: ["epsilon"], banner: "TRAINING" },
  { kinds: ["epsilon", "epsilon"] },
  { kinds: ["epsilon", "delta"] },
  { kinds: ["epsilon", "delta", "epsilon"] },
  { kinds: ["epsilon", "gamma", "delta"] },
  { kinds: ["gamma", "delta", "epsilon", "epsilon"] },
  { kinds: ["beta", "epsilon", "gamma", "delta"] },
  { kinds: ["beta", "gamma", "delta", "epsilon"] },
  { kinds: ["alpha", "epsilon", "gamma", "delta"] },
  { kinds: ["epsilon", "delta", "gamma", "beta", "alpha"] },
  { kinds: ["gamma", "gamma", "gamma", "gamma", "gamma"] },
  { kinds: ["delta", "delta", "delta", "delta", "delta"] },
  { kinds: ["beta", "beta", "beta", "beta", "beta"] },
  { kinds: ["alpha", "alpha", "alpha", "alpha", "alpha"] },
  { kinds: ["epsilon", "epsilon", "epsilon", "epsilon", "epsilon"] },
];

export const WAVES: RobotKind[][] = PACKS.map((p) => p.kinds);

export function spawnFx(_kind: RobotKind, _x: number, _z: number) {
  /* hole: pit spawn flair */
}
