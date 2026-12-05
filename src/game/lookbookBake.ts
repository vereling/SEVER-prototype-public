import bakedBeta from "./lookbook/beta.json";
import { isLookbook, type Lookbook } from "./lookbook";
import type { RobotKind } from "./types";

/** Project lookbook shipped with the game. The browser copy wins when it is newer. */
export function bakedLookbook(kind: RobotKind): Lookbook | null {
  if (kind === "beta" && isLookbook(bakedBeta)) return bakedBeta;
  return null;
}
