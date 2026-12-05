/**
 * 48-hour pit bible. Numbers we already paid for in play.
 * Unreal rebuilds from this table. Do not "improve" in passing.
 */
import type { LimbId, RobotKind } from "./types";

export const FIXED = 1 / 60;

export const LOOK = {
  camSens: 0.001066,
  reticleNdcY: 0.17,
  stickHorizontal: 1.25,
  stickVertical: 0.75,
} as const;

/** Juggle Mode: lite = bop + flinch, not circus. */
export type JuggleMode = "off" | "lite" | "full";
export const JUGGLE_MODE = "lite" as JuggleMode;
export const juggleOn = JUGGLE_MODE !== "off";
export const juggleFull = JUGGLE_MODE === "full";

export const MOVE = {
  /** Ordinary grounded walking only; sprint and action movement retain their speeds. */
  walkSpeedMul: 1.25,
  footLift: 0.34,
  rollDur: 0.58,
  rollDist: 2.09,
  playerRollDistanceScale: 1.15,
  /** A tucked roll bumps the near leg. Not a punch. */
  rollDmg: 16,
  /** Nonlethal HP wear per attached non-head part on a normal player dodge. */
  rollPartWear: 0.5,
  slamDur: 0.56,
  slamSpd: 12.32,
  /** Sprint dive impact costs two-fifths of the diver's torso; three dives from full. */
  diveSelfTorsoFraction: 0.40,
  /** A full-body hit hurts any enemy chassis, including high-HP castes. */
  diveEnemyTorsoFraction: 0.62,
  /** Existing fallback hit for an enemy that has already lost its torso. */
  tackleDmg: 52,
  ramDur: 0.62,
  ramSpd: 8.4,
  ramVy: 7.6,
  ramDmg: 100, // three clean head rams against a cold 300-HP Epsilon
  epsBackroll: 0.28,
  /** Walk scale while winding a hammer or firing a buster. */
  chargeWalk: 0.75,
} as const;

export const CHIP = {
  /** Jabber heat added per swing (0–1). */
  jabberHeat: 0.04,
  /** No cooling for this long after a jab. Max-rate spam never cools. */
  jabberHold: 0.42,
  /** Jabber HP fraction of max per connecting swing. */
  jabberHp: 0.015,
  /** Kick HP fraction of max per connecting kick. */
  kickHp: 0.028,
  kickHeat: 0.025,
  /** No HP wear from heat until the bar clears this. */
  heatFloor: 0.16,
  /** HP fraction of max spent per 1.0 of heat filled. Only while heat rises above the floor. */
  heatHp: 0.08,
} as const;

export const PISTON = {
  /** One extend-retract cycle. */
  sec: 0.14,
  dmg: 11,
  /** Hit-stop refreshed on each connect so a landing lock holds while you fire. */
  stop: 0.4,
} as const;

export const HEAT = {
  /** Wind / sprint fill. Blow at 1. Last warnSec of fill shows OVERHEATING! */
  armSec: 8,
  sprintSec: 8,
  /** Head beam fill. */
  headSec: 4.3,
  warnSec: 3,
  armCool: 0.75,
  laserCool: 0.7,
} as const;

export const DUMP = {
  /** Wind seconds before hammer loft (flip) is allowed. */
  loftSec: 1,
  /** charge = (windup - 0.35) / 2.65; loft when charge >= this (~1s). */
  loftCharge: 0.25,
  /** Launch vertical (plus charge * vyCharge). */
  vy: 6.4,
  vyCharge: 2.1,
  startY: 0.42,
  /** Arc gravity: lift / hang / drop. Rotation is driven by the arc, not a timer. */
  gLift: 11,
  gHang: 20.32,
  gDrop: 40,
  hangVy: 1.2,
  liftVy: 2,
  /** Backflip to face-down: 270°. Completes at brick. */
  flipTurns: 1.5,
  brickHold: 0.5,
  horiz: 0.22,
} as const;

