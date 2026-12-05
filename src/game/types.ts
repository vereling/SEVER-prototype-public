export type LimbId = "head" | "torso" | "leftArm" | "rightArm" | "leftLeg" | "rightLeg";

export type RobotKind = "zeta" | "epsilon" | "delta" | "gamma" | "beta" | "alpha";

export type GameScreen = "title" | "playing" | "paused" | "dead" | "victory" | "garage";

export const LIMB_ORDER: LimbId[] = ["head", "torso", "leftArm", "rightArm", "leftLeg", "rightLeg"];

export const LIMB_LABEL: Record<LimbId, string> = {
  head: "HEAD",
  torso: "CHEST",
  leftArm: "L-ARM",
  rightArm: "R-ARM",
  leftLeg: "L-LEG",
  rightLeg: "R-LEG",
};

export const HUD_LIMB_ORDER: LimbId[] = [
  "head",
  "torso",
  "rightArm",
  "leftArm",
  "rightLeg",
  "leftLeg",
];

export const HUD_LIMB_LABEL: Record<LimbId, string> = {
  head: "HEAD",
  torso: "CHEST",
  rightArm: "L-ARM",
  leftArm: "R-ARM",
  rightLeg: "L-LEG",
  leftLeg: "R-LEG",
};

const TAG: Record<RobotKind, string> = {
  zeta: "ZETA",
  epsilon: "EPSILON",
  delta: "DELTA",
  gamma: "GAMMA",
  beta: "BETA",
  alpha: "ALPHA",
};

export function pieceName(id: LimbId, source: RobotKind, arm?: ArmAbility): string {
  const right = viewSideOf(id) === "right";
  const tag = TAG[source] ?? "ZETA";
  if (id === "head") return `${tag} HEAD`;
  if (id === "torso") return `${tag} CHEST`;
  if (id === "leftArm" || id === "rightArm") {
    const verb = arm ?? (source === "delta" ? "hammer" : "punch");
    if (verb === "laser") return right ? "BUSTER R" : "BUSTER L";
    if (verb === "hammer") return right ? "HAMMER R" : "HAMMER L";
    if (verb === "sword") return right ? "SWORD R" : "SWORD L";
    if (verb === "shield") return right ? "SHIELD R" : "SHIELD L";
    return right ? "JABBER R" : "JABBER L";
  }
  return right ? `${tag} R-LEG` : `${tag} L-LEG`;
}

export function pieceNameLoot(
  slot: "arm" | "head" | "leg" | "torso",
  side: "left" | "right",
  source: RobotKind,
  arm?: ArmAbility,
): string {
  const id: LimbId =
    slot === "head"
      ? "head"
      : slot === "torso"
        ? "torso"
        : slot === "arm"
          ? VIEW_ARM_SOCKET[side]
          : VIEW_LEG_SOCKET[side];
  return pieceName(id, source, arm);
}

export function lootMark(slot: "arm" | "head" | "leg" | "torso", _side: "left" | "right") {
  if (slot === "arm") return "A";
  if (slot === "leg") return "L";
  if (slot === "torso") return "T";
  return null;
}

export type Hand = "left" | "right";

export type ViewSide = "left" | "right";

/** Socket ids. Playtest: `rightArm` sits on the left of the back. */
export const ARM_SOCKET: Record<Hand, LimbId> = {
  left: "leftArm",
  right: "rightArm",
};
export const LEG_SOCKET: Record<Hand, LimbId> = {
  left: "leftLeg",
  right: "rightLeg",
};

/** Back-view left/right → socket. Left of the back is `rightArm`. */
export const VIEW_ARM_SOCKET: Record<ViewSide, LimbId> = {
  left: "rightArm",
  right: "leftArm",
};
export const VIEW_LEG_SOCKET: Record<ViewSide, LimbId> = {
  left: "rightLeg",
  right: "leftLeg",
};

export function viewSideOf(id: LimbId): ViewSide | null {
  if (id === "rightArm" || id === "rightLeg") return "left";
  if (id === "leftArm" || id === "leftLeg") return "right";
  return null;
}

/** LMB = left of the back. RMB = right of the back. */
export const MOUSE_HAND: { lmb: Hand; rmb: Hand } = {
  lmb: "right",
  rmb: "left",
};

export type ArmAbility = "hammer" | "punch" | "laser" | "sword" | "shield";

export function armAbility(source: RobotKind): ArmAbility {
  return source === "delta" ? "hammer" : "punch";
}

export function armVerb(source: RobotKind, stored?: ArmAbility): ArmAbility {
  if (stored) return stored;
  return armAbility(source);
}

export function torsoHasLaser(_source: RobotKind): boolean {
  return false;
}

export function headHasLaser(_source: RobotKind): boolean {
  return false;
}

export interface LimbHud {
  hp: number;
  max: number;
  attached: boolean;
  heat: number;
  source?: RobotKind;
  arm?: ArmAbility;
}

export interface Floater {
  id: number;
  text: string;
  x: number;
  y: number;
  kind: "dmg" | "sever" | "kill";
  opacity: number;
  scale: number;
}

export interface HudSnapshot {
  screen: GameScreen;
  wave: number;
  kills: number;
  severs: number;
  combo: number;
  score: number;
  best: number;
  playerLimbs: Record<LimbId, LimbHud>;
  message: string | null;
  muted: boolean;
  shake: boolean;
  look: number;
  pointerLocked: boolean;
  hint: string | null;
  hasLaser: boolean;
  laserReady: boolean;
  canSwap: boolean;
  promptX: number | null;
  promptY: number | null;
  promptName: string | null;
  overheat: boolean;
  overheatParts: LimbId[];
  crashLine: string | null;
  test: boolean;
  boss: boolean;
  bossFight: {health:number;max:number;arms:number[];armMax:number;detached:number;phase:string;chunkMode?:boolean;chunkHeld?:boolean;carry:number|null;pickup?:{near:boolean;ready:boolean}|null}|null;
  invincible: boolean;
  fps: number;
  lightFlags: Record<string, boolean>;
  dof: boolean;
  focusGlobe: import("./focusGlobe").FocusGlobeSettings;
  motionAmount: number;
  smaa: boolean;
  bootBlack: boolean;
  bootLoad: number;
  bootStage: string;
  comic: boolean;
}