export const LASER = {
  range: 15.6,
  /** Gamma barrel catch (1/s). No lead. Strafe/roll can clear the bolt. */
  track: 2.4,
  /** Player buster fill. Gamma keeps HEAT.headSec. */
  playerSec: 8.6,
  /** Gamma lets off before the buster pops. */
  gammaCut: 0.85,
  /** Do not start a new Gamma volley until heat cools to this. */
  gammaResume: 0.55,
  /** Random wait after a Gamma burst before they may fire again. */
  gammaWaitMin: 0.4,
  gammaWaitMax: 1.6,
  /** Nominal hold cadence. Individual intervals vary around 864 BPM. */
  bpm: 864,
  intervalJitter: 0.20,
  boltSpeed: 112,
  boltLen: 1.84,
  /** Half the previous per-shot damage, for both wielders. */
  playerDmg: 25,
  enemyDmg: 3.125,
  /** Per-shot cone, radians. Uniform disc, variable. The player stays here. */
  spread: 0.072,
  /** Gamma and other enemy busters. Wide enough that shots pass around a body. */
  enemySpread: 0.16,
  /** Wider still when the target is only a head, so the cluster rings it. */
  headSpread: 0.26,
} as const;

export function laserBoltInterval(random = Math.random()) {
  return (60 / LASER.bpm) * (1 + (random * 2 - 1) * LASER.intervalJitter);
}

export function laserHeatPerShot(player: boolean) {
  const sec = player ? LASER.playerSec : HEAT.headSec;
  return 1 / (sec * (LASER.bpm / 60));
}

export const HAMMER = {
  windMul: 2,
  dmgMul: 2,
  /** All non-player hammer contacts, including acquired hammers. */
  enemyDamageMul: 2,
  /** Delta and Alpha hammer dumps and spins. The player hammer ignores this. */
  enemyMul: 1.5,
  /** Extra multiplier on a Delta or Alpha dump only. Spins stay at enemyMul. */
  enemyDumpMul: 2,
  /** Health of a hammer while the player is holding it, versus a normal arm. */
  playerHpMul: 2,
  /** Player hammer hits only. Dumps, spins, and jabs. Enemies ignore this. */
  playerDmgMul: 2.5,
} as const;

export const EJECT = {
  holdSec: 2,
  fuseSec: 2,
  splashR: 6,
  splashDmg: 128,
  boomSec: 0.9,
  boomR: 6.4,
} as const;


export const HIT = {
  limbRadius: {
    head: 0.34,
    torso: 0.36,
    leftArm: 0.42,
    rightArm: 0.42,
    leftLeg: 0.38,
    rightLeg: 0.38,
  } as Record<LimbId, number>,
} as const;

/** Frontal cone (dot vs facing). Shield HP is on the shield arm. */
export const SHIELD = {
  frontDot: 0.25,
  hp: 150,
  /** Live glow per point of damage that actually landed on the door. */
  heatPerDmg: 0.018,
  /** One hit cannot flash the door white. */
  heatHit: 0.42,
  /** Cool rate after the beating stops. Other limbs cool at 0.7. */
  heatCool: 0.18,
  /** Missing health at or below this stays visually cold. */
  wearStart: 0.15,
} as const;

/** Beta wall: walk, brace, shove, turn. */
export const GUARD = {
  shoveDur: 1.12,
  shoveRange: 3.6,
  shoveKnock: 2.15,
  shoveVy: 5.2,
  sweepDot: -0.2,
  meleeScale: 0.04,
  walkResume: 2.6,
  turnRate: 2.1,
} as const;

export const SWORD = {
  rangeAdd: 0.72,
} as const;

/** Fixed teaching waves. The rest of each run is seeded by wavePlan. */
export const WAVES: readonly (readonly RobotKind[])[] = [
  ["epsilon"],
  ["epsilon", "delta"],
  ["epsilon", "delta", "gamma"],
  ["epsilon", "delta", "gamma", "beta"],
  ["epsilon", "delta", "gamma", "beta", "alpha"],
];
