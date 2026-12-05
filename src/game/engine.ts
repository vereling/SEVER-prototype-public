import { prepareRigidFloorLoot, type RigidFloorLoot } from "./rigidFloorLoot.ts";
import { FLOOR_PART_CAP, FloorPartPhysics, floorDrag } from "./floorPartPhysics.ts";
import { settleHeavyLoot, LootFloorSupport, LOOT_FLOOR_Y } from "./lootFloor";
import { poseOneLegRest } from "./oneLegRest";
import { hitsCrawlShield, poseCrawlShield, resetCrawlShield } from "./crawlShield";
import { crawlHammerSide, poseCrawlHammer, torsoSideSpan, visibleMinY, type CrawlHammerSide } from "./crawlHammer";
import { hammerRumble, type HapticCue } from "./haptics";
import { sphereEntry, cylinderEntry } from "./shotTrace";
import { warmRenderVariants, warmArenaVariants, WarmRobotPrograms } from "./warmRender";
import { runPreparation } from "./startup";
import { createGlyphTextureCache } from "./glyphs";
import { RollPresentation } from "./rollPresentation";
import { GetupPresentation } from "./getupPresentation";
import type { HitSoundKind } from "./hitAudio";
import { DEFAULT_VIEW_PITCH, mouseViewPitch } from "./cameraLook.ts";
import { disposeRenderTree, trackRenderMesh } from "./renderResources.ts";
import { CAMERA_DEFAULTS, loadCamera, normalizeCamera, saveCamera, type CameraSettings } from "./cameraSettings.ts";
import { EjectEffects } from "./ejectEffects.ts";
import { JointGasEffects } from "./jointGas.ts";
import { MASTERMIND, Mastermind, bossStandTime } from "./mastermind";
import { BossChunks } from "./bossChunks.ts";
import { bossHeadEntry, BOSS_HEAD_RANGE, bossHeadCenter } from "./bossHeadHit.ts";
import { BossEncounter, BOSS_FIGHT } from "./bossEncounter.ts";
import { giantBatPose, gripGiantBat, frameGiantBat, giantBatEnvelope } from "./bossBat.ts";
import { BossFeeding, TOSS, tossPose, type BossFood } from "./bossFeeding.ts";
import { carrierRoute } from "./bossNavigation.ts";
import { BossBeamAttack, traceBossBeam } from "./bossBeam.ts";
import { WalkCycle, sampleWalkPose, settleWalkPose, applyWalkLegPose } from "./walking";
import { MotionTrails } from "./motionTrails";
import { sampleAttackTrack, slashKeys, applyJabberLimbs, applyJabberBody } from "./attackPoses";
import * as THREE from "three";
import { resetSlapRig } from "./slapRig";
import { SLAP, inSlapArc, slapLaunch, beginSlapTumble, placeSlapTumble, slapKickEnvelope } from "./slapImpact";
import type { ArmAbility, Floater, GameScreen, Hand, LimbHud, LimbId, RobotKind } from "./types";
import { ARM_SOCKET, LIMB_ORDER, MOUSE_HAND, VIEW_ARM_SOCKET, VIEW_LEG_SOCKET, armAbility, armVerb, pieceName, pieceNameLoot, viewSideOf } from "./types";
import { applyPauseInput, isPointerLockNoise, requestPointerLockWithFallback, shouldRequestLock, stillWantsLock } from "./pauseLock";
import { input } from "./input";
import { gameAudio } from "./audio";
import { persistBest, persistDof, persistTen, persistSmaa, persistComic, useGameStore } from "./store";
import { OpaqueBatcher } from "./opaqueBatcher.ts";
import { armCrash, crash as reportCrash, mark as markSession, note as noteVerb } from "./session";
import { buildArena, pulseSteam, type Arena, type Obstacle } from "./arena";
import {
  KIND_STATS,
  attachLimb,
  fitLimbSide,
  attachTorso,
  buildRobot,
  disposeRobot,
  dressBuster,
  dressArmVerb,
  detachLimb,
  findRole,
  limbWorldPos,
  SHIELD_BRACE,
  SHIELD_REST,
  SHOULDER_L_BRACE,
  standShieldTower,
  type LimbHp,
  type RobotRig,
} from "./robot";
import { applyLookbookHold, applyLookbookParts, CASTE_LIST, DEFAULT_HOLD, isLookbook, loadLocalCached, invalidateLocalLookbooks, localLookbookRevision, watchLocalLookbooks, preferLookbook, type Lookbook, type PoseShot } from "./lookbook";
import { bakedLookbook } from "./lookbookBake";
import bakedZeta from "./lookbook/zeta.json";
import { applyDumpShotRipple, applyShotBlend } from "./garageClips";
import {
  FIXED,
  HEAT,
  HIT,
  CHIP,
  JUGGLE_MODE,
  LASER,
  EJECT,
  LOOK,
  MOVE,
  SHIELD,
  SWORD,
  GUARD,
  HAMMER,
  PISTON,
  juggleFull,
  juggleOn,
  laserBoltInterval,
  laserHeatPerShot,
} from "./tuning";
import { hasBossBeforeWave, MASTERMIND_BOSS_INTERVAL, MASTERMIND_GLOW_WAVE, newRunSeed, planWave } from "./wavePlan.ts";
import {
  HITSTOP,
  approach,
  approach2,
  armsBusy,
  clipArena,
  clipCircle,
  driveGears,
  stepCurve,
  stepDur,
  gaitAllowed,
  heavyKnock,
  jabKnock,
  killInto,
  SNAP_SEC,
  strikeLunge,
  tickKnock,
} from "./motor";
import {
  attackAim,
  camPunch,
  committedStrike,
  gaitBob,
  heavyJoint,
  uppercutSpin,
  uppercutYawSigned,
  UPPERCUT_YAW,
  applyAirTuck,
  humanTwist,
  kickShape,
  moveFrame,
  punchJoint,
  rollTuck,
  spineAccel,
  smoother01,
  blend2,
  casteFeel,
  nuance,
  oneLegPose,
  softPush,
} from "./anim";
import { assertLoadout } from "./loadout";
import { beginDump, clearDumpPose, tickDumpArc } from "./motion";
import { fillHeat, hammerDivine, hammerDumpHit, hammerDumpMul, hammerShowHeat, hammerWindSec, HAMMER_GLOW_SEC, HAMMER_LAVA, isLoft, lastSecond, pickRollLimb, pickTackleLimb, shieldHeatGain, shieldShownHeat } from "./combat";
import { blendPose, capturePose, refreshPoseBones, makePoseSnap, poseBonesMatch, restorePose, type PoseSnap } from "./poseBlend";
import { creditKill, coolPairHeat, cubeRollDrive, cubeFace, riseHeatValue, heatWearRose, spinCube, quatId, settleCube, settleRollAng, cubeHalfHeight, rayCircleT, frontDot, isFrontal, alphaTakesLoot, clipAboveFloor, moltenLook } from "./auditMath";
import { isHero, KINDS, armLootRank } from "./kinds";
import { FootTrail, SKATE_Y, SKATE_LIGHT_RANGE, fillLightBank, fillEdgeBank, limbLightColor } from "./skate";
import { PerformanceCapture, referencePerformance } from "./performanceCapture";
import { RenderScaleGovernor } from "./renderPerf";
import { findHeatAnchors, invalidateHeatPaint, paintHeatMaterials } from "./heatPaint";
import {
  addHangingPose,
  applyCalibPose,
  applyGroundedLegPose,
  applyHangingPose,
  applyPlanarChain,
  CALIB_BANNER,
  forwardSwingX,
  leanIntoMove,
  plantFoot,
  pointArmAt,
  shoulderDownZ,
} from "./rig";
import { blendLocomotionToIdle, locomotionRadiansPerMeter, sampleLocomotion, type LocomotionArmPose } from "./locomotion";
import { beginRag, ragBody, ragHips, ragSettled, ragVel, stepRag, type Rag } from "./ragdoll";
import { spawnFx } from "./encounter";
import { canGraft } from "./carry";
import { dressRenderer, makeBloom, resizeCrunch, setRenderScale, SKATE_LIGHTS } from "./ps1";
import { setComic } from "./comic.ts";
import { TEST_APPENDAGES, TEST_PRESETS, maskFromLimbs, testArmSlot, testBodyLabel, testCanRemove, testPartChoices, type TestPartChoice } from "./testBody";
import { defaultLightFlags, lightOn, setLightFlags, tagLight, type LightFlags, type LightId } from "./lightToggles";

import { loadFocus, saveFocus, type FocusGlobeSettings } from "./focusGlobe.ts";

let nextId = 1;
let floaterId = 1;

interface Debris {
  obj: THREE.Object3D;
  vx: number;
  vy: number;
  vz: number;
  avx: number;
  avy: number;
  avz: number;
  life: number;
  loot: LootSpec | null;
  heat: number;
  spent?: boolean;
  floorSupport?: LootFloorSupport;
  dropX?: number;
  dropZ?: number;
}

interface EjectHusk {
  parts: THREE.Object3D[];
  fuse: number;
  heat: number;
  x: number;
  z: number;
}

type GraftCondition = { hp: number; max: number };
interface LootSpec {
  enemyFood?: boolean;
  graftCondition?: GraftCondition;
  slot: "arm" | "head" | "leg" | "torso";
  side: "left" | "right";
  source: RobotKind;
  arm?: ArmAbility;
}

interface Pickup {
  enemyFood?: boolean;
  graftCondition?: GraftCondition;
  carrier?: number;
  consumeGlow?: number;
  root: THREE.Group;
  limb: THREE.Group;
  slot: "arm" | "head" | "leg" | "torso";
  side: "left" | "right";
  source: RobotKind;
  arm?: ArmAbility;
  heat: number;
  hp: number;
  max: number;
  vx: number;
  vz: number;
  turn?: number;
}

interface BattleText {
  id: number;
  text: string;
  kind: Floater["kind"];
  born: number;
  dur: number;
  wx: number;
  wy: number;
  wz: number;
  jitter: number;
}

interface Spark {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
}

interface LightClaim {
  x: number; y: number; z: number; r: number; g: number; b: number;
  intensity: number; score: number; range: number; light: LightId;
}

interface ImpactFlash {
  light?: LightId;
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
  intensity: number;
  range: number;
  life: number;
  max: number;
}



type ArmKind = "idle" | "press" | "jab" | "wind" | "heavy" | "punch" | "beam";

interface Bolt {
  live: boolean;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  left: number;
  range?: number;
  dmg: number;
  col: number;
  from: Unit | null;
  hero: boolean;
}

interface ArmState {
  kind: ArmKind;
  t: number;
  windup: number;
  windAngle: number;
  windPending: boolean;
  charge: number;
  hitDone: boolean;
  landed: boolean;
  hook: boolean;
  heat: number;
  hammer: boolean;
  laser: boolean;
  cool: number;
  armed: boolean;
  boltQueued: boolean;
  heatHold: number;
  planted: boolean;
  piston: boolean;
  /** Seconds left in an enemy jabber hold. The player uses the button instead. */
  hold: number;
  /** Seconds until this arm may hold again. */
  holdWait: number;
}

function idleArm(hammer = false, laser = false): ArmState {
  return {
    kind: "idle",
    t: 0,
    windup: 0,
    windAngle: 0,
    windPending: false,
    charge: 0,
    hitDone: false,
    landed: false,
    hook: false,
    heat: 0,
    hammer,
    laser,
    cool: 0,
    armed: true,
    boltQueued: false,
    heatHold: 0,
    planted: false,
    piston: false,
    hold: 0,
    holdWait: 0,
  };
}

interface KickState {
  kind: "idle" | "kick";
  t: number;
  hitDone: boolean;
  armed: boolean;
}

function idleKick(): KickState {
  return { kind: "idle", t: 0, hitDone: false, armed: true };
}

interface AlphaScavenge {
  missing: number;
  reaction: number;
  losses: number;
  target: Pickup | null;
}

interface Unit {
  id: number;
  kind: RobotKind;
  rig: RobotRig;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  yaw: number;
  poseBones: THREE.Object3D[];
  posePrev: PoseSnap | null;
  poseSim: PoseSnap | null;
  poseReady: boolean;
  limbs: Record<LimbId, LimbHp>;
  alive: boolean;
  left: ArmState;
  right: ArmState;
  leftKick: KickState;
  rightKick: KickState;
  dodgeT: number;
  rollDx: number;
  rollDz: number;
  stun: number;
  iframes: number;
  flash: number;
  walk: number;
  skate: number;
  skating: boolean;
  aiTimer: number;
  aiStrafe: number;
  aiOrbit: number;
  steerX: number;
  steerZ: number;
  hitFx: number;
  hitFz: number;
  landT: number;
  startT: number;
  stopT: number;
  lastYaw: number;
  lastSpd: number;
  gaitSpd: number;
  lastY: number;
  lookT: number;
  lookSide: number;
  stepT: number;
  stepDur: number;
  stepDx: number;
  stepDz: number;
  stepFoot: number;
  rag: Rag | null;
  aiLock: number;
  deltaLastHammer?: "leftArm" | "rightArm";
  thinkT: number;
  thinkLead: number;
  turnMul: number;
  aiFocusId: number;
  aimX: number;
  aimZ: number;
  laserAimX: number;
  laserAimY: number;
  laserAimZ: number;
  laserWobT: number;
  laserWobF1: number;
  laserWobF2: number;
  laserWobF3: number;
  laserWobP1: number;
  laserWobP2: number;
  spinX: number;
  spinZ: number;
  flopX: number;
  flopZ: number;
  tumble: number;
  hinge: number;
  hasLaser: boolean;
  hopCool: number;
  gammaWait: number;
  corpseT: number;
  slamT: number;
  slamHit: boolean;
  slamAirStop: number;
  slamDx: number;
  slamDz: number;
  ramT: number;
  ramHit: boolean;
  ramDx: number;
  ramDz: number;
  headDumpFree: boolean;
  headDumpGrace: number;
  headEscapeT: number;
  headControlReady: boolean;
  lungeT: number;
  lungeDx: number;
  lungeDz: number;
  lungeSpd: number;
  backrollT: number;
  backrollDx: number;
  backrollDz: number;
  epsilonJabRest: number;
  alphaScavenge?: AlphaScavenge;
  downT: number;
  getupT: number;
  getupMax: number;
  ringer: number;
  flatKnock: boolean;
  beamBurst: number;
  recoilT: number;
  knockT: number;
  waistY: number;
  flipDur: number;
  flipAge: number;
  flipGetup: boolean;
  slapTumble?: boolean;
  flipRx: number;
  flipRz: number;
  flipAng: number;
  flipV0: number;
  flipPeak: number;
  scored: boolean;
  rollF: number;
  rollS: number;
  rollStrafe: boolean;
  rollAng: number;
  rollQ: { x: number; y: number; z: number; w: number };
  brace: boolean;
  shoveT: number;
  shoveHit: boolean;
  shoveHitIds: Set<number>;
  wanderX: number;
  wanderZ: number;
  wanderT: number;
  headlessT: number;
  headlessYaw: number;
  lostX: number;
  lostZ: number;
  patRush: number;
  patCool: number;
  hitStop: number;
  /** Seconds left in a jabber lock applied to this body, not to the one doing the jabbing. */
  stunLock: number;
}

function copyLimbs(src: Record<LimbId, number>, kind: RobotKind): Record<LimbId, LimbHp> {
  const out = {} as Record<LimbId, LimbHp>;
  for (const id of LIMB_ORDER) {
    out[id] = { hp: src[id], max: src[id], attached: true, heat: 0, source: kind };
  }
  return out;
}

function toHud(limbs: Record<LimbId, LimbHp>): Record<LimbId, LimbHud> {
  const out = {} as Record<LimbId, LimbHud>;
  for (const id of LIMB_ORDER) {
    const l = limbs[id];
    out[id] = { hp: l.hp, max: l.max, attached: l.attached, heat: Number.isFinite(l.heat) ? l.heat : 0, source: l.source, arm: l.arm };
  }
  return out;
}

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _limb = new THREE.Vector3();
const _hit = new THREE.Vector3();
const _look = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _aimFrom = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _aimAt = new THREE.Vector3();
const _skateL = new THREE.Vector3();
const _skateR = new THREE.Vector3();
const _camFrom = new THREE.Vector3();
const _cameraRay = new THREE.Vector3();
const _aimParentInverse = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);
const _down = new THREE.Vector3(0, -1, 0);
const _rollQ = new THREE.Quaternion();
const _wq = new THREE.Quaternion();
const _invQ = new THREE.Quaternion();
const _wp = new THREE.Vector3();
const _bouncePos = { x: 0, z: 0 };
const _bounceVel = { vx: 0, vz: 0 };

function setForward(yaw: number, out: THREE.Vector3) {
  // Mesh +Z is the face. root.rotation.y = yaw. No +π offset.
  out.set(Math.sin(yaw), 0, Math.cos(yaw));
  return out;
}
function setRight(yaw: number, out: THREE.Vector3) {
  // Internal +X socket axis. The camera looks along +Z at yaw 0; its right axis is -X.
  out.set(Math.cos(yaw), 0, -Math.sin(yaw));
  return out;
}

function wrapPi(a: number) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

function benignNoise(err: unknown) {
  if (isPointerLockNoise(err)) return true;
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err ?? "");
  return /setPointerCapture|releasePointerCapture|AudioParam|AudioContext/i.test(msg);
}

export class GameEngine {
  private renderer!: THREE.WebGLRenderer;
  private composer!: ReturnType<typeof makeBloom>["composer"];
  private bossPass!: ReturnType<typeof makeBloom>["boss"];
  private dofPass!: ReturnType<typeof makeBloom>["dof"];
  private smaaPass!: ReturnType<typeof makeBloom>["smaa"];
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private timer = new THREE.Timer();
  private acc = 0;
  private canvas: HTMLCanvasElement;
  private arena!: Arena;
  private player!: Unit;
  private enemies: Unit[] = [];
  private debris: Debris[] = [];
  private pickups: Pickup[] = [];
  private readonly floorParts = new FloorPartPhysics();
  private rigidLoot?: RigidFloorLoot;
  private steamAcc = 0;
  private steamPhase = 0;
  private beams: THREE.Group[] = [];
  private beamI = 0;
  private bolts: Bolt[] = [];
  private sparks: Spark[] = [];
  private sparkPool: THREE.Mesh[] = [];
  private impactFlashes: ImpactFlash[] = [];
  private ejectEffects!: EjectEffects;
  private jointGas!: JointGasEffects;
  private ejectUnit: Unit | null = null;
  private skate = new Map<number, { l: FootTrail; r: FootTrail }>();
  private lightBank: THREE.PointLight[] = [];
  private edgeBank: THREE.PointLight[] = [];
  private bankClaims: LightClaim[] = [];
  private lastBankClaims: LightClaim[] = [];
  private floaters: BattleText[] = [];
  private screen: GameScreen = "title";
  private wave = 0;
  private runSeed = 0;
  private runBossBefore: number | null = null;
  private runBossMusicShifted = false;
  private clearedRunBossBefore = 0;
  private testArena = false;
  private bossMode = false;
  private bossChunks: BossChunks | null = null;
  private bossGammaT = 0;
  private bossThrowT = 0;
  private bossAttack = new BossBeamAttack();
  private bossEncounter = new BossEncounter();
  private bossUseHeld = false;
  private bossPickupBuffer = 0;
  private bossFeeding = new BossFeeding();
  private bossRoutes = new Map<number,{target:THREE.Vector3;points:THREE.Vector3[]}>();
  private bossImpactT = 0;
  private bossDamage = 0;
  private bossHadBlock = false;
  private bossHadBodyHit = false;
  private mastermind: Mastermind | null = null;
  private warmRobotPrograms = new WarmRobotPrograms();
  private warmSkateTrail: FootTrail | null = null;
  private testInvincible = false;
  private lightFlags: LightFlags = defaultLightFlags();
  private dumpShotCache = new Map<RobotKind, PoseShot[]>();
  private idleShotCache: PoseShot[] | null = null;
  private jabShotCache = new Map<"jabL" | "jabR", PoseShot[]>();
  private dofOn = true;
  private smaaOn = false;
  private comicOn = true;
  private focusGlobe = loadFocus();
  private fps = 0;
  private fpsFrames = 0;
  private fpsT = 0;
  private bossVoicePosition = new THREE.Vector3();
  private bossListenerForward = new THREE.Vector3();
  private bossListenerUp = new THREE.Vector3();
  private rigCalib =
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("rig") === "calib";
  private kills = 0;
  private severs = 0;
  private combo = 0;
  private comboT = 0;
  private ramArmed = true;
  private ramHitIds = new Set<number>();
  private hijackSweep: { from: THREE.Vector3; sockets: { unit: Unit; from: THREE.Vector3 }[] } | null = null;
  private diveHitIds = new Set<number>();
  private rollHitIds = new Set<number>();
  private ejectHold = 0;
  private hapticStride = 0;
  private camWhipT = 0;
  private camWhipFrom = 0;
  private camWhipTo = 0;
  private husks: EjectHusk[] = [];
  private heldIx = 0;
  private laserGlowMap: THREE.CanvasTexture | null = null;
  private lookTurn = 0;
  private punchLast: "left" | "right" | null = null;
  private punchComboT = 0;
  private score = 0;
  private camYaw = 0.35;
  private camPitch = DEFAULT_VIEW_PITCH;
  private bossBatCameraWeight = 0;
  private bossBatEyeOffset = new THREE.Vector3();
  private bossBatLookOffset = new THREE.Vector3();
  private bossBatFovOffset = 0;
  private camLookY = 1.52;
  private camDip = 0;
  private camKick = 0;
  private slapKickT = 0;
  private slapKickSign = 1;
  private camFollow = new THREE.Vector3();
  private camLookFollow = new THREE.Vector3();
  private camFollowReady = false;
  private lastPy = 0;
  private freeze = 0;
  private slowMo = 0;
  private shakeClock = 0;
  private bossShakeClock = 0;
  private bossSlamShake = 0;
  private bossIgnitionShake = 0;
  private trauma = 0;
  private bannerT = 0;
  private banner = "";
  private spawnT = 0;
  private pendingWave: { number: number; kinds: readonly RobotKind[]; units: Unit[] } | null = null;
  private titleDeath = false;
  private titleSpares: Unit[] = [];
  private huntSlow = 0;
  private hudAcc = 0;
  private noRollT = 0;
  private lockGrace = 0;
  private lockGen = 0;
  private lockPending = false;
  private rollBuf = 0;
  private reducedMotion = false;
  private motionTrails = new MotionTrails();
  private rollPresentation = new RollPresentation();
  private getupPresentation = new GetupPresentation();
  private motionDt = 0;
  private walkCycles = new WeakMap<RobotRig, WalkCycle>();
  private lookScale = 1;
  private stickScale = 1;
  private cameraSettings = loadCamera();
  private crashed = false;
  private disposed = false;
  private bootReady = false;
  private bootLoad = 0;
  private readonly bootAbort = new AbortController();
  readonly ready: Promise<void>;
  private readonly glyphs = createGlyphTextureCache();
  private stopLookbookWatch: (() => void) | null = null;
  private poseRevision = -1;
  private onCanvasPointerDown = () => {
    if (this.screen === "playing") this.tryLock();
  };
  private onAudioGesture = () => {
    gameAudio.unlock();
  };
  private size = { w: 1, h: 1 };
  private readonly devicePixelRatio = window.devicePixelRatio || 1;
  private readonly referencePerformance = referencePerformance(window.location.search);
  private readonly renderGovernor = new RenderScaleGovernor(this.referencePerformance);
  private readonly performanceCapture = new PerformanceCapture();
  private opaqueBatches?: OpaqueBatcher;
  private performanceGap = true;
  private rawFrameMs = 0;
  private frameDrawCalls = 0;
  private frameTriangles = 0;
  private droppedLightClaims = 0;
  private readonly readPerformance = () => ({
    ...this.performanceCapture.snapshot(),
    mode: this.referencePerformance ? "reference lights/governor" : "optimized lights/governor",
    latestFrameStateOnly: true,
    lightBudget: this.lightBank?.length ?? 0, droppedLightClaims: this.droppedLightClaims,
    renderScale: this.renderGovernor.scale,
    buffer: { width: this.canvas.width, height: this.canvas.height },
    drawCalls: this.frameDrawCalls, triangles: this.frameTriangles,
    batchedMeshes: this.opaqueBatches?.sourceCount ?? 0, renderBatches: this.opaqueBatches?.batchCount ?? 0,
    reset: () => this.performanceCapture.reset(),
  });
  private ro!: ResizeObserver;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.__severPerformance = this.readPerformance;
    useGameStore.getState().setHud({ screen: "title", bootBlack: true, bootLoad: 0, bootStage: "Preparing renderer" });
    window.addEventListener("pointerdown", this.onAudioGesture, true);
    window.addEventListener("pointerup", this.onAudioGesture, true);
    window.addEventListener("click", this.onAudioGesture, true);
    window.addEventListener("keydown", this.onAudioGesture, true);
    gameAudio.beginTitle();
    this.ready = this.initialize().catch(error => {
      this.dispose();
      throw error;
    });
  }

  private async initialize() {
    this.stopLookbookWatch = watchLocalLookbooks();
    await runPreparation(
      [
        {
          label: "Preparing renderer",
          run: () => {
            this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            this.scene = new THREE.Scene();
            this.ejectEffects = new EjectEffects(this.scene);
            this.jointGas = new JointGasEffects(this.scene);
            this.scene.add(this.motionTrails.mesh);
            this.camera = new THREE.PerspectiveCamera(52, 1, 0.08, 80);
            this.renderer = new THREE.WebGLRenderer({
              canvas: this.canvas,
              antialias: true,
              alpha: false,
              powerPreference: "high-performance",
            });
            dressRenderer(this.renderer, this.canvas);
            this.opaqueBatches = new OpaqueBatcher(this.scene, new URLSearchParams(window.location.search).get("renderBatch") !== "off");

            input.attach(this.canvas);
            this.lookScale = this.cameraSettings.lookSpeed;
            this.stickScale = this.cameraSettings.stickLook;
            this.canvas.addEventListener("pointerdown", this.onCanvasPointerDown);
          },
        },
        {
          label: "Building arena",
          run: () => {
            this.arena = buildArena(this.scene);
            this.lightBank = fillLightBank(this.scene, this.referencePerformance ? 64 : 24);
            this.edgeBank = fillEdgeBank(this.scene);
            for (const lamp of this.edgeBank) tagLight(lamp, "edge");
            setLightFlags(this.lightFlags);
            this.applyLightFlags();
            const post = makeBloom(this.renderer, this.scene, this.camera);
            this.composer = post.composer;
            this.dofPass = post.dof;
            this.bossPass = post.boss;
            this.smaaPass = post.smaa;
            this.dofOn = useGameStore.getState().dof;
            this.smaaOn = useGameStore.getState().smaa;
            this.comicOn = useGameStore.getState().comic;
            this.dofPass.enabled = this.dofOn;
            this.smaaPass.enabled = this.smaaOn;
            setComic(this.comicOn);
            assertLoadout();
          },
        },
        { label: "Preparing loose-part physics", run: async () => {
          try {
            const physics = await prepareRigidFloorLoot(this.arena);
            if (this.bootAbort.signal.aborted) physics.dispose();
            else this.rigidLoot = physics;
          } catch (error) { console.warn("Rigid floor loot unavailable; using planar fallback", error); }
        } },
        { label: "Loading glyphs", run: () => this.glyphs.prepare() },
        {
          label: "Preparing robots and effects",
          run: () => {
            for (let i = 0; i < 24; i++) {
              const b = this.makeLaserBeam();
              this.scene.add(b);
              this.beams.push(b);
              this.bolts.push({
                live: false,
                x: 0,
                y: 0,
                z: 0,
                dx: 0,
                dy: 0,
                dz: 1,
                left: 0,
                dmg: 0,
                col: 0x7dff8a,
                from: null,
                hero: false,
              });
            }
            this.resetPlayer(true);
            this.seedAttract();
            this.stockTitleSpares(false);
            this.mastermind = new Mastermind(this.scene);
            this.mastermind.start(this.camYaw, this.arena.radius);
            this.bossChunks = new BossChunks(this.scene);

            const sparkGeo = new THREE.BoxGeometry(0.07, 0.07, 0.18);
            const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd8a0 });
            for (let i = 0; i < 80; i++) {
              const m = new THREE.Mesh(sparkGeo, sparkMat.clone());
              m.visible = false;
              this.scene.add(m);
              this.sparkPool.push(m);
            }

            this.ro = new ResizeObserver(() => this.resize());
            this.ro.observe(this.canvas.parentElement ?? this.canvas);
            this.resize();
            for (const u of [this.player, ...this.enemies]) {
              this.paintEjectBody(u, 0.02);
              this.repaintBodyHeat(u);
            }
          },
        },
        { label: "Preparing audio", run: () => gameAudio.prepare() },
        {
          label: "Compiling scene shaders",
          run: () => {
            this.renderer.compile(this.scene, this.camera);
          },
        },
        {
          label: "Warming hidden surfaces",
          run: () => {
            // Keep authored robot programs alive when their title rigs are disposed.
            for (const u of [this.player, ...this.enemies, ...this.titleSpares]) this.warmRobotPrograms.retain(u.rig.root);
            this.warmArenaFrame(false);
          },
        },
        { label: "Warming battle groups", run: () => this.warmArenaFrame(true) },
        { label: "Warming Mastermind", run: () => this.warmMastermindFrame(false) },
        { label: "Warming Mastermind battle groups", run: () => this.warmMastermindFrame(true) },
        {
          label: "Preparing first frame",
          run: () => {
            this.hideTitleSpares();
            // Restore the authored hidden pose before the browser presents this canvas.
            this.renderScene();
            this.exposeProbe();
            window.addEventListener("error", this.onWinErr);
            window.addEventListener("unhandledrejection", this.onWinRej);

            document.addEventListener("visibilitychange", this.onVis);
            this.pushHud(true);
            this.renderer.setAnimationLoop(() => this.frame());
          },
        },
      ],
      ({ completed, total, label, ready }) => {
        this.bootLoad = completed / total;
        this.bootReady = ready;
        useGameStore.getState().setHud({ bootBlack: !ready, bootLoad: this.bootLoad, bootStage: label });
      },
      this.bootAbort.signal,
    );
  }

  private onVis = () => {
    this.performanceGap = true;
    if (document.visibilityState === "visible") gameAudio.resume();
    else { gameAudio.pauseBossConsume(); gameAudio.stopBossBeam?.(); }
  };

  private onWinErr = (e: ErrorEvent) => {
    if (benignNoise(e.error ?? e.message)) return;
    if (this.crashed) return;
    reportCrash(e.error ?? e.message, e.filename ? `${e.filename}:${e.lineno}` : "window");
    this.showCrash();
  };

  private onWinRej = (e: PromiseRejectionEvent) => {
    if (benignNoise(e.reason)) return;
    if (this.crashed) return;
    reportCrash(e.reason, "promise");
    this.showCrash();
  };

  private showCrash() {
    if (this.crashed) return;
    input.clearControllerEffects?.();
    gameAudio.stopTitleMusic?.();
    gameAudio.stopRunMusic?.();
    gameAudio.stopBossConsume?.();
    gameAudio.stopBossBeam?.();
    gameAudio.stopWeaponHits?.();
    this.mastermind?.stop();
    this.bossChunks?.clear();
    this.bossMode = false;
    this.runBossBefore = null;
    this.clearedRunBossBefore = 0;
    this.crashed = true;
    const line = `LAST CRASH · WAVE ${this.wave || "—"} · ${this.screen.toUpperCase()}`;
    this.cancelLock();
    this.screen = "title";
    this.testArena = false;
    this.testInvincible = false;
    this.wave = 0;
    this.floaters.length = 0;
    try {
      useGameStore.getState().setFloaters([]);
    } catch {
      /* ignore */
    }
    try {
      this.clearUnits(false);
      this.resetPlayer(true);
      this.seedAttract();
      this.stockTitleSpares(true);
      this.mastermind ??= new Mastermind(this.scene);
      this.mastermind.start(this.camYaw, this.arena.radius);
    } catch {
      /* present will skip until a body exists */
    }
    try {
      useGameStore.getState().setHud({ crashLine: line, screen: "title" });
      this.pushHud(true);
    } catch {
      /* ignore */
    }
  }

  startRun() {
    if (!this.bootPlay(false)) return;
    this.camPitch = (this.cameraSettings?.pitch ?? CAMERA_DEFAULTS.pitch) * Math.PI / 180;
    this.camFollowReady = false;
    gameAudio.startRunMusic?.();
  }

  startTest() {
    if (!this.bootPlay(true)) return;
    this.camYaw = 0.4;
    this.camPitch = (this.cameraSettings?.pitch ?? CAMERA_DEFAULTS.pitch) * Math.PI / 180;
    this.camFollowReady = false;
  }

  restartCurrentMode() {
    if (this.bossMode && this.runBossBefore === null) this.startBoss();
    else if (this.testArena) this.startTest();
    else this.startRun();
  }

  startBoss() {
    if (!this.bootPlay(true)) return;
    // Elevated chase eye starts with the player in view; vertical look remains free.
    this.camYaw = .4;
    this.camPitch = (this.cameraSettings?.pitch ?? CAMERA_DEFAULTS.pitch) * Math.PI / 180;
    this.camFollowReady = false;
    this.beginBossFight();
  }

  private beginBossFight(beforeWave: number | null = null) {
    gameAudio.stopBossBeam?.();
    const continueHorizon = beforeWave === MASTERMIND_BOSS_INTERVAL + 1 && this.mastermind?.active;
    this.runBossBefore = beforeWave;
    this.runBossMusicShifted = false;
    this.bossMode = true;
    this.bossBatCameraWeight = 0;
    this.testArena = false;
    this.banner = "";
    this.bannerT = 0;
    this.mastermind ??= new Mastermind(this.scene);
    if (!continueHorizon) this.mastermind.start(this.camYaw, this.arena.radius);
    this.bossAttack.reset();
    this.bossEncounter = new BossEncounter(true);
    this.bossChunks ??= new BossChunks(this.scene);
    this.bossChunks.clear();
    this.bossGammaT = this.bossThrowT = 0;
    if (continueHorizon) this.bossEncounter.time = this.mastermind.elapsed;
    this.bossUseHeld = false;
    this.bossPickupBuffer = 0;
    this.bossFeeding.reset();
    this.bossRoutes.clear();
    this.mastermind.encounter = this.bossEncounter;
    this.bossImpactT = this.bossDamage = 0;
    this.bossHadBlock = this.bossHadBodyHit = false;
    if (beforeWave !== null) {
      this.banner = "MASTERMIND";
      this.bannerT = 2.2;
    }
    this.pushHud(true);
  }

  private finishRunBoss() {
    const beforeWave = this.runBossBefore;
    if (beforeWave === null) return;
    this.clearedRunBossBefore = beforeWave;
    this.runBossBefore = null;
    this.bossMode = false;
    this.bossAttack.reset();
    this.bossFeeding.reset();
    this.bossRoutes.clear();
    this.jointGas?.clear();
    this.mastermind?.stop();
    // Reinforcements belong to the encounter. Leave the player, loot,
    // score, and seed alone, then prewarm the next wave during the normal gap.
    this.clearEnemies();
    this.bossBatCameraWeight = 0;
    this.banner = "MASTERMIND DISMANTLED";
    this.bannerT = 1.6;
    this.spawnT = 0.001;
    this.bossChunks?.clear();
    gameAudio.stopBossConsume?.();
    gameAudio.stopBossBeam?.();
    this.pushHud(true);
  }

  private syncBossConsumeAudio() {
    const elapsed=this.bossEncounter.consumeElapsed;
    if(!this.bossMode||!this.mastermind||!this.player.alive||elapsed===null||
      (this.screen!=="playing"&&this.screen!=="paused")){gameAudio.stopBossConsume();return;}
    this.mastermind.head.getWorldPosition(this.bossVoicePosition);
    this.camera.getWorldDirection(this.bossListenerForward);
    this.bossListenerUp.set(0,1,0).applyQuaternion(this.camera.quaternion);
    gameAudio.syncBossConsume(elapsed,this.screen==="paused",this.bossVoicePosition,this.camera.position,this.bossListenerForward,this.bossListenerUp);
  }

  private tickBossEncounter(dt: number, activeDt = dt) {
    if (!this.bossMode || this.screen !== "playing" || !this.player.alive || !this.mastermind) return;
    const e=this.bossEncounter,boss=this.mastermind,p=this.player;
    if (e.phase === "defeat" && this.runBossBefore !== null && !this.runBossMusicShifted) {
      this.runBossMusicShifted = true;
      gameAudio.advanceRunMusicAfterBoss?.();
    }
    const previous=e.phase;
    const front=boss.stage.position.clone().setY(0).normalize();
    const live=this.enemies.filter(u=>u.alive);
    const carriers=live.filter(u=>u.limbs?.head?.attached&&this.arms(u)>0);
    const food=this.pickups.filter(f=>f.enemyFood&&!this.bossFeeding.ignored.has(f)).length+this.debris.filter(d=>d.loot?.enemyFood&&!d.spent).length;
    e.tick(e.phase === "armed" && e.carried && this.froze(p) ? 0 : e.consumeElapsed !== null ? activeDt : dt,p.rig.root.position,front,this.arena.radius,food,carriers.length);
    if (e.phase!==previous) {
      this.banner=e.hint;this.bannerT=1.6;
      if(e.phase==="beam")this.bossAttack.reset();
      else if(previous==="beam"){this.bossAttack.reset();boss.setBeamHits([]);}
      if(previous==="consume"){this.bossFeeding.reset();this.bossRoutes.clear();}
    }
    if(e.carried && (!p.limbs.torso.attached || this.arms(p)<1 || p.downT>0 || p.dodgeT>0 || p.slamT>0))e.dropArm(p.rig.root.position);
    if(!input.useDown&&!input.useEdge)this.bossUseHeld=false;
    boss.carryYaw=p.yaw;
    boss.update(0,p.rig.root.position,true,e.phase==="beam"?this.bossAttack.frame:null);
    if(e.chunkCombat)this.handleBossChunkInput(dt,p);
    else {
    const offer=this.bossPickupOffer?.();
    this.bossPickupBuffer=Math.max(0,(this.bossPickupBuffer??0)-dt);
    if(input.useEdge&&!e.carried&&offer?.near)this.bossPickupBuffer=BOSS_FIGHT.pickupBuffer;
    if(!this.bossUseHeld&&((input.useEdge&&e.carried)||(offer?.near&&(input.useDown||input.useEdge||this.bossPickupBuffer>0)&&e.canPickup))) {
      if(e.carried)e.dropArm(p.rig.root.position);
      else if(offer&&e.pickup(p.rig.root.position,offer.point)) {
        this.cancelWind(p.left);this.cancelWind(p.right);p.left.kind=p.right.kind="idle";
        p.left.planted=p.right.planted=false;this.resetLaser();
      }
      input.useEdge=false;this.swapCool=.5;
      this.bossUseHeld=true;
      this.bossPickupBuffer=0;
      boss.update(0,p.rig.root.position,true,null);
    }
    if(e.carried && (input.attackEdge||input.heavyEdge)) {
      if(e.swing())this.sndU(p).swing();
      input.attackEdge=input.heavyEdge=false;
    }
    }
    if(e.phase==="reclaim"&&e.u>.42)e.carried=false;
    boss.update(0,p.rig.root.position,true,e.phase==="beam"?this.bossAttack.frame:null);
    const contact=boss.stolenArmContact?.(e.striking&&!e.swingSpent);
    if(contact) {
      const direction=boss.stage.worldToLocal(contact.clone()).x<boss.body.position.x?1:-1;
      if(e.hitBody(true,direction)) {
        this.snd(contact.x, contact.y, contact.z).bossBlock();
        this.trauma=Math.max(this.trauma,.75);
        this.pairStop(p,null,.16);
        boss.spawnStrikeFragments(contact,direction);
        this.addFloater(String(BOSS_FIGHT.swingDamage),contact,"dmg");
      }
    }
    for(const event of e.drain()) {
      if(event==="slam") {
        this.bossSlamShake = .40;
        this.playerFeedback?.(p, "warning");
        const slamAt=boss.slamFloorPoint(e.sides[0]??0);this.snd(slamAt.x,slamAt.y,slamAt.z).bossSlam();this.trauma=Math.max(this.trauma,.6);
        const struck = new Set<Unit>();
        for (const side of e.sides) {
          const at=boss.slamFloorPoint(side);
          this.ejectEffects?.spawnSlam(at.x, at.y, at.z, this.reducedMotion);
          this.burst(at,_up,0xffad55,32);
          if (this.impactFlashes) {
            if (this.impactFlashes.length >= 10) this.impactFlashes.shift();
            this.impactFlashes.push({ x: at.x, y: at.y + 1.5, z: at.z,
              r: 1, g: .62, b: .25, intensity: this.reducedMotion ? 110 : 440, range: 44,
              life: .34, max: .34, light: "boss" });
          }
          this.crushBossSlam(at, p, live, struck);
        }
      }
      if(event==="break") {
        const side=e.detached;
        this.jointGas.start(boss.spine,boss,()=>boss.encounter===e&&e.detached===side,3.2,
          side===0?-2.85:2.85,2.83,0,side===0?-.35:.35,-1,0);
        this.snd(e.drop.x,e.drop.y,e.drop.z).limbBreak("bossDischarge");this.trauma=.7;this.addFloater("ARM SEVERED",e.drop,"sever");
      }
      if(event==="reinforce") {
        const count=Math.max(0,BOSS_FIGHT.enemyCap-live.length);
        const kinds:RobotKind[]=["epsilon","gamma","delta","alpha","beta"];
        for(let i=0;i<count;i++){const a=2*Math.PI*i/Math.max(1,count)+.7;this.spawnEnemy(kinds[i],Math.sin(a)*12,Math.cos(a)*12);}
      }
      if(event==="reattach"){const back=boss.fistWorlds[0];this.snd(back.x,back.y,back.z).bossBlock();}
      if(event==="victory") {
        this.bossChunks?.clear();
        if (this.runBossBefore !== null) {
          this.finishRunBoss();
          return;
        }
        gameAudio.pauseRunMusic?.();this.bossFeeding.reset();this.screen="victory";this.banner="MASTERMIND DISMANTLED";this.bannerT=99;this.pushHud(true);
      }
    }
    if(e.vulnerable)for(const side of e.sides){const at=boss.fistWorlds[side];this.claimBank(at.x-front.x*3,4.5,at.z-front.z*3,.48,.62,.8,18,90,11,"boss");}
    if(e.carried)this.claimBank(p.x,4.5,p.z,.45,.6,.8,14,90,12,"boss");
    if(boss.furnacePower>0){
      const at=boss.furnaceWorld,k=boss.furnacePower;
      // Broad furnace backlight uses the existing bank; no dynamic light nodes.
      this.claimBank(at.x-front.x*.8,at.y+1,at.z-front.z*.8,1,.40,.09,1800*k,140,75,"boss");
      for(const side of [-1,1])this.claimBank(at.x+front.z*side*3,at.y+.3,at.z-front.x*side*3,1,.23,.035,320*k,139,48,"boss");
    }
    if(e.feeding) {
      const mouth=boss.furnaceWorld.clone(),mouthRadius=Math.hypot(mouth.x,mouth.z);
      if(mouthRadius>this.arena.radius-2){const k=(this.arena.radius-2)/mouthRadius;mouth.x*=k;mouth.z*=k;}
      this.bossFeeding.tick(dt,carriers.map(u=>({id:u.id,x:u.x,y:u.y,z:u.z,yaw:u.yaw,ready:u.stun<=0&&u.downT<=0&&u.getupT<=0&&!u.rag,grip:this.bossCargoGrip(u)})),this.pickups,mouth,(food:BossFood)=>{
        this.burst(boss.furnaceWorld,_up,0xffa332,8);this.disposePickup(food as Pickup);
        const previousArms=e.arms.slice();e.deposit();
        if(e.chunkCombat){
          for(let i=0;i<2;i++)if(e.arms[i]>previousArms[i]){
            const at=boss.forearms[i].getWorldPosition(new THREE.Vector3());
            this.burst(at,_up,0xffa332,12);
            this.addFloater("ARM REBUILDING",at,"sever");
          }
        }else this.addFloater("+24",boss.furnaceWorld,"dmg");
      },boss.furnaceWorld);
      for(const {food,held} of this.bossFeeding.claims.values())if(held){
        const loot=food as Pickup,k=food.consumeGlow??0;
        this.paintHeat(loot.limb,k>0?k:Math.max(loot.heat,1-loot.hp/loot.max),k>0,k>0?4:1);
      }
      for(const {food} of this.bossFeeding.flights){
        const loot=food as Pickup,k=food.consumeGlow??0;
        this.paintHeat(loot.limb,k>0?k:Math.max(loot.heat,1-loot.hp/loot.max),k>0,k>0?4:1);
      }
    }
  }

  private bossChunkGrip(p:Unit) {
    const facing=new THREE.Vector3(Math.sin(p.yaw),0,Math.cos(p.yaw));
    return new THREE.Vector3(p.x,p.y+1.30,p.z).addScaledVector(facing,.69);
  }

  private handleBossChunkInput(dt:number,p:Unit) {
    const chunks=this.bossChunks,boss=this.mastermind,e=this.bossEncounter;
    if(!chunks||!boss||e.phase==="defeat")return;
    this.bossGammaT=Math.max(0,this.bossGammaT-dt);
    this.bossThrowT=Math.max(0,this.bossThrowT-dt);
    this.bossPickupBuffer=Math.max(0,this.bossPickupBuffer-dt);
    if(!p.limbs.torso.attached||this.arms(p)<1||p.downT>0||p.getupT>0||p.dodgeT>0||p.slamT>0){
      if(chunks.carrying)chunks.drop(p.rig.root.position);
      return;
    }
    if(input.useEdge&&!this.bossUseHeld&&chunks.carrying){
      chunks.drop(p.rig.root.position);input.useEdge=false;this.bossUseHeld=true;this.swapCool=.5;
      return;
    }
    const offer=this.bossPickupOffer();
    if(input.useEdge&&offer?.near)this.bossPickupBuffer=BOSS_FIGHT.pickupBuffer;
    if(!this.bossUseHeld&&offer?.near&&(input.useDown||input.useEdge||this.bossPickupBuffer>0)&&
        chunks.pickup(p.rig.root.position,BOSS_FIGHT.pickupReach)){
      for(const a of [p.left,p.right]){this.cancelWind(a);a.kind="idle";a.planted=false;}
      this.resetLaser();this.bossPickupBuffer=0;this.bossUseHeld=true;input.useEdge=false;this.swapCool=.5;
      this.sndU(p).graft();
    }
    if(chunks.carrying&&(input.attackEdge||input.heavyEdge)){
      const direction=new THREE.Vector3();
      this.cameraAim(new THREE.Vector3(),direction);
      if(chunks.throwAt(this.bossChunkGrip(p),direction,bossHeadCenter(boss.head))){
        this.bossThrowT=.25;this.sndU(p).heavy();this.playerFeedback(p,"heavy");
      }
      input.attackEdge=input.heavyEdge=false;
    }
  }

  private tickBossChunks(dt:number) {
    const chunks=this.bossChunks,e=this.bossEncounter,boss=this.mastermind,p=this.player;
    if(!this.bossMode||!e.chunkCombat||!chunks||!boss||!p.alive||e.phase==="defeat")return;
    for(const piece of e.drainChunks()){
      const at=boss.slamFloorPoint(piece.side);
      chunks.spawn(at,piece.side,piece.tier,1);
      this.snd(at.x,at.y,at.z).limbBreak("bossDischarge");
      this.burst(at,_up,0xffa95c,16);
      this.addFloater("ARM CHUNK",at.clone().add(new THREE.Vector3(0,1.25,0)),"sever");
    }
    const at=chunks.tick(dt,this.bossChunkGrip(p),bossHeadCenter(boss.head),3.4,this.arena.radius);
    if(at&&e.hitHead(BOSS_FIGHT.chunkDamage,boss.stage.worldToLocal(at.clone()).x<0?-1:1)){
      this.snd(at.x,at.y,at.z).bossBlock();
      this.trauma=Math.max(this.trauma,.85);
      this.pairStop(p,null,.10);boss.spawnStrikeFragments(at,1);
      this.addFloater(String(BOSS_FIGHT.chunkDamage),at,"dmg");
      if(e.health===0)this.banner="MASTERMIND DISMANTLED";
    }
  }

  private bossPickupOffer() {
    const e=this.bossEncounter,p=this.player;
    if(this.bossMode&&e.chunkCombat){
      if(!p?.alive||!p.limbs.torso.attached||this.arms(p)<1||this.bossChunks?.carrying||
        p.downT>0||p.getupT>0||p.dodgeT>0||p.slamT>0||e.phase==="defeat")return null;
      const found=this.bossChunks?.offer(p.rig.root.position,BOSS_FIGHT.pickupReach);
      return found?{...found,near:found.distance<=BOSS_FIGHT.pickupReach,ready:true}:null;
    }
    if(!this.bossMode||e.detached<0||e.carried||!["stagger","pickup","armed"].includes(e.phase)||!p?.alive||!p.limbs.torso.attached||this.arms(p)<1||p.downT>0||p.dodgeT>0||p.slamT>0)return null;
    const point=this.mastermind?.armPickupPoint(p.rig.root.position);if(!point)return null;
    const distance=point.distanceTo(p.rig.root.position);
    return{point,distance,near:distance<=BOSS_FIGHT.pickupReach,ready:e.canPickup};
  }

  requestBossArmPickup() {
    if(this.bossPickupOffer()?.near)this.bossPickupBuffer=BOSS_FIGHT.pickupBuffer;
  }

  private controlBossCarrier(e:Unit,dt:number) {
    if(!this.bossMode||!this.bossEncounter.feeding)return false;
    if(!e.limbs.head.attached){
      this.bossFeeding.interrupt(e.id);this.bossFeeding.recovery.delete(e.id);this.bossRoutes.delete(e.id);return false;
    }
    if(!this.bossFeeding.assigned(e.id)&&!this.bossFeeding.recovery.has(e.id))return false;
    this.cancelWind(e.left);this.cancelWind(e.right);e.left.kind=e.right.kind="idle";e.left.planted=e.right.planted=false;
    if(e.stun>0||e.downT>0||e.getupT>0||e.rag||e.flatKnock)return false;
    const goal=this.bossFeeding.goals.get(e.id);
    e.iframes=Math.max(0,e.iframes-dt);e.dodgeT=Math.max(0,e.dodgeT-dt);
    let route=this.bossRoutes.get(e.id);
    if(goal && (!route||route.target.distanceTo(goal)>.6)) {
      route={target:goal.clone(),points:carrierRoute(new THREE.Vector3(e.x,0,e.z),goal,this.arena.obstacles,e.rig.radius,this.arena.radius)};
      this.bossRoutes.set(e.id,route);
    }
    if(route&&route.points.length>1&&Math.hypot(route.points[0].x-e.x,route.points[0].z-e.z)<.3)route.points.shift();
    const next=goal?route?.points[0]:null,dx=next?next.x-e.x:0,dz=next?next.z-e.z:0,dist=Math.hypot(dx,dz);
    const claim=this.bossFeeding.claims.get(e.id);
    if(claim?.hopped && !claim.hopUsed){claim.hopUsed=true;e.vy=Math.max(e.vy,7);}
    if(dist>(route&&route.points.length>1?.12:.8)) {
      const speed=this.moveSpeed(e)*(claim?.held ? .5 : 1);
      e.yaw=Math.atan2(dx,dz);e.vx=dx/dist*speed;e.vz=dz/dist*speed;
    }else {
      e.vx=e.vz=0;
      if(claim?.held&&this.mastermind){
        const mouth=this.mastermind.furnaceWorld,target=Math.atan2(mouth.x-e.x,mouth.z-e.z);
        e.yaw+=wrapPi(target-e.yaw)*Math.min(1,dt*12);
      }
    }
    e.skating=false;this.tickGravity(e,dt);this.moveClipped(e,dt);this.syncRoot(e);return true;
  }

  private separateBossFists() {
    if(!this.bossMode||!this.bossEncounter.vulnerable||!this.mastermind)return;
    for(const u of [this.player,...this.enemies])for(const side of this.bossEncounter.sides) {
      if(!u.alive||u.y>4||(this.bossEncounter.chunkCombat&&this.bossEncounter.arms[side]<=0))continue;
      const at=this.mastermind.fistWorlds[side],dx=u.x-at.x,dz=u.z-at.z,d=Math.hypot(dx,dz),r=BOSS_FIGHT.fistRadius+u.rig.radius;
      if(d<r){const nx=d>.01?dx/d:Math.sin(u.yaw+Math.PI),nz=d>.01?dz/d:Math.cos(u.yaw+Math.PI);u.x=at.x+nx*r;u.z=at.z+nz*r;this.syncRoot(u);}
    }
  }

  private bossCargoGrip(u:Unit) {
    u.rig.root.updateWorldMatrix(true,true);
    const points:THREE.Vector3[]=[];
    if(u.limbs.leftArm.attached)points.push(u.rig.leftFore.localToWorld(new THREE.Vector3(0,-.44,0)));
    if(u.limbs.rightArm.attached)points.push(u.rig.rightFore.localToWorld(new THREE.Vector3(0,-.44,0)));
    return points.length?points.reduce((sum,p)=>sum.add(p),new THREE.Vector3()).multiplyScalar(1/points.length):u.rig.root.position.clone();
  }

  private poseBossCarry() {
    if(this.bossMode && this.bossEncounter.feeding)for(const u of this.enemies){
      const cargo=this.bossFeeding.claims.get(u.id),recovery=this.bossFeeding.recovery.get(u.id);
      if(!cargo?.held&&recovery===undefined)continue;
      const weight=recovery===undefined?1:Math.max(0,1-recovery/TOSS.follow);
      const pose=tossPose(recovery===undefined?Math.min(1,cargo!.wind/TOSS.wind):1);
      u.rig.torso.rotation.x=THREE.MathUtils.lerp(u.rig.torso.rotation.x,pose.torso,weight);
      u.rig.pelvis.position.y+=pose.hop*weight;
      for (const [id, arm, fore] of [["leftArm",u.rig.leftArm,u.rig.leftFore],["rightArm",u.rig.rightArm,u.rig.rightFore]] as const) {
        if (!u.limbs[id].attached || !arm.parent || arm.parent !== u.rig.sockets[id] || fore.parent !== arm) continue;
        arm.rotation.x = THREE.MathUtils.lerp(arm.rotation.x, pose.arm, weight);
        fore.rotation.x = THREE.MathUtils.lerp(fore.rotation.x, pose.fore, weight);
      }
      if(cargo?.held)cargo.food.root.position.copy(this.bossCargoGrip(u));
    }
    if(this.bossMode&&this.bossEncounter.chunkCombat&&this.player.alive){
      const p=this.player;
      if(this.bossChunks?.carrying) {
        gripGiantBat(p.rig,this.bossChunkGrip(p),new THREE.Vector3(Math.cos(p.yaw),0,-Math.sin(p.yaw)));
      } else if(this.bossThrowT>0){
        const weight=Math.sin(Math.PI*Math.min(1,this.bossThrowT/.26));
        for(const [a,id] of [[p.rig.leftArm,"leftArm"],[p.rig.rightArm,"rightArm"]] as const)
          if(p.limbs[id].attached)a.rotation.x-=.85*weight;
      }
      return;
    }
    if(!this.bossMode||!this.bossEncounter.carried)return;
    const e=this.bossEncounter,p=this.player,t=e.swingTime<0?0:e.swingTime/BOSS_FIGHT.swing;
    const bat=giantBatPose(p.rig.root.position,p.yaw,e.swingTime),turn=bat.turn;
    p.rig.torso.rotation.y+=turn;p.rig.pelvis.rotation.y+=turn*.38;
    p.rig.torso.rotation.x+=.16;p.rig.pelvis.position.y-=.12*Math.sin(t*Math.PI);
    gripGiantBat(p.rig,bat.grip,bat.axis);
  }

  private frameBossBat(dt:number) {
    const e=this.bossEncounter,boss=this.mastermind,p=this.player;
    const held=!!(this.bossMode&&e.carried&&e.detached>=0&&boss&&this.hasBody());
    if(!this.bossMode||this.screen==="title"){this.bossBatCameraWeight=0;return;}
    this.bossBatCameraWeight+=((held?1:0)-this.bossBatCameraWeight)*(1-Math.exp(-(held?6:3)*Math.max(0,dt)));
    if(this.bossBatCameraWeight<.001&&!held){this.bossBatCameraWeight=0;return;}
    if(held&&boss){
      const points=giantBatEnvelope(p.rig.root.position,boss.carryYaw);
      const frame=frameGiantBat(this.camera,points,p.rig.root.position,this.cameraSettings.fov,v=>this.containCamera(v));
      this.bossBatEyeOffset.copy(frame.eye).sub(this.camera.position);
      this.bossBatLookOffset.copy(frame.center).sub(this.camLookFollow);
      this.bossBatFovOffset=frame.fov-this.camera.fov;
    }
    // A presentation offset, never a saved setting or input-camera feedback.
    // Both ends ease, including reclaim/drop/death and ordinary camera return.
    const weight=this.bossBatCameraWeight;
    this.camera.position.addScaledVector(this.bossBatEyeOffset,weight);
    const height=this.camera.position.y;this.containCamera(this.camera.position);this.camera.position.y=Math.max(height,this.camera.position.y);
    this.camera.lookAt(this.camLookFollow.clone().addScaledVector(this.bossBatLookOffset,weight));
    this.camera.fov+=this.bossBatFovOffset*weight;this.camera.updateProjectionMatrix();
  }

  private hitBossFist(attacker:Unit,range:number,damage:number, hitCue?: () => void) {
    if(!this.bossMode||attacker!==this.player||!this.bossEncounter.vulnerable||!this.mastermind)return false;
    for(const side of this.bossEncounter.sides) {
      const at=this.mastermind.fistWorlds[side];const dx=at.x-attacker.x,dz=at.z-attacker.z;
      if(Math.hypot(dx,dz)>range+BOSS_FIGHT.fistRadius || dx*Math.sin(attacker.yaw)+dz*Math.cos(attacker.yaw)<-.2)continue;
      if(this.bossEncounter.hitFist(side,damage*.5)){this.popStrike(at);if(hitCue)hitCue();else this.snd(at.x,at.y,at.z).hit();this.addFloater(String(Math.round(damage*.5)),at,"dmg");return true;}
    }
    return false;
  }

  private tickBossBeams(dt: number) {
    const boss = this.mastermind;
    const p = this.player;
    if (!this.bossMode || !boss?.active || !p?.alive || this.screen !== "playing" ||
        boss.elapsed < bossStandTime() || this.bossEncounter?.phase !== "beam") {
      gameAudio.stopBossBeam?.();
      return;
    }
    const id: LimbId = p.limbs.torso.attached ? "torso" : "head";
    limbWorldPos(p.rig, id, _limb);
    const body = { center: _limb.clone(), radius: (HIT.limbRadius[id] + .10) * p.rig.root.scale.x };
    const previous = this.bossAttack.frame;
    // The encounter is advanced before the combat simulation. Use its phase time
    // instead of counting that entry tick twice; damage, cue edges and gaze agree.
    const beamStep = Math.max(0, this.bossEncounter.time - this.bossAttack.elapsed);
    const { frame, fireDt, fired, chargeStarted } = this.bossAttack.advance(beamStep, body.center);
    if (chargeStarted) {
      this.playerFeedback?.(p, "warning");
      this.banner = "EYES CHARGING"; this.bannerT = 1.2;
      this.bossHadBlock = this.bossHadBodyHit = false;
    }
    if (frame.kind === "lock" && previous?.kind !== "lock") {
      this.banner = "BRACE OR SPRINT"; this.bannerT = .3;
    }
    // Pose on this same simulation snapshot before using the eye origins for cue and ray.
    boss.update(0, p.rig.root.position, true, frame);
    const eye = boss.eyeWorlds[0];
    if (eye && (frame.kind === "charge" || frame.kind === "lock" || frame.kind === "fire")) {
      gameAudio.syncBossBeam?.(frame.kind, frame.u, eye);
    } else gameAudio.stopBossBeam?.();
    if (fired) {
      this.bossIgnitionShake = .20;
      this.playerFeedback?.(p, "discharge");
      this.bannerT = 0;
      this.bossImpactT = 0;
      this.snd(eye?.x ?? 0, eye?.y ?? 2.2, eye?.z ?? 0).bossDischarge();
      this.trauma = Math.max(this.trauma, .32);
    }
    const doors: THREE.Mesh[] = [];
    for (const id of ["leftArm", "rightArm"] as const) {
      if (!this.shieldUp(p, id)) continue;
      const fore = id === "leftArm" ? p.rig.leftFore : p.rig.rightFore;
      const plate = fore ? findRole(fore, "shield") : null;
      if (plate instanceof THREE.Mesh) doors.push(plate);
    }
    const hits = fireDt > 0 || frame.kind === "fire"
      ? boss.eyeWorlds.map(eye => traceBossBeam(eye, frame.target, body, doors, this.arena.obstacles)) : [];
    boss.setBeamHits(hits);
    this.bossImpactT -= dt;
    for (let eye = 0; eye < hits.length; eye++) {
      const hit = hits[eye];
      if (fireDt > 0 && hit.kind === "body" && p.alive && !this.bossAttack.torsoSevered) {
        const damage = this.bossAttack.damage(eye, fireDt, id === "head");
        this.hurtBossBeam(p, damage);
        if (id === "torso" && !p.limbs.torso.attached) this.bossAttack.torsoSevered = true;
        this.bossDamage += damage;
        if (!this.bossHadBodyHit) { this.sndU(p).hit(); this.bossHadBodyHit = true; }
      }
      if (fireDt > 0 && hit.kind === "shield" && !this.bossHadBlock) {
        this.playerFeedback?.(p, "shield");
        this.sndU(p).bossBlock(); this.bossHadBlock = true;
      }
      if (fireDt > 0 && this.bossImpactT <= 0) this.burst(hit.point, hit.normal, hit.kind === "shield" ? 0xffdca0 : 0xff4422, 4);
    }
    if (hits.length && this.bossImpactT <= 0) this.bossImpactT = .08;
    if ((frame.kind === "recover" || !p.alive) && this.bossDamage > 0) {
      this.addFloater(String(Math.round(this.bossDamage)), body.center, "dmg");
      this.bossDamage = 0;
    }
  }

  private crushBossSlam(at: THREE.Vector3, player: Unit, enemies: readonly Unit[], struck: Set<Unit>) {
    for (const u of [player, ...enemies]) {
      if (!u.alive || struck.has(u) || u.iframes > 0 || u.y >= 3 ||
          (u === player && this.testInvincible) ||
          Math.hypot(u.x - at.x,u.z - at.z) >= BOSS_FIGHT.slamRadius + u.rig.radius) continue;
      if (!u.limbs.torso.attached && u !== player) continue;
      struck.add(u);
      if (u.limbs.torso.attached) {
        this.bossFeeding?.interrupt(u.id);
        this.severTorso(u,u,false,true,1);
        this.playerFeedback?.(u, "break");
      } else {
        // Existing damage for an already separated player head.
        this.hurtBossBeam(u,28);
      }
      if (!this.detachedPlayer(u)) u.stun=Math.max(u.stun,.65);
    }
  }

  private hurtBossBeam(p: Unit, damage: number) {
    if (!p.alive || damage <= 0) return;
    const id: LimbId = p.limbs.torso.attached ? "torso" : "head";
    const limb = p.limbs[id];
    if (!limb.attached) {
      this.killUnit(p, p, false, true, 1);
      return;
    }
    limb.hp -= damage;
    p.flash = 1;
    this.paintHeat(p.rig.groups[id], limb.heat);
    this.trauma = Math.max(this.trauma, .22);
    if (limb.hp <= 0) {
      limb.hp = 0;
      if (id === "torso") {
        this.bossFeeding?.interrupt(p.id);
        this.severTorso(p,p,false,true,1);
        this.playerFeedback?.(p, "break");
      } else this.killUnit(p,p,false,true,1);
    }
  }

  openGarage() {
    if (this.screen !== "title") return;
    gameAudio.stopTitleMusic?.();
    this.cancelLock();
    this.screen = "garage";
    this.pushHud(true);
  }

  private bootPlay(test: boolean) {
    if (!this.bootReady || this.disposed) return false;
    gameAudio.stopTitleMusic?.();
    gameAudio.stopRunMusic?.();
    gameAudio.stopBossConsume?.();
    gameAudio.stopBossBeam?.();
    gameAudio.stopWeaponHits?.();
    this.bossMode = false;
    this.bossChunks?.clear();
    this.runBossBefore = null;
    this.clearedRunBossBefore = 0;
    this.runSeed = test ? 0 : newRunSeed();
    try {
      gameAudio.unlock();
      gameAudio.stopDeathDream();
      gameAudio.ui();
      armCrash();
      useGameStore.getState().setHud({ crashLine: null });
      this.crashed = false;
      this.testArena = test;
      this.testInvincible = false;
      this.lightFlags = defaultLightFlags();
      setLightFlags(this.lightFlags);
      this.applyLightFlags();
      invalidateLocalLookbooks();
      this.clearUnits(false);
      this.resetPlayer(false);
      this.mastermind?.stop();
      this.wave = 0;
      this.kills = 0;
      this.severs = 0;
      this.combo = 0;
      this.score = 0;
      this.huntSlow = 0;
      this.slowMo = 0;
      this.freeze = 0;
      this.impactFlashes.length = 0;
      this.clearBooms();
      this.dumpShotCache?.clear();
      this.idleShotCache = null;
      this.jabShotCache?.clear();
      this.performanceGap = true;
      this.screen = "playing";
      this.floaters.length = 0;
      useGameStore.getState().setFloaters([]);
      if (test) {
        this.clearEnemies();
        this.banner = "TEST";
        this.bannerT = 1.8;
        this.spawnT = 0;
      } else {
        this.nextWave();
      }
      this.noRollT = 0.22;
      this.lockGrace = 0.6;
      this.tryLock();
      this.pushHud(true);
    } catch (err) {
      reportCrash(err, test ? "startTest" : "startRun");
      this.showCrash();
      return false;
    }
    return true;
  }

  pause() {
    if (this.screen !== "playing") return;
    gameAudio.pauseRunMusic?.();
    gameAudio.pauseBossConsume?.();
    gameAudio.stopBossBeam?.();
    gameAudio.stopWeaponHits?.();
    this.screen = "paused";
    input.clearControllerEffects?.();
    this.trauma = 0;
    this.bossSlamShake = this.bossIgnitionShake = 0;
    this.slowMo = 0;
    this.freeze = 0;
    this.cancelLock();
    this.pushHud(true);
  }

  resume() {
    if (this.screen !== "paused") return;
    this.crashed = false;
    this.performanceGap = true;
    this.screen = "playing";
    if (!this.testArena && (!this.bossMode || this.runBossBefore != null)) gameAudio.resumeRunMusic?.();
    this.lockGrace = 0.8;
    invalidateLocalLookbooks();
    this.dumpShotCache?.clear();
    this.idleShotCache = null;
    this.jabShotCache?.clear();
    try {
      this.canvas.focus();
    } catch {
      /* canvas may not take focus in the iframe */
    }
    this.pushHud(true);
  }

  spawnTestEnemy(kind: RobotKind) {
    if (!this.testArena) return;
    if (this.screen !== "playing" && this.screen !== "paused") return;
    if (kind !== "epsilon" && kind !== "delta" && kind !== "gamma" && kind !== "beta" && kind !== "alpha") return;
    const p = this.player;
    if (!p?.alive) return;
    setForward(p.yaw, _fwd);
    const x = p.x + _fwd.x * 4.2;
    const z = p.z + _fwd.z * 4.2;
    this.spawnEnemy(kind, x, z);
    const e = this.enemies[this.enemies.length - 1];
    if (e) e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
    this.banner = KINDS[kind].name;
    this.bannerT = 1.4;
    this.pushHud(true);
  }

  toggleTestInvincible() {
    if (!this.testArena) return;
    if (this.screen !== "playing" && this.screen !== "paused") return;
    this.testInvincible = !this.testInvincible;
    this.banner = this.testInvincible ? "INVINCIBLE" : "INVINCIBLE OFF";
    this.bannerT = 1.2;
    this.pushHud(true);
  }

  toggleLight(id: LightId) {
    if (this.screen !== "playing" && this.screen !== "paused") return;
    this.lightFlags = { ...this.lightFlags, [id]: !this.lightFlags[id] };
    setLightFlags(this.lightFlags);
    this.applyLightFlags();
    this.pushHud(true);
  }

  setAllLights(on: boolean) {
    if (this.screen !== "playing" && this.screen !== "paused") return;
    const next = { ...this.lightFlags };
    for (const key of Object.keys(next) as LightId[]) next[key] = on;
    this.lightFlags = next;
    setLightFlags(this.lightFlags);
    this.applyLightFlags();
    this.pushHud(true);
  }

  private applyLightFlags() {
    this.scene.traverse((object) => {
      const id = object.userData.lightId as LightId | undefined;
      if (!id) return;
      if (id === "buster") {
        if (!this.lightFlags.buster) object.visible = false;
        return;
      }
      if (id === "skate" || id === "edge") {
        if (!this.lightFlags[id] && object instanceof THREE.PointLight) object.intensity = 0;
        return;
      }
      object.visible = this.lightFlags[id] !== false;
    });
    this.applyBankLights();
    if (this.player) this.flushEdgeLights();
    this.mastermind?.refreshLighting();
  }

  setMotionAmount(pct: number) {
    useGameStore.getState().setHud({ motionAmount: persistTen("sever-motion-amount", pct) });
    if (pct <= 0) this.motionTrails.clear();
  }

  setFocusGlobe(patch: Partial<FocusGlobeSettings>) {
    this.focusGlobe = saveFocus({ ...this.focusGlobe, ...patch });
    this.pushHud(true);
  }

  toggleSmaa() {
    if (this.screen !== "playing" && this.screen !== "paused") return;
    this.smaaOn = persistSmaa(!this.smaaOn);
    this.smaaPass.enabled = this.smaaOn;
    this.pushHud(true);
  }

  toggleComic() {
    if (this.screen !== "playing" && this.screen !== "paused") return;
    this.comicOn = persistComic(!this.comicOn);
    setComic(this.comicOn);
    this.pushHud(true);
  }

  toggleDof() {
    if (this.screen !== "playing" && this.screen !== "paused") return;
    this.dofOn = persistDof(!this.dofOn);
    this.dofPass.enabled = this.dofOn;
    this.pushHud(true);
  }

  toggleMute() {
    gameAudio.setMuted(!gameAudio.muted);
    this.pushHud(true);
  }

  toggleShake() {
    const next = !useGameStore.getState().shake;
    useGameStore.getState().setHud({ shake: next });
  }

  setLookSpeeds(patch: Partial<Pick<CameraSettings, "lookSpeed" | "stickLook">>) {
    this.setCameraSettings(patch);
    const saved = loadCamera();
    saveCamera({ ...saved, lookSpeed: this.cameraSettings.lookSpeed, stickLook: this.cameraSettings.stickLook });
  }

  getCameraSettings() { return {...this.cameraSettings, pitch: this.camPitch * 180 / Math.PI}; }

  setCameraSettings(patch: Partial<CameraSettings>) {
    this.cameraSettings = normalizeCamera({...this.cameraSettings, ...patch});
    this.lookScale = this.cameraSettings.lookSpeed;
    this.stickScale = this.cameraSettings.stickLook;
    if (patch.pitch !== undefined) this.camPitch = this.cameraSettings.pitch * Math.PI / 180;
    this.camFollowReady = false;
    useGameStore.getState().setHud({look: this.lookScale});
  }

  saveCameraDefault() {
    const current = normalizeCamera(this.getCameraSettings());
    if (!saveCamera(current)) return false;
    this.cameraSettings = current;
    return true;
  }
  restoreCameraDefault() { this.setCameraSettings(loadCamera()); }
  resetCameraFactory() { this.setCameraSettings(CAMERA_DEFAULTS); }

  private canEditTestLoadout() {
    return this.testArena && this.player?.alive && (this.screen === "playing" || this.screen === "paused");
  }

  applyTestPreset(slot: number) {
    if (!this.canEditTestLoadout()) return;
    const preset = TEST_PRESETS.find((p) => p.id === slot);
    if (!preset) return;
    const u = this.player;
    for (const id of TEST_APPENDAGES) if (!preset.keep[id]) this.quietDrop(u, id);
    if (!preset.keep.torso) this.quietDrop(u, "torso");
    for (const id of LIMB_ORDER) {
      if (!preset.keep[id] || u.limbs[id].attached) continue;
      const old = u.limbs[id];
      const choices = testPartChoices(id);
      const choice = choices.find((part) => part.source === old.source &&
        (!testArmSlot(id) || part.arm === armVerb(part.source, old.arm))) ?? choices[0];
      this.mountTestPart(u, id, choice);
    }
    this.finishTestEdit(testBodyLabel(preset.keep));
  }

  removeTestLimb(id: LimbId) {
    if (!this.canEditTestLoadout() || !testCanRemove(maskFromLimbs(this.player.limbs), id)) return;
    this.quietDrop(this.player, id);
    this.finishTestEdit("PART REMOVED");
  }

  equipTestPart(id: LimbId, key: string) {
    if (!this.canEditTestLoadout()) return;
    if (id !== "head" && id !== "torso" && !this.player.limbs.torso.attached) return;
    const part = testPartChoices(id).find((choice) => choice.key === key);
    if (!part) return;
    this.mountTestPart(this.player, id, part);
    this.finishTestEdit(part.label.toUpperCase() + " INSTALLED");
  }

  repairTestLoadout() {
    if (!this.canEditTestLoadout()) return;
    const u = this.player;
    for (const id of LIMB_ORDER) {
      const limb = u.limbs[id];
      if (!limb.attached) continue;
      limb.hp = limb.max;
      limb.heat = 0;
    }
    u.left.heat = u.right.heat = 0;
    this.finishTestEdit("LOADOUT REPAIRED");
  }

  resetTestLoadout() {
    if (!this.canEditTestLoadout()) return;
    for (const id of LIMB_ORDER) this.mountTestPart(this.player, id, testPartChoices(id)[0]);
    this.finishTestEdit("STOCK ZETA RESTORED");
  }

  private mountTestPart(u: Unit, id: LimbId, choice: TestPartChoice) {
    const r = u.rig;
    const donor = this.makeUnitRig(choice.source);
    const group = donor.groups[id];
    // Never put a whole donor body or its unselected gear into the scene.
    group.removeFromParent();
    if (id === "torso") {
      for (const child of [donor.head, donor.leftArm, donor.rightArm]) {
        if (child.parent) disposeRenderTree(child);
      }
      const oldChest = u.limbs.torso.attached ? detachLimb(r, id, this.scene) : null;
      attachTorso(r, group, KIND_STATS[choice.source].hunch);
      for (const slot of ["leftArm", "rightArm", "head"] as const) {
        const socket = r.sockets[slot];
        if (slot !== "head" && socket && u.limbs[slot].attached) socket.add(r.groups[slot]);
        const stump = r.stumps[slot] = donor.stumps[slot];
        if (stump) stump.visible = !u.limbs[slot].attached;
      }
      if (oldChest) disposeRenderTree(oldChest);
    } else {
      const socket = id === "head" ? (u.limbs.torso.attached ? r.torso : r.pelvis) : r.sockets[id];
      if (!socket) { disposeRenderTree(group); disposeRobot(donor); return; }
      this.quietDrop(u, id);
      attachLimb(socket, group, id === "head" ? {x:0, y:u.limbs.torso.attached ? .46 : .22, z:0} : undefined);
      r.sockets[id] = socket;
      r.groups[id] = group;
      const stump = r.stumps[id];
      if (stump) stump.visible = false;
      if (id === "head") { r.head = group; r.visor = donor.visor; }
      if (id === "leftLeg") { r.leftLeg = group; r.leftShin = donor.leftShin; r.leftJet = donor.leftJet; }
      if (id === "rightLeg") { r.rightLeg = group; r.rightShin = donor.rightShin; r.rightJet = donor.rightJet; }
      if (testArmSlot(id)) {
        const left = id === "leftArm";
        const fore = left ? donor.leftFore : donor.rightFore;
        const verb = armVerb(choice.source, choice.arm);
        dressArmVerb(fore, r.palette, left ? -1 : 1, verb);
        if (left) { r.leftArm = group; r.leftFore = fore; u.left = idleArm(verb === "hammer", verb === "laser"); }
        else { r.rightArm = group; r.rightFore = fore; u.right = idleArm(verb === "hammer", verb === "laser"); }
      }
    }
    const max = this.carryMax(u, id, choice.arm);
    u.limbs[id] = { hp: max, max, attached: true, heat: 0, source: choice.source, arm: choice.arm };
    group.userData.source = choice.source;
    disposeRobot(donor);
  }

  private finishTestEdit(label: string) {
    const u = this.player;
    u.poseReady = false;
    u.hasLaser = this.unitHasLaser(u);
    this.banner = label;
    this.bannerT = 1.2;
    this.pushHud(true);
  }

  private quietDrop(u: Unit, id: LimbId) {
    if (!u.limbs[id].attached) return;
    u.limbs[id].hp = 0;
    u.limbs[id].attached = false;
    u.limbs[id].heat = 0;
    if (id === "leftArm") u.left = idleArm(false);
    if (id === "rightArm") u.right = idleArm(false);
    if (id === "leftLeg") u.leftKick = idleKick();
    if (id === "rightLeg") u.rightKick = idleKick();
    const group = detachLimb(u.rig, id, this.scene);
    if (group) disposeRenderTree(group);
  }

  continueEndless() {
    if (this.screen !== "victory") return;
    this.crashed = false;
    gameAudio.unlock();
    if (!this.bossMode && !this.testArena) gameAudio.resumeRunMusic?.();
    this.performanceGap = true;
    this.screen = "playing";
    this.nextWave();
    this.lockGrace = 0.6;
    this.tryLock();
    this.pushHud(true);
  }

  toTitle() {
    this.bossChunks?.clear();
    gameAudio.stopRunMusic?.();
    gameAudio.stopBossConsume?.();
    gameAudio.stopBossBeam?.();
    gameAudio.stopWeaponHits?.();
    this.bossMode = false;
    this.runBossBefore = null;
    this.clearedRunBossBefore = 0;
    this.crashed = false;
    gameAudio.stopDeathDream();
    invalidateLocalLookbooks();
    this.clearUnits(false);
    this.resetPlayer(true);
    this.seedAttract();
    this.stockTitleSpares(true);
    this.dumpShotCache?.clear();
    this.idleShotCache = null;
    this.jabShotCache?.clear();
    this.screen = "title";
    this.camFollowReady = false;
    this.camWhipT = 0;
    this.mastermind ??= new Mastermind(this.scene);
    this.mastermind.start(this.camYaw, this.arena.radius);
    this.wave = 0;
    this.testArena = false;
    this.testInvincible = false;
    this.lightFlags = defaultLightFlags();
    setLightFlags(this.lightFlags);
    this.applyLightFlags();
    this.floaters.length = 0;
    useGameStore.getState().setFloaters([]);
    this.cancelLock();
    this.pushHud(true);
    gameAudio.startTitleMusic?.();
  }

  dispose() {
    if (this.disposed) return;
    gameAudio.stopTitleMusic?.();
    this.disposed = true;
    if (window.__severPerformance === this.readPerformance) delete window.__severPerformance;
    this.bootAbort.abort();
    this.stopLookbookWatch?.();
    this.canvas.removeEventListener("pointerdown", this.onCanvasPointerDown);
    gameAudio.stopRunMusic?.();
    gameAudio.stopBossConsume?.();
    gameAudio.stopBossBeam?.();
    gameAudio.stopWeaponHits?.();
    this.bossChunks?.dispose();
    this.mastermind?.dispose();
    this.motionTrails.dispose();
    this.ejectEffects?.dispose();
    this.jointGas?.dispose();
    this.cancelLock();
    this.renderer?.setAnimationLoop(null);
    input.detach();
    this.ro?.disconnect();
    document.removeEventListener("visibilitychange", this.onVis);
    window.removeEventListener("pointerdown", this.onAudioGesture, true);
    window.removeEventListener("pointerup", this.onAudioGesture, true);
    window.removeEventListener("click", this.onAudioGesture, true);
    window.removeEventListener("keydown", this.onAudioGesture, true);
    window.removeEventListener("error", this.onWinErr);
    window.removeEventListener("unhandledrejection", this.onWinRej);
    this.clearUnits(true);
    this.rigidLoot?.dispose();
    this.rigidLoot = undefined;
    this.warmRobotPrograms.dispose();
    this.warmSkateTrail?.dispose();
    this.warmSkateTrail = null;
    this.opaqueBatches?.dispose();
    this.glyphs.dispose();
    this.renderer?.dispose();
    this.dofPass?.dispose();
    this.bossPass?.dispose();
    this.composer?.dispose();
  }

  private wantsLock() {
    if (this.disposed) return false;
    return stillWantsLock({
      playing: this.screen === "playing",
      pauseHeld: input.pauseHeld,
    });
  }

  private cancelLock() {
    this.lockGen += 1;
    this.lockPending = false;
    document.exitPointerLock?.();
  }

  private tryLock() {
    if (
      this.lockPending ||
      !shouldRequestLock({
        playing: this.screen === "playing",
        locked: document.pointerLockElement === this.canvas,
        pauseHeld: input.pauseHeld,
      })
    ) {
      return;
    }
    const el = this.canvas;
    const gen = this.lockGen + 1;
    this.lockGen = gen;
    this.lockPending = true;
    void requestPointerLockWithFallback(
      (kind) => {
        if (gen !== this.lockGen || !this.wantsLock()) return;
        const req = el.requestPointerLock as (opts?: PointerLockOptions) => Promise<void> | void;
        return kind === "adjusted" ? req.call(el, { unadjustedMovement: true }) : req.call(el);
      },
      () => document.pointerLockElement === el,
      () => gen === this.lockGen && this.wantsLock(),
      () => {
        if (!this.wantsLock()) document.exitPointerLock?.();
      },
    ).finally(() => {
      if (gen === this.lockGen) this.lockPending = false;
      if (!this.wantsLock() && document.pointerLockElement === el) document.exitPointerLock?.();
    });
  }

  private resize() {
    const parent = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    this.size.w = w;
    this.size.h = h;
    setRenderScale(this.renderer, this.composer, this.devicePixelRatio, this.renderGovernor.scale);
    resizeCrunch(this.renderer, this.camera, w, h, this.composer);
  }

  private resetPlayer(attract: boolean) {
    this.slapKickT = 0;
    const spare = attract ? this.takeTitleSpare("zeta") : null;
    if (this.player) this.disposeUnit(this.player);
    if (spare) {
      spare.x = 0;
      spare.z = attract ? 2.2 : 0;
      spare.y = 0;
      spare.vx = 0;
      spare.vy = 0;
      spare.vz = 0;
      spare.alive = true;
      spare.corpseT = 0;
      spare.yaw = 0;
      spare.rig.root.visible = true;
      this.syncRoot(spare);
      this.player = spare;
    } else this.player = this.spawn("zeta", 0, attract ? 2.2 : 0);
    if (!attract) this.camYaw = 0.4;
    this.camPitch = (this.cameraSettings?.pitch ?? CAMERA_DEFAULTS.pitch) * Math.PI / 180;
    this.ejectHold = 0;
    this.resetLaser();
    if (attract) this.giveTitleJabbers(this.player);
  }

  private giveTitleJabbers(u: Unit) {
    for (const id of ["leftArm", "rightArm"] as const) {
      u.limbs[id].arm = "punch";
      u.limbs[id].source = "zeta";
      const arm = id === "leftArm" ? u.left : u.right;
      arm.hammer = false;
      arm.laser = false;
      const fore = id === "leftArm" ? u.rig.leftFore : u.rig.rightFore;
      dressArmVerb(fore, u.rig.palette, id === "leftArm" ? -1 : 1, "punch");
    }
  }

  private giveTitleHammers(u: Unit) {
    for (const id of ["leftArm", "rightArm"] as const) {
      u.limbs[id].arm = "hammer";
      u.limbs[id].source = "delta";
      const arm = id === "leftArm" ? u.left : u.right;
      arm.hammer = true;
      arm.laser = false;
      const fore = id === "leftArm" ? u.rig.leftFore : u.rig.rightFore;
      dressArmVerb(fore, u.rig.palette, id === "leftArm" ? -1 : 1, "hammer");
    }
  }

  private seedAttract() {
    this.clearEnemies();
    this.spawnEnemy("epsilon", 4.5, -3.2);
    this.spawnEnemy("delta", -5.2, -2.4);
    this.spawnEnemy("gamma", 0.6, -5.4);
    this.spawnEnemy("beta", -1.8, -6.2);
  }

  private stockTitleSpares(hide: boolean) {
    const kinds: RobotKind[] = ["epsilon", "delta", "gamma", "beta", "alpha", "zeta"];
    for (const kind of kinds) {
      if (this.titleSpares.some((u) => u.kind === kind)) continue;
      const u = this.spawn(kind, 0, 0);
      if (hide) this.parkTitleSpare(u);
      else {
        u.rig.root.visible = true;
        this.syncRoot(u);
      }
      this.titleSpares.push(u);
    }
  }

  private hideTitleSpares() {
    for (const u of this.titleSpares) this.parkTitleSpare(u);
  }

  private parkTitleSpare(u: Unit) {
    u.alive = false;
    u.corpseT = 0;
    u.vx = 0;
    u.vy = 0;
    u.vz = 0;
    u.x = 0;
    u.y = -30;
    u.z = 0;
    u.rig.root.visible = false;
    this.syncRoot(u);
  }

  private takeTitleSpare(kind: RobotKind) {
    const i = this.titleSpares.findIndex((u) => u.kind === kind);
    if (i < 0) return null;
    return this.titleSpares.splice(i, 1)[0] ?? null;
  }

  private dropTitleSpares() {
    for (const u of this.titleSpares) this.disposeUnit(u);
    this.titleSpares = [];
  }

  private makeUnitRig(kind: RobotKind) {
    const rig = buildRobot(kind, this.glyphs);
    const baked = preferLookbook(
      kind === "zeta" && isLookbook(bakedZeta) ? bakedZeta : null,
      bakedLookbook(kind),
    );
    const book = preferLookbook(loadLocalCached(kind), baked);
    if (book) {
      applyLookbookParts(rig.root, book, new Set(["shield", "shoulderL"]));
      if (kind === "beta") applyLookbookHold(rig.leftArm, rig.leftFore, book.hold.shield);
    }
    return rig;
  }

  private spawn(kind: RobotKind, x: number, z: number, attachToScene = true): Unit {
    const rig = this.makeUnitRig(kind);
    if (attachToScene) this.scene.add(rig.root);
    const st = KIND_STATS[kind];
    const u: Unit = {
      id: nextId++,
      kind,
      rig,
      x,
      z,
      y: 0,
      vx: 0,
      vz: 0,
      vy: 0,
      yaw: isHero(kind) ? 0 : Math.atan2(x, z) + Math.PI,
      limbs: copyLimbs(st.hp, kind),
      alive: true,
      left: idleArm(armAbility(kind) === "hammer"),
      right: idleArm(armAbility(kind) === "hammer"),
      leftKick: idleKick(),
      rightKick: idleKick(),
      dodgeT: 0,
      rollDx: 0,
      rollDz: -1,
      stun: 0,
      iframes: 0,
      flash: 0,
      walk: 0,
      skate: 0,
      skating: false,
      aiTimer: 1.4 + Math.random() * 1.2,
      aiStrafe: Math.random() > 0.5 ? 1 : -1,
      aiOrbit: 1,
      steerX: 0,
      steerZ: 0,
      hitFx: 0,
      hitFz: 1,
      landT: 0,
      startT: 0,
      stopT: 0,
      lastYaw: 0,
      lastSpd: 0,
      gaitSpd: 0,
      lastY: 0,
      lookT: 0,
      lookSide: 1,
      stepT: 0,
      stepDur: 0,
      stepDx: 0,
      stepDz: 0,
      stepFoot: 1,
      rag: null,
      aiLock: kind === "alpha" ? 0.12 : 0.8,
      thinkT: 0.2 + Math.random() * 0.4,
      thinkLead: -0.04 + Math.random() * 0.2,
      aiFocusId: 0,
      turnMul: 0.94 + Math.random() * 0.12,
      aimX: x,
      aimZ: z,
      laserAimX: x,
      laserAimY: 1.08,
      laserAimZ: z,
      laserWobT: 0,
      laserWobF1: 0.55 + Math.random() * 0.7,
      laserWobF2: 0.9 + Math.random() * 1.1,
      laserWobF3: 1.3 + Math.random() * 1.2,
      laserWobP1: Math.random() * Math.PI * 2,
      laserWobP2: Math.random() * Math.PI * 2,
      spinX: 0,
      spinZ: 0,
      flopX: 0,
      flopZ: 0,
      tumble: 0,
      hinge: 0,
      hasLaser: false,
      hopCool: 0,
      gammaWait: kind === "gamma" ? LASER.gammaWaitMin + Math.random() * (LASER.gammaWaitMax - LASER.gammaWaitMin) : 0,
      corpseT: 0,
      slamT: 0,
      slamHit: false,
      slamAirStop: 0,
      slamDx: 0,
      slamDz: -1,
      ramT: 0,
      ramHit: false,
      ramDx: 0,
      ramDz: -1,
      headDumpFree: true,
      headDumpGrace: 0,
      headEscapeT: 0,
      headControlReady: false,
      lungeT: 0,
      lungeDx: 0,
      lungeDz: -1,
      lungeSpd: 0,
      backrollT: 0,
      backrollDx: 0,
      backrollDz: -1,
      epsilonJabRest: 0,
      downT: 0,
      getupT: 0,
      getupMax: 0.55,
      ringer: 0,
      flatKnock: false,
      beamBurst: 0,
      recoilT: 0,
      knockT: 0,
      waistY: 0,
      flipDur: 0,
      flipAge: 0,
      flipGetup: false,
      flipRx: 1,
      flipRz: 0,
      flipAng: 0,
      flipV0: 0,
      flipPeak: 0,
      scored: false,
      rollF: 1,
      rollS: 1,
      rollStrafe: false,
      rollAng: 0,
      rollQ: quatId(),
      brace: false,
      shoveT: 0,
      shoveHit: false,
      shoveHitIds: new Set(),
      wanderX: x,
      wanderZ: z,
      wanderT: 0.2 + Math.random() * 0.4,
      headlessT: 0,
      headlessYaw: 0,
      lostX: x,
      lostZ: z,
      patRush: 0,
      patCool: 0,
      hitStop: 0,
      stunLock: 0,
      poseBones: [],
      posePrev: null,
      poseSim: null,
      poseReady: false,
    };
    this.syncRoot(u);
    if (kind === "gamma") this.kitGamma(u);
    if (kind === "beta") this.kitBeta(u);
    if (kind === "alpha") this.kitAlpha(u);
    return u;
  }

  private kitGamma(u: Unit) {
    const leftLaser = Math.random() < 0.5;
    u.limbs.leftArm.arm = leftLaser ? "laser" : "punch";
    u.limbs.rightArm.arm = leftLaser ? "punch" : "laser";
    u.left = idleArm(false, leftLaser);
    u.right = idleArm(false, !leftLaser);
    if (leftLaser) dressBuster(u.rig.leftFore, u.rig.palette, -1);
    else dressBuster(u.rig.rightFore, u.rig.palette, 1);
    u.hasLaser = true;
  }

  private kitBeta(u: Unit, roll = Math.random()) {
    const left = roll < 0.5;
    const right = !left;
    const armOf = (shield: boolean) => (shield ? "shield" : "punch");
    u.limbs.leftArm.arm = armOf(left);
    u.limbs.rightArm.arm = armOf(right);
    u.left = idleArm(false, false);
    u.right = idleArm(false, false);
    const pal = u.rig.palette;
    if (left) {
      dressArmVerb(u.rig.leftFore, pal, -1, "shield");
      u.limbs.leftArm.max = SHIELD.hp;
      u.limbs.leftArm.hp = SHIELD.hp;
    }
    if (right) {
      dressArmVerb(u.rig.rightFore, pal, 1, "shield");
      u.limbs.rightArm.max = SHIELD.hp;
      u.limbs.rightArm.hp = SHIELD.hp;
    }
    u.hasLaser = false;
  }

  private kitAlpha(u: Unit) {
    u.limbs.leftArm.arm = "punch";
    u.limbs.rightArm.arm = "punch";
    u.left = idleArm(false, false);
    u.right = idleArm(false, false);
    const pal = u.rig.palette;
    dressArmVerb(u.rig.leftFore, pal, -1, "punch");
    dressArmVerb(u.rig.rightFore, pal, 1, "punch");
    u.hasLaser = false;
  }

  private unitHasLaser(u: Unit) {
    return (
      (u.left.laser && u.limbs.leftArm.attached) || (u.right.laser && u.limbs.rightArm.attached)
    );
  }

  private spawnEnemy(kind: RobotKind, x: number, z: number) {
    this.enemies.push(this.spawn(kind, x, z));
    spawnFx(kind, x, z);
  }

  private waveKinds(number: number): readonly RobotKind[] {
    return planWave(this.runSeed, number);
  }

  private needsRunBossBefore(number: number) {
    return hasBossBeforeWave(number) && this.clearedRunBossBefore !== number;
  }

  private spawnWaveUnit(kind: RobotKind, index: number, count: number) {
    const a = (index / count) * Math.PI * 2 + Math.random() * 0.3;
    const r = 11.5 + Math.random() * 2;
    return this.spawn(kind, Math.cos(a) * r, Math.sin(a) * r, false);
  }

  private prepareNextWaveUnit() {
    if (this.enemies.some(e => e.alive)) return;
    const number = this.wave + 1;
    if (this.needsRunBossBefore(number)) return;
    if (this.pendingWave?.number !== number) {
      this.dropPendingWave();
      this.pendingWave = { number, kinds: this.waveKinds(number), units: [] };
    }
    const { kinds, units } = this.pendingWave;
    const index = units.length;
    if (index < kinds.length) units.push(this.spawnWaveUnit(kinds[index]!, index, kinds.length));
  }

  private dropPendingWave() {
    for (const u of this.pendingWave?.units ?? []) this.disposeUnit(u);
    this.pendingWave = null;
  }

  private nextWave() {
    const upcoming = this.wave + 1;
    if (this.needsRunBossBefore(upcoming)) {
      this.clearEnemies();
      this.spawnT = 0;
      gameAudio.prepareRunMusicAfterBoss?.();
      this.beginBossFight(upcoming);
      return;
    }
    this.wave = upcoming;
    const prepared = this.pendingWave?.number === this.wave ? this.pendingWave : null;
    if (prepared) this.pendingWave = null; // Transfer ownership before clearEnemies.
    this.clearEnemies();
    const kinds = prepared?.kinds ?? this.waveKinds(this.wave);
    for (let i = 0; i < kinds.length; i++) {
      const u = prepared?.units[i] ?? this.spawnWaveUnit(kinds[i]!, i, kinds.length);
      this.scene.add(u.rig.root);
      this.enemies.push(u);
      spawnFx(u.kind, u.x, u.z);
    }
    this.banner = `WAVE ${this.wave}`;
    this.bannerT = 2.2;
    this.spawnT = 0;
    // The red horizon is visible during waves 10–15. The body remains
    // hidden until the fight takes over and resumes the rise clock.
    if (this.wave === MASTERMIND_GLOW_WAVE) {
      this.mastermind ??= new Mastermind(this.scene);
      this.mastermind.start(this.camYaw, this.arena.radius);
      this.mastermind.elapsed = MASTERMIND.wait; // Begin the glow fade now, not after the standard entrance delay.
    }
  }

  private clearEnemies() {
    this.dropPendingWave();
    for (const e of this.enemies) this.disposeUnit(e);
    this.enemies = [];
  }

  private clearUnits(all: boolean) {
    this.jointGas?.clear();
    this.bossFeeding?.reset();this.bossRoutes?.clear();
    this.bankClaims.length = 0;
    this.lastBankClaims.length = 0;
    this.applyBankLights();
    this.motionTrails.clear();
    this.dropTitleSpares();
    this.clearEnemies();
    this.clearHusks();
    this.clearBooms();
    this.ejectHold = 0;
    for (const d of this.debris) disposeRenderTree(d.obj);
    this.debris = [];
    this.clearPickups();
    if (all && this.player) this.disposeUnit(this.player);
  }

  private clearHusks() {
    for (const h of this.husks) {
      for (const part of h.parts) disposeRenderTree(part);
    }
    this.husks = [];
  }

  private disposeUnit(u: Unit) {
    this.jointGas?.stopOwner(u);
    const trail = this.skate.get(u.id);
    if (trail) {
      trail.l.dispose();
      trail.r.dispose();
      this.skate.delete(u.id);
    }
    disposeRobot(u.rig);
  }

  private frame() {
    if (this.disposed) return;
    const began = performance.now();
    const wasPlaying = this.screen === "playing" && !document.hidden && !this.performanceGap;
    try {
      this.stepFrame();
    } catch (err) {
      if (this.crashed) return;
      reportCrash(err, "frame");
      this.showCrash();
    } finally {
      if (wasPlaying && this.screen === "playing" && !document.hidden && !this.crashed)
        this.performanceCapture.record(this.rawFrameMs, performance.now() - began);
    }
  }

  private stepFrame() {
    if (this.disposed) return;
    this.timer.update();
    const wasPlaying=this.screen==="playing";
    const activeFrameDt = Math.max(0,this.timer.getDelta());
    const dt = Math.min(activeFrameDt, 0.1);
    this.rawFrameMs = activeFrameDt * 1000;
    const visibleSample = !document.hidden && !this.performanceGap;
    this.performanceGap = document.hidden;
    if (visibleSample) { this.fpsFrames += 1; this.fpsT += activeFrameDt; }
    else { this.fpsFrames = 0; this.fpsT = 0; }
    if (this.fpsT >= 0.25) {
      this.fps = Math.round(this.fpsFrames / this.fpsT);
      this.fpsFrames = 0;
      this.fpsT = 0;
    }
    if (this.renderGovernor.sample(activeFrameDt, visibleSample && this.screen === "playing")) this.resize();
    if (this.screen === "garage") {
      input.sample(dt);
      input.updateControllerHaptics?.();
      if (input.pauseEdge) this.toTitle();
      return;
    }
    const sample = input.sample(dt);

    this.lockGrace = Math.max(0, this.lockGrace - dt);

    if (this.screen === "title" && this.bootReady && input.startEdge && !input.listening && !input.uiBlock) this.startRun();
    const pauseNext = applyPauseInput(this.screen, {
      pauseEdge: input.pauseEdge,
      leftPreview: input.leavePreviewEdge,
      lockLost: input.lockExitEdge,
    });
    if (pauseNext === "playing" && this.screen === "paused") this.resume();
    else if (pauseNext === "paused" && this.screen === "playing") this.pause();
    if (this.screen === "dead" && input.startEdge) this.restartCurrentMode();
    if (this.screen === "victory" && input.confirmEdge) this.bossMode ? this.startBoss() : this.continueEndless();
    if (this.screen === "playing" && input.testBodySlot) {
      this.applyTestPreset(input.testBodySlot);
    }

    if (
      this.lockGrace > 0 &&
      shouldRequestLock({
        playing: this.screen === "playing",
        locked: input.pointerLocked,
        pauseHeld: input.pauseHeld,
      })
    ) {
      this.tryLock();
    }

    if (this.screen === "playing" && (input.dodgeEdge || input.jumpEdge)) this.rollBuf = 0.2;

    this.heldIx = sample.ix;
    this.lookTurn = THREE.MathUtils.clamp(sample.lookX / 18, -1, 1);

    if (this.screen === "title") {
      this.camWhipT = 0;
    } else if (this.camWhipT > 0) {
      this.camWhipT = Math.max(0, this.camWhipT - dt);
      const k = smoother01(1 - this.camWhipT / 0.28);
      this.camYaw = this.camWhipFrom + wrapPi(this.camWhipTo - this.camWhipFrom) * k;
    } else {
      const mouseX = THREE.MathUtils.clamp(sample.lookX - sample.rateX, -72, 72);
      this.camYaw -= (mouseX * this.lookScale + sample.rateX * this.stickScale * LOOK.stickHorizontal) * LOOK.camSens;
    }
    this.camPitch = mouseViewPitch(this.camPitch, sample.lookY - sample.rateY, LOOK.camSens * this.lookScale, sample.rateY, LOOK.camSens * this.stickScale * LOOK.stickVertical);

    if (this.slowMo > 0 && this.screen === "playing") this.slowMo = Math.max(0, this.slowMo - dt);
    const scale = this.slowMo > 0 && this.screen === "playing" ? 0.22 : 1;

    // Speech and furnace choreography share uncapped active wall time. Advance
    // once per frame, outside slow motion and the capped physics catch-up loop.
    // Charge the interval ending at a pause edge, never the paused interval
    // ending at resume: the voice played until pause() stopped it above.
    if(wasPlaying&&(this.screen==="playing"||this.screen==="paused")&&this.bossMode&&this.bossEncounter.consumeElapsed!==null){
      const previous=this.bossEncounter.phase;
      this.bossEncounter.advanceConsume(activeFrameDt);
      if(previous!==this.bossEncounter.phase){
        if(previous==="consume"){this.bossFeeding.reset();this.bossRoutes.clear();}
        this.banner=this.bossEncounter.hint;this.bannerT=1.6;
        this.pushHud(true);
      }
    }
    // Spend the existing between-wave break preparing at most one rig per real frame, not
    // per fixed step (a catch-up frame can run several steps). Until reveal these are off-scene.
    if (this.screen === "playing" && !this.testArena && !this.bossMode && this.spawnT > 0 && visibleSample)
      this.prepareNextWaveUnit();
    this.acc += dt;
    let steps = 0;
    while (this.acc >= FIXED && steps < 5) {
      this.fixed(FIXED * scale, sample.ix, sample.iy);
      this.acc -= FIXED;
      steps++;
    }
    if (steps === 5) this.acc = 0;
    if (this.screen === "playing" && this.player?.alive && !input.uiBlock) {
      const p = this.player;
      const resistance = (id: "leftArm" | "rightArm", arm: ArmState) => {
        if (!p.limbs[id].attached || !arm.hammer) return 0;
        // The held stage has some weight; the Wind animation adds a firmer wall.
        return arm.kind === "press" ? 68 : arm.kind === "wind" ? 115 : 0;
      };
      const a = MOUSE_HAND.lmb, b = MOUSE_HAND.rmb;
      input.updateAdaptiveTriggers?.(resistance(a === "left" ? "leftArm" : "rightArm", p[a]),
        resistance(b === "left" ? "leftArm" : "rightArm", p[b]));
    } else input.updateAdaptiveTriggers?.(0, 0, false);
    if (input.updateControllerHaptics) {
      let left = -1, right = -1;
      const p = this.player;
      if (this.screen === "playing" && p?.alive && !input.uiBlock) {
        left = this.playerHammerWind("leftArm", p.left, MOUSE_HAND.lmb === "left" ? input.attackDown : input.heavyDown);
        right = this.playerHammerWind("rightArm", p.right, MOUSE_HAND.lmb === "right" ? input.attackDown : input.heavyDown);
      }
      const wind = Math.max(left, right);
      const angle = wind >= 0 ? (left >= right ? p.left.windAngle : p.right.windAngle) : 0;
      input.updateControllerHaptics(hammerRumble(wind, angle));
    }
    this.present(dt);
  }

  private playerHammerWind(id: "leftArm" | "rightArm", arm: ArmState, held: boolean) {
    if (!held || !this.player.limbs[id].attached || !arm.hammer || arm.windPending) return -1;
    return arm.kind === "press" ? 0 : arm.kind === "wind" ? arm.windup : -1;
  }

  private playerFeedback(u: Unit, cue: HapticCue) {
    if (u === this.player && this.screen === "playing") input.feedback?.(cue);
  }

  private fixed(dt: number, ix: number, iy: number) {
    if (this.screen === "paused") return;

    this.bankClaims.length = 0;
    if (!this.hasBody()) return;
    this.restoreSimPoses();
    if (this.screen === "title") {
      this.tickTitleBrawl(dt);
      this.tickImpactFlashes(dt);
      this.flushLightBank();
      this.flushEdgeLights();
      this.tickFx(dt);
      return;
    }

    if (this.screen !== "playing") {
      this.animateUnit(this.player, dt, true);
      this.stashPose(this.player, dt);
      for (const e of this.enemies) {
        this.animateUnit(e, dt, true);
        this.stashPose(e, dt);
      }
      this.tickFx(dt);
      this.flushLightBank();
      this.flushEdgeLights();
      return;
    }

    this.comboT = Math.max(0, this.comboT - dt);
    if (this.comboT <= 0) this.combo = 0;
    this.bannerT = Math.max(0, this.bannerT - dt);
    this.huntSlow = Math.max(0, this.huntSlow - dt);

    this.tickBossEncounter(dt, 0);
    if(this.bossMode && this.bossEncounter.phase === "defeat") { this.tickFx(dt); return; }
    this.tickPairStops(dt);
    const diveHeld = this.holdsAirDive(this.player);
    if (!diveHeld && this.froze(this.player)) {
      if (this.airborne(this.player)) this.coastAir(this.player, dt);
      else this.player.skating = false;
      const rolling = this.player.dodgeT;
      this.tryBeginRoll(ix, iy, dt);
      if (this.player.dodgeT > rolling) {
        this.player.hitStop = 0;
        this.player.stunLock = 0;
      }
    }
    if (!diveHeld && !this.froze(this.player)) this.controlPlayer(dt, ix, iy);
    else if (!diveHeld && (this.player.stunLock || 0) <= 0 && (this.player.left.piston || this.player.right.piston)) this.tryPlayerAttack();
    this.tickHusks(dt);
    for (const e of this.enemies) {
      if (e.alive && this.scrapHusk(e, this.player, true)) continue;
      if (this.froze(e)) {
        if (e.alive && this.airborne(e)) this.coastAir(e, dt);
        continue;
      }
      if (e.alive) { if(!this.controlBossCarrier(e,dt))this.controlAi(e, dt); }
      else this.tickCorpse(e, dt);
    }
    if (!this.player.alive && !this.froze(this.player)) this.tickCorpse(this.player, dt);

    const p = this.player;
    if (this.rigidLoot) this.rigidLoot.step(dt, this.pickups, diveHeld ? undefined : p, this.enemies, this.bossFeeding);
    else this.floorParts?.step(this.pickups, diveHeld ? undefined : p, this.enemies, this.bossFeeding);
    const held = diveHeld ? [p.x,p.z,p.vx,p.vz] : null;
    if (!diveHeld) this.resolveWorld(p);
    for (const e of this.enemies) this.resolveWorld(e);
    this.separateUnits();
    this.separateBossFists();
    if (held) [p.x,p.z,p.vx,p.vz] = held;

    if (!diveHeld) {
      this.tickHeadDump(this.player, dt);
      this.tickAttacks(this.player, dt, true);
    }
    for (const e of this.enemies) this.tickAttacks(e, dt, false);
    this.tickGammaAim(dt);
    // Capture the impact pose on the hit frame; on later held ticks restore
    // that same pose instead of resampling it from the advancing world clock.
    if (!diveHeld) this.animateUnit(this.player, dt, false);
    for (const e of this.enemies) this.animateUnit(e, dt, false);
    // By now both the flight and animated socket have their real end pose.
    this.resolveHijackSweep?.();
    this.poseBossCarry();
    this.stashPose(this.player, dt);
    for (const e of this.enemies) this.stashPose(e, dt);
    this.tickLaser(dt);
    this.tickBossChunks?.(dt);
    this.tickBossBeams(dt);
    this.tickPickups(dt);

    this.tickFx(dt);
    this.tickImpactFlashes(dt);
    this.flushLightBank();
    this.flushEdgeLights();

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.alive || e.corpseT > 0) continue;
      this.popLoose(e.rig.root.position);
      this.disposeUnit(e);
      this.enemies.splice(i, 1);
    }

    const live = this.enemies.filter((e) => e.alive);
    if (live.length === 0 && !this.testArena && !this.bossMode) {
      this.spawnT += dt;
      if (this.spawnT > 1.6) this.nextWave();
    }
  }

  private brawlRoster(): Unit[] {
    const list: Unit[] = [];
    if (this.player) list.push(this.player);
    for (const e of this.enemies) list.push(e);
    return list;
  }

  private aiFocus(e: Unit): Unit | null {
    if (this.screen !== "title") return this.player?.alive ? this.player : null;
    const live = this.brawlRoster().filter((t) => t.alive && t !== e);
    if (!live.length) return null;
    const stuck = live.find((t) => t.id === e.aiFocusId);
    if (stuck) return stuck;
    let best = live[0];
    let bestD = Infinity;
    for (const t of live) {
      const d = Math.hypot(t.x - e.x, t.z - e.z);
      if (d < bestD) {
        best = t;
        bestD = d;
      }
    }
    e.aiFocusId = best.id;
    return best;
  }

  private hitTargets(attacker: Unit): Unit[] {
    return this.brawlRoster().filter((t) => t.alive && t !== attacker);
  }

  private usesAlphaBrain(e: Unit) {
    return e.kind === "alpha" || (this.screen === "title" && e === this.player);
  }

  private tickTitleBrawl(dt: number) {
    if (!this.player) return;
    this.tickPairStops(dt);
    if (this.player.alive) {
      if (!this.froze(this.player)) this.controlAi(this.player, dt);
      else if (this.airborne(this.player)) this.coastAir(this.player, dt);
    } else if (!this.froze(this.player)) this.tickCorpse(this.player, dt);
    // Title AI ejects too: advance the same fuse/debris lifecycle as gameplay.
    this.tickHusks(dt);
    for (const e of this.enemies) {
      if (e.alive) {
        if (!this.froze(e)) this.controlAi(e, dt);
        else if (this.airborne(e)) this.coastAir(e, dt);
      } else if (!this.froze(e)) this.tickCorpse(e, dt);
    }
    this.resolveWorld(this.player);
    for (const e of this.enemies) this.resolveWorld(e);
    this.separateUnits();
    this.tickHeadDump(this.player, dt);
    this.tickAttacks(this.player, dt, true);
    for (const e of this.enemies) this.tickAttacks(e, dt, false);
    this.tickGammaAim(dt);
    if (this.player.skating && !this.froze(this.player)) this.cookLegs(this.player, dt);
    for (const e of this.enemies) if (e.skating && !this.froze(e)) this.cookLegs(e, dt);
    this.animateUnit(this.player, dt, false);
    this.stashPose(this.player, dt);
    for (const e of this.enemies) {
      this.animateUnit(e, dt, false);
      this.stashPose(e, dt);
    }
    this.tickLaser(dt);
    this.tickPickups(dt);
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.alive || e.corpseT > 0) continue;
      this.disposeUnit(e);
      this.enemies.splice(i, 1);
    }
    if (!this.titleDeath) this.titleFill();
    this.titleDeath = false;
    if (!this.player.alive) {
      this.spawnT += dt;
      if (this.spawnT > 2.4) {
        this.spawnT = 0;
        this.resetPlayer(true);
      }
    } else this.spawnT = 0;
  }

  private titleFill() {
    if (this.screen !== "title" || this.titleDeath) return;
    const live = this.enemies.filter((e) => e.alive).length;
    if (live >= 4) return;
    const kinds: RobotKind[] = ["epsilon", "delta", "gamma", "beta", "alpha"];
    const ready = kinds.filter((k) => this.titleSpares.some((u) => u.kind === k));
    const kind = (ready.length ? ready : kinds)[Math.floor(Math.random() * (ready.length || kinds.length))]!;
    const ang = Math.random() * Math.PI * 2;
    const rad = 6.4 + Math.random() * 1.6;
    const x = Math.sin(ang) * rad;
    const z = Math.cos(ang) * rad;
    const spare = this.takeTitleSpare(kind);
    if (!spare) {
      this.spawnEnemy(kind, x, z);
      return;
    }
    spare.x = x;
    spare.z = z;
    spare.y = 0;
    spare.vx = 0;
    spare.vy = 0;
    spare.vz = 0;
    spare.alive = true;
    spare.corpseT = 0;
    spare.yaw = Math.atan2(-x, -z);
    spare.rig.root.visible = true;
    this.syncRoot(spare);
    this.enemies.push(spare);
    spawnFx(kind, x, z);
  }

  private hasBody() {
    return Boolean(this.player?.rig?.root?.parent);
  }

  private restoreSimPoses() {
    this.restoreSimPose(this.player);
    for (const e of this.enemies) this.restoreSimPose(e);
  }

  private restoreSimPose(u: Unit | undefined) {
    if (!u?.poseReady || !u.poseSim) return;
    if (!poseBonesMatch(u.poseBones, refreshPoseBones(u.rig.root, u.poseBones))) {
      u.poseReady = false;
      return;
    }
    restorePose(u.poseBones, u.poseSim);
  }

  private stashPose(u: Unit, dt = 0) {
    this.syncRoot(u);
    this.rollPresentation.observe(u, this.froze(u) ? 0 : dt);
    this.getupPresentation.observe(u, this.froze(u) ? 0 : dt);
    const bones = refreshPoseBones(u.rig.root, u.poseBones);
    if (!u.poseSim || !poseBonesMatch(u.poseBones, bones)) {
      u.poseBones = bones;
      u.posePrev = makePoseSnap(bones.length);
      u.poseSim = makePoseSnap(bones.length);
      u.poseReady = false;
    }
    if (!u.poseReady) {
      capturePose(bones, u.poseSim, u.x, u.y, u.z, u.yaw);
      capturePose(bones, u.posePrev!, u.x, u.y, u.z, u.yaw);
      u.poseReady = true;
      return;
    }
    const swap = u.posePrev!;
    u.posePrev = u.poseSim;
    u.poseSim = swap;
    capturePose(bones, u.poseSim, u.x, u.y, u.z, u.yaw);
  }

  private blendVisiblePoses(alpha: number, playerYaw?: number) {
    this.blendUnitPose(this.player, alpha, playerYaw);
    for (const e of this.enemies) this.blendUnitPose(e, alpha);
  }

  private blendUnitPose(u: Unit | undefined, alpha: number, yawOverride?: number) {
    if (!u?.poseReady || !u.posePrev || !u.poseSim) return;
    if (!poseBonesMatch(u.poseBones, refreshPoseBones(u.rig.root, u.poseBones))) {
      u.poseReady = false;
      return;
    }
    const form = this.form(u);
    const cube = form === "flop" || form === "roll";
    const lockFace =
      yawOverride != null && u.dodgeT <= 0 && !cube && !u.flipGetup && u.slamT <= 0;
    blendPose(u.poseBones, u.posePrev, u.poseSim, u === this.player && this.holdsAirDive(u) ? 1 : alpha, lockFace);
    if (!lockFace) return;
    u.yaw = yawOverride;
    const lean = form !== "crawl";
    const rootZ =
      lean && (u.y > 0.12 || u.flipGetup || u.slamT > 0 || u.dodgeT > 0)
        ? Number.isFinite(u.flopZ)
          ? u.flopZ
          : 0
        : 0;
    u.rig.root.rotation.set(
      lean && Number.isFinite(u.flopX) ? u.flopX : 0,
      yawOverride + this.uppercutYaw(u),
      rootZ,
    );
  }

  private legs(u: Unit) {
    const l = u.limbs.leftLeg.attached ? 1 : 0;
    const r = u.limbs.rightLeg.attached ? 1 : 0;
    return l + r;
  }

  private killLeglessBeta(t: Unit, from: Unit, playerHit: boolean, heavy = false, charge = 0) {
    if (t.kind !== "beta" || isHero(t.kind) || !t.alive || this.legs(t) > 0) return false;
    this.killUnit(t, from, playerHit, heavy, charge);
    return true;
  }
  private arms(u: Unit) {
    const l = u.limbs.leftArm.attached ? 1 : 0;
    const r = u.limbs.rightArm.attached ? 1 : 0;
    return l + r;
  }

  private form(u: Unit): "stand" | "hop" | "crawl" | "flop" | "roll" {
    const n = this.legs(u);
    if (n >= 2) return "stand";
    if (n === 1) return "hop";
    if (u.limbs.torso.attached && this.arms(u) > 0) return "crawl";
    if (u.limbs.torso.attached) return "flop";
    return "roll";
  }

  private crawlHammer(u: Unit): CrawlHammerSide | null {
    if (u !== this.player || this.screen !== "playing" || !u.alive || this.form(u) !== "crawl" ||
        u.rag || u.y > 0.08 || u.flatKnock || u.downT > 0 || u.getupT > 0 ||
        u.flipDur > 0 || u.slamT > 0 || u.dodgeT > 0) return null;
    return crawlHammerSide(u.limbs.leftArm.attached, u.left, u.limbs.rightArm.attached, u.right);
  }

  private oneArmCrawl(u: Unit) {
    return u === this.player && this.screen === "playing" && this.form(u) === "crawl" && this.arms(u) === 1;
  }

  private isProneHammerDump(u: Unit, arm: ArmState) {
    return arm.kind === "heavy" && arm.hammer && u === this.player &&
      this.screen === "playing" && u.alive && this.form(u) === "crawl";
  }

  private proneDumpFollowThrough(u: Unit, arm: ArmState) {
    return this.isProneHammerDump(u, arm) && arm.t >= this.attackDur("heavy", u) * .4;
  }

  private stopOneArmCrawlAttack(u: Unit) {
    if (!this.oneArmCrawl(u)) return;
    const arm = u.limbs.leftArm.attached ? u.left : u.right;
    if ((arm.kind === "idle" || this.proneDumpFollowThrough(u, arm)) && !arm.planted && !(u.shoveT > 0)) return;
    // Combat movement is not a substitute for the same arm pulling on the floor.
    // Keep externally applied knockback and all of the attack timings.
    u.lungeT = u.stepT = u.stepDur = 0;
    if (u.knockT <= 0) u.vx = u.vz = 0;
  }

  private stopProneHammerMovement(u: Unit) {
    const side = this.crawlHammer(u);
    if (!side || u[side].kind !== "wind" || u.knockT > 0) return;
    // The lower arm braces rather than pulling Roger across the grate.
    u.vx = u.vz = u.stepT = u.stepDur = u.lungeT = 0;
  }

  private liveYaw() {
    return this.camWhipT > 0 ? this.camWhipTo : this.camYaw;
  }

  private isHeadless(u: Unit) {
    return !isHero(u.kind) && u.alive && !u.limbs.head.attached && u.limbs.torso.attached;
  }

  private markHeadless(u: Unit) {
    if (!this.isHeadless(u) || u.headlessT > 0) return;
    if(this.bossMode){this.bossFeeding.interrupt(u.id);this.bossFeeding.recovery.delete(u.id);this.bossRoutes.delete(u.id);}
    u.headlessT = 0.001;
    u.headlessYaw = u.yaw;
    u.lostX = u.x;
    u.lostZ = u.z;
  }

  private heatHoldCap(u: Unit): number | null {
    if (this.screen === "title" && u === this.player) return 0.82;
    if (isHero(u.kind)) return null;
    if (u.limbs.head.attached) return 0.9;
    if (u.kind === "epsilon") return u.headlessT < 3 ? 0.9 : null;
    if (u.kind === "delta" || u.kind === "gamma") return 0.9;
    return null;
  }

  private torsoOnly(u: Unit) {
    return !u.limbs.head.attached;
  }

  private moveSpeed(u: Unit) {
    const form = this.form(u);
    let sp = KIND_STATS[u.kind].speed;
    if (form === "hop") sp *= 0.96;
    if (form === "crawl") sp *= 0.44;
    if (form === "crawl" && u === this.player && this.screen === "playing") sp *= 2;
    if (form === "flop") sp *= 1.28;
    if (u !== this.player && this.bossMode && this.bossEncounter.feeding && this.bossFeeding.assigned(u.id)) sp *= 2;
    return sp * 0.75;
  }

  private chestY(u: Unit) {
    const form = this.form(u);
    if (form === "roll") return 0.22;
    if (form === "flop") return 0.28;
    if (form === "crawl") return 0.42;
    if (form === "hop") return 0.82;
    return 1.08;
  }

  /** Face size along travel vs up, plus pelvis offset so a head stays inside the rolling box. */
  private cubeDims(u: Unit) {
    const spd = Math.hypot(u.vx, u.vz);
    setForward(u.yaw, _fwd);
    setRight(u.yaw, _right);
    let tx = _fwd.x;
    let tz = _fwd.z;
    if (spd > 0.12) {
      tx = u.vx / spd;
      tz = u.vz / spd;
    }
    const strafe = Math.abs(tx * _right.x + tz * _right.z) > Math.abs(tx * _fwd.x + tz * _fwd.z);
    if (this.form(u) === "roll") {
      return { along: strafe ? 0.32 : 0.3, up: 0.26, midY: 0, tx, tz };
    }
    const w = torsoSideSpan(u.kind);
    const headed = u.limbs.head.attached;
    return {
      along: strafe ? w : 0.38,
      up: headed ? 0.84 : 0.58,
      midY: headed ? 0.21 : 0,
      tx,
      tz,
    };
  }

  private applyCubeRoll(u: Unit) {
    const { along, up } = this.cubeDims(u);
    const spd = Math.hypot(u.vx, u.vz);
    setForward(u.yaw, _fwd);
    setRight(u.yaw, _right);
    const f = spd > 0.12 ? u.vx * _fwd.x + u.vz * _fwd.z : 0;
    const s = spd > 0.12 ? u.vx * _right.x + u.vz * _right.z : 0;
    const drive = cubeRollDrive(spd, f, s, { f: u.rollF || 1, s: u.rollS || 1, strafe: !!u.rollStrafe });
    u.rollF = drive.f;
    u.rollS = drive.s;
    u.rollStrafe = drive.strafe;
    const pose = cubeFace(u.rollAng || 0);
    u.hinge = pose.hinge;
    u.tumble = pose.tumble;
    const th = pose.tumble;
    const even = (pose.hinge & 1) === 0;
    const ground = even ? along : up;
    const vert = even ? up : along;
    if (drive.strafe) _aimAt.set(0, 0, 1);
    else _aimAt.set(1, 0, 0);
    const q = u.rollQ || quatId();
    _rollQ.set(q.x, q.y, q.z, q.w);
    u.rig.root.rotation.set(0, u.yaw, 0);
    u.rig.root.quaternion.multiply(_rollQ);
    const y = cubeHalfHeight(q, along, up);
    u.rig.root.position.y = u.y + y;
    if (spd > 0.12) {
      _fwd.set(u.vx / spd, 0, u.vz / spd);
      const step = (ground + vert) / 2;
      const xPrime = (-ground / 2) * Math.cos(th) + (vert / 2) * Math.sin(th);
      const traveled = step * (th / (Math.PI * 0.5));
      const slide = ground / 2 + xPrime - traveled;
      u.rig.root.position.x += _fwd.x * slide;
      u.rig.root.position.z += _fwd.z * slide;
    }
  }

  private hideWaist(u: Unit, hide: boolean) {
    const mark = (o: THREE.Object3D) => {
      if (o.userData.role === "waist" || o.userData.part === "waist" || o.userData.part === "waistBearing") {
        o.visible = !hide;
      }
    };
    u.rig.hips?.traverse(mark);
    u.rig.torso?.traverse(mark);
  }

  private hideHipBalls(u: Unit, _rolling: boolean) {
    for (const id of ["leftLeg", "rightLeg"] as const) {
      const socket = u.rig.sockets[id];
      if (!socket) continue;
      const on = u.limbs[id].attached;
      socket.visible = on;
      const stump = u.rig.stumps[id];
      if (stump) stump.visible = false;
    }
  }

  private tickHinge(u: Unit, dt: number) {
    const form = this.form(u);
    if (form !== "flop" && form !== "roll") return;
    const { along, up } = this.cubeDims(u);
    const even = ((u.hinge || 0) & 1) === 0;
    const step = ((even ? along : up) + (even ? up : along)) / 2;
    const spd = Math.hypot(u.vx, u.vz);
    setForward(u.yaw, _fwd);
    setRight(u.yaw, _right);
    const f = spd > 0.12 ? u.vx * _fwd.x + u.vz * _fwd.z : 0;
    const s = spd > 0.12 ? u.vx * _right.x + u.vz * _right.z : 0;
    const next = spinCube(
      u.rollQ || quatId(),
      spd,
      f,
      s,
      { f: u.rollF || 1, s: u.rollS || 1, strafe: !!u.rollStrafe },
      dt,
      step,
    );
    if (spd > 0.35) {
      u.rollQ = next.q;
      u.rollAng = (u.rollAng || 0) + next.rollAngDelta;
    } else {
      u.rollQ = settleCube(next.q, dt);
      u.rollAng = settleRollAng(u.rollAng || 0, dt);
    }
    u.rollF = next.drive.f;
    u.rollS = next.drive.s;
    u.rollStrafe = next.drive.strafe;
    const pose = cubeFace(u.rollAng);
    u.hinge = pose.hinge;
    u.tumble = pose.tumble;
  }

  private tickGravity(u: Unit, dt: number) {
    const slapLanding = u.slapTumble;
    const dump = tickDumpArc(u, dt);
    if (dump === "air") return;
    if (dump === "brick" || dump === "crawl") {
      if (!slapLanding) this.trauma = Math.min(1, this.trauma + 0.62);
      if (!this.reducedMotion) this.pairStop?.(u, null, 0.07);
      this.sndU(u).heavy();
      this.playerFeedback?.(u, "hurt");
      return;
    }
    const g = juggleFull ? 18 : JUGGLE_MODE === "lite" ? 26 : 34;
    u.vy -= g * dt;
    u.y += u.vy * dt;
    if (u.y <= 0) {
      if (u.lastY > 0.1 && u.vy < -1.2) {
        u.landT = Math.min(0.34, 0.12 + Math.min(0.22, -u.vy * 0.03));
        this.playerFeedback?.(u, u.limbs.torso.attached ? "land" : "head");
      }
      const rolling = this.form(u) === "roll" && u.alive && Math.hypot(u.vx, u.vz) > 0.35;
      if (rolling && u.vy <= 0) {
        u.y = 0.02;
        const seed = u.id * 2.17 + ((u.hinge || 0) % 4) * 1.9 + this.timer.getElapsed() * 2.4;
        u.vy = 3.4 + 2.2 * (0.5 + 0.5 * Math.sin(seed));
      } else if (juggleOn && u.vy < (juggleFull ? -3.2 : -5) && Math.hypot(u.vx, u.vz) > (juggleFull ? 4.5 : 7)) {
        u.y = 0.04;
        u.vy = Math.min(juggleFull ? 7.2 : 3.6, -u.vy * (juggleFull ? 0.52 : 0.28));
        u.vx *= juggleFull ? 0.88 : 0.82;
        u.vz *= juggleFull ? 0.88 : 0.82;
      } else {
        u.y = 0;
        u.vy = 0;
      }
    }
    if (juggleOn && u.alive && u.dodgeT <= 0 && u.slamT <= 0 && u.downT <= 0 && u.getupT <= 0 && u.flipDur <= 0) {
      const spinMul = juggleFull ? 1 : 0.48;
      u.flopX += u.spinX * dt * spinMul;
      u.flopZ += u.spinZ * dt * spinMul;
      const cap = juggleFull ? 1.35 : 0.62;
      u.flopX = THREE.MathUtils.clamp(u.flopX, -cap, cap);
      u.flopZ = THREE.MathUtils.clamp(u.flopZ, -cap * 0.9, cap * 0.9);
      const damp = u.y > 0.1 ? (juggleFull ? 0.55 : 0.28) : 0.06;
      u.spinX *= Math.pow(damp, dt);
      u.spinZ *= Math.pow(damp, dt);
      if (u.y < 0.06 && u.stun < 0.06) {
        u.flopX *= Math.pow(0.04, dt);
        u.flopZ *= Math.pow(0.04, dt);
        if (Math.abs(u.flopX) < 0.02) u.flopX = 0;
        if (Math.abs(u.flopZ) < 0.02) u.flopZ = 0;
      }
    } else if (u.alive) {
      u.spinX *= Math.pow(0.04, dt);
      u.spinZ *= Math.pow(0.04, dt);
      u.flopX *= Math.pow(0.04, dt);
      u.flopZ *= Math.pow(0.04, dt);
    }
    u.lastY = u.y;
  }

  private driveSteps(
    u: Unit,
    wantX: number,
    wantZ: number,
    moving: boolean,
    sprint: boolean,
    dt: number,
    attacking: boolean,
  ) {
    const ordinaryWalk = moving && !sprint && !u.skating && !attacking &&
      u.alive && this.form(u) === "stand" && u.limbs.head.attached &&
      u.left.kind === "idle" && u.right.kind === "idle" &&
      u.leftKick.kind === "idle" && u.rightKick.kind === "idle" &&
      u.y < 0.06 && u.stun <= 0 && u.dodgeT <= 0 && u.slamT <= 0 &&
      u.downT <= 0 && u.getupT <= 0 && u.knockT <= 0 &&
      !(u.shoveT > 0 || u.lungeT > 0 || u.ramT > 0 || u.flipDur > 0) &&
      !u.flatKnock && !u.flipGetup && !u.brace && !this.shieldPlanted(u);
    if (ordinaryWalk) {
      wantX *= MOVE.walkSpeedMul;
      wantZ *= MOVE.walkSpeedMul;
    }
    u.stepDur = 0;
    u.stepT = 0;
    if (attacking) {
      wantX *= 0.55;
      wantZ *= 0.55;
    }
    if (!moving) {
      wantX = 0;
      wantZ = 0;
    }
    const accel = moving && !attacking ? 11 : 9;
    const k = 1 - Math.exp(-accel * dt);
    u.vx += (wantX - u.vx) * k;
    u.vz += (wantZ - u.vz) * k;
  }

  private tryHop(u: Unit, moving: boolean, dt: number) {
    u.hopCool = Math.max(0, u.hopCool - dt);
    if (this.legs(u) !== 1) return;
    if (!moving || u.stun > 0.04 || u.y > 0.05) return;
    if (u.hopCool > 0) return;
    const n = nuance(u.id, this.timer.getElapsed());
    u.vy = (isHero(u.kind) ? 5.2 : 4.6) * n.hopH;
    u.y = 0.06;
    this.playerFeedback?.(u, "head");
    u.hopCool = 0.42 * n.hopHang + 0.18;
  }

  private detachedPlayer(u: Unit | null) {
    return !!u && u === this.player && this.screen === "playing" && u.alive &&
      !!u.limbs?.head?.attached && !u.limbs?.torso?.attached;
  }

  private pairStop(a: Unit, b: Unit | null, sec: number) {
    if (this.reducedMotion || sec <= 0) return;
    a.hitStop = Math.max(a.hitStop, sec);
    // The attacker's stop is still visible; do not re-freeze an escaping head.
    if (b && b !== a && !(this.detachedPlayer(b) && b.headEscapeT > 0)) {
      b.hitStop = Math.max(b.hitStop, sec);
    }
  }

  /** A winding player or Delta is not stun locked. */
  private windImmune(u: Unit) {
    const winding = u.left?.kind === "wind" || u.right?.kind === "wind";
    return winding && (isHero(u.kind) || u.kind === "delta");
  }

  /** The jabber lock lands on the body that got hit, not the one swinging. */
  private jabLock(u: Unit | null, sec: number) {
    if (!u || sec <= 0 || this.detachedPlayer(u) || this.windImmune(u)) return;
    u.stunLock = Math.max(u.stunLock || 0, sec);
    if (!this.reducedMotion) u.hitStop = Math.max(u.hitStop, sec);
    this.dropLockedAttacks(u);
  }

  /** A lock is not an attack. Punches and kicks drop. A hammer wind is left to windImmune. */
  private dropLockedAttacks(u: Unit) {
    const drop = (arm: ArmState) => {
      if (arm.kind === "wind" || arm.kind === "heavy" || arm.kind === "press") return;
      arm.kind = "idle";
      arm.piston = false;
      arm.hold = 0;
      arm.t = 0;
    };
    drop(u.left);
    drop(u.right);
    if (u.leftKick) u.leftKick.kind = "idle";
    if (u.rightKick) u.rightKick.kind = "idle";
  }

  private froze(u: Unit) {
    return u.hitStop > 0;
  }

  /** A jabber lock holds the ground. It does not hang a body that is already in the air. */
  private airborne(u: Unit) {
    return u.y > 0.06 || u.vy > 0.4;
  }

  private coastAir(u: Unit, dt: number) {
    this.tickGravity(u, dt);
    this.moveClipped(u, dt);
    this.syncRoot(u);
  }

  private holdsAirDive(u: Unit) {
    return u.alive && u.slamT > 0 && u.slamAirStop > 0;
  }

  private tickPairStops(dt: number) {
    if (this.player) {
      this.player.slamAirStop = Math.max(0, (this.player.slamAirStop ?? 0) - dt);
      this.player.hitStop = Math.max(0, this.player.hitStop - dt);
      this.player.stunLock = Math.max(0, this.player.stunLock - dt);
      this.tickHeadEscape(this.player, dt);
    }
    for (const e of this.enemies) {
      e.hitStop = Math.max(0, e.hitStop - dt);
      e.stunLock = Math.max(0, (e.stunLock || 0) - dt);
    }
  }

  private tickHeadEscape(p: Unit, dt: number) {
    if (!this.detachedPlayer(p)) {
      p.headEscapeT = 0;
      p.headControlReady = false;
      return;
    }
    p.headEscapeT = Math.max(0, (p.headEscapeT ?? 0) - dt);
    if (p.headControlReady) return;
    p.headControlReady = true;
    // A torso break can leave a body-only lock active on the newly loose head.
    // Shed those states once. Do not shorten hitstop from a later offensive ram.
    if (p.stun > 0 || p.hitStop > 0 || p.stunLock > 0 || p.knockT > 0 ||
        p.downT > 0 || p.getupT > 0 || p.flatKnock || p.flipGetup || p.shoveT > 0) {
      p.headEscapeT = Math.max(p.headEscapeT, 0.48);
    }
    p.stun = Math.min(p.stun, 0.09);
    p.hitStop = Math.min(p.hitStop, 0.06);
    p.knockT = Math.min(p.knockT, 0.09);
    p.stunLock = p.downT = p.getupT = p.shoveT = p.lungeT = p.flipDur = 0;
    p.flatKnock = p.flipGetup = false;
    p.rag = null;
  }

  private controlPlayer(dt: number, ix: number, iy: number) {
    const p = this.player;
    if (!p.alive) return;
    p.stun = Math.max(0, p.stun - dt);
    p.iframes = Math.max(0, p.iframes - dt);
    p.dodgeT = Math.max(0, p.dodgeT - dt);
    this.noRollT = Math.max(0, this.noRollT - dt);
    this.tickKnockdown(p, dt);
    this.tickEject(p, dt);

    setForward(this.camYaw, _fwd);
    setRight(this.camYaw, _right);
    const mx = _fwd.x * iy - _right.x * ix;
    const mz = _fwd.z * iy - _right.z * ix;
    const moving = Math.hypot(mx, mz) > 0.08;

    this.tryBeginRoll(ix, iy, dt);

    if (p.flipGetup && (p.flipDur ?? 0) > 0) {
      p.skating = false;
      this.tickGravity(p, dt);
      this.moveClipped(p, dt);
      this.syncRoot(p);
      return;
    }

    if (p.flatKnock || p.downT > 0 || p.getupT > 0) {
      p.skating = false;
      if (p.downT > 0 || p.getupT > 0) {
        p.vx *= Math.pow(0.06, dt);
        p.vz *= Math.pow(0.06, dt);
      }
      this.tickGravity(p, dt);
      this.moveClipped(p, dt);
      p.yaw = this.liveYaw();
      this.syncRoot(p);
      return;
    }

    if (p.ramT > 0) {
      this.tickRam(p, dt);
      return;
    }

    if (p.slamT > 0) {
      p.skating = false;
      p.rag = null;
      p.slamT = Math.max(0, p.slamT - dt);
      p.vx = p.slamDx * MOVE.slamSpd;
      p.vz = p.slamDz * MOVE.slamSpd;
      p.vy -= 22 * dt;
      p.y += p.vy * dt;
      if (p.y < 0.08 && p.vy < 0) {
        p.y = 0;
        p.vy = 0;
      }
      const dx = p.vx * dt;
      const dz = p.vz * dt;
      this.checkSlamHits(p, dx, dz);
      p.x += dx;
      p.z += dz;
      p.yaw = this.liveYaw();
      this.syncRoot(p);
      if (p.alive && (p.slamT <= 0 || p.y <= 0.02)) {
        p.slamT = 0;
        this.applyDiveRecoil(p);
        if (p.alive && p.limbs.torso.attached) this.beginRollFrom(p, p.slamDx, p.slamDz);
        if (!this.testInvincible && p === this.player && this.screen === "playing") input.feedback?.(p.limbs.torso.attached ? "hurt" : "break");
      }
      return;
    }

    this.stopOneArmCrawlAttack(p);
    // The short side-roll hit still plays, but its follow-through no longer
    // consumes the rest of the footing/lunge timer.
    if (this.proneDumpFollowThrough(p, p.left) || this.proneDumpFollowThrough(p, p.right)) p.lungeT = 0;
    if (this.tickLunge(p, dt)) {
      p.yaw = this.liveYaw();
      this.syncRoot(p);
      return;
    }

    if (p.shoveT > 0) {
      this.advanceShove(p, dt);
      if (this.oneArmCrawl(p)) p.vx = p.vz = 0;
      this.moveClipped(p, dt);
      this.tickGravity(p, dt);
      p.yaw = this.liveYaw();
      this.syncRoot(p);
      return;
    }

    const sprint =
      input.sprintDown &&
      moving &&
      this.legs(p) === 2 &&
      p.dodgeT <= 0 &&
      p.stun <= 0 &&
      p.y < 0.08 &&
      p.slamT <= 0 &&
      !this.shieldPlanted(p);
    p.skating = sprint;
    const sprintMul = sprint ? 1.85 : 1;
    const sp = this.moveSpeed(p) * sprintMul;
    let wantX = mx * sp;
    let wantZ = mz * sp;
    const winding = p.left.kind === "wind" || p.right.kind === "wind";
    const beaming = p.left.kind === "beam" || p.right.kind === "beam";
    if (winding || beaming) {
      wantX *= MOVE.chargeWalk;
      wantZ *= MOVE.chargeWalk;
    }
    if (this.shieldPlanted(p) && !armsBusy(p.left.kind, p.right.kind)) {
      wantX *= 0.48;
      wantZ *= 0.48;
    }

    const attacking = armsBusy(p.left.kind, p.right.kind);
    const controllingStrike = (arm: ArmState) =>
      arm.kind === "punch" || (arm.kind === "heavy" && !this.proneDumpFollowThrough(p, arm));
    const strikeArm = controllingStrike(p.left) ? p.left : controllingStrike(p.right) ? p.right : null;
    const strikeT = strikeArm
      ? strikeArm.t /
        Math.max(0.05, strikeArm.kind === "punch" ? this.punchDur(p, strikeArm) : this.attackDur("heavy", p))
      : 0;
    const aim = attackAim(this.camYaw, p.vx, p.vz);
    setForward(aim, _fwd);
    if (strikeArm?.kind === "punch") {
      this.shoulderWorld(p, strikeArm, _limb);
      this.punchAim(p, _fwd, _limb);
      const xz = Math.hypot(_fwd.x, _fwd.z);
      if (xz > 1e-6) {
        _fwd.x /= xz;
        _fwd.z /= xz;
        _fwd.y = 0;
      }
    }
    const lunge = strikeArm && !(strikeArm.kind === "punch" && !this.armIsSword(p, strikeArm))
      ? strikeLunge(strikeT, _fwd.x, _fwd.z, strikeArm.kind === "heavy", strikeArm.hook)
      : { vx: 0, vz: 0, lunging: false };
    const committed = !!(strikeArm && (committedStrike(strikeT) || strikeT > 1));
    setForward(this.camYaw, _fwd);
    setRight(this.camYaw, _right);

    if (p.knockT > 0) {
      p.stepDur = 0;
      p.stepT = 0;
      const k = tickKnock(p.knockT, dt);
      p.knockT = k.knockT;
      if (k.done) {
        p.vx = 0;
        p.vz = 0;
      }
    } else if (p.dodgeT > 0) {
      p.stepDur = 0;
      p.stepT = 0;
      this.updatePlayerRollVelocity(p, dt);
      if (p.dodgeT / MOVE.rollDur < 0.78 && p.dodgeT / MOVE.rollDur > 0.34) p.iframes = Math.max(p.iframes, 0.05);
    } else {
      this.driveSteps(p, wantX, wantZ, moving && p.stun <= 0, sprint, dt, committed);
      if (lunge.lunging) {
        p.vx = lunge.vx;
        p.vz = lunge.vz;
      } else if (p.lungeT > 0) {
        p.lungeT = Math.max(0, p.lungeT - dt);
        const fade = p.lungeT > 0.07 ? 1 : p.lungeT / 0.07;
        p.vx = p.lungeDx * p.lungeSpd * fade;
        p.vz = p.lungeDz * p.lungeSpd * fade;
      }
    }

    this.tryHop(p, moving && p.stun <= 0 && p.dodgeT <= 0 && !committed, dt);
    this.tickGravity(p, dt);

    if(this.bossMode && (this.bossEncounter.carried||this.bossChunks?.carrying)){p.vx*=.72;p.vz*=.72;}
    this.tryPlayerAttack();
    this.stopOneArmCrawlAttack(p);
    // Also runs on the frame that the hold turns into a spin.
    this.stopProneHammerMovement(p);

    const strideX = p.x, strideZ = p.z;
    this.moveClipped(p, dt);
    if (moving && p.y < 0.06 && p.dodgeT <= 0 && p.stun <= 0 &&
        !committed && !p.skating && this.legs(p) === 2) {
      const stride = sprint ? 1.4 : 0.95;
      this.hapticStride = (this.hapticStride || 0) + Math.hypot(p.x - strideX, p.z - strideZ);
      if (this.hapticStride >= stride) {
        this.hapticStride %= stride;
        this.playerFeedback?.(p, sprint ? "sprint" : "step");
      }
    } else this.hapticStride = 0;
    if (p.dodgeT > 0) this.checkRollHits(p);
    p.yaw = this.liveYaw();
    this.syncRoot(p);
  }

  private updatePlayerRollVelocity(p: Unit, dt: number) {
    const scale = MOVE.playerRollDistanceScale;
    if (p.dodgeT > SNAP_SEC) {
      const spd = MOVE.rollDist / (MOVE.rollDur * 0.72) * scale;
      p.vx = p.rollDx * spd;
      p.vz = p.rollDz * spd;
    } else {
      // Preserve the original brake profile at the longer roll distance.
      const v = approach2(p.vx / scale, p.vz / scale, 0, 0, dt);
      p.vx = v.vx * scale;
      p.vz = v.vz * scale;
    }
  }

  private tryBeginRoll(ix: number, iy: number, dt: number) {
    const p = this.player;
    this.rollBuf = Math.max(0, this.rollBuf - dt);
    if (!p?.alive || this.screen !== "playing") return;
    if (this.rollBuf <= 0) return;
    if (this.noRollT > 0) return;
    if (this.legs(p) !== 2) return;
    if (p.y > 0.14) return;
    if (p.dodgeT > 0.18 || p.slamT > 0 || p.downT > 0 || p.getupT > 0) return;
    if (p.stun > 0.1) return;

    setForward(this.camYaw, _fwd);
    setRight(this.camYaw, _right);
    const mx = _fwd.x * iy - _right.x * ix;
    const mz = _fwd.z * iy - _right.z * ix;
    const moving = Math.hypot(mx, mz) > 0.08;
    const sprinting = input.sprintDown && moving;
    const forward = iy > 0.28;
    if (sprinting && forward) {
      this.startSlam(p);
      return;
    }
    const dx = moving ? mx : _fwd.x;
    const dz = moving ? mz : _fwd.z;
    const len = Math.hypot(dx, dz) || 1;
    this.beginRollFrom(p, dx / len, dz / len);
    // Ground-contact wear is not a combat hit: no heat, stun, or accidental
    // sever. Dive recovery and AI rolls call beginRollFrom directly.
    if (!this.testInvincible) {
      for (const id of LIMB_ORDER) {
        const part = p.limbs[id];
        if (id !== "head" && part.attached && part.hp > 1)
          part.hp = Math.max(1, part.hp - MOVE.rollPartWear);
      }
    }
  }

  private beginRollFrom(p: Unit, dx: number, dz: number) {
    this.rollPresentation.begin(p, dx, dz, MOVE.rollDur);
    if (p === this.player) noteVerb("roll");
    const len = Math.hypot(dx, dz) || 1;
    p.rollDx = dx / len;
    p.rollDz = dz / len;
    const scale = p === this.player && this.screen === "playing" ? MOVE.playerRollDistanceScale : 1;
    const spd = MOVE.rollDist / (MOVE.rollDur * 0.58) * scale;
    p.vx = p.rollDx * spd;
    p.vz = p.rollDz * spd;
    p.vy = 0;
    p.y = 0;
    p.dodgeT = MOVE.rollDur;
    p.slamT = 0;
    p.rag = null;
    p.iframes = 0;
    p.stun = 0;
    this.rollBuf = 0;
    if (p === this.player) this.rollHitIds.clear();
    this.cancelWind(p.left);
    this.cancelWind(p.right);
    this.resetLaser();
    this.sndU(p).dodge();
    this.playerFeedback?.(p, "roll");
  }

  private tickEject(p: Unit, dt: number) {
    const can =
      p.alive &&
      p.limbs.torso.attached &&
      p.limbs.head.attached &&
      p.stun <= 0.04 &&
      p.downT <= 0 &&
      p.getupT <= 0 &&
      p.ramT <= 0 &&
      p.slamT <= 0 &&
      p.dodgeT <= 0;
    if (!can || !input.laserDown) {
      if (this.ejectHold > 0) this.repaintBodyHeat(p);
      this.ejectHold = 0;
      return;
    }
    this.ejectUnit = p;
    this.ejectHold += dt;
    const k = Math.min(1, this.ejectHold / EJECT.holdSec);
    this.paintEjectBody(p, k);
    if (this.ejectHold >= EJECT.holdSec) {
      this.ejectHold = 0;
      this.popEject(p);
    }
  }

  private paintEjectBody(p: Unit, heat: number) {
    for (const id of ["torso", "leftArm", "rightArm", "leftLeg", "rightLeg"] as const) {
      if (!p.limbs[id].attached) continue;
      this.paintHeat(p.rig.groups[id], Math.max(Math.pow(heat, .65), p.limbs[id].heat), true, 3);
    }
  }

  private repaintBodyHeat(p: Unit) {
    for (const id of ["torso", "leftArm", "rightArm", "leftLeg", "rightLeg"] as const) {
      if (!p.limbs[id].attached) continue;
      const extra = id === "leftArm" ? p.left.heat : id === "rightArm" ? p.right.heat : 0;
      this.paintHeat(p.rig.groups[id], Math.max(p.limbs[id].heat, extra));
    }
  }

  private popEject(p: Unit) {
    if (!p.limbs.torso.attached || !p.limbs.head.attached) return;
    noteVerb("eject");
    this.playerFeedback?.(p, "eject");
    this.cancelWind(p.left);
    this.cancelWind(p.right);
    this.resetLaser();
    p.left = idleArm(false);
    p.right = idleArm(false);
    const parts: THREE.Object3D[] = [];
    const hx = p.x;
    const hz = p.z;
    for (const id of ["leftArm", "rightArm", "leftLeg", "rightLeg"] as const) {
      if (!p.limbs[id].attached) continue;
      p.limbs[id].attached = false;
      p.limbs[id].hp = 0;
      const group = detachLimb(p.rig, id, this.scene);
      if (group) parts.push(group);
      this.noteSnap(p);
    }
    p.limbs.torso.attached = false;
    p.limbs.torso.hp = 0;
    p.hasLaser = false;
    const torso = detachLimb(p.rig, "torso", this.scene);
    if (torso) parts.push(torso);
    this.noteSnap(p);
    this.hideHipBalls(p, true);
    this.hideWaist(p, true);
    this.husks.push({ parts, fuse: EJECT.fuseSec, heat: 1, x: hx, z: hz });
    for (const part of parts) this.paintHeat(part, 1, true, 3);
    _limb.set(hx, 1.1, hz);
    this.addFloater("EJECT", _limb, "sever");
    this.banner = "ROLLING";
    this.bannerT = 1.7;
    this.trauma = Math.min(1, this.trauma + 0.35);
    this.startRam(p);
    this.pushHud(true);
  }

  private tickHusks(dt: number) {
    for (let i = this.husks.length - 1; i >= 0; i--) {
      const h = this.husks[i];
      h.fuse -= dt;
      h.heat = Math.min(1, h.heat + dt * 0.25);
      for (const part of h.parts) {
        this.paintHeat(part, h.heat, true, 3);
        if (Math.random() < dt * 6) {
          _limb.copy(part.position);
          this.puffSteam(_limb, 1);
        }
      }
      if (h.fuse <= 0) {
        this.explodeHusk(h);
        this.husks.splice(i, 1);
      }
    }
  }

  private explodeHusk(h: EjectHusk) {
    _limb.set(h.x, 0.9, h.z);
    _fwd.set(0, 1, 0);
    this.burst(_limb, _fwd, 0xffaa66, 28);
    this.spawnEjectBoom(h.x, h.z);
    this.addFloater("OVERHEAT", _limb, "kill");
    this.trauma = Math.min(1, this.trauma + 0.7);
    this.snd(h.x, 0.9, h.z).ejectBoom();
    for (const part of h.parts) {
      this.debris.push({
        obj: part,
        vx: (Math.random() - 0.5) * 10,
        vy: 8 + Math.random() * 5,
        vz: (Math.random() - 0.5) * 10,
        avx: (Math.random() - 0.5) * 16,
        avy: (Math.random() - 0.5) * 18,
        avz: (Math.random() - 0.5) * 16,
        life: 2,
        loot: null,
        heat: 1,
        spent: true,
      });
    }
    this.splashEject(h.x, h.z);
    this.pushHud(true);
  }

  private spawnEjectBoom(x: number, z: number) {
    this.ejectEffects.spawn(x, z);
    if (this.impactFlashes) {
      if (this.impactFlashes.length > 10) this.impactFlashes.shift();
      this.impactFlashes.push({
        x,
        y: 0.9,
        z,
        r: 1,
        g: 0.88,
        b: 0.42,
        intensity: 85,
        range: 20,
        life: EJECT.boomSec,
        max: EJECT.boomSec,
      });
    }
  }

  private tickEjectBooms(dt: number) { this.ejectEffects.tick(dt); }

  private clearBooms() { this.ejectEffects?.clear(); }

  private splashEject(x: number, z: number) {
    const p = this.player;
    const hit = (t: Unit) => {
      if (!t.alive) return;
      const dist = Math.hypot(t.x - x, t.z - z);
      if (dist > EJECT.splashR + t.rig.radius) return;
      const nx = dist > 0.001 ? (t.x - x) / dist : 0;
      const nz = dist > 0.001 ? (t.z - z) / dist : 0;
      const limb =
        t.limbs.torso.attached && !isHero(t.kind)
          ? "torso"
          : t.limbs.leftArm.attached
            ? "leftArm"
            : t.limbs.rightArm.attached
              ? "rightArm"
              : t.limbs.torso.attached
                ? "torso"
                : t.limbs.head.attached
                  ? "head"
                  : null;
      if (!limb) return;
      const fromPlayer = t !== p;
      this.damageLimb(t, limb, EJECT.splashDmg, p, fromPlayer, false, 0);
      t.vx += nx * 9;
      t.vz += nz * 9;
      t.vy = Math.max(t.vy, 3.2);
      if (dist < 1.35 && t !== p) this.knockdown(t, nx, nz, false);
    };
    hit(p);
    for (const e of this.enemies) hit(e);
  }

  private driveHeadRam(p: Unit) {
    const down = input.attackDown || input.heavyDown;
    if (!down) {
      this.ramArmed = true;
      return;
    }
    if (!this.ramArmed || p.ramT > 0 || p.stun > 0.04) return;
    this.ramArmed = false;
    this.startRam(p);
  }

  private checkRollHits(p: Unit) {
    for (const e of this.enemies) {
      if (!e.alive || this.rollHitIds.has(e.id)) continue;
      const dist = Math.hypot(e.x - p.x, e.z - p.z);
      if (dist > this.collideRadius(p) + e.rig.radius + 0.45) continue;
      setRight(e.yaw, _right);
      const side = (p.x - e.x) * _right.x + (p.z - e.z) * _right.z;
      const limb = pickRollLimb(
        { leftLeg: e.limbs.leftLeg.attached, rightLeg: e.limbs.rightLeg.attached, torso: e.limbs.torso.attached },
        side,
      );
      if (!limb) continue;
      this.rollHitIds.add(e.id);
      this.damageLimb(e, limb, MOVE.rollDmg, p, true, false, 0);
      const nx = e.x - p.x;
      const nz = e.z - p.z;
      const n = Math.hypot(nx, nz) || 1;
      e.vx += (nx / n) * 3.2;
      e.vz += (nz / n) * 3.2;
      this.sndU(e).hit();
      _limb.set(e.x, 0.4, e.z);
      this.addFloater("ROLL", _limb, "sever");
    }
  }

  private startRam(p: Unit) {
    const spd = Math.hypot(p.vx, p.vz);
    let dx: number;
    let dz: number;
    if (spd > 0.45) {
      dx = p.vx / spd;
      dz = p.vz / spd;
    } else {
      setForward(this.camYaw, _fwd);
      dx = _fwd.x;
      dz = _fwd.z;
    }
    const aim = this.ramAim(p, dx, dz);
    p.ramDx = aim.x;
    p.ramDz = aim.z;
    p.ramT = MOVE.ramDur;
    p.ramHit = false;
    p.vx = p.ramDx * MOVE.ramSpd;
    p.vz = p.ramDz * MOVE.ramSpd;
    p.vy = MOVE.ramVy;
    p.y = Math.max(p.y, 0.34);
    p.slamT = 0;
    p.dodgeT = 0;
    p.iframes = 0.12;
    p.stun = 0;
    p.skating = false;
    this.ramHitIds.clear();
    this.cancelWind(p.left);
    this.cancelWind(p.right);
    this.playerFeedback?.(p, "head");
    if (p === this.player && !p.limbs.torso.attached) this.sndU(p).headJump();
    else this.sndU(p).swing();
  }

  private tickRam(p: Unit, dt: number) {
    const sweepHijack = p === this.player && this.screen === "playing" &&
      !p.ramHit && p.limbs.head.attached && !p.limbs.torso.attached;
    if (sweepHijack) this.beginHijackSweep(p);
    p.ramT = Math.max(0, p.ramT - dt);
    p.skating = false;
    p.vy -= 22 * dt;
    p.y += p.vy * dt;
    if (p.y < 0) {
      p.y = 0;
      p.vy = p.vy < -1 ? -p.vy * 0.35 : 0;
    }
    if (!p.ramHit) this.steerRam(p, dt);
    this.checkRamHits(p, sweepHijack);
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.yaw = this.liveYaw();
    this.syncRoot(p);
    if (p.ramT <= 0 && p.alive) p.vy = Math.min(p.vy, 0);
  }

  private ramPoint(u: Unit, out: THREE.Vector3) {
    const id: LimbId = u.limbs.head.attached ? "head" : u.limbs.torso.attached ? "torso" : "head";
    limbWorldPos(u.rig, id, out);
    return out;
  }

  private ramSocket(e: Unit, out: THREE.Vector3) {
    // The chest joint is not the opening. Follow the same authored local
    // mount as attachTorso, including torso hunch, tilt and root scale.
    const mount = e.rig.head.userData.home;
    return e.rig.torso.localToWorld(out.set(mount?.x ?? 0, mount?.y ?? .46, mount?.z ?? 0));
  }

  private beginHijackSweep(p: Unit) {
    const sockets: { unit: Unit; from: THREE.Vector3 }[] = [];
    for (const e of this.enemies) {
      if (!e.alive || e.limbs.head.attached || !e.limbs.torso.attached || this.ramHitIds.has(e.id)) continue;
      sockets.push({ unit: e, from: this.ramSocket(e,new THREE.Vector3()) });
    }
    this.hijackSweep = sockets.length ? { from: this.ramPoint(p,new THREE.Vector3()), sockets } : null;
  }

  private resolveHijackSweep() {
    const sweep=this.hijackSweep;
    this.hijackSweep=null;
    const p=this.player;
    if (!sweep || !p.alive || p.ramHit || !p.limbs.head.attached || p.limbs.torso.attached) return;
    const headEnd=this.ramPoint(p,new THREE.Vector3());
    let target:Unit|null=null, first=Infinity;
    const start=new THREE.Vector3(),travel=new THREE.Vector3(),end=new THREE.Vector3();
    for (const {unit:e,from} of sweep.sockets) {
      if (!e.alive || e.limbs.head.attached || !e.limbs.torso.attached || this.ramHitIds.has(e.id)) continue;
      start.copy(sweep.from).sub(from);
      travel.copy(headEnd).sub(this.ramSocket(e,end)).sub(start);
      const radius=.18*p.rig.root.scale.x+.18*e.rig.root.scale.x+.22;
      const c=start.lengthSq()-radius*radius;
      let time=0;
      if (c>0) {
        const a=travel.lengthSq(),b=start.dot(travel),d=b*b-a*c;
        if (a<1e-10 || b>=0 || d<0) continue;
        time=(-b-Math.sqrt(d))/a;
        if (time<0 || time>1) continue;
      }
      if (time<first || (time===first && target && e.id<target.id)) { target=e;first=time; }
    }
    if (target) {
      this.ramHitIds.add(target.id);
      this.possessBody(p,target);
      this.syncRoot(p);
    }
  }

  private ramContact(p: Unit, e: Unit) {
    this.ramPoint(p, _wp);
    this.ramPoint(e, _limb);
    const hijack = !e.limbs.head.attached && e.limbs.torso.attached;
    const r = 0.18 * p.rig.root.scale.x + 0.18 * e.rig.root.scale.x + (hijack ? 0.22 : 0.06);
    return _wp.distanceTo(_limb) <= r;
  }

  private ramAim(p: Unit, dx: number, dz: number) {
    setForward(this.camYaw ?? 0, _fwd);
    const viewX = _fwd.x;
    const viewZ = _fwd.z;
    const detached = p === this.player && p.limbs.head.attached && !p.limbs.torso.attached;
    type Candidate = { unit: Unit; x: number; z: number; dirX: number; dirZ: number; depth: number; score: number; hijack: boolean };
    let best: Candidate | undefined;
    const open: Candidate[] = [];
    // Aim selection doesn't grant contact. The ram still has to physically hit the
    // animated neck sweep before hitting a standing enemy and rebounding.
    for (const e of this.enemies ?? []) {
      if (!e.alive) continue;
      const hijack = !e.limbs.head.attached && e.limbs.torso.attached;
      if (detached && !hijack && !e.limbs.head.attached) continue;
      if (hijack && !p.limbs.torso.attached) this.ramSocket(e, _limb);
      else this.ramPoint(e, _limb);
      const vx = _limb.x - p.x;
      const vz = _limb.z - p.z;
      const d = Math.hypot(vx, vz) || 0.0001;
      const along = vx * viewX + vz * viewZ;
      if (along < 0.12 || along / d < (hijack ? 0.22 : 0.42)) continue;
      if (detached && hijack) {
        if (this.ramHitIds?.has(e.id)) continue;
        const reach = .18*p.rig.root.scale.x + .18*e.rig.root.scale.x + .22;
        const time = p.ramT > 0 ? p.ramT : MOVE.ramDur;
        if (d > MOVE.ramSpd * time + reach) continue;
        this.ramPoint(p, _wp);
        if (!(p.ramT > 0)) _wp.y += Math.max(0, .34 - p.y);
        const vy = p.ramT > 0 ? p.vy : MOVE.ramVy;
        const crest = Math.min(time, Math.max(0, vy / 22));
        if (_limb.y > _wp.y + vy*crest - 11*crest*crest + reach ||
            _limb.y < Math.min(_wp.y, Math.max(0, _wp.y + vy*time - 11*time*time)) - reach) continue;
        _aimDir.copy(_limb).sub(_wp);
        const distance = _aimDir.length();
        if (distance > 1e-6) {
          _aimDir.multiplyScalar(1 / distance);
          if (this.arena?.obstacles.some(o => cylinderEntry(_wp, _aimDir, { ...o, r:o.r + .18*p.rig.root.scale.x }, 0, distance) !== null)) continue;
        }
      }
      const px = vx - viewX * along;
      const pz = vz - viewZ * along;
      const score = (Math.hypot(px, pz) + along * 0.05) * (hijack && !detached ? 0.55 : 1);
      const candidate = {unit:e,x:_limb.x,z:_limb.z,dirX:vx/d,dirZ:vz/d,depth:along,score,hijack};
      if (detached && hijack) open.push(candidate);
      if (!best || score < best.score || (detached && score === best.score && e.id < best.unit.id)) best = candidate;
    }

    if (detached && best && !best.hijack) {
      let preferred: Candidate | undefined;
      for (const candidate of open) {
        const cluster = Math.max(.85, Math.min(1.2, best.unit.rig.radius + candidate.unit.rig.radius + .22));
        if (Math.hypot(candidate.x-best.x,candidate.z-best.z) > cluster ||
            Math.abs(candidate.depth-best.depth) > .72 ||
            candidate.dirX*best.dirX+candidate.dirZ*best.dirZ < .90) continue;
        if (!preferred || candidate.score < preferred.score ||
            (candidate.score === preferred.score && candidate.unit.id < preferred.unit.id)) preferred = candidate;
      }
      if (preferred) best = preferred;
    }
    return best ? {x:best.dirX,z:best.dirZ} : {x:dx,z:dz};
  }

  private steerRam(p: Unit, dt: number) {
    const aim = this.ramAim(p, p.ramDx, p.ramDz);
    const a = 1 - Math.exp(-5.2 * dt);
    let x = p.ramDx + (aim.x - p.ramDx) * a;
    let z = p.ramDz + (aim.z - p.ramDz) * a;
    const n = Math.hypot(x, z) || 1;
    p.ramDx = x / n;
    p.ramDz = z / n;
    p.vx = p.ramDx * MOVE.ramSpd;
    p.vz = p.ramDz * MOVE.ramSpd;
  }

  private pickRamLimb(t: Unit): LimbId | null {
    if (t.limbs.head.attached) return "head";
    if (t.limbs.torso.attached) return "torso";
    for (const id of ["leftArm", "rightArm", "leftLeg", "rightLeg"] as const) {
      if (t.limbs[id].attached) return id;
    }
    return null;
  }

  private checkRamHits(p: Unit, deferHijack = false) {
    for (const e of this.enemies) {
      if (!e.alive || this.ramHitIds.has(e.id)) continue;
      if (deferHijack && !e.limbs.head.attached && e.limbs.torso.attached) continue;
      if (!this.ramContact(p, e)) continue;
      if (!e.limbs.head.attached && e.limbs.torso.attached) {
        this.ramHitIds.add(e.id);
        this.possessBody(p, e);
        continue;
      }
      this.ramPoint(e, _limb);
      const headY = _limb.y;
      const limb = this.pickRamLimb(e);
      if (!limb) continue;
      this.ramHitIds.add(e.id);
      p.ramHit = true;
      const nx = _wp.x - _limb.x;
      const nz = _wp.z - _limb.z;
      const nlen = Math.hypot(nx, nz) || 1;
      p.vx = (nx / nlen) * 7.4 + p.ramDx * -2;
      p.vz = (nz / nlen) * 7.4 + p.ramDz * -2;
      p.vy = Math.max(3.2, -p.vy * 0.45);
      // Connect with the same positional hammer-and-jabber layers as a
      // hammer dump, but retain the ram's own damage, rebound and limb rules.
      const hitCue = this.meleeHitCue?.("hammer", true, { x: e.x, y: headY, z: e.z });
      this.damageLimb(e, limb, MOVE.ramDmg, p, true, false, 0, false, undefined, hitCue);
      this.combo += 1;
      this.comboT = 1.35;
      this.trauma = Math.min(1, this.trauma + 0.28);
      this.pairStop?.(p, e, HITSTOP.heavy);
      _limb.set(e.x, headY, e.z);
      this.addFloater(limb === "head" ? "HEADBUTT" : "RAM", _limb, "sever");
    }
  }

  private carryMax(u: Unit, id: LimbId, verb?: string) {
    if (verb === "shield") return SHIELD.hp;
    const base = KIND_STATS.zeta.hp[id];
    if (verb === "hammer" && u === this.player) return base * HAMMER.playerHpMul;
    return base;
  }

  private bindStolenLimb(p: Unit, id: LimbId, group: THREE.Group, from: Unit) {
    const socket = p.rig.sockets[id];
    if (!socket) return;
    attachLimb(socket, group);
    p.rig.groups[id] = group;
    const stump = p.rig.stumps[id];
    if (stump) stump.visible = false;
    const src = from.limbs[id].source ?? from.kind;
    const verb = id === "leftArm" || id === "rightArm" ? armVerb(src, from.limbs[id].arm) : undefined;
    const max = this.carryMax(p, id, verb);
    const held = verb === "hammer" && p === this.player ? HAMMER.playerHpMul : 1;
    p.limbs[id] = {
      hp: Math.min(max, Math.max(1, from.limbs[id].hp * held)),
      max,
      attached: true,
      heat: 0,
      source: src,
      arm: verb,
    };
    group.userData.source = src;
    if (id === "leftArm" || id === "rightArm") {
      const fore = findRole<THREE.Group>(group, "fore");
      const laser = verb === "laser";
      const hammer = verb === "hammer";
      dressArmVerb(fore, p.rig.palette, id === "leftArm" ? -1 : 1, verb);
      invalidateHeatPaint(group);
      if (id === "leftArm") {
        p.rig.leftArm = group;
        if (fore) p.rig.leftFore = fore;
        p.left = idleArm(hammer, laser);
      } else {
        p.rig.rightArm = group;
        if (fore) p.rig.rightFore = fore;
        p.right = idleArm(hammer, laser);
      }
      p.hasLaser = this.unitHasLaser(p);
    }
    if (id === "leftLeg" || id === "rightLeg") {
      const shin = findRole<THREE.Group>(group, "shin");
      if (id === "leftLeg") {
        p.rig.leftLeg = group;
        if (shin) p.rig.leftShin = shin;
      } else {
        p.rig.rightLeg = group;
        if (shin) p.rig.rightShin = shin;
      }
    }
  }

  private possessBody(p: Unit, e: Unit) {
    p.poseReady = false;
    e.poseReady = false;
    const stolen: { id: LimbId; group: THREE.Group }[] = [];
    for (const id of ["leftArm", "rightArm", "leftLeg", "rightLeg"] as const) {
      if (!e.limbs[id].attached) continue;
      const group = detachLimb(e.rig, id, this.scene);
      e.limbs[id].attached = false;
      if (group) stolen.push({ id, group });
    }
    const torso = detachLimb(e.rig, "torso", this.scene);
    if (!torso) {
      for (const piece of stolen) disposeRenderTree(piece.group);
      return;
    }
    const src = e.limbs.torso.source ?? e.kind;
    e.limbs.torso.attached = false;
    attachTorso(p.rig, torso, KIND_STATS[src].hunch);
    p.limbs.torso = {
      hp: Math.max(1, e.limbs.torso.hp),
      max: KIND_STATS.zeta.hp.torso,
      attached: true,
      heat: 0,
      source: src,
    };
    torso.userData.source = src;
    p.hasLaser = this.unitHasLaser(p);
    this.restoreHead(p);
    for (const piece of stolen) this.bindStolenLimb(p, piece.id, piece.group, e);
    this.hideHipBalls(p, false);
    this.hideWaist(p, false);
    p.ramT = 0;
    p.ramHit = true;
    p.y = 0;
    p.vy = 0;
    p.vx = 0;
    p.vz = 0;
    p.x = e.x;
    p.z = e.z;
    p.yaw = e.yaw;
    this.camWhipFrom = this.camYaw;
    this.camWhipTo = e.yaw;
    this.camWhipT = 0.28;
    e.alive = false;
    e.vx = 0;
    e.vz = 0;
    e.vy = 0;
    e.corpseT = 0.08;
    e.rig.root.visible = false;
    this.payKill(e, true);
    this.combo += 1;
    this.comboT = 1.35;
    this.trauma = Math.min(1, this.trauma + 0.4);
    this.pairStop?.(p, e, 0.05);
    this.banner = "HIJACK";
    this.bannerT = 1.6;
    _limb.set(p.x, 1.2, p.z);
    this.addFloater("HIJACK", _limb, "kill");
    this.sndU(p).hijack();
    this.playerFeedback?.(p, "hijack");
    this.pushHud(true);
  }

  private startSlam(p: Unit) {
    this.playerFeedback?.(p, "dive");
    setForward(this.camYaw, _fwd);
    p.slamDx = _fwd.x;
    p.slamDz = _fwd.z;
    p.slamT = MOVE.slamDur;
    p.slamHit = false;
    p.slamAirStop = 0;
    p.vx = p.slamDx * MOVE.slamSpd;
    p.vz = p.slamDz * MOVE.slamSpd;
    p.vy = 7.4;
    p.y = 0.22;
    p.rag = null;
    this.diveHitIds.clear();
    p.dodgeT = 0;
    p.iframes = 0.18;
    p.stun = 0;
    p.skating = false;
    this.rollBuf = 0;
    this.cancelWind(p.left);
    this.cancelWind(p.right);
    this.resetLaser();
    this.sndU(p).heavy();
  }

  private enterRag(u: Unit, vx: number, vy: number, vz: number, yaw: number) {
    u.rag = beginRag({
      x: u.x,
      y: Math.max(0.2, u.y),
      z: u.z,
      vx,
      vy,
      vz,
      yaw,
    });
  }

  private tickRagUnit(u: Unit, dt: number) {
    if (!u.rag) return;
    stepRag(u.rag, dt);
    const h = ragHips(u.rag);
    u.x = h.x;
    u.z = h.z;
    u.y = Math.max(0, h.y - 0.2);
    const vel = ragVel(u.rag);
    u.vx = vel.x;
    u.vz = vel.z;
    u.vy = vel.y;
    this.applyRagdoll(u);
  }

  private applyDiveRecoil(p: Unit) {
    const torso = p.limbs.torso;
    if (!torso.attached || this.testInvincible) return;
    const damage = torso.max * MOVE.diveSelfTorsoFraction;
    torso.hp = Math.max(0, torso.hp - damage);
    if (torso.hp === 0) {
      // Spend the body, not the head. Use the normal torso sever/loot route.
      this.severTorso(p, p, false);
      return;
    }
    limbWorldPos(p.rig, "torso", _limb);
    _fwd.set(p.slamDx, 0, p.slamDz);
    this.burst(_limb, _fwd, 0x7ec8c4, 6);
    this.addFloater(Math.round(damage).toString(), _limb, "dmg");
    this.sndU(p).hit();
    this.trauma = Math.min(1, this.trauma + 0.20);
    this.pushHud(true);
  }

  private checkSlamHits(p: Unit, dx: number, dz: number) {
    const spanSq = dx * dx + dz * dz;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (this.diveHitIds.has(e.id)) continue;
      const ex = e.x - p.x;
      const ez = e.z - p.z;
      const along = spanSq > 0 ? THREE.MathUtils.clamp((ex * dx + ez * dz) / spanSq, 0, 1) : 0;
      const reach = p.rig.radius + e.rig.radius + 0.85;
      if ((ex - along * dx) ** 2 + (ez - along * dz) ** 2 > reach * reach) continue;
      this.diveHitIds.add(e.id);
      p.slamHit = true;
      _fwd.set(p.slamDx, 0, p.slamDz);
      _hit.set(e.x, this.chestY(e), e.z);
      const limb = pickTackleLimb({
        torso: e.limbs.torso.attached,
        head: e.limbs.head.attached,
        leftLeg: e.limbs.leftLeg.attached,
        rightLeg: e.limbs.rightLeg.attached,
      });
      const sound = this.meleeHitCue?.("hammer", true, { x: e.x, y: this.chestY(e), z: e.z });
      const airborneImpact = p.y > .12 && p.slamT > 0;
      let stopped = false;
      // Apply on the damage tick itself, including severing or killing hits.
      // Every target keeps its own tick; the existing one-hit-per-target dive
      // guard still prevents the same contact from repeating on inert frames.
      const hitCue = () => {
        if (stopped) return;
        stopped = true;
        this.pairStop?.(p, e, 0.06);
        if (airborneImpact && !this.reducedMotion) {
          p.slamAirStop = 0.16;
          this.pairStop?.(p, null, p.slamAirStop);
        }
        sound?.();
        this.trauma = Math.max(this.trauma ?? 0, airborneImpact ? .76 : .58);
      };
      if (limb === "torso") {
        const damage = e.limbs.torso.max * MOVE.diveEnemyTorsoFraction;
        this.damageLimb(e, limb, damage, p, true, false, 0, false, undefined, hitCue, true);
        // Once the chassis pops, don't put its surviving head into a full-body dump.
        if (!e.limbs.torso.attached) continue;
      } else if (limb) {
        this.damageLimb(e, limb, MOVE.tackleDmg, p, true, false, 0, false, undefined, hitCue);
      } else sound?.();
      if (!e.alive) continue;
      clearDumpPose(e);
      e.knockT = 0;
      e.rag = null;
      _fwd.set(p.slamDx, 0, p.slamDz);
      if (_fwd.lengthSq() < 1e-8) _fwd.set(0, 0, 1);
      _fwd.normalize();
      _right.set(-_fwd.z, 0, _fwd.x);
      beginDump(e, _fwd, _right, 0.72, 22);
      e.stun = Math.max(e.stun, 0.8);
      this.cancelWind(e.left);
      this.cancelWind(e.right);
      this.trauma = Math.min(1, this.trauma + 0.55);
      this.combo += 1;
      this.comboT = 1.35;
      if (!sound) this.sndU(e).heavy();
      _limb.set(e.x, 0.9, e.z);
      this.addFloater("TACKLE", _limb, "sever");
    }
  }

  private knockdown(u: Unit, dx: number, dz: number, self = false, trip = false) {
    if (!u.alive || this.detachedPlayer(u)) return;
    if (this.windArmor(u)) {
      u.ringer = Math.max(u.ringer, 0.5);
      return;
    }
    if (this.shieldPlanted(u)) return;
    if (u.downT > 0 || u.getupT > 0) return;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dx / len;
    const nz = dz / len;
    const force = trip ? (u.kind === "delta" ? 5.2 : 7.4) : self ? 4.5 : u.kind === "delta" ? 10 : 13.5;
    u.vx = nx * force + (Math.random() - 0.5) * 2.4;
    u.vz = nz * force + (Math.random() - 0.5) * 2.4;
    u.vy = trip ? 1.5 : self ? 2.4 : 5.2;
    u.y = Math.max(u.y, trip ? 0.08 : 0.15);
    u.slamT = 0;
    u.rag = null;
    u.lungeT = 0;
    this.cancelWind(u.left);
    this.cancelWind(u.right);
    u.leftKick.kind = "idle";
    u.rightKick.kind = "idle";
    if (this.legs(u) === 0) {
      u.stun = Math.max(u.stun, 0.7);
      return;
    }
    u.downT = isHero(u.kind) ? 0.3 : 0.36;
    u.getupT = 0;
    u.stun = Math.max(u.stun, 0.2);
  }

  private poseFlinch(u: Unit) {
    if (this.shieldPlanted(u)) return;
    if (u.dodgeT > 0 || u.slamT > 0 || u.downT > 0 || u.getupT > 0 || u.flipDur > 0) return;
    const swinging =
      u.left.kind === "punch" ||
      u.right.kind === "punch" ||
      u.left.kind === "heavy" ||
      u.right.kind === "heavy" ||
      u.left.kind === "wind" ||
      u.right.kind === "wind" ||
      u.leftKick.kind === "kick" ||
      u.rightKick.kind === "kick";
    if (u === this.player && (u.left.kind === "punch" || u.right.kind === "punch")) return;
    // Contact hit-stop belongs to both bodies; only a received jabber lock owns this wobble.
    const lock = (u.stunLock || 0) > 0 && !this.reducedMotion;
    if (swinging && !lock) return;
    const w = Math.min(1, lock
      ? 1
      : u.stun * 3.4 + Math.max(0, u.flash - 0.18) * 1.1);
    if (w < 0.05) return;
    const air = Math.min(1, u.y * 1.7);
    const pep = Math.min(1, Math.hypot(u.spinX, u.spinZ) * 0.08);
    const r = u.rig;
    const clock = this.timer.getElapsed();
    const wob = lock
      ? Math.sin(clock * 28 + u.id) * w + Math.sin(clock * 41 + u.id * 1.7) * 0.45 * w
      : Math.sin(u.stun * 26 + u.id) * w + Math.sin(clock * 22 + u.id) * pep;
    const hx = u.hitFx || 0;
    const hz = u.hitFz || 1;
    setForward(u.yaw, _fwd);
    setRight(u.yaw, _right);
    const away = -(hx * _fwd.x + hz * _fwd.z);
    const sideHit = -(hx * _right.x + hz * _right.z);
    r.pelvis.rotation.x += -(0.16 + 0.4 * air) * w + away * 0.18 * w;
    r.pelvis.rotation.z += wob * 0.04 + sideHit * 0.22 * w;
    r.torso.rotation.x += -0.12 * w + away * 0.12 * w;
    r.torso.rotation.z +=
      wob * 0.22 + (Number.isFinite(u.flopZ) ? u.flopZ : 0) * 0.95 + sideHit * 0.28 * w;
    r.torso.rotation.y += wob * 0.1;
    if (u.limbs.head.attached && r.head?.parent) {
      r.head.rotation.x += 0.5 * w;
      r.head.rotation.z += wob * 0.28;
      r.head.rotation.y -= wob * 0.12;
    }
    if (u.limbs.leftArm.attached && r.leftArm && r.leftFore) {
      addHangingPose(r.leftArm, "left", {
        forward: -(0.35 + air * 0.55) * w,
        outward: (0.72 + air * 0.35) * w,
      });
      addHangingPose(r.leftFore, "left", { forward: -0.55 * w });
    }
    if (u.limbs.rightArm.attached && r.rightArm && r.rightFore) {
      addHangingPose(r.rightArm, "right", {
        forward: -(0.35 + air * 0.55) * w,
        outward: (0.72 + air * 0.35) * w,
      });
      addHangingPose(r.rightFore, "right", { forward: -0.55 * w });
    }
    if (air > 0.08) {
      if (u.limbs.leftLeg.attached && r.leftLeg && r.leftShin) {
        addHangingPose(r.leftLeg, "left", { forward: 0.7 * air * w, outward: 0.38 * air * w });
        addHangingPose(r.leftShin, "left", { forward: -0.85 * air * w });
      }
      if (u.limbs.rightLeg.attached && r.rightLeg && r.rightShin) {
        addHangingPose(r.rightLeg, "right", { forward: 0.65 * air * w, outward: 0.38 * air * w });
        addHangingPose(r.rightShin, "right", { forward: -0.85 * air * w });
      }
    } else {
      const squash = w * 0.55;
      if (u.limbs.leftLeg.attached && r.leftLeg && r.leftShin) {
        addHangingPose(r.leftLeg, "left", { forward: -0.18 * squash });
        addHangingPose(r.leftShin, "left", { forward: -0.32 * squash });
      }
      if (u.limbs.rightLeg.attached && r.rightLeg && r.rightShin) {
        addHangingPose(r.rightLeg, "right", { forward: -0.16 * squash });
        addHangingPose(r.rightShin, "right", { forward: -0.3 * squash });
      }
    }
  }

  private tickKnockdown(u: Unit, dt: number) {
    if (u.flatKnock && u.y <= 0.06 && u.downT <= 0 && u.getupT <= 0) {
      u.downT = 0.5;
      u.vx = 0;
      u.vz = 0;
      u.vy = 0;
      u.y = 0;
    }
    if (u.downT > 0) {
      u.downT = Math.max(0, u.downT - dt * (u.y <= .06 ? 2 : 1));
      if (u.downT <= 0 && this.legs(u) >= 1) {
        u.getupT = u.flipGetup ? 0.92 : u.flatKnock ? 0.9 : 0.46;
        u.getupMax = Math.max(u.getupMax, u.getupT);
      } else if (u.downT <= 0) {
        clearDumpPose(u);
        u.flatKnock = false;
      }
    } else if (u.getupT > 0) {
      u.getupT = Math.max(0, u.getupT - dt * 4);
      u.ringer = Math.max(0, u.ringer - dt);
      if (u.getupT <= 0) {
        clearDumpPose(u);
        u.ringer = 0;
        u.getupMax = 0.55;
        u.flatKnock = false;
      }
    }
  }

  private steerYaw(e: Unit, p: Unit, dt: number) {
    e.thinkT -= dt;
    if (e.thinkT <= 0) {
      e.thinkT =
        e.kind === "gamma"
          ? 0.28 + Math.random() * 0.22
          : e.kind === "alpha"
            ? 0.32 + Math.random() * 0.24
            : e.kind === "delta"
            ? 0.72 + Math.random() * 0.4
            : e.kind === "beta"
              ? 0.55 + Math.random() * 0.3
              : 0.48 + Math.random() * 0.32;
      e.thinkLead = e.kind === "gamma" ? 0.04 + Math.random() * 0.12 : -0.06 + Math.random() * 0.22;
      e.turnMul = 0.94 + Math.random() * 0.1;
    }
    const tx = p.x + p.vx * e.thinkLead;
    const tz = p.z + p.vz * e.thinkLead;
    const aim = blend2(e.aimX, e.aimZ, tx, tz, dt, e.kind === "gamma" ? 0.1 : 0.2);
    e.aimX = aim.x;
    e.aimZ = aim.z;
    const want = Math.atan2(e.aimX - e.x, e.aimZ - e.z);
    let d = want - e.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const locked = Math.abs(d) < 0.1;
    const rate =
      e.kind === "beta"
        ? e.shoveT > 0
          ? 0
          : e.brace
            ? 0.35
            : GUARD.turnRate
        : e.kind === "gamma"
          ? locked
            ? 1.4
            : 4.8
          : e.kind === "delta"
            ? locked
              ? 0.7
              : 3.8 * e.turnMul
            : locked
              ? 1.1
              : 5.2 * e.turnMul;
    e.yaw += THREE.MathUtils.clamp(d, -rate * dt, rate * dt);
  }

  private controlAi(e: Unit, dt: number) {
    e.stun = Math.max(0, e.stun - dt);
    e.iframes = Math.max(0, e.iframes - dt);
    e.dodgeT = Math.max(0, e.dodgeT - dt);
    e.aiLock = Math.max(0, e.aiLock - dt);
    if (e.kind === "alpha") this.tickAlphaPartLoss(e, dt);
    if (e.kind === "epsilon") e.epsilonJabRest = Math.max(0, (e.epsilonJabRest || 0) - dt);
    if (e.rag) {
      this.tickRagUnit(e, dt);
      if (ragSettled(e.rag) || e.rag.age > 2.4) {
        e.rag = null;
        e.downT = 0;
        e.getupT = this.legs(e) >= 1 ? 0.46 : 0;
        e.getupMax = 0.55;
        e.vx *= 0.2;
        e.vz *= 0.2;
        e.y = 0;
        e.vy = 0;
      }
      return;
    }
    this.tickKnockdown(e, dt);
    e.aiTimer -= dt;
    if (e.backrollT > 0) {
      e.backrollT = Math.max(0, e.backrollT - dt);
      if (
        e.backrollT <= 0 &&
        e.alive &&
        this.legs(e) === 2 &&
        e.dodgeT <= 0 &&
        e.stun <= 0 &&
        e.downT <= 0 &&
        e.getupT <= 0
      ) {
        this.beginRollFrom(e, e.backrollDx, e.backrollDz);
      }
    }
    const p = this.aiFocus?.(e);
    if (!p?.alive) {
      e.vx *= Math.pow(0.05, dt);
      e.vz *= Math.pow(0.05, dt);
      this.tickGravity(e, dt);
      this.syncRoot(e);
      return;
    }
    if (e.flipDur > 0 && e.y > 0.04) {
      if (e.slapTumble) this.moveClipped(e, dt);
      else { e.x += e.vx * dt; e.z += e.vz * dt; }
      this.tickGravity(e, dt);
      this.syncRoot(e);
      return;
    }
    if (e.downT > 0 || e.getupT > 0) {
      if (e.flipGetup) {
        e.vx = 0;
        e.vz = 0;
        e.y = 0;
        e.vy = 0;
      } else {
        e.vx *= Math.pow(0.06, dt);
        e.vz *= Math.pow(0.06, dt);
      }
      this.tickGravity(e, dt);
      this.moveClipped(e, dt);
      this.syncRoot(e);
      return;
    }
    if (this.titleZeta(e)) {
      this.driveTitleGod(e, dt);
      return;
    }
    if (e.flipGetup && e.y <= 0.04) {
      this.tickGravity(e, dt);
      this.syncRoot(e);
      return;
    }
    const armless = !e.limbs.leftArm.attached && !e.limbs.rightArm.attached;
    const headless = this.isHeadless(e);
    if (headless) {
      if (e.headlessT <= 0) this.markHeadless(e);
      e.headlessT += dt;
      if (e.kind !== "alpha") {
        if (armless && this.controlArmlessKick(e, p, dt)) return;
        this.controlHeadless(e, dt);
        return;
      }
    }
    const dx = p.x - e.x;
    const dz = p.z - e.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const nx = dx / dist;
    const nz = dz / dist;
    const hammerCruise = this.hammerCruise(e);
    if ((!this.anyArm(e) && !this.windArmor(e)) || hammerCruise) this.steerYaw(e, p, dt);
    // Actual missing sockets outrank new attacks, even on a headless or final
    // Alpha. When no compatible repair exists, fight with what remains.
    if (e.kind === "alpha" && e.alphaScavenge?.missing && this.controlAlphaScav(e, dt, nx, nz, dist, true)) return;
    if (armless && this.controlArmlessKick(e, p, dt)) return;
    this.tryJabberLock(e, dist);

    if (e.kind === "beta") {
      this.controlBeta(e, dt, nx, nz, dist);
      return;
    }
    if (e.kind === "alpha") this.dropExtraShield(e);
    if (this.usesAlphaBrain(e) && this.controlAlphaScav(e, dt, nx, nz, dist)) return;
    if (this.controlAlphaHold(e, dt, nx, nz, dist)) return;
    if (this.controlAlphaPats(e, dt, nx, nz, dist)) return;

    const attacking = this.anyArm(e);
    if (this.tickLunge(e, dt)) return;

    if (this.windArmor(e) && !hammerCruise) {
      const v = approach2(e.vx, e.vz, 0, 0, dt, 10);
      e.vx = v.vx;
      e.vz = v.vz;
      e.lungeT = 0;
      this.moveClipped(e, dt);
      this.tickGravity(e, dt);
      this.syncRoot(e);
      return;
    }

    if (e.dodgeT > 0) {
      const u = e.dodgeT / MOVE.rollDur;
      const spd = MOVE.rollDist / (MOVE.rollDur * 0.58);
      if (u > 0.22) {
        e.vx = e.rollDx * spd;
        e.vz = e.rollDz * spd;
      } else {
        e.vx *= Math.pow(0.05, dt);
        e.vz *= Math.pow(0.05, dt);
      }
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      this.tickGravity(e, dt);
      this.syncRoot(e);
      return;
    }

    const winding = p.left.kind === "wind" || p.right.kind === "wind";
    const rogerDown = p.downT > 0 || p.getupT > 0;
    if (!armless && rogerDown && this.huntSlow <= 0) e.aiLock = Math.min(e.aiLock, 0.06);

    const legs = this.legs(e);
    const range = this.headedRange(e);
    const sp = this.moveSpeed(e) * (this.huntSlow > 0 ? 0.42 : 1);

    if ((e.kind === "gamma" || (e.kind === "alpha" && this.unitHasLaser(e) && !this.deltaHasHammer(e))) && this.unitHasLaser(e)) {
      const pocket = 1.55;
      const want = e.stun <= 0 && dist < LASER.range && dist > pocket;
      this.holdGammaLaser(e, want, dt);
    }

    if (winding && !attacking && (e.kind !== "epsilon" || !e.epsilonJabRest) && e.stun <= 0 && dist < 2.7) {
      if ((e.kind === "epsilon" || e.kind === "alpha") && legs === 2 && e.dodgeT <= 0 && e.aiLock <= 0) {
        this.beginRollFrom(e, -nz * (e.aiStrafe || 1), nx * (e.aiStrafe || 1));
        e.aiLock = Math.max(e.aiLock, 0.75);
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        this.tickGravity(e, dt);
        this.syncRoot(e);
        return;
      }
    }
    if (e.stun > 0 || e.knockT > 0) {
      if (e.knockT > 0) {
        const k = tickKnock(e.knockT, dt);
        e.knockT = k.knockT;
        if (k.done) {
          const v = approach2(e.vx, e.vz, 0, 0, dt, 6);
          e.vx = v.vx;
          e.vz = v.vz;
        }
      } else {
        const v = approach2(e.vx, e.vz, 0, 0, dt);
        e.vx = v.vx;
        e.vz = v.vz;
      }
      this.moveClipped(e, dt);
      this.tickGravity(e, dt);
      this.syncRoot(e);
      return;
    }

    if (this.screen === "playing" && !headless && !armless &&
        dist < range + 0.22 && this.aiCanCommit(e) &&
        !((e.kind === "delta" || e.kind === "alpha") && this.deltaHasHammer(e)) &&
        !(e.kind === "epsilon" && e.epsilonJabRest > 0) &&
        this.tryEnemyKick(e, this.jabReady(e))) {
      this.driveHeaded(e, 0, 0, dt, sp);
      return;
    }

    if (e.kind === "epsilon" && this.screen === "playing" && this.controlEpsilonJabberStrike(e, p, dt, nx, nz, dist)) return;

    if (this.anyArm(e) && !hammerCruise) {
      e.aiLock = Math.max(e.aiLock, e.kind === "delta" && this.isHeadless(e) ? 2.1 : this.titleZeta(e) ? 0.08 : 0.42);
      if (e.kind === "epsilon" || this.titleZeta(e)) this.followJab(e, dist, range);
      const arm = e.left.kind !== "idle" ? e.left : e.right;
      const dur =
        arm.kind === "punch" ? this.punchDur(e, arm) : this.attackDur(arm.kind === "heavy" ? "heavy" : "jab", e);
      const lunge = arm.kind === "punch" && !this.armIsSword(e, arm)
        ? { vx: 0, vz: 0, lunging: false as const }
        : strikeLunge(arm.t / Math.max(0.05, dur), nx, nz, arm.kind === "heavy");
      const g = driveGears({
        vx: e.vx,
        vz: e.vz,
        dt,
        wantX: 0,
        wantZ: 0,
        moving: false,
        attacking: true,
        lunge,
        knockT: e.knockT,
        planted: false,
      });
      e.vx = g.vx;
      e.vz = g.vz;
      this.moveClipped(e, dt);
      this.tickGravity(e, dt);
      this.syncRoot(e);
      return;
    }

    if (e.kind === "epsilon") {
      this.controlEpsilonHeaded(e, p, dt, nx, nz, dist, range, sp);
      return;
    }
    if (e.kind === "delta") {
      this.controlDeltaHeaded(e, dt, nx, nz, dist, range, sp);
      return;
    }
    if (e.kind === "gamma") {
      this.controlGammaHeaded(e, dt, nx, nz, dist, range, sp);
      return;
    }
    if (e.kind === "alpha") {
      this.controlAlphaHeaded(e, dt, nx, nz, dist, range, sp);
      return;
    }

    this.driveHeaded(e, nx, nz, dt, sp);
    if (this.aiCanCommit(e) && dist < range + 0.22) this.beginAttack(e);
  }

  private headedRange(e: Unit) {
    const legs = this.legs(e);
    return (e.kind === "delta" || this.deltaHasHammer(e) ? 1.32 : 1.14) * (legs === 0 ? 0.72 : 1);
  }

  private heatSafeArm(e: Unit, arm: ArmState) {
    const cap = this.heatHoldCap(e);
    if (cap == null) return true;
    return arm.heat < cap - 0.12;
  }

  private followJab(e: Unit, dist: number, range: number) {
    if (dist > range + 0.45) return;
    const follow = (idle: ArmState, id: "leftArm" | "rightArm", busy: ArmState) => {
      if (!e.limbs[id].attached || idle.kind !== "idle" || busy.kind !== "punch") return;
      if (this.isEpsilonJabber(e, idle) || busy.t <= 0.1) return;
      if (!this.heatSafeArm(e, idle)) return;
      this.startPunch(e, idle, true);
    };
    follow(e.left, "leftArm", e.right);
    follow(e.right, "rightArm", e.left);
  }

  private driveHeaded(e: Unit, mx: number, mz: number, dt: number, sp: number) {
    const blended = blend2(e.steerX, e.steerZ, mx, mz, dt, 0.2);
    e.steerX = blended.x;
    e.steerZ = blended.z;
    mx = e.steerX;
    mz = e.steerZ;
    const mag = Math.hypot(mx, mz);
    const spd = sp * (this.legs(e) === 0 ? 0.85 : 1);
    this.driveSteps(
      e,
      mag > 0.02 ? (mx / mag) * spd : 0,
      mag > 0.02 ? (mz / mag) * spd : 0,
      mag > 0.02,
      false,
      dt,
      false,
    );
    this.moveClipped(e, dt);
    this.tryHop(e, mag > 0.02, dt);
    this.tickGravity(e, dt);
    this.syncRoot(e);
  }

  private jabReady(e: Unit) {
    for (const id of ["leftArm", "rightArm"] as const) {
      if (!e.limbs[id].attached) continue;
      if (this.limbVerb(e, id) === "shield" || this.limbVerb(e, id) === "laser") continue;
      const arm = id === "leftArm" ? e.left : e.right;
      if (arm.kind === "idle" && arm.cool <= 0 && this.heatSafeArm(e, arm)) return true;
    }
    return false;
  }

  private laneOffset(e: Unit, nx: number, nz: number) {
    for (const o of this.brawlRoster()) {
      if (o === e || !o.alive) continue;
      const dx = o.x - e.x;
      const dz = o.z - e.z;
      const along = dx * nx + dz * nz;
      const side = -dx * nz + dz * nx;
      if (along > 0.4 && along < 4.2 && Math.abs(side) < 0.85) return Math.sign(side || e.aiStrafe) * 0.9;
    }
    return 0;
  }

  private isEpsilonJabber(e: Unit, arm: ArmState) {
    if (e.kind !== "epsilon" || this.screen !== "playing" || this.isHeadless(e)) return false;
    const id = arm === e.left ? "leftArm" : "rightArm";
    return e.limbs[id].attached && this.limbVerb(e, id) === "punch";
  }

  private epsilonJabReady(e: Unit, arm: ArmState) {
    return this.isEpsilonJabber(e, arm) && arm.kind === "idle" &&
      arm.cool <= 0 && this.heatSafeArm(e, arm);
  }

  private epsilonJabGap(p: Unit) {
    // ResolvePistonHit accepts 1.08 + radius + 0.1. Start just inside that
    // physical envelope and spend the small step before contact, not after.
    return Math.min(1.7, 1.03 + p.rig.radius);
  }

  private controlEpsilonHeaded(e: Unit, p: Unit, dt: number, nx: number, nz: number, dist: number, range: number, sp: number) {
    const jabber = this.isEpsilonJabber(e, e.left) || this.isEpsilonJabber(e, e.right);
    if (jabber) {
      if (e.epsilonJabRest > 0) {
        // A whiff plants the feet for a response instead of retreating
        // invulnerably or immediately restarting with the other arm.
        const v = approach2(e.vx, e.vz, 0, 0, dt);
        e.vx = v.vx;
        e.vz = v.vz;
        this.moveClipped(e, dt);
        this.tickGravity(e, dt);
        this.syncRoot(e);
        return;
      }
      const arm = this.epsilonJabReady(e, e.left) ? e.left : this.epsilonJabReady(e, e.right) ? e.right : null;
      const yawError = wrapPi(Math.atan2(nx, nz) - e.yaw);
      if (arm && this.aiCanCommit(e) && e.hitStop <= 0 && (e.stunLock || 0) <= 0 &&
          dist <= this.epsilonJabGap(p) && Math.abs(yawError) <= 0.36 && Math.abs(e.y - p.y) < 0.75) {
        e.yaw += THREE.MathUtils.clamp(yawError, -0.19, 0.19);
        this.startPunch(e, arm, false);
        this.controlEpsilonJabberStrike(e, p, dt, nx, nz, dist);
        return;
      }
      // Keep closing (even on a normal backward walk) until inside the
      // contact envelope. In the pocket, don't push through the target.
      const moving = dist > 0.94;
      this.driveHeaded(e, moving ? nx : 0, moving ? nz : 0, dt, sp * (this.legs(e) === 2 ? 1.1 : 1));
      return;
    }
    this.driveHeaded(e, nx, nz, dt, sp);
    if (this.aiCanCommit(e) && this.jabReady(e) && dist < range + 0.28) this.beginAttack(e);
  }

  private controlEpsilonJabberStrike(e: Unit, p: Unit, dt: number, nx: number, nz: number, dist: number) {
    const active = (arm: ArmState) => arm.kind === "punch" && this.isEpsilonJabber(e, arm);
    const lead = active(e.left) ? e.left : active(e.right) ? e.right : null;
    if (!lead) return false;
    const mate = lead === e.left ? e.right : e.left;
    const forwardX = Math.sin(e.yaw);
    const forwardZ = Math.cos(e.yaw);
    const facing = forwardX * nx + forwardZ * nz;
    const phase = lead.t / this.punchDur(e, lead);
    if (lead.hitDone && lead.landed && lead.charge <= 0.05 && phase >= 0.62 &&
        dist <= this.epsilonJabGap(p) && facing > 0.91 && Math.abs(e.y - p.y) < 0.65 &&
        p.dodgeT <= 0 && this.epsilonJabReady(e, mate)) {
      this.startPunch(e, mate, true);
    }
    const stepping = phase < 0.36 || (active(mate) && mate.t / this.punchDur(e, mate) < 0.36);
    const following = lead.landed || (active(mate) && mate.landed);
    const legs = this.legs(e);
    const pace = (stepping ? 3.1 : following ? 1.65 : 0) * (legs === 2 ? 1 : legs === 1 ? 0.64 : 0.34);
    // Committed heading and short travel let a lateral dodge still work.
    const speed = facing > 0.73 ? Math.min(pace, Math.max(0, dist - 0.91) / dt) : 0;
    e.vx = forwardX * speed;
    e.vz = forwardZ * speed;
    e.aiLock = Math.max(e.aiLock, following ? 0.33 : 0.24);
    this.moveClipped(e, dt);
    this.tickGravity(e, dt);
    this.syncRoot(e);
    return true;
  }

  private controlDeltaHeaded(e: Unit, dt: number, nx: number, nz: number, dist: number, range: number, sp: number) {
    if (!this.deltaHasHammer(e)) {
      this.driveHeaded(e, nx, nz, dt, sp);
      if (this.aiCanCommit(e) && this.jabReady(e) && dist < range + 0.22) this.beginAttack(e);
      return;
    }
    this.holdHammer(e, dt, nx, nz, dist, range, sp);
  }

  /** Same hold as a headed Delta: one hammer, early close, feint, release in reach. */
  private holdHammer(e: Unit, dt: number, nx: number, nz: number, dist: number, range: number, sp: number) {
    const p = this.aiFocus?.(e) ?? this.player;
    const air = (p?.y ?? 0) > 0.45;
    this.driveHeaded(e, nx, nz, dt, sp);
    const picked = this.pickDeltaHammer(e);
    if (!picked || picked.arm.kind === "heavy") return;
    if (e.stun > 0 || e.aiLock > 0 || e.shoveT > 0) return;
    if (picked.arm.kind === "idle" && !this.aiCanCommit(e)) return;
    this.driveArm(e, picked.arm, e.limbs[picked.id].attached, this.deltaHammerDown(picked.arm, dist, range, air));
  }

  private pickDeltaHammer(e: Unit): { arm: ArmState; id: "leftArm" | "rightArm" } | null {
    const active = (id: "leftArm" | "rightArm", arm: ArmState) =>
      this.hammerOn(e, id) && (arm.kind === "press" || arm.kind === "wind" || arm.kind === "heavy");
    if (active("leftArm", e.left)) return { arm: e.left, id: "leftArm" };
    if (active("rightArm", e.right)) return { arm: e.right, id: "rightArm" };
    const heat = (id: "leftArm" | "rightArm", arm: ArmState) =>
      Math.max(arm.heat, e.limbs[id].heat);
    const idle = (id: "leftArm" | "rightArm", arm: ArmState) =>
      this.hammerOn(e, id) && arm.kind === "idle" && heat(id, arm) < 0.6;
    const left = idle("leftArm", e.left);
    const right = idle("rightArm", e.right);
    if (left && right) {
      // Take hits on the mounted part into account, not just self-generated heat.
      const leftHeat = heat("leftArm", e.left);
      const rightHeat = heat("rightArm", e.right);
      const useLeft = leftHeat === rightHeat ? e.deltaLastHammer !== "leftArm" : leftHeat < rightHeat;
      return useLeft ? { arm: e.left, id: "leftArm" } : { arm: e.right, id: "rightArm" };
    }
    if (left) return { arm: e.left, id: "leftArm" };
    if (right) return { arm: e.right, id: "rightArm" };
    return null;
  }

  /** Same hold as the player: keep it while closing, feint a short miss, release a finished spin in reach. */
  private deltaHammerDown(arm: ArmState, dist: number, range: number, air: boolean) {
    const closing = !air && dist < range + 12;
    const inReach = !air && dist < range + 0.35;
    if (arm.kind === "idle") return closing;
    if (arm.kind === "press") return true;
    if (arm.kind !== "wind") return false;
    if (!closing && arm.windup < 0.65) return false;
    if (inReach && arm.windAngle >= Math.PI * 2) return false;
    return true;
  }

  private controlGammaHeaded(e: Unit, dt: number, nx: number, nz: number, dist: number, range: number, sp: number) {
    const pocket = 1.55;
    const mid = 5.2;
    const hasBuster = this.unitHasLaser(e);
    e.wanderT = Math.max(0, e.wanderT - dt);
    if (dist < pocket) {
      if (this.jabReady(e) && this.aiCanCommit(e)) {
        this.beginAttack(e);
        e.wanderT = 0.85;
      }
      if (e.wanderT > 0) {
        this.driveHeaded(e, -nx, -nz, dt, sp * 1.05);
        return;
      }
    }
    if (!hasBuster) {
      this.driveHeaded(e, nx, nz, dt, sp);
      if (this.aiCanCommit(e) && this.jabReady(e) && dist < range + 0.22) this.beginAttack(e);
      return;
    }
    const lane = this.laneOffset(e, nx, nz);
    let mx = -nz * lane;
    let mz = nx * lane;
    if (dist > mid + 1.15) {
      mx += nx;
      mz += nz;
    } else if (dist < mid - 0.85 && dist > pocket) {
      mx -= nx * 0.72;
      mz -= nz * 0.72;
    }
    this.driveHeaded(e, mx, mz, dt, sp);
  }

  private controlAlphaHeaded(e: Unit, dt: number, nx: number, nz: number, dist: number, range: number, sp: number) {
    if (this.deltaHasHammer(e)) {
      this.holdHammer(e, dt, nx, nz, dist, range, sp);
      return;
    }
    if (this.unitHasLaser(e)) {
      this.controlGammaHeaded(e, dt, nx, nz, dist, range, sp);
      return;
    }
    this.driveHeaded(e, nx, nz, dt, sp);
    if (this.aiCanCommit(e) && this.jabReady(e) && dist < range + 0.28) this.beginAttack(e);
  }

  private livingInFront(u: Unit, range: number): Unit[] {
    return this.livingInSweep(u, range);
  }

  private livingInSweep(u: Unit, range: number): Unit[] {
    const list: Unit[] = [];
    const targets = this.hitTargets(u);
    for (const t of targets) {
      if (!t?.alive || t === u) continue;
      const dist = Math.hypot(t.x - u.x, t.z - u.z);
      if (dist < range && isFrontal(frontDot(u.yaw, u.x, u.z, t.x, t.z), GUARD.sweepDot)) list.push(t);
    }
    return list;
  }

  private startShieldSweep(u: Unit) {
    if (u.shoveT > 0) return;
    u.shoveT = GUARD.shoveDur;
    u.shoveHit = false;
    u.shoveHitIds.clear();
    u.brace = false;
    this.sndU(u).swing();
  }

  private knockShove(from: Unit, to: Unit) {
    const playerHit = from === this.player;
    const dmg = hammerDumpHit(playerHit);
    setForward(from.yaw, _fwd);
    _hit.set(from.x + _fwd.x * 0.6, this.chestY(to), from.z + _fwd.z * 0.6);
    const limb =
      this.pickLimb(to, _hit, _fwd, GUARD.shoveRange, false) ??
      (to.limbs.head.attached ? "head" : to.limbs.torso.attached ? "torso" : null);
    if (limb) this.damageLimb(to, limb, dmg, from, playerHit, false, 0, true);
    // Detached heads already receive their brief bump through damageLimb.
    if (this.detachedPlayer(to)) return;
    if (playerHit) {
      this.combo += 1;
      this.comboT = 1.35;
    }
    if (this.windArmor(to)) {
      to.ringer = Math.max(to.ringer, 0.5);
      to.flash = 1;
      return;
    }
    const k = heavyKnock(_fwd.x, _fwd.z, GUARD.shoveKnock);
    to.vx = k.vx;
    to.vz = k.vz;
    to.vy = GUARD.shoveVy;
    to.y = Math.max(to.y, 0.14);
    to.knockT = k.knockT;
    to.stun = Math.max(to.stun, 0.78);
    to.recoilT = Math.max(to.recoilT, 0.48);
    to.shoveT = 0;
  }

  private wantPlayerShove(p: Unit) {
    if (!this.shieldPlanted(p) || p.shoveT > 0 || p.stun > 0) return false;
    const id = this.shieldLimb(p);
    if (!id) return false;
    const arm = id === "leftArm" ? p.left : p.right;
    if (arm.cool > 0) return false;
    const fist=this.bossMode&&this.bossEncounter.vulnerable&&this.mastermind?.fistWorlds.some((at,i)=>this.bossEncounter.sides.includes(i)&&Math.hypot(at.x-p.x,at.z-p.z)<GUARD.shoveRange+BOSS_FIGHT.fistRadius);
    return !!fist || this.livingInSweep(p, GUARD.shoveRange).length > 0;
  }

  private advanceShove(u: Unit, dt: number) {
    u.shoveT = Math.max(0, u.shoveT - dt);
    const u01 = 1 - u.shoveT / GUARD.shoveDur;
    setForward(u.yaw, _fwd);
    const thrust = u01 < 0.22 ? 0 : u01 < 0.62 ? 5.5 : 0;
    u.vx = _fwd.x * thrust;
    u.vz = _fwd.z * thrust;
    const inWindow = u01 >= 0.4 && u01 <= 0.64;
    if (inWindow) {
      if(!u.shoveHit && this.hitBossFist?.(u,GUARD.shoveRange,30)){u.shoveHit=true;this.sndU(u).heavy();}
      for (const t of this.livingInSweep(u, GUARD.shoveRange + 0.45)) {
        if (t.knockT > 0.08 || u.shoveHitIds.has(t.id)) continue;
        u.shoveHitIds.add(t.id);
        this.knockShove(u, t);
        this.pairStop?.(u, t, 6 / 60);
      }
      if (!u.shoveHit && this.livingInSweep(u, GUARD.shoveRange + 0.45).length) {
        u.shoveHit = true;
        this.sndU(u).heavy();
        this.playerFeedback?.(u, "heavy");
      }
    }
    if (u.shoveT <= 0) {
      if (u.kind === "beta") u.brace = true;
      u.shoveHit = false;
      if (u === this.player) {
        const id = this.shieldLimb(u);
        if (id) {
          const arm = id === "leftArm" ? u.left : u.right;
          arm.cool = 0.7;
        }
      } else {
        u.aiLock = Math.max(u.aiLock, 1.15);
      }
    }
  }

  private idleJabber(e: Unit): ArmState | null {
    const open = (id: "leftArm" | "rightArm", arm: ArmState) =>
      e.limbs[id].attached &&
      arm.kind === "idle" &&
      !arm.piston &&
      (arm.hold || 0) <= 0 &&
      (arm.holdWait || 0) <= 0 &&
      this.limbVerb(e, id) === "punch" &&
      !this.armIsSword(e, arm);
    if (open("leftArm", e.left)) return e.left;
    if (open("rightArm", e.right)) return e.right;
    return null;
  }

  /** Anyone carrying a jabber uses the lock when the player is close, even a blocking Beta. */
  private tryJabberLock(e: Unit, dist: number) {
    if (this.screen !== "playing" || dist > 2.6) return;
    if ((e.stunLock || 0) > 0 || e.hitStop > 0 || e.stun > 0 || e.downT > 0 || e.shoveT > 0) return;
    if (e.left.kind === "wind" || e.right.kind === "wind" || e.left.kind === "heavy" || e.right.kind === "heavy" || e.left.kind === "press" || e.right.kind === "press") return;
    const arm = this.idleJabber(e);
    if (!arm || this.isEpsilonJabber(e, arm)) return;
    this.startPunch(e, arm, false);
  }

  private controlBeta(e: Unit, dt: number, nx: number, nz: number, dist: number) {
    const p = this.aiFocus?.(e) ?? this.player;
    if (!p) return;
    const facing = this.facesThreat(e, p.x, p.z);
    const settle = () => {
      const v = approach2(e.vx, e.vz, 0, 0, dt);
      e.vx = v.vx;
      e.vz = v.vz;
      this.moveClipped(e, dt);
      this.tickGravity(e, dt);
      this.syncRoot(e);
    };

    if (e.stun > 0 || e.downT > 0) {
      settle();
      return;
    }

    if (e.shoveT > 0) {
      this.advanceShove(e, dt);
      this.moveClipped(e, dt);
      this.tickGravity(e, dt);
      this.syncRoot(e);
      return;
    }

    if (!facing) {
      e.brace = false;
      settle();
      return;
    }

    if (e.leftKick.kind === "kick" || e.rightKick.kind === "kick") {
      settle();
      return;
    }
    if (this.screen === "playing" && dist <= 1.45 &&
        (e.limbs.leftArm.attached || e.limbs.rightArm.attached) &&
        !(e.limbs.leftArm.attached && this.limbVerb(e, "leftArm") === "shield") &&
        !(e.limbs.rightArm.attached && this.limbVerb(e, "rightArm") === "shield") &&
        this.aiCanCommit(e) && this.tryEnemyKick(e, false)) {
      e.brace = false;
      settle();
      return;
    }

    if (e.brace) {
      if (dist > GUARD.walkResume) e.brace = false;
      settle();
      return;
    }

    if (dist <= 1.45) {
      e.brace = true;
      settle();
      return;
    }
    const sp = this.moveSpeed(e);
    this.driveSteps(e, nx * sp, nz * sp, true, false, dt, false);
    this.moveClipped(e, dt);
    this.tickGravity(e, dt);
    this.syncRoot(e);
  }

  private otherEnemies(e: Unit) {
    let n = 0;
    for (const o of this.enemies) if (o !== e && o.alive) n += 1;
    return n;
  }

  private anyBuster(e: Unit) {
    return (
      (e.limbs.leftArm.attached && this.limbVerb(e, "leftArm") === "laser") ||
      (e.limbs.rightArm.attached && this.limbVerb(e, "rightArm") === "laser")
    );
  }

  private onlyAlphasLeft(e: Unit) {
    return this.screen === "playing" && !this.bossMode && e.alive && e.kind === "alpha" &&
      !this.enemies.some((other) => other.alive && other.kind !== "alpha");
  }

  private alphaWantsFight(e: Unit) {
    if (this.screen === "title") return true;
    return this.onlyAlphasLeft(e) || this.otherEnemies(e) <= 1;
  }

  private dualGoal(e: Unit) {
    return this.dualBuster(e);
  }

  private hasVerb(e: Unit, verb: ArmAbility) {
    for (const id of ["leftArm", "rightArm"] as const) {
      if (e.limbs[id].attached && armVerb(e.limbs[id].source ?? e.kind, e.limbs[id].arm) === verb) return true;
    }
    return false;
  }

  private alphaArmVerb(e: Unit, id: "leftArm" | "rightArm"): ArmAbility | "none" {
    if (!e.limbs[id].attached) return "none";
    return this.limbVerb(e, id);
  }

  private alphaPairOf(a: ArmAbility | "none", b: ArmAbility | "none") {
    if (a === "none" && b === "none") return 0;
    const hammers = (a === "hammer" ? 1 : 0) + (b === "hammer" ? 1 : 0);
    const lasers = (a === "laser" ? 1 : 0) + (b === "laser" ? 1 : 0);
    const shields = (a === "shield" ? 1 : 0) + (b === "shield" ? 1 : 0);
    if (lasers === 2) return 50;
    if (lasers === 1 && hammers === 1) return 40;
    if (hammers === 2) return 30;
    if (shields >= 1) return 20;
    return 10;
  }

  private alphaPairScore(e: Unit) {
    return this.alphaPairOf(this.alphaArmVerb(e, "leftArm"), this.alphaArmVerb(e, "rightArm"));
  }

  private alphaTakeScore(e: Unit, verb: ArmAbility) {
    const l = this.alphaArmVerb(e, "leftArm");
    const r = this.alphaArmVerb(e, "rightArm");
    return Math.max(this.alphaPairOf(verb, r), this.alphaPairOf(l, verb));
  }

  private lootRank(e: Unit, verb: ArmAbility) {
    if (this.usesHammerGoal(e)) return this.alphaTakeScore(e, verb);
    return armLootRank(verb);
  }

  private dualBuster(e: Unit) {
    return (
      e.limbs.leftArm.attached &&
      this.limbVerb(e, "leftArm") === "laser" &&
      e.limbs.rightArm.attached &&
      this.limbVerb(e, "rightArm") === "laser"
    );
  }

  private scavArmRank(e: Unit, id: "leftArm" | "rightArm") {
    if (!e.limbs[id].attached) return -1;
    return this.lootRank(e, this.limbVerb(e, id));
  }

  private scavEligible(loot: Pickup) {
    return loot.carrier === undefined && !!loot.root.parent &&
      loot.limb?.parent === loot.root && canGraft(loot.source);
  }

  private scavWants(e: Unit, loot: Pickup, hasLegLoot?: boolean) {
    const alpha=e.kind === "alpha";
    if (alpha ? !this.scavEligible(loot) : !loot.root.parent || !canGraft(loot.source)) return false;
    if (alpha && loot.slot !== "torso" && !e.limbs.torso.attached) return false;
    const missingLeg = !e.limbs.leftLeg.attached || !e.limbs.rightLeg.attached;
    hasLegLoot ??= missingLeg && this.pickups.some((p) => p.slot === "leg" &&
      (alpha ? this.scavEligible(p) : p !== loot && !!p.root.parent && canGraft(p.source)));

    if (!alphaTakesLoot(missingLeg, loot.slot, hasLegLoot)) return false;
    if (loot.slot === "torso") return !e.limbs.torso.attached;
    if (loot.slot === "leg") return missingLeg;
    if (loot.slot !== "arm") return false;
    const verb = alpha ? armVerb(loot.source, loot.arm) : loot.arm ?? "punch";
    if (verb === "shield" && this.hasVerb(e, "shield")) return false;
    if (this.dualGoal(e)) return false;
    const want = this.lootRank(e, verb);
    const l = this.scavArmRank(e, "leftArm");
    const r = this.scavArmRank(e, "rightArm");
    if (this.usesHammerGoal(e)) {
      if (l < 0 || r < 0) return true;
      return want > this.alphaPairScore(e);
    }
    if (l < 0 || r < 0) return true;
    return want > Math.min(l, r);
  }

  private scavRepairs(e: Unit, loot: Pickup) {
    if (loot.slot === "torso") return !e.limbs.torso.attached;
    if (!e.limbs.torso.attached) return false;
    if (loot.slot === "leg") return !e.limbs.leftLeg.attached || !e.limbs.rightLeg.attached;
    if (loot.slot === "arm") return !e.limbs.leftArm.attached || !e.limbs.rightArm.attached;
    return false;
  }

  private scavTarget(e: Unit, repairOnly = false): Pickup | null {
    let best: Pickup | null = null;
    let bestScore = -Infinity;
    const missingChest = !e.limbs.torso.attached;
    const missingLeg = !e.limbs.leftLeg.attached || !e.limbs.rightLeg.attached;
    const alpha=e.kind === "alpha";
    const hasLegLoot=alpha&&missingLeg?this.pickups.some(p=>p.slot==="leg"&&this.scavEligible(p)):undefined;
    for (const loot of this.pickups) {
      if ((repairOnly && !this.scavRepairs(e, loot)) || !this.scavWants(e, loot, hasLegLoot)) continue;
      const rank =
        loot.slot === "torso" && missingChest
          ? 20
          : loot.slot === "leg" && missingLeg
            ? 12
            : loot.slot === "arm"
              ? 4 + this.lootRank(e, alpha ? armVerb(loot.source,loot.arm) : loot.arm ?? "punch")
              : 0.2;
      const d = Math.hypot(loot.root.position.x - e.x, loot.root.position.z - e.z);
      const score = rank * 24 - d;
      if (score > bestScore) {
        best = loot;
        bestScore = score;
      }
    }
    return best;
  }

  private scavWorseArm(e: Unit): "left" | "right" {
    const l = this.scavArmRank(e, "leftArm");
    const r = this.scavArmRank(e, "rightArm");
    if (l < r) return "left";
    if (r < l) return "right";
    return "left";
  }

  private tickAlphaPartLoss(e: Unit, dt: number) {
    // Ignore head loss: a headless Alpha retains its established brain.
    const missing=(!e.limbs.leftArm.attached?1:0)|(!e.limbs.rightArm.attached?2:0)|
      (!e.limbs.leftLeg.attached?4:0)|(!e.limbs.rightLeg.attached?8:0)|(!e.limbs.torso.attached?16:0);
    const memory=e.alphaScavenge ??= {missing:0,reaction:0,losses:0,target:null};
    if (missing & ~memory.missing) {
      // One variable reaction per loss, independent of frame rate and of other AI random calls.
      const seed=Math.imul(e.id + 1, 0x9e3779b1) ^ Math.imul(++memory.losses, 0x85ebca6b);
      const varied=(Math.imul(seed ^ (seed >>> 16),0x45d9f3b) >>> 0)/0x100000000;
      memory.reaction=.26+.34*varied;
      memory.target=null;
    } else {
      memory.reaction=missing?Math.max(0,memory.reaction-dt):0;
    }
    memory.missing=missing;
  }

  private controlAlphaScav(e: Unit, dt: number, nx: number, nz: number, dist: number, repairOnly = false) {
    if (!repairOnly && this.onlyAlphasLeft(e)) {
      if(e.alphaScavenge)e.alphaScavenge.target=null;
      return false;
    }
    const alpha=e.kind==="alpha";
    const memory=e.alphaScavenge;
    const repairing=alpha&&!!memory?.missing;
    if (alpha && ((!repairOnly && (memory?.reaction ?? 0) > 0) || e.dodgeT > 0 || e.lungeT > 0 || e.slamT > 0 || e.ramT > 0 ||
      e.shoveT > 0 || e.y > .12 || e.leftKick.kind === "kick" || e.rightKick.kind === "kick" ||
      e.left.kind === "punch" || e.right.kind === "punch" || e.left.kind === "heavy" || e.right.kind === "heavy" ||
      e.left.kind === "jab" || e.right.kind === "jab")) return false;
    const p = this.aiFocus?.(e) ?? this.player;
    if (e.stun > 0 || e.knockT > 0) return false;
    if (e.downT > 0 || e.getupT > 0) return false;
    let loot=memory?.target ?? null;
    if (!loot || (repairOnly && !this.scavRepairs(e,loot)) || !this.scavWants(e, loot) || !this.pickups.includes(loot)) loot=this.scavTarget(e,repairOnly);
    if (repairOnly && !loot) return false;
    if (memory) memory.target=loot;
    if (repairOnly && (memory?.reaction ?? 0)>0) {
      // Preserve the subtle loss reaction, but do not start another attack
      // when a usable replacement is already identified.
      const v=approach2(e.vx,e.vz,0,0,dt);
      e.vx=v.vx;e.vz=v.vz;e.skating=false;
      this.moveClipped(e,dt);this.tickGravity(e,dt);this.syncRoot(e);
      return true;
    }
    const skipArmLoot =
      !!loot && loot.slot === "arm" && this.dualGoal(e) && this.legs(e) === 2 && dist < 5.5;
    const winding = p.left.kind === "wind" || p.right.kind === "wind";
    if (!repairOnly && loot && !skipArmLoot && winding && dist < 2.8 && this.legs(e) === 2 && e.stun <= 0 &&
        (!alpha || e.aiLock <= 0)) {
      this.beginRollFrom(e, -nx, -nz);
      e.aiLock = Math.max(e.aiLock, 0.7);
      if(alpha){this.moveClipped(e,dt);this.tickGravity(e,dt);this.syncRoot(e);}
      return true;
    }
    if (loot && !skipArmLoot) {
      this.cancelWind(e.left);
      this.cancelWind(e.right);
      e.left.kind = e.left.kind === "punch" || e.left.kind === "heavy" ? "idle" : e.left.kind;
      e.right.kind = e.right.kind === "punch" || e.right.kind === "heavy" ? "idle" : e.right.kind;
      const lx = loot.root.position.x - e.x;
      const lz = loot.root.position.z - e.z;
      const ld = Math.hypot(lx, lz) || 0.001;
      const want = Math.atan2(lx, lz);
      let d = want - e.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const turn=alpha?(repairing?8.4:7.2):5.4;
      e.yaw += THREE.MathUtils.clamp(d, -turn * dt, turn * dt);
      if (ld < (alpha ? (repairing?1.52:1.24) : (this.legs(e) < 2 ? 1.35 : 1.05))) {
        e.skating = false;
        const prefer = loot.slot === "arm" ? this.scavWorseArm(e) :
          loot.slot === "leg" && repairing ? (!e.limbs.leftLeg.attached ? "left" : !e.limbs.rightLeg.attached ? "right" : undefined) : undefined;
        this.graftPickup(loot, true, e, prefer);
        if(memory)memory.target=null;
        e.aiLock = Math.max(e.aiLock, alpha ? .22 : .55);
        const v = approach2(e.vx, e.vz, 0, 0, dt);
        e.vx = v.vx;
        e.vz = v.vz;
        this.moveClipped(e, dt);
        this.tickGravity(e, dt);
        this.syncRoot(e);
        return true;
      }
      const rush = this.legs(e) === 2 && ld > (alpha?1.5:1.8);
      e.skating = rush;
      const speedMul=alpha?(repairing?(rush?1.90:1.50):(rush?1.72:1.20)):(rush?1.48:1);
      const sp = this.moveSpeed(e) * speedMul;
      this.driveSteps(e, (lx / ld) * sp, (lz / ld) * sp, true, alpha, dt, false);
      if(alpha && repairing && ld>3.2 && this.legs(e)===1)this.tryHop(e,true,dt);
      if (rush) this.cookLegs(e, dt);
      this.moveClipped(e, dt);
      this.tickGravity(e, dt);
      this.syncRoot(e);
      return true;
    }
    if (this.alphaWantsFight(e)) return false;
    return false;
  }

  private controlAlphaHold(e: Unit, dt: number, nx: number, nz: number, dist: number) {
    if (e.kind !== "alpha" || this.alphaWantsFight(e)) return false;
    if (e.stun > 0 || e.knockT > 0 || e.downT > 0 || e.getupT > 0) return false;
    const want = Math.atan2(nx, nz);
    e.yaw += THREE.MathUtils.clamp(wrapPi(want - e.yaw), -4.8 * dt, 4.8 * dt);
    const back = 8.6;
    const panic = dist < 4.2;
    let mx = -nx;
    let mz = -nz;
    if (dist > back + 1.8) {
      mx = -nz * (e.aiStrafe || 1) * 0.7;
      mz = nx * (e.aiStrafe || 1) * 0.7;
    } else if (dist > back - 0.5 && !panic) {
      mx = -nz * (e.aiStrafe || 1);
      mz = nx * (e.aiStrafe || 1);
    }
    e.skating = panic && this.legs(e) === 2;
    const sp = this.moveSpeed(e) * (panic ? 1.48 : 0.92);
    this.driveHeaded(e, mx, mz, dt, sp);
    if (e.skating) this.cookLegs(e, dt);
    return true;
  }

  private controlAlphaPats(e: Unit, dt: number, nx: number, nz: number, dist: number) {
    if (e.kind !== "alpha" || this.unitHasLaser(e) || !this.alphaWantsFight(e)) return false;
    if (!this.dualBuster(e)) return false;
    if (e.stun > 0 || e.knockT > 0 || e.downT > 0 || e.getupT > 0) return false;
    e.patCool = Math.max(0, e.patCool - dt);
    const settle = () => {
      this.moveClipped(e, dt);
      this.tickGravity(e, dt);
      this.syncRoot(e);
    };
    const face = () => {
      const want = Math.atan2(nx, nz);
      e.yaw += THREE.MathUtils.clamp(wrapPi(want - e.yaw), -6.2 * dt, 6.2 * dt);
    };
    if (e.patRush > 0) {
      e.patRush -= dt;
      face();
      const sp = this.moveSpeed(e) * 1.35;
      this.driveSteps(e, nx * sp, nz * sp, true, false, dt, false);
      this.alphaPatPunch(e);
      if (e.patRush <= 0) e.patCool = 2.4;
      settle();
      return true;
    }
    if (e.patCool > 0 && dist < 4.4) {
      face();
      const sp = this.moveSpeed(e) * 1.28;
      this.driveSteps(e, -nx * sp, -nz * sp, true, false, dt, false);
      settle();
      return true;
    }
    if (dist < 1.9 && e.patCool <= 0) {
      e.patRush = 1.55;
      face();
      this.alphaPatPunch(e);
      const sp = this.moveSpeed(e) * 1.35;
      this.driveSteps(e, nx * sp, nz * sp, true, false, dt, false);
      settle();
      return true;
    }
    return false;
  }

  private alphaPatPunch(e: Unit) {
    const cap = this.heatHoldCap(e);
    const tryArm = (arm: ArmState, id: "leftArm" | "rightArm") => {
      if (!e.limbs[id].attached || arm.kind !== "idle" || arm.cool > 0) return;
      if (cap != null && arm.heat > cap - 0.12) return;
      this.startPunch(e, arm, false);
    };
    tryArm(e.left, "leftArm");
    tryArm(e.right, "rightArm");
  }

  private controlHeadless(e: Unit, dt: number) {
    const p = this.aiFocus?.(e) ?? this.player;
    const settle = () => {
      this.moveClipped(e, dt);
      this.tickGravity(e, dt);
      this.syncRoot(e);
    };
    const face = (tx: number, tz: number) => {
      const want = Math.atan2(tx - e.x, tz - e.z);
      e.yaw += THREE.MathUtils.clamp(wrapPi(want - e.yaw), -5.2 * dt, 5.2 * dt);
    };
    const go = (tx: number, tz: number, sprint: boolean, mul = 1) => {
      const lx = tx - e.x;
      const lz = tz - e.z;
      const ld = Math.hypot(lx, lz) || 0.001;
      face(tx, tz);
      const sp = this.moveSpeed(e) * (sprint && this.legs(e) === 2 ? 1.85 : 1) * mul;
      e.skating = sprint && this.legs(e) === 2;
      this.driveSteps(e, (lx / ld) * sp, (lz / ld) * sp, true, false, dt, false);
      if (e.skating) this.cookLegs(e, dt);
      settle();
    };

    if (e.kind === "beta") {
      e.brace = true;
      e.yaw = e.headlessYaw;
      e.vx = 0;
      e.vz = 0;
      e.skating = false;
      settle();
      return;
    }

    if (e.kind === "epsilon") {
      e.wanderT -= dt;
      if (e.wanderT <= 0) {
        const a = Math.random() * Math.PI * 2;
        const rad = 0.7 + Math.random() * 2.4;
        e.wanderX = e.lostX + Math.sin(a) * rad;
        e.wanderZ = e.lostZ + Math.cos(a) * rad;
        e.yaw = Math.random() * Math.PI * 2;
        e.wanderT = 0.4 + Math.random() * 0.55;
      }
      this.headlessSpam(e);
      go(e.wanderX, e.wanderZ, false, 0.72);
      return;
    }

    if (e.kind === "delta") {
      e.wanderT -= dt;
      if (e.wanderT <= 0 && p) {
        const a = Math.random() * Math.PI * 2;
        const rad = 2.2 + Math.random() * 3.8;
        e.wanderX = p.x + Math.sin(a) * rad;
        e.wanderZ = p.z + Math.cos(a) * rad;
        e.wanderT = 0.85 + Math.random() * 0.7;
      }
      if (!this.hammerCommit(e) && this.deltaHasHammer(e)) this.startDeltaWind(e);
      go(e.wanderX, e.wanderZ, true, 1.05);
      return;
    }

    if (e.kind === "gamma") {
      e.wanderT -= dt;
      e.aiTimer -= dt;
      if (e.wanderT <= 0) {
        const a = Math.random() * Math.PI * 2;
        const rad = 3.5 + Math.random() * 11;
        e.wanderX = Math.sin(a) * rad;
        e.wanderZ = Math.cos(a) * rad;
        e.yaw = a;
        e.wanderT = 0.8 + Math.random() * 1.1;
      }
      if (e.aiTimer <= 0) {
        const a = Math.random() * Math.PI * 2;
        const rad = 2.4 + Math.random() * 12;
        e.laserAimX = Math.sin(a) * rad;
        e.laserAimY = 0.35 + Math.random() * 1.7;
        e.laserAimZ = Math.cos(a) * rad;
        e.aiTimer = 0.1 + Math.random() * 0.16;
      }
      this.holdGammaLaser(e, true, dt);
      go(e.wanderX, e.wanderZ, true, 1);
      return;
    }

    e.vx *= Math.pow(0.08, dt);
    e.vz *= Math.pow(0.08, dt);
    settle();
  }

  private headlessSpam(e: Unit) {
    const cap = this.heatHoldCap(e);
    const tryArm = (arm: ArmState, id: "leftArm" | "rightArm") => {
      if (!e.limbs[id].attached || arm.kind !== "idle" || arm.cool > 0) return;
      if (cap != null && arm.heat > cap - 0.1) return;
      const verb = armVerb(e.limbs[id].source ?? e.kind, e.limbs[id].arm);
      if (verb === "shield") return;
      if (verb === "hammer") {
        arm.hammer = true;
        arm.kind = "wind";
        arm.t = 0;
        arm.windup = 0;
        arm.windAngle = 0;
        arm.windPending = false;
        arm.hitDone = false;
        arm.landed = false;
        this.sndU(e).swing();
        return;
      }
      if (verb === "laser") {
        arm.laser = true;
        arm.kind = "beam";
        arm.t = 0;
        this.sndU(e).laserZap();
        return;
      }
      this.startPunch(e, arm, false);
    };
    tryArm(e.left, "leftArm");
    tryArm(e.right, "rightArm");
  }

  private aiCanCommit(e: Unit) {
    if (e.stun > 0) return false;
    if (this.titleZeta(e)) return true;
    if (e.aiLock > 0) return false;
    if (this.anyArm(e) || e.shoveT > 0) return false;
    return true;
  }

  private holdGammaLaser(e: Unit, on: boolean, dt = 0) {
    if (this.titleZeta(e)) {
      const arm =
        e.left.laser && e.limbs.leftArm.attached
          ? e.left
          : e.right.laser && e.limbs.rightArm.attached
            ? e.right
            : null;
      if (arm) this.holdTitleBeam(e, arm, on, dt);
      return;
    }
    this.holdGammaLaserArm(e, e.left, "leftArm", on);
    this.holdGammaLaserArm(e, e.right, "rightArm", on);
  }

  private holdGammaLaserArm(e: Unit, arm: ArmState, id: "leftArm" | "rightArm", on: boolean) {
    if (!arm.laser || !e.limbs[id].attached) return;
    if (arm.kind === "beam") {
      if (!on || arm.heat >= LASER.gammaCut) {
        arm.kind = "idle";
        e.gammaWait = LASER.gammaWaitMin + Math.random() * (LASER.gammaWaitMax - LASER.gammaWaitMin);
        return;
      }
      this.driveLaserArm(e, arm, true);
      return;
    }
    if (e.gammaWait > 0) return;
    if (on && arm.heat < LASER.gammaResume) {
      const foe = this.aiFocus?.(e) ?? this.player;
      if (foe) {
        e.laserAimX = foe.x;
        e.laserAimY = this.chestY(foe);
        e.laserAimZ = foe.z;
      }
      this.driveLaserArm(e, arm, true);
    }
  }

  private holdTitleBeam(e: Unit, arm: ArmState, on: boolean, dt: number) {
    if (e.gammaWait > 0) {
      e.gammaWait = Math.max(0, e.gammaWait - dt);
      return;
    }
    if (arm.kind === "beam") {
      e.beamBurst = Math.max(0, e.beamBurst - dt);
      const blow = !this.titleZeta(e) && arm.heat >= 1;
      const hot = arm.heat >= (this.titleZeta(e) ? 0.8 : 0.98);
      const timedOut = e.beamBurst <= 0 && !hot;
      if (!on || blow || timedOut || (this.titleZeta(e) && arm.heat >= 0.8)) {
        arm.kind = "idle";
        e.gammaWait = 0.25 + Math.random() * 0.55;
        return;
      }
      this.driveLaserArm(e, arm, true);
      return;
    }
    if (!on || arm.heat >= (this.titleZeta(e) ? 0.72 : 0.92)) return;
    const cook = !this.titleZeta(e) && Math.random() < 0.25;
    e.beamBurst = cook ? 99 : 1 + Math.random() * Math.max(0.2, LASER.playerSec - 1.15);
    const foe = this.aiFocus?.(e) ?? this.enemies.find((t) => t.alive);
    if (foe) {
      e.laserAimX = foe.x;
      e.laserAimY = this.chestY(foe);
      e.laserAimZ = foe.z;
    }
    this.driveLaserArm(e, arm, true);
  }

  private tickGammaAim(dt: number) {
    const k = 1 - Math.exp(-LASER.track * dt);
    const units = this.brawlRoster();
    for (const e of units) {
      if (!e.alive) continue;
      if (e.gammaWait > 0) e.gammaWait = Math.max(0, e.gammaWait - dt);
      if (this.isHeadless(e) && e.kind !== "alpha") continue;
      const beaming =
        (e.left.kind === "beam" && e.left.laser && e.limbs.leftArm.attached) ||
        (e.right.kind === "beam" && e.right.laser && e.limbs.rightArm.attached);
      if (!beaming) continue;
      const p = this.aiFocus?.(e) ?? this.player;
      if (!p) continue;
      let tx = p.x;
      let ty = this.chestY(p);
      let tz = p.z;
      if (!this.titleZeta(e)) {
        if (ty > 0.7) ty -= 0.36;
        if (!e.laserWobF1) {
          e.laserWobT = 0;
          e.laserWobF1 = 0.55 + Math.random() * 0.7;
          e.laserWobF2 = 0.9 + Math.random() * 1.1;
          e.laserWobF3 = 1.3 + Math.random() * 1.2;
          e.laserWobP1 = Math.random() * Math.PI * 2;
          e.laserWobP2 = Math.random() * Math.PI * 2;
        }
        e.laserWobT = (e.laserWobT ?? 0) + dt;
        const t = e.laserWobT;
        const pace = 0.7 + 0.4 * Math.sin(t * 0.41 + (e.laserWobP1 ?? 0));
        const p1 = e.laserWobP1 ?? 0;
        const p2 = e.laserWobP2 ?? 0;
        const onlyHead = p.limbs.head.attached && !p.limbs.torso.attached && this.arms(p) === 0 && this.legs(p) === 0;
        const amp = onlyHead ? 7.5 : 4;
        tx += 0.26 * amp * (Math.sin(t * e.laserWobF1 * pace + p1) * 0.62 + Math.sin(t * e.laserWobF2 * pace + p2) * 0.38);
        tz += 0.26 * amp * (Math.cos(t * e.laserWobF2 * pace + p1) * 0.62 + Math.sin(t * e.laserWobF3 * pace + p2) * 0.38);
        ty += 0.18 * amp * Math.sin(t * e.laserWobF1 * 0.85 * pace + p2);
        if (onlyHead) {
          tx += Math.cos(t * 1.7 + p1) * 0.85;
          tz += Math.sin(t * 1.3 + p2) * 0.85;
        }
      }
      e.laserAimX += (tx - e.laserAimX) * k;
      e.laserAimY += (ty - e.laserAimY) * k;
      e.laserAimZ += (tz - e.laserAimZ) * k;
    }
  }

  private anyArm(u: Unit) {
    return (
      u.left.kind !== "idle" ||
      u.right.kind !== "idle" ||
      u.leftKick.kind !== "idle" ||
      u.rightKick.kind !== "idle"
    );
  }

  private cancelWind(arm: ArmState) {
    if (arm.kind === "wind" || arm.kind === "press" || arm.kind === "beam") {
      arm.kind = "idle";
      arm.windPending = false;
    }
  }

  private armRecovering(arm: ArmState) {
    if (arm.kind === "idle" || arm.kind === "press" || arm.kind === "wind") return false;
    const dur = arm.kind === "heavy" ? 0.32 : arm.kind === "punch" ? 0.3 : 0.16;
    return arm.t > dur * 0.28;
  }

  private tryPlayerAttack() {
    if(this.bossMode && (this.bossEncounter.carried || this.bossChunks?.carrying || this.bossEncounter.phase === "reclaim"))return;
    const p = this.player;
    if (!p?.alive || this.screen !== "playing") return;
    if (p.slamT > 0 || p.ramT > 0 || p.downT > 0 || p.getupT > 0 || p.dodgeT > 0.12) {
      p.left.planted = false;
      p.right.planted = false;
      p.brace = false;
      return;
    }
    if (this.form(p) === "roll") {
      p.left.planted = false;
      p.right.planted = false;
      p.brace = false;
      this.driveHeadRam(p);
      return;
    }
    this.driveHand(p, MOUSE_HAND.lmb, input.attackDown);
    this.driveHand(p, MOUSE_HAND.rmb, input.heavyDown);
    p.brace = this.shieldPlanted(p);
  }

  private armState(u: Unit, hand: Hand) {
    return hand === "left" ? u.left : u.right;
  }

  private driveHand(u: Unit, hand: Hand, down: boolean) {
    const id = ARM_SOCKET[hand];
    this.driveArm(u, this.armState(u, hand), u.limbs[id].attached, down);
  }

  private driveKick(u: Unit, side: "left" | "right", down: boolean) {
    if (isHero(u.kind) && down) noteVerb("kick");
    const kick = side === "left" ? u.leftKick : u.rightKick;
    const legOn = side === "left" ? u.limbs.leftLeg.attached : u.limbs.rightLeg.attached;
    if (!legOn) {
      kick.kind = "idle";
      kick.armed = true;
      return;
    }
    if (!down) {
      kick.armed = true;
      return;
    }
    if (kick.kind === "kick") return;
    if (u.stun > 0.04 || u.dodgeT > 0.06) return;
    if (!kick.armed) return;
    kick.armed = false;
    kick.kind = "kick";
    kick.t = 0;
    kick.hitDone = false;
    this.playerFeedback?.(u, "kick");
    const id: LimbId = side === "left" ? "leftLeg" : "rightLeg";
    const next = Math.min(1, u.limbs[id].heat + CHIP.kickHeat);
    this.riseHeat(u, id, next);
    this.sndU(u).swing();
  }

  private driveArm(u: Unit, arm: ArmState, attached: boolean, down: boolean) {
    if (!attached) {
      if (arm.kind === "wind" || arm.kind === "press") {
        arm.kind = "idle";
        arm.windPending = false;
      }
      if (isHero(u.kind)) this.driveKick(u, arm === u.left ? "left" : "right", down);
      return;
    }
    const src = (arm === u.left ? u.limbs.leftArm.source : u.limbs.rightArm.source) ?? u.kind;
    const stored = (arm === u.left ? u.limbs.leftArm.arm : u.limbs.rightArm.arm);
    const verb = armVerb(src, stored);
    arm.hammer = verb === "hammer";
    arm.laser = verb === "laser";

    if (verb === "shield") {
      if (arm.kind === "press" || arm.kind === "wind" || arm.kind === "punch") {
        arm.kind = "idle";
        arm.windPending = false;
      }
      if (down && !arm.planted) this.playerFeedback?.(u, "shield");
      arm.planted = down;
      return;
    }

    if (arm.laser) {
      this.driveLaserArm(u, arm, down);
      return;
    }

    if (!arm.hammer) {
      this.drivePunch(u, arm, down);
      return;
    }

    if (arm.kind === "press") {
      if (down && arm.t >= 0.14) {
        arm.kind = "wind";
        arm.windup = arm.t;
        arm.windAngle = 0;
        arm.windPending = false;
        this.sndU(u).swing();
      } else if (!down) {
        this.sndU(u).swing();
        this.startJab(arm);
        this.playerFeedback?.(u, "jab");
      }
      return;
    }

    if (arm.kind === "wind") {
      if (!down) {
        if ((isHero(u.kind) || u.kind === "alpha" || (u.kind === "delta" && !this.isHeadless(u))) && arm.windup < 0.65) {
          this.feintWind(arm);
          return;
        }
        this.releaseWind(u, arm);
      }
      return;
    }

    if (u.stun > 0.04 || u.dodgeT > 0.06) return;
    // Only one upper hammer fits in the side-roll. Standing dual hammers are unchanged.
    const canRecover = this.isProneHammerDump(u, arm)
      ? this.proneDumpFollowThrough(u, arm) : this.armRecovering(arm);
    if (down && (arm.kind === "idle" || canRecover)) {
      const side = u === this.player && this.screen === "playing" ? this.crawlHammer(u) : null;
      if (!side || u[side] === arm) this.startPress(arm);
    }
  }

  private driveLaserArm(u: Unit, arm: ArmState, down: boolean) {
    const hero = isHero(u.kind) && this.screen === "playing";
    if (hero) {
      if (!down) {
        arm.armed = true;
        return;
      }
      if (u.stun > 0.04 || u.dodgeT > 0.06 || u.slamT > 0 || u.downT > 0 || u.getupT > 0) return;
      if (arm.heat >= 1) return;
      arm.kind = "beam";
      arm.t = 0;
      arm.boltQueued = true;
      if (arm.armed) noteVerb("laser");
      arm.armed = false;
      return;
    }
    if (!down) {
      if (arm.kind === "beam") arm.kind = "idle";
      return;
    }
    if (u.stun > 0.04 || u.dodgeT > 0.06 || u.slamT > 0 || u.downT > 0 || u.getupT > 0) {
      if (arm.kind === "beam") arm.kind = "idle";
      return;
    }
    if (arm.heat >= 1) return;
    if (!this.titleZeta(u) && arm.heat >= LASER.gammaCut) return;
    arm.kind = "beam";
  }

  private drivePunch(u: Unit, arm: ArmState, down: boolean) {
    if (!down) {
      arm.armed = true;
      if (arm.piston) {
        arm.piston = false;
        if (arm.kind === "punch") arm.kind = "idle";
      }
      return;
    }
    if (arm.piston) return;
    if (arm.kind === "press" || arm.kind === "wind") {
      arm.kind = "idle";
      arm.windPending = false;
    }
    if (u.stun > 0.04 || u.dodgeT > 0.06) return;
    if (arm.cool > 0) return;
    if (arm.kind !== "idle" && !this.armRecovering(arm)) return;
    if (!arm.armed) return;
    arm.armed = false;
    const side: "left" | "right" = arm === u.left ? "left" : "right";
    const chained = this.punchLast !== null && this.punchLast !== side && this.punchComboT > 0;
    this.startPunch(u, arm, chained);
    this.punchLast = side;
    this.punchComboT = 0.42;
  }

  private startPunch(u: Unit, arm: ArmState, chained: boolean, hold = 0, hook = false) {
    arm.kind = "punch";
    arm.t = 0;
    arm.hitDone = false;
    arm.landed = false;
    arm.hook = false;
    arm.piston = false;
    arm.charge = chained ? 0.2 : 0;
    arm.cool = chained ? 0.08 : 0.36;
    const id: LimbId = arm === u.left ? "leftArm" : "rightArm";
    arm.heat = Math.min(1, arm.heat + CHIP.jabberHeat);
    const cap = this.heatHoldCap(u);
    if (cap != null) arm.heat = Math.min(cap, arm.heat);
    arm.heatHold = CHIP.jabberHold;
    this.riseHeat(u, id, arm.heat);
    if (arm.heat >= 1) {
      this.overheatLimb(u, id);
      return;
    }
    this.sndU(u).swing();
    this.playerFeedback?.(u, "jab");
    this.wantJabberHold(u, arm);
    if (this.armIsSword(u, arm)) {
      this.startStep(u, isHero(u.kind) ? 5.8 : 4.4, isHero(u.kind) ? 0.26 : 0.3);
    }
  }

  private laserGlowTex() {
    if (this.laserGlowMap) return this.laserGlowMap;
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.22, "rgba(255,255,210,0.85)");
    g.addColorStop(0.5, "rgba(160,255,140,0.28)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    this.laserGlowMap = new THREE.CanvasTexture(c);
    this.laserGlowMap.needsUpdate = true;
    return this.laserGlowMap;
  }

  private makeLaserSizzle() {
    const map = this.laserGlowTex();
    const sprite = (opacity: number, scale: number) => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: map ?? undefined,
          color: 0xe8ffe8,
          transparent: true,
          opacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
      );
      s.scale.setScalar(scale);
      s.frustumCulled = false;
      return s;
    };
    const group = new THREE.Group();
    group.add(sprite(1, 0.2), sprite(0.55, 0.48));
    group.visible = false;
    return group;
  }

  private makeLaserBeam() {
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: 0x7dff8a,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const core = new THREE.MeshBasicMaterial({
      color: 0xe8ffe8,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 1), mat);
    outer.position.z = 0.5;
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 1), core);
    inner.position.z = 0.5;
    // Additive color cannot write depth. Draw the two bolt surfaces after
    // the boss writes his depth, and use only the real core for DoF depth.
    outer.userData.deferUntilBossDepth = true;
    inner.userData.deferUntilBossDepth = true;
    inner.userData.focusDepth = true;
    group.add(outer);
    group.add(inner);
    const lamp = new THREE.PointLight(0x7dff8a, 0, 4.6, 2);
    tagLight(lamp, "buster");
    lamp.position.set(0, 0, 0.5);
    lamp.visible = false;
    const hot = new THREE.PointLight(0xfff0c8, 0, 5.0, 2);
    tagLight(hot, "buster");
    hot.position.set(0, 0, 1);
    hot.visible = false;
    group.add(lamp, hot);
    group.visible = false;
    group.userData.mat = mat;
    group.userData.core = core;
    group.userData.lamp = lamp;
    group.userData.hot = hot;
    const sizzle = this.makeLaserSizzle();
    this.scene.add(sizzle);
    group.userData.sizzle = sizzle;
    return group;
  }

  private resetLaser() {
    if (this.player) {
      if (this.player.left.kind === "beam") this.player.left.kind = "idle";
      if (this.player.right.kind === "beam") this.player.right.kind = "idle";
      this.player.left.boltQueued = false;
      this.player.right.boltQueued = false;
    }
    for (let i = 0; i < (this.bolts?.length ?? 0); i++) this.killBolt(i);
    for (const b of this.beams ?? []) {
      b.visible = false;
      if (b.userData.sizzle) (b.userData.sizzle as THREE.Group).visible = false;
    }
  }

  private killBolt(i: number) {
    const bolt = this.bolts[i];
    const beam = this.beams[i];
    if (bolt) bolt.live = false;
    if (!beam) return;
    beam.visible = false;
    (beam.userData.lamp as THREE.PointLight).intensity = 0;
    (beam.userData.hot as THREE.PointLight).intensity = 0;
    (beam.userData.lamp as THREE.PointLight).visible = false;
    (beam.userData.hot as THREE.PointLight).visible = false;
    (beam.userData.sizzle as THREE.Group).visible = false;
  }

  private tickLaser(dt: number) {
    this.steamAcc += dt;
    if (this.player) this.tryBoltFire(this.player);
    for (const e of this.enemies) {
      if (e.alive) this.tryBoltFire(e);
    }
    this.tickBolts(dt);
  }

  private onlyHeadTarget(u: Unit) {
    const foe = this.aiFocus?.(u) ?? this.player;
    if (!foe || foe === u) return false;
    return foe.limbs.head.attached && !foe.limbs.torso.attached && this.arms(foe) === 0 && this.legs(foe) === 0;
  }

  private tryBoltFire(u: Unit) {
    this.tryArmBolt(u, u.left, "leftArm");
    this.tryArmBolt(u, u.right, "rightArm");
  }

  private tryArmBolt(u: Unit, arm: ArmState, id: LimbId) {
    if (!arm.laser || !u.limbs[id].attached) return;
    if (arm.cool > 0) return;
    const hero = isHero(u.kind) && this.screen === "playing";
    if (hero) {
      if (!arm.boltQueued) return;
    } else if (arm.kind !== "beam") {
      return;
    } else if (!this.titleZeta(u) && arm.heat >= LASER.gammaCut) {
      return;
    }
    this.spawnBolt(u, arm, id);
  }

  private spawnBolt(u: Unit, arm: ArmState, id: LimbId) {
    let slot = this.bolts.findIndex((b) => !b.live);
    if (slot < 0) slot = 0;
    const bolt = this.bolts[slot];
    const beam = this.beams[slot];
    if (!bolt || !beam) return;
    this.armMuzzle(u, id, _hit);
    let bossShot=false;
    if (u === this.player && this.screen === "playing") {
      bossShot=this.busterAimPoint(u, _hit, _look);
      _aimDir.set(_look.x - _hit.x, _look.y - _hit.y, _look.z - _hit.z);
    } else {
      this.barrelDir(u, id, _aimDir);
    }
    if (_aimDir.lengthSq() < 1e-8) setForward(u.yaw, _aimDir);
    else _aimDir.normalize();
    _desired.set(_aimDir.z, 0, -_aimDir.x);
    if (_desired.lengthSq() < 1e-8) _desired.set(1, 0, 0);
    else _desired.normalize();
    _look.crossVectors(_aimDir, _desired).normalize();
    const hero = isHero(u.kind);
    const sprayBase = hero
      ? LASER.spread
      : this.onlyHeadTarget(u)
        ? LASER.headSpread
        : LASER.enemySpread;
    const spray = sprayBase * Math.sqrt(Math.random());
    const spin = Math.random() * Math.PI * 2;
    _aimDir.addScaledVector(_desired, Math.cos(spin) * spray);
    _aimDir.addScaledVector(_look, Math.sin(spin) * spray);
    _aimDir.normalize();
    if (_hit.y < 0.08) _hit.y = 0.08;
    const col = KINDS[u.limbs[id].source ?? u.kind].colors.visor;
    bolt.live = true;
    bolt.x = _hit.x;
    bolt.y = _hit.y;
    bolt.z = _hit.z;
    bolt.dx = _aimDir.x;
    bolt.dy = _aimDir.y;
    bolt.dz = _aimDir.z;
    bolt.range = bossShot ? BOSS_HEAD_RANGE : LASER.range;
    bolt.left = bolt.range;
    bolt.dmg = hero ? LASER.playerDmg : LASER.enemyDmg;
    bolt.col = col;
    bolt.from = u;
    bolt.hero = hero;
    arm.boltQueued = false;
    arm.cool = laserBoltInterval();
    const add = laserHeatPerShot(hero);
    const cap = this.heatHoldCap(u);
    const next = Math.min(cap == null ? 1 : cap, arm.heat + add);
    this.riseHeat(u, id, next);
    arm.heat = next;
    this.paintHeat(u.rig.groups[id], arm.heat);
    this.snd(_hit.x, _hit.y, _hit.z).laserZap();
    this.playerFeedback?.(u, "laser");
    if (arm.heat >= 1) {
      arm.kind = "idle";
      this.overheatLimb(u, id);
    } else if (!hero && !this.titleZeta(u) && arm.heat >= LASER.gammaCut) {
      arm.kind = "idle";
      u.gammaWait = LASER.gammaWaitMin + Math.random() * (LASER.gammaWaitMax - LASER.gammaWaitMin);
    }
    const mat = beam.userData.mat as THREE.MeshBasicMaterial;
    const core = beam.userData.core as THREE.MeshBasicMaterial;
    mat.color.setHex(col);
    mat.opacity = 0.72;
    core.opacity = 0.95;
    this.placeBoltMesh(slot);
    if (this.steamAcc > 0.08) {
      this.steamAcc = 0;
      this.puffSteam(_hit, 1);
    }
  }

  private placeBoltMesh(i: number) {
    const bolt = this.bolts[i];
    const beam = this.beams[i];
    if (!bolt || !beam || !bolt.live) return;
    _hit.set(bolt.x, bolt.y, bolt.z);
    _aimDir.set(bolt.dx, bolt.dy, bolt.dz);
    _look.copy(_hit).add(_aimDir);
    // The simulated point is the leading tip, not the rear of the beam.
    // Grow the trail from the muzzle, never backward into the firing arm.
    const length = Math.min(LASER.boltLen, Math.max(0, (bolt.range??LASER.range) - bolt.left));
    beam.scale.set(1, 1, length);
    beam.position.copy(_hit).addScaledVector(_aimDir, -length);
    beam.lookAt(_look);
    beam.visible = length > 0;
    (beam.userData.sizzle as THREE.Group).visible = false;
    this.claimBank(bolt.x, bolt.y, bolt.z, 0.12, 1, 0.22, 10, 26, 12, "buster");
  }

  private popBolt(pos: THREE.Vector3) {
    gameAudio.at(pos.x, pos.y, pos.z).weaponHit("jabber");
    if (this.impactFlashes.length > 10) this.impactFlashes.shift();
    this.impactFlashes.push({
      light: "buster",
      x: pos.x,
      y: pos.y,
      z: pos.z,
      r: 0.12,
      g: 1,
      b: 0.22,
      intensity: 16,
      range: 16,
      life: 0.16,
      max: 0.16,
    });
  }

  private tickBolts(dt: number) {
    const step = LASER.boltSpeed * dt;
    for (let i = 0; i < this.bolts.length; i++) {
      const bolt = this.bolts[i];
      if (!bolt.live) {
        this.killBolt(i);
        continue;
      }
      const from = bolt.from;
      if (!from) {
        this.killBolt(i);
        continue;
      }
      _hit.set(bolt.x, bolt.y, bolt.z);
      _aimDir.set(bolt.dx, bolt.dy, bolt.dz);
      const reach = Math.min(step, Math.max(0, bolt.left));
      const targets = this.hitTargets(from);
      const trace = this.traceAlong(_hit, _aimDir, 0, reach, targets, true);
      if(this.bossMode && from===this.player && this.bossEncounter.chunkCombat && this.mastermind &&
          this.bossEncounter.phase!=="reveal"&&this.bossEncounter.phase!=="defeat"){
        const hit=bossHeadEntry(this.mastermind.head,_hit,_aimDir,0,Math.min(reach,trace.along));
        if(hit!==null&&(!(trace.target||trace.blocked)||hit<trace.along)){
          const at=_hit.clone().addScaledVector(_aimDir,hit);
          this.popBolt(at);this.killBolt(i);
          if(this.bossGammaT<=0&&this.bossEncounter.hitHead(BOSS_FIGHT.gammaHeadDamage,1,false)){
            this.bossGammaT=.36;this.burst(at,_up,0x86ffa5,7);
            this.addFloater(String(BOSS_FIGHT.gammaHeadDamage),at,"dmg");
          }
          continue;
        }
      }
      if(this.bossMode && from===this.player && this.bossEncounter.vulnerable && this.mastermind) {
        const ray=new THREE.Ray(_hit.clone(),_aimDir.clone());
        let nearest=trace.along,sideHit=-1,point:THREE.Vector3|null=null;
        for(const side of this.bossEncounter.sides) {
          const sphere=new THREE.Sphere(this.mastermind.fistWorlds[side],BOSS_FIGHT.fistRadius);
          const at=sphere.containsPoint(_hit)?_hit.clone():ray.intersectSphere(sphere,new THREE.Vector3());
          if(at && at.distanceTo(_hit)<=reach && at.distanceTo(_hit)<nearest){nearest=at.distanceTo(_hit);sideHit=side;point=at;}
        }
        if(sideHit>=0 && point){this.bossEncounter.hitFist(sideHit,LASER.playerDmg*.5);this.popBolt(point);this.killBolt(i);continue;}
      }
      const hit = !!(trace.target && trace.limb) || trace.blocked;
      if (hit) {
        _look.copy(trace.point);
        this.popBolt(_look);
        const sizzle = this.beams[i].userData.sizzle as THREE.Group;
        sizzle.visible = true;
        sizzle.position.copy(_look);
        for (const child of sizzle.children) {
          ((child as THREE.Sprite).material as THREE.SpriteMaterial).color.setHex(bolt.col);
        }
        this.burst(_look, _aimDir, bolt.col, 8);
        if((bolt.range??LASER.range)-bolt.left+trace.along<=LASER.range)this.resolveLaserHits(trace, from);
        this.killBolt(i);
        continue;
      }
      bolt.x += bolt.dx * step;
      bolt.y += bolt.dy * step;
      bolt.z += bolt.dz * step;
      bolt.left -= step;
      if (bolt.left <= 0 || bolt.y < 0.04) {
        _look.set(bolt.x, bolt.y, bolt.z);
        this.popBolt(_look);
        this.killBolt(i);
        continue;
      }
      this.placeBoltMesh(i);
    }
  }

  private armMuzzle(u: Unit, id: LimbId, out: THREE.Vector3) {
    const fore = id === "leftArm" ? u.rig.leftFore : u.rig.rightFore;
    if (fore) {
      let glow: THREE.Object3D | undefined;
      fore.traverse((o) => {
        if (o.userData.role === "muzzleGlow") glow = o;
      });
      if (glow) {
        // The cylinder hangs along -Y; its front face is local y = -0.5.
        // localToWorld includes the dressed/grafted muzzle's own scale.
        glow.localToWorld(out.set(0, -0.5, 0));
        return;
      }
      fore.getWorldPosition(out);
      out.y -= 0.35;
      return;
    }
    out.set(u.x, this.chestY(u), u.z);
  }

  private barrelDir(u: Unit, id: LimbId, out: THREE.Vector3) {
    const fore = id === "leftArm" ? u.rig.leftFore : u.rig.rightFore;
    if (fore?.parent) {
      fore.updateWorldMatrix(true, false);
      out.set(0, -1, 0).transformDirection(fore.matrixWorld);
      if (out.lengthSq() > 1e-8) {
        out.normalize();
        return;
      }
    }
    setForward(u.yaw, out);
  }

  private coverAlong(origin: THREE.Vector3, dir: THREE.Vector3, near: number, maxT: number, swept = false) {
    let best = swept ? Infinity : maxT;
    for (const o of this.arena.obstacles) {
      if (swept) {
        const t = cylinderEntry(origin, dir, o, near, Math.min(maxT, best));
        if (t !== null) best = t;
        continue;
      }
      const t = rayCircleT(origin.x, origin.z, dir.x, dir.z, o.x, o.z, o.r, near, best);
      if (t === null) continue;
      const y = origin.y + dir.y * t;
      if (y < 0.04 || y > o.h) continue;
      best = t;
    }
    return best;
  }

  private aimCannons(u: Unit) {
    if (u.left.kind === "beam" && u.left.laser) this.pointCannon(u, "leftArm");
    if (u.right.kind === "beam" && u.right.laser) this.pointCannon(u, "rightArm");
  }

  private pointCannon(u: Unit, id: LimbId) {
    const mesh = id === "leftArm" ? u.rig.leftArm : u.rig.rightArm;
    const fore = id === "leftArm" ? u.rig.leftFore : u.rig.rightFore;
    if (!mesh?.parent || !fore) return;
    this.cannonAimDir(u, id, _aimDir);
    mesh.parent.updateWorldMatrix(true, false);
    if (u === this.player && this.screen === "playing") {
      // Include the body's nonuniform squash/stretch, not just its rotation.
      _aimParentInverse.copy(mesh.parent.matrixWorld).invert();
      _look.copy(_aimDir).transformDirection(_aimParentInverse);
    } else {
      mesh.parent.getWorldQuaternion(_wq);
      _invQ.copy(_wq).invert();
      _look.copy(_aimDir).normalize().applyQuaternion(_invQ);
    }
    if (_look.lengthSq() < 1e-8) return;
    _look.normalize();
    mesh.quaternion.setFromUnitVectors(_down, _look);
    fore.rotation.set(0, 0, 0);
    const buzz = performance.now();
    fore.rotateX(Math.sin(buzz * 0.14) * 0.032);
    fore.rotateZ(Math.sin(buzz * 0.19) * 0.018);
    mesh.updateWorldMatrix(true, true);
  }

  private cannonAimDir(u: Unit, id: LimbId, out: THREE.Vector3) {
    if (u === this.player && this.screen === "playing") {
      // Keep the firing pose parallel to the view. Projectile convergence is
      // separate: a near target must not fold either arm across the body.
      this.cameraAim(_aimFrom, out);
      return;
    }
    setRight(u.yaw, _right);
    const side = id === "leftArm" ? -1 : 1;
    _aimFrom.set(
      u.x + _right.x * side * 0.3,
      this.chestY(u) + u.y * 0.85,
      u.z + _right.z * side * 0.3,
    );
    out.set(u.laserAimX - _aimFrom.x, u.laserAimY - _aimFrom.y, u.laserAimZ - _aimFrom.z);
    if (out.lengthSq() < 1e-8) setForward(u.yaw, out);
    else out.normalize();
    const yawLimit = Math.PI / 3;
    const horiz = Math.hypot(out.x, out.z);
    const aimYaw = horiz < 1e-4 ? u.yaw : Math.atan2(out.x, out.z);
    let turn = aimYaw - u.yaw;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    turn = THREE.MathUtils.clamp(turn, -yawLimit, yawLimit);
    const pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(out.y, -1, 1)), -0.61, 0.7);
    const flat = Math.cos(pitch);
    out.set(Math.sin(u.yaw + turn) * flat, Math.sin(pitch), Math.cos(u.yaw + turn) * flat);
  }

  private cameraAim(from: THREE.Vector3, dir: THREE.Vector3) {
    // Use the camera actually shown, including shoulder offset, smoothing and
    // FOV. cameraPlacement's desired look point is not a world-space target.
    this.camera.updateMatrixWorld(true);
    from.setFromMatrixPosition(this.camera.matrixWorld);
    dir.set(0, LOOK.reticleNdcY, 0.5).unproject(this.camera).sub(from).normalize();
  }

  private busterAimPoint(u: Unit, muzzle: THREE.Vector3, out: THREE.Vector3) {
    this.cameraAim(_camFrom, _cameraRay);
    // Ignore objects behind the muzzle plane (the camera sits behind us).
    // The muzzle-origin bolt sweep still handles cover between gun and target.
    const ahead = (muzzle.x - _camFrom.x) * _cameraRay.x +
      (muzzle.y - _camFrom.y) * _cameraRay.y + (muzzle.z - _camFrom.z) * _cameraRay.z;
    const near = Math.max(0.02, ahead + 0.02);
    let far = _camFrom.distanceTo(muzzle) + LASER.range;
    if (_cameraRay.y < -1e-6) {
      const floor = (0.04 - _camFrom.y) / _cameraRay.y;
      if (floor > near) far = Math.min(far, floor);
    }
    if(this.bossMode&&this.bossEncounter.chunkCombat&&this.mastermind&&this.bossEncounter.phase!=="reveal"&&this.bossEncounter.phase!=="defeat"){
      const max=_camFrom.distanceTo(muzzle)+BOSS_HEAD_RANGE;
      const contact=bossHeadEntry(this.mastermind.head,_camFrom,_cameraRay,near,max);
      if(contact!==null){
        const visible=this.traceAlong(_camFrom,_cameraRay,near,contact,this.hitTargets(u),true);
        if(!visible.target&&!visible.blocked){
          out.copy(_camFrom).addScaledVector(_cameraRay,contact+.35);
          return true;
        }
      }
    }
    const trace = this.traceAlong(_camFrom, _cameraRay, near, far, this.hitTargets(u));
    out.copy(trace.point);
    return false;
  }

  private reticleWorld(out: THREE.Vector3) {
    this.cameraPlacement(_camFrom, out);
    _desired.copy(out).sub(_camFrom);
    if (_desired.lengthSq() < 1e-8) return;
    _desired.normalize();
    _right.crossVectors(_desired, _up).normalize();
    _aimAt.crossVectors(_right, _desired).normalize();
    const toLook = _camFrom.distanceTo(out);
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * toLook;
    out.addScaledVector(_aimAt, LOOK.reticleNdcY * half);
  }

  private punchAim(u: Unit, dir: THREE.Vector3, from?: THREE.Vector3) {
    if (u === this.player && this.screen === "playing") {
      this.reticleWorld(_look);
      const ox = from ? from.x : u.x;
      const oy = from ? from.y : this.chestY(u) + u.y * 0.85;
      const oz = from ? from.z : u.z;
      dir.set(_look.x - ox, _look.y - oy, _look.z - oz);
      if (dir.lengthSq() < 1e-8) setForward(u.yaw, dir);
      else dir.normalize();
      return;
    }
    setForward(u.yaw, dir);
  }

  private shoulderWorld(u: Unit, arm: ArmState, out: THREE.Vector3) {
    const mesh = arm === u.left ? u.rig.leftArm : u.rig.rightArm;
    if (mesh) {
      mesh.updateWorldMatrix(true, false);
      out.setFromMatrixPosition(mesh.matrixWorld);
      return;
    }
    const side = arm === u.left ? -1 : 1;
    setRight(u.yaw, _right);
    out.set(u.x + _right.x * side * 0.38, this.chestY(u) + 0.16 + u.y, u.z + _right.z * side * 0.38);
  }

  private driveTitleCamera(dt: number) {
    this.camYaw += dt * 0.32;
    const r = this.arena.radius * 0.76;
    this.camera.position.set(Math.sin(this.camYaw) * r, 9.4, Math.cos(this.camYaw) * r);
    this.camera.lookAt(0, 1.05, 0);
    this.camera.fov = 52;
    this.camera.updateProjectionMatrix();
  }

  private cameraPlacement(from: THREE.Vector3, look: THREE.Vector3) {
    if (this.screen === "title") {
      const r = this.arena.radius * 0.76;
      const yaw = this.camYaw;
      from.set(Math.sin(yaw) * r, 9.4, Math.cos(yaw) * r);
      look.set(0, 1.05, 0);
      return;
    }
    const p = this.player;
    const lookYw = this.camLookY;
    const settings = this.cameraSettings ?? CAMERA_DEFAULTS;
    const dist =
      (this.form(p) === "roll"
        ? 2.7
        : this.form(p) === "flop"
          ? 2.7
          : this.form(p) === "crawl"
            ? 2.9
            : 3.2 + (settings.impact ? this.camKick * 0.35 : 0)) * settings.distance / 100;
    const yaw = this.camYaw;
    // Keep the old eye orbit/default framing; beyond its former upper limit,
    // crane the gaze upward instead of trying to push the eye under the floor.
    const pitch = Math.max(-.18, this.camPitch);
    const shoulder = settings.shoulder;
    from.set(
      p.x - Math.sin(yaw) * Math.cos(pitch) * dist - Math.cos(yaw) * shoulder,
      lookYw + 0.12 + Math.sin(pitch) * dist + p.y * 0.85 + settings.height,
      p.z - Math.cos(yaw) * Math.cos(pitch) * dist + Math.sin(yaw) * shoulder,
    );
    setForward(yaw, _fwd);
    look.set(p.x + _fwd.x * settings.aimDistance, lookYw + p.y * 0.85 + 0.04, p.z + _fwd.z * settings.aimDistance);
    this.containCamera(from);
    if (this.camPitch < -.18) {
      const horizontal = Math.hypot(look.x - from.x, look.z - from.z);
      const elevation = Math.atan2(look.y - from.y, horizontal) + (-.18 - this.camPitch);
      look.y = from.y + Math.tan(Math.min(Math.PI * 5 / 12, elevation)) * horizontal;
    }
  }

  private containCamera(from: THREE.Vector3) {
    const p = this.player;
    const headY = this.camLookY + p.y * 0.85;
    const shoulder = (this.cameraSettings ?? CAMERA_DEFAULTS).shoulder;
    const shx = -Math.cos(this.camYaw) * shoulder;
    const shz = Math.sin(this.camYaw) * shoulder;
    const legal = (x: number, z: number, y: number) => {
      if (y < 0.4) return false;
      for (const o of this.arena.obstacles) {
        if (Math.hypot(x - o.x, z - o.z) < o.r + 0.5) return false;
      }
      return true;
    };
    const ox = from.x;
    const oy = from.y;
    const oz = from.z;
    let tx = p.x + shx;
    const ty = Math.max(0.4, headY + 0.55);
    let tz = p.z + shz;
    if (!legal(from.x, from.z, from.y)) {
      // The shoulder can sit inside a pillar's camera margin.
      // Establish a legal endpoint BEFORE searching toward it.
      const margin = 0.00001;
      for (let i = 0; i < 16 && !legal(tx, tz, ty); i++) {
        for (const o of this.arena.obstacles) {
          const dx = tx - o.x, dz = tz - o.z;
          const distance = Math.hypot(dx, dz);
          const clearance = o.r + 0.5 + margin;
          if (distance < clearance) {
            tx = o.x + (distance > 0 ? dx / distance : 1) * clearance;
            tz = o.z + (distance > 0 ? dz / distance : 0) * clearance;
          }
        }
      }
      // The arena center is free of pillars. Use it only if margins overlap.
      if (!legal(tx, tz, ty)) { tx = 0; tz = 0; }
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) * 0.5;
        const x = ox + (tx - ox) * mid;
        const y = oy + (ty - oy) * mid;
        const z = oz + (tz - oz) * mid;
        if (legal(x, z, y)) hi = mid;
        else lo = mid;
      }
      from.set(ox + (tx - ox) * hi, oy + (ty - oy) * hi, oz + (tz - oz) * hi);
    }
    const MIN = 1.85;
    const dx = from.x - p.x;
    const dz = from.z - p.z;
    const dXZ = Math.hypot(dx, dz);
    const dy = from.y - headY;
    const d = Math.hypot(dXZ, dy);
    if (d < MIN) {
      from.y = headY + Math.sqrt(Math.max(0.25, MIN * MIN - dXZ * dXZ));
    }
  }

  private traceAlong(origin: THREE.Vector3, dir: THREE.Vector3, near: number, maxCam: number, targets: Unit[], swept = false) {
    const cover = this.coverAlong(origin, dir, near, maxCam, swept);
    let maxReach = Math.min(maxCam, cover);
    let blocked = swept && cover <= maxCam;
    if (swept && dir.y < 0) {
      const floor = (0.04 - origin.y) / dir.y;
      if (floor >= near && floor <= maxReach) { maxReach = floor; blocked = true; }
    }
    let bestAlong = maxReach;
    let bestRad = Infinity;
    let bestT: Unit | null = null;
    let bestLimb: LimbId | null = null;
    for (const t of targets) {
      if (!t.alive) continue;
      for (const id of LIMB_ORDER) {
        if (!t.limbs[id].attached) continue;
        limbWorldPos(t.rig, id, _limb);
        const dx = _limb.x - origin.x;
        const dy = _limb.y - origin.y;
        const dz = _limb.z - origin.z;
        const centerAlong = dx * dir.x + dy * dir.y + dz * dir.z;
        const allow = (HIT.limbRadius[id] + 0.16) * t.rig.root.scale.x;
        const along = swept ? sphereEntry(origin, dir, _limb, allow, near, maxReach) : centerAlong;
        if (along === null || along < near || along > maxReach) continue;
        const px = dx - dir.x * centerAlong;
        const py = dy - dir.y * centerAlong;
        const pz = dz - dir.z * centerAlong;
        const rad = Math.hypot(px, py, pz);
        if (rad > allow) continue;
        const closer = swept
          ? along < bestAlong || (along === bestAlong && !blocked && !bestT)
          : along < bestAlong - 0.04 || (along <= bestAlong + 0.04 && rad < bestRad);
        if (closer) {
          bestAlong = along;
          bestRad = rad;
          bestT = t;
          bestLimb = id;
        }
      }
    }
    if (bestT && bestLimb) {
      bestLimb = this.absorbShield(bestT, bestLimb, origin);
      _aimAt.copy(origin).addScaledVector(dir, bestAlong);
    } else {
      let tHit = maxReach;
      if (dir.y < -0.02) {
        const gt = (0.04 - origin.y) / dir.y;
        if (gt > near && gt < maxReach) tHit = gt;
      }
      _aimAt.copy(origin).addScaledVector(dir, tHit);
      bestAlong = tHit;
    }
    return { point: _aimAt.clone(), target: bestT, limb: bestLimb, along: bestAlong, blocked: !bestT && blocked };
  }

  private resolveLaserHits(
    trace: { point: THREE.Vector3; target: Unit | null; limb: LimbId | null },
    from: Unit,
  ) {
    if (trace.target && trace.limb) {
      const dmg = isHero(from.kind) ? LASER.playerDmg : LASER.enemyDmg;
      this.damageLimb(trace.target, trace.limb, dmg, from, isHero(from.kind), false, 0, true);
      if (isHero(from.kind)) {
        this.combo += 1;
        this.comboT = 1.35;
      }
    }
    this.hurtLoose(trace.point.x, trace.point.z, 0.7, isHero(from.kind) ? LASER.playerDmg : LASER.enemyDmg * 0.5, _aimDir.x, _aimDir.z);
  }

  private startPress(arm: ArmState) {
    arm.kind = "press";
    arm.t = 0;
    arm.hitDone = false;
    arm.landed = false;
    arm.hook = false;
    arm.charge = 0;
    arm.windup = 0;
    arm.windAngle = 0;
    arm.windPending = false;
  }

  private startJab(arm: ArmState) {
    arm.kind = "jab";
    arm.t = 0;
    arm.hitDone = false;
    arm.landed = false;
    arm.charge = 0;
  }

  private feintWind(arm: ArmState) {
    arm.kind = "idle";
    arm.t = 0;
    arm.windPending = false;
    arm.windup = 0;
    arm.windAngle = 0;
    arm.armed = false;
    arm.cool = 0.22;
  }

  private releaseWind(u: Unit, arm: ArmState) {
    if (arm.kind !== "wind") return;
    if (arm.windAngle < Math.PI * 2) {
      arm.windPending = true;
      return;
    }
    this.launchHeavy(u, arm);
  }

  private launchHeavy(u: Unit, arm: ArmState) {
    if (isHero(u.kind)) noteVerb(arm.hammer ? "hammer" : "punch");
    arm.charge = THREE.MathUtils.clamp((arm.windup - 0.35) / 2.65, 0, 1);
    arm.kind = "heavy";
    arm.t = 0;
    arm.hitDone = false;
    arm.landed = false;
    this.sndU(u).swing();
    if (arm.hammer) {
      this.playerFeedback?.(u, "release");
      this.startUppercut(u, arm.charge);
    }
    else this.startLunge(u, arm.charge);
    if (u.kind === "delta" && !this.isHeadless(u)) u.deltaLastHammer = arm === u.left ? "leftArm" : "rightArm";
    if (u.kind === "delta" && this.isHeadless(u)) u.aiLock = Math.max(u.aiLock, 2.3);
  }

  private startUppercut(u: Unit, charge: number) {
    if (!u.alive || u.downT > 0 || u.slamT > 0) return;
    if (u === this.player && this.screen === "playing" && this.oneArmCrawl(u)) return;
    setForward(u.yaw, _fwd);
    const legs = this.legs(u);
    u.lungeDx = _fwd.x;
    u.lungeDz = _fwd.z;
    u.lungeT = 0.3 + charge * 0.08;
    const lunge = 3.8 + charge * 2.4;
    u.lungeSpd = lunge * (legs === 0 ? 0.38 : legs === 1 ? 0.7 : 1);
    u.vx = u.lungeDx * u.lungeSpd;
    u.vz = u.lungeDz * u.lungeSpd;
    if (legs >= 1) {
      const hop = (3.8 + charge * 1.7) * 1.25;
      u.vy = Math.max(u.vy, hop);
      u.y = Math.max(u.y, 0.08);
    }
  }

  private startLunge(u: Unit, charge: number) {
    if (!u.alive || u.downT > 0 || u.slamT > 0) return;
    if (u === this.player && this.screen === "playing" && this.oneArmCrawl(u)) return;
    setForward(u.yaw, _fwd);
    const legs = this.legs(u);
    u.lungeDx = _fwd.x;
    u.lungeDz = _fwd.z;
    u.lungeT = 0.2 + charge * 0.1;
    u.lungeSpd = (9.2 + charge * 6.4) * (legs === 0 ? 0.38 : legs === 1 ? 0.7 : 1);
    u.vx = u.lungeDx * u.lungeSpd;
    u.vz = u.lungeDz * u.lungeSpd;
    if (legs >= 1) {
      u.vy = Math.max(u.vy, 1.35 + charge * 1.7);
      u.y = Math.max(u.y, 0.05);
    }
  }

  private startStep(u: Unit, spd: number, dur: number) {
    if (!u.alive || u.downT > 0 || u.slamT > 0 || u.dodgeT > 0) return;
    if (u === this.player && this.screen === "playing" && this.oneArmCrawl(u)) return;
    setForward(u.yaw, _fwd);
    const legs = this.legs(u);
    u.lungeDx = _fwd.x;
    u.lungeDz = _fwd.z;
    u.lungeT = dur;
    u.lungeSpd = spd * (legs === 0 ? 0.42 : legs === 1 ? 0.72 : 1);
    u.vx = u.lungeDx * u.lungeSpd;
    u.vz = u.lungeDz * u.lungeSpd;
  }

  private tickLunge(u: Unit, dt: number) {
    if (u.lungeT <= 0) return false;
    u.lungeT = Math.max(0, u.lungeT - dt);
    const fade = u.lungeT > 0.07 ? 1 : u.lungeT / 0.07;
    u.vx = u.lungeDx * u.lungeSpd * fade;
    u.vz = u.lungeDz * u.lungeSpd * fade;
    this.tickGravity(u, dt);
    u.x += u.vx * dt;
    u.z += u.vz * dt;
    this.syncRoot(u);
    return true;
  }

  private crossedPhase(prev: number, next: number, mark: number) {
    const tau = Math.PI * 2;
    const p = ((prev % tau) + tau) % tau;
    const n = ((next % tau) + tau) % tau;
    if (n >= p) return p <= mark && n > mark;
    return p <= mark || n > mark;
  }

  private pickEnemyArm(u: Unit) {
    const usable = (arm: ArmState, id: LimbId) => {
      if (!u.limbs[id].attached) return false;
      if (arm.laser) return false;
      if (!this.heatSafeArm(u, arm)) return false;
      const verb = armVerb(u.limbs[id].source ?? u.kind, u.limbs[id].arm);
      return verb !== "shield";
    };
    const l = usable(u.left, "leftArm");
    const r = usable(u.right, "rightArm");
    if (r && l) return Math.random() < 0.55 ? u.right : u.left;
    if (r) return u.right;
    if (l) return u.left;
    return null;
  }

  private hammerCruise(e: Unit) {
    const holding =
      e.left.kind === "press" || e.left.kind === "wind" || e.right.kind === "press" || e.right.kind === "wind";
    if (!holding || !this.deltaHasHammer(e)) return false;
    if (e.kind === "alpha") return true;
    return e.kind === "delta" && !this.isHeadless(e);
  }

  private dropExtraShield(e: Unit) {
    if (this.limbVerb(e, "leftArm") !== "shield" || this.limbVerb(e, "rightArm") !== "shield") return;
    if (!e.limbs.leftArm.attached || !e.limbs.rightArm.attached) return;
    const id = "rightArm" as const;
    const {hp,max}=e.limbs[id];
    const src = e.limbs[id].source ?? e.kind;
    const group = detachLimb(e.rig, id, this.scene);
    e.limbs[id].attached = false;
    e.limbs[id].hp = 0;
    e.limbs[id].heat = 0;
    e.right = idleArm(false);
    this.noteSnap(e);
    if (group) {
      this.tossDropped(group, { slot: "arm", side: viewSideOf(id) ?? "left", source: src, arm: "shield",
        graftCondition:group.userData.playerDropWear?{hp,max}:undefined }, e);
    }
  }

  private smokeBreak(u: Unit, id: LimbId, group: THREE.Group) {
    this.jointGas.startLimb(u, id);
    this.jointGas.startPiece(group, u.rig.root.scale.x);
  }

  private tickHeadDump(p: Unit, dt: number) {
    if (!isHero(p.kind)) return;
    if (p.limbs.torso.attached) {
      p.headDumpFree = true;
      p.headDumpGrace = 0;
      return;
    }
    p.headDumpGrace = Math.max(0, p.headDumpGrace - dt);
  }

  private deltaHasHammer(u: Unit) {
    const ham = (id: LimbId, arm: ArmState) => {
      if (!u.limbs[id].attached) return false;
      return armVerb(u.limbs[id].source ?? u.kind, u.limbs[id].arm) === "hammer";
    };
    return ham("leftArm", u.left) || ham("rightArm", u.right);
  }

  private deltaCommit(u: Unit) {
    if (u.kind !== "delta" || this.isHeadless(u)) return false;
    return this.hammerCommit(u);
  }

  private windArmor(u: Unit) {
    if (this.isHeadless(u)) return false;
    if (u.kind !== "delta" && u.kind !== "alpha") return false;
    return this.hammerCommit(u);
  }

  private hammerCommit(u: Unit) {
    const busy = (arm: ArmState, id: LimbId) =>
      u.limbs[id].attached && arm.hammer && (arm.kind === "wind" || arm.kind === "heavy");
    return busy(u.left, "leftArm") || busy(u.right, "rightArm");
  }

  private startDeltaWind(u: Unit) {
    if (u.aiLock > 0 || this.hammerCommit(u)) return;
    this.windHammers(u);
    if (!this.isHeadless(u)) {
      u.vx = 0;
      u.vz = 0;
      u.lungeT = 0;
    }
  }

  private startAlphaWind(u: Unit) {
    if (this.hammerCommit(u)) return;
    this.windHammers(u);
    u.vx = 0;
    u.vz = 0;
    u.lungeT = 0;
  }

  private windHammers(u: Unit) {
    const wind = (arm: ArmState, id: LimbId) => {
      if (!u.limbs[id].attached) return;
      if (armVerb(u.limbs[id].source ?? u.kind, u.limbs[id].arm) !== "hammer") return;
      arm.hammer = true;
      arm.kind = "wind";
      arm.t = 0;
      arm.windup = 0;
      arm.windAngle = 0;
      arm.windPending = false;
      arm.hitDone = false;
      arm.landed = false;
    };
    wind(u.left, "leftArm");
    wind(u.right, "rightArm");
    this.sndU(u).swing();
  }

  private hammerOn(u: Unit, id: "leftArm" | "rightArm") {
    return u.limbs[id].attached && armVerb(u.limbs[id].source ?? u.kind, u.limbs[id].arm) === "hammer";
  }

  private dualHammers(u: Unit) {
    return this.hammerOn(u, "leftArm") && this.hammerOn(u, "rightArm");
  }

  private firstHammer(u: Unit) {
    return this.hammerOn(u, "leftArm") ? u.left : u.right;
  }

  private alphaDumpAt(u: Unit, arm: ArmState) {
    if (!this.dualHammers(u)) return HAMMER_GLOW_SEC;
    return arm === this.firstHammer(u) ? HAMMER_GLOW_SEC : HAMMER_GLOW_SEC + 1;
  }

  private alphaDumpOpen(u: Unit, arm: ArmState) {
    if (!this.dualHammers(u)) return true;
    if (arm === this.firstHammer(u)) return true;
    const first = this.firstHammer(u);
    return first.kind !== "wind";
  }

  private deltaDumpOpen(u: Unit, arm: ArmState) {
    if (arm !== u.right) return true;
    if (!u.limbs.leftArm.attached || !u.left.hammer) return true;
    if (u.left.kind === "wind") return false;
    if (u.left.kind === "heavy" && u.left.t < 0.4) return false;
    return true;
  }

  private controlArmlessKick(e: Unit, target: Unit, dt: number) {
    if (this.screen !== "playing" || !e.limbs.torso.attached ||
        (!e.limbs.leftLeg.attached && !e.limbs.rightLeg.attached) ||
        e.y > 0.09 || e.stun > 0 || e.knockT > 0 || e.dodgeT > 0 ||
        e.downT > 0 || e.getupT > 0 || e.shoveT > 0) return false;
    if (e.leftKick.kind !== "kick" && e.rightKick.kind !== "kick") {
      const dx = target.x - e.x;
      const dz = target.z - e.z;
      const dist = Math.hypot(dx, dz);
      const blind = this.isHeadless(e);
      const forward = dx * Math.sin(e.yaw) + dz * Math.cos(e.yaw);
      // Don't let armless shield/laser brains park just outside kicking range.
      // A blind body can only press straight on its existing facing.
      if (blind && (dist > 2.45 || forward < dist * 0.69)) return false;
      e.brace = false;
      e.skating = false;
      if (!blind && dist > .001) {
        const turn=wrapPi(Math.atan2(dx,dz)-e.yaw);
        e.yaw+=THREE.MathUtils.clamp(turn,-6.6*dt,6.6*dt);
      }
      const aligned=dx*Math.sin(e.yaw)+dz*Math.cos(e.yaw)>=dist*.57;
      if (dist > 1.54 || !aligned || !this.tryEnemyKick(e, false)) {
        if (dist > 1.32 && (blind || aligned)) {
          const speed = this.moveSpeed(e) * (blind ? .83 : 1.06);
          const x=blind?Math.sin(e.yaw):dx/Math.max(.001,dist);
          const z=blind?Math.cos(e.yaw):dz/Math.max(.001,dist);
          this.driveSteps(e,x*speed,z*speed,true,false,dt,false);
        } else {
          const v=approach2(e.vx,e.vz,0,0,dt,10);e.vx=v.vx;e.vz=v.vz;
        }
        this.moveClipped(e,dt);this.tickGravity(e,dt);this.syncRoot(e);
        return true;
      }
    }
    e.skating = false;
    e.brace = false;
    const v = approach2(e.vx, e.vz, 0, 0, dt, 10);
    e.vx = v.vx;
    e.vz = v.vz;
    this.moveClipped(e, dt);
    this.tickGravity(e, dt);
    this.syncRoot(e);
    return true;
  }

  private tryEnemyKick(u: Unit, hasArmAttack: boolean) {
    // A kick fills an empty attack socket, not an overheated or shielded one.
    const left = !u.limbs.leftArm.attached && u.limbs.leftLeg.attached;
    const right = !u.limbs.rightArm.attached && u.limbs.rightLeg.attached;
    const noArms=!u.limbs.leftArm.attached&&!u.limbs.rightArm.attached;
    const busy=noArms ? u.leftKick.kind==="kick"||u.rightKick.kind==="kick" : this.anyArm(u);
    if ((!left && !right) || busy || u.aiLock > 0 || u.stun > 0.04 || u.dodgeT > 0.06) return false;
    if (hasArmAttack && Math.random() >= 1 / 3) return false;
    const side = left ? "left" : "right";
    const kick = left ? u.leftKick : u.rightKick;
    kick.armed = true;
    this.driveKick(u, side, true);
    // Leave a punish window after the 0.34s strike, including for Beta and a miss.
    u.aiLock = 0.64;
    return true;
  }

  private beginAttack(u: Unit) {
    if (u.kind === "delta" && this.deltaHasHammer(u)) {
      if (this.isHeadless(u)) this.startDeltaWind(u);
      return;
    }
    if (u.kind === "alpha" && this.deltaHasHammer(u)) return;
    const arm = this.pickEnemyArm(u);
    if (!arm) {
      // In play, fully armless units use the grounded, facing-aware AI path;
      // don't let a caste's generic attack bypass those checks.
      if (this.screen !== "playing" || u.limbs.leftArm.attached || u.limbs.rightArm.attached)
        this.tryEnemyKick(u, false);
      return;
    }
    const src = (arm === u.left ? u.limbs.leftArm.source : u.limbs.rightArm.source) ?? u.kind;
    const stored = (arm === u.left ? u.limbs.leftArm.arm : u.limbs.rightArm.arm);
    const verb = armVerb(src, stored);
    arm.hammer = verb === "hammer";
    arm.laser = verb === "laser";
    if (arm.laser) {
      arm.kind = "beam";
      arm.t = 0;
      this.sndU(u).laserZap();
      return;
    }
    if (arm.hammer) {
      if (u.left.hammer && u.right.hammer && u.limbs.leftArm.attached && u.limbs.rightArm.attached) {
        this.startHammerJuggle(u);
        return;
      }
      arm.kind = "wind";
      arm.t = 0;
      arm.windup = 0;
      arm.windAngle = 0;
      arm.windPending = false;
      arm.hitDone = false;
      arm.landed = false;
      this.sndU(u).swing();
      return;
    }
    this.startPunch(u, arm, false);
    const other = arm === u.left ? u.right : u.left;
    const otherOn = arm === u.left ? u.limbs.rightArm.attached : u.limbs.leftArm.attached;
    if ((u.kind === "epsilon" || this.titleZeta(u)) && otherOn && other.kind === "idle") {
      this.startPunch(u, other, true);
      other.t = -0.12;
    }
  }

  private startHammerJuggle(u: Unit) {
    const smash = (arm: ArmState, delay: number) => {
      arm.kind = "heavy";
      arm.t = delay;
      arm.charge = 0.55;
      arm.hitDone = false;
      arm.landed = false;
      arm.hammer = true;
      arm.windPending = false;
    };
    smash(u.left, 0);
    smash(u.right, -0.22);
    this.sndU(u).swing();
  }

  private dualHammering(u: Unit) {
    return u.left.kind === "heavy" && u.right.kind === "heavy" && u.left.hammer && u.right.hammer;
  }

  private titleZeta(u: Unit) {
    return this.screen === "title" && u === this.player;
  }

  private titleGodPrey(e: Unit): Unit | null {
    const live = this.enemies.filter((t) => t.alive);
    if (!live.length) return null;
    const nearest = (list: Unit[]) => {
      let best = list[0]!;
      let bestD = Infinity;
      for (const t of list) {
        const d = Math.hypot(t.x - e.x, t.z - e.z);
        if (d < bestD) {
          best = t;
          bestD = d;
        }
      }
      return best;
    };
    const open = live.filter((t) => !t.limbs.head.attached && t.limbs.torso.attached);
    const openBeta = open.filter((t) => t.kind === "beta" || t.limbs.torso.source === "beta");
    if (openBeta.length) return nearest(openBeta);
    if (open.length) return nearest(open);
    const beta = live.filter((t) => t.kind === "beta");
    if (beta.length) return nearest(beta);
    return nearest(live);
  }

  private titleGodShouldEject(e: Unit) {
    if (!e.limbs.head.attached || !e.limbs.torso.attached) return false;
    if (e.stun > 0.04 || e.downT > 0 || e.getupT > 0 || e.dodgeT > 0 || e.ramT > 0) return false;
    const open = this.enemies.some(
      (t) => t.alive && t.kind === "beta" && !t.limbs.head.attached && t.limbs.torso.attached,
    );
    if (!open) return false;
    const alreadyBeta = (e.limbs.torso.source ?? e.kind) === "beta";
    if (alreadyBeta && this.arms(e) >= 1 && this.legs(e) >= 1) return false;
    return true;
  }

  private driveTitleGod(e: Unit, dt: number) {
    if (e.ramT > 0) {
      this.tickRam(e, dt);
      return;
    }
    if (this.form(e) === "roll") {
      this.driveTitleHead(e, dt);
      return;
    }
    const prey = this.titleGodPrey(e);
    if (prey) {
      e.aiFocusId = prey.id;
      this.steerYaw(e, prey, dt);
    }
    if (this.titleGodShouldEject(e)) {
      this.tickTitleEject(e, dt);
    } else if (this.ejectHold > 0) {
      this.ejectHold = 0;
      this.repaintBodyHeat(e);
    }
    if (!prey) {
      e.vx *= Math.pow(0.05, dt);
      e.vz *= Math.pow(0.05, dt);
      this.tickGravity(e, dt);
      this.syncRoot(e);
      return;
    }
    const dist = Math.hypot(prey.x - e.x, prey.z - e.z) || 0.001;
    const nx = (prey.x - e.x) / dist;
    const nz = (prey.z - e.z) / dist;
    if (this.controlAlphaScav(e, dt, nx, nz, dist)) return;
    const dumping = prey.slamT > 0 || prey.lungeT > 0 || prey.left.kind === "heavy" || prey.right.kind === "heavy";
    if (dumping && this.legs(e) === 2 && e.stun <= 0 && dist < 2.8) {
      this.beginRollFrom(e, -nz * (e.aiStrafe || 1), nx * (e.aiStrafe || 1));
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      this.tickGravity(e, dt);
      this.syncRoot(e);
      return;
    }
    if (e.dodgeT > 0) {
      const spd = MOVE.rollDist / (MOVE.rollDur * 0.58);
      if (e.dodgeT / MOVE.rollDur > 0.22) {
        e.vx = e.rollDx * spd;
        e.vz = e.rollDz * spd;
      } else {
        const v = approach2(e.vx, e.vz, 0, 0, dt, 10);
        e.vx = v.vx;
        e.vz = v.vz;
      }
      this.moveClipped(e, dt);
      this.tickGravity(e, dt);
      this.syncRoot(e);
      return;
    }
    if (this.unitHasLaser(e) && e.stun <= 0 && dist < LASER.range && dist > 1.2) {
      this.holdGammaLaser(e, true, dt);
    }
    if (this.anyArm(e)) {
      const follow = (idle: ArmState, busy: ArmState, on: boolean) => {
        if (!on || idle.kind !== "idle" || busy.kind !== "punch") return;
        if (busy.t > 0.08) this.startPunch(e, idle, true);
      };
      follow(e.left, e.right, e.limbs.leftArm.attached);
      follow(e.right, e.left, e.limbs.rightArm.attached);
      const arm = e.left.kind !== "idle" ? e.left : e.right;
      const dur =
        arm.kind === "punch" ? this.punchDur(e, arm) : this.attackDur(arm.kind === "heavy" ? "heavy" : "jab", e);
      const lunge = arm.kind === "punch" && !this.armIsSword(e, arm)
        ? { vx: 0, vz: 0, lunging: false as const }
        : strikeLunge(arm.t / Math.max(0.05, dur), nx, nz, arm.kind === "heavy");
      const g = driveGears({
        vx: e.vx,
        vz: e.vz,
        dt,
        wantX: 0,
        wantZ: 0,
        moving: false,
        attacking: true,
        lunge,
        knockT: e.knockT,
        planted: false,
      });
      e.vx = g.vx;
      e.vz = g.vz;
      this.moveClipped(e, dt);
      this.tickGravity(e, dt);
      this.syncRoot(e);
      return;
    }
    if (e.stun <= 0 && dist < 2.4) this.beginAttack(e);
    const sp = this.moveSpeed(e) * 1.48;
    this.driveSteps(e, nx * sp, nz * sp, true, false, dt, false);
    this.moveClipped(e, dt);
    this.tickGravity(e, dt);
    this.syncRoot(e);
  }

  private tickTitleEject(e: Unit, dt: number) {
    this.ejectUnit = e;
    this.ejectHold += dt;
    const k = Math.min(1, this.ejectHold / EJECT.holdSec);
    this.paintEjectBody(e, k);
    if (this.ejectHold >= EJECT.holdSec) {
      this.ejectHold = 0;
      const prey = this.titleGodPrey(e);
      if (prey) e.yaw = Math.atan2(prey.x - e.x, prey.z - e.z);
      this.popEject(e);
    }
  }

  private driveTitleHead(e: Unit, dt: number) {
    const prey = this.titleGodPrey(e);
    const sp = KIND_STATS.zeta.speed * 1.85;
    if (prey) {
      e.aiFocusId = prey.id;
      const dx = prey.x - e.x;
      const dz = prey.z - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const nx = dx / dist;
      const nz = dz / dist;
      e.yaw += THREE.MathUtils.clamp(wrapPi(Math.atan2(nx, nz) - e.yaw), -8 * dt, 8 * dt);
      e.vx += (nx * sp - e.vx) * Math.min(1, dt * 7);
      e.vz += (nz * sp - e.vz) * Math.min(1, dt * 7);
      const hijack = !prey.limbs.head.attached && prey.limbs.torso.attached;
      if (e.ramT <= 0 && dist < (hijack ? 1.55 : 1.35)) {
        e.vx = nx * Math.max(sp, MOVE.ramSpd * 0.6);
        e.vz = nz * Math.max(sp, MOVE.ramSpd * 0.6);
        this.startRam(e);
        this.tickRam(e, dt);
        return;
      }
    } else {
      e.vx *= Math.pow(0.2, dt);
      e.vz *= Math.pow(0.2, dt);
    }
    this.moveClipped(e, dt);
    this.tickGravity(e, dt);
    this.syncRoot(e);
  }

  private usesHammerGoal(u: Unit) {
    return this.titleZeta(u);
  }

  private punchDur(u: Unit, arm: ArmState) {
    if (this.armIsSword(u, arm)) return isHero(u.kind) ? 0.78 : 0.96;
    const cross = arm === u.right;
    const d = cross ? (arm.charge > 0.05 ? 0.3 : 0.34) : arm.charge > 0.05 ? 0.24 : 0.28;
    if (isHero(u.kind) || u.kind === "epsilon") return d;
    if (u.kind === "gamma") return d * 0.92;
    return d * 1.15;
  }

  private attackDur(kind: "jab" | "heavy", u: Unit) {
    const oneArm = this.arms(u) === 1;
    if (kind === "heavy") {
      if (u.kind === "delta") return 1.12;
      return isHero(u.kind) ? (oneArm ? 0.58 : 0.52) : 0.68;
    }
    let d = oneArm ? 0.28 : 0.22;
    if (!isHero(u.kind)) d *= u.kind === "delta" ? 2.2 : 1.7;
    return d;
  }

  private tickArm(u: Unit, arm: ArmState, dt: number, isPlayer: boolean) {
    const isLeft = arm === u.left;
    const attached = isLeft ? u.limbs.leftArm.attached : u.limbs.rightArm.attached;
    arm.cool = Math.max(0, arm.cool - dt);
    arm.hold = Math.max(0, (arm.hold || 0) - dt);
    arm.holdWait = Math.max(0, (arm.holdWait || 0) - dt);
    if (!attached) {
      arm.kind = "idle";
      arm.windPending = false;
      arm.piston = false;
      arm.heat = 0;
      return;
    }
    const src = (isLeft ? u.limbs.leftArm.source : u.limbs.rightArm.source) ?? u.kind;
    const stored = (isLeft ? u.limbs.leftArm.arm : u.limbs.rightArm.arm);
    const verb = armVerb(src, stored);
    arm.hammer = verb === "hammer";
    arm.laser = verb === "laser";
    if (verb !== "punch" || arm.kind !== "punch") arm.piston = false;
    this.cookArm(u, arm, isLeft, dt);
    if (arm.kind === "idle") return;
    if (arm.piston && arm.kind === "punch") {
      this.tickPiston(u, arm, dt, isPlayer);
      return;
    }
    if (arm.kind === "beam") {
      arm.t += dt;
      const id: LimbId = isLeft ? "leftArm" : "rightArm";
      if (isPlayer && arm.t > 0.14) arm.kind = "idle";
      this.paintHeat(u.rig.groups[id], arm.heat);
      if (!isPlayer && arm.heat >= LASER.gammaCut && !this.titleZeta(u)) {
        arm.kind = "idle";
        return;
      }
      if (arm.heat >= 1) {
        arm.kind = "idle";
        this.overheatLimb(u, id);
      }
      return;
    }
    if (arm.kind === "press") {
      arm.t += dt;
      return;
    }
    if (arm.kind === "wind") {
      const prev = arm.windAngle;
      const mul = arm.hammer ? HAMMER.windMul : 1;
      arm.t += dt * mul;
      arm.windup += dt * mul;
      const spd = (6.5 + Math.min(arm.windup, 2.4) * 7) * mul;
      arm.windAngle += spd * dt;
      if (Math.floor(prev / (Math.PI * 2)) !== Math.floor(arm.windAngle / (Math.PI * 2))) {
        if (arm.hammer) this.sndU(u).hammerSpinTick();
        else this.sndU(u).swing();
      }
      if (this.crossedPhase(prev, arm.windAngle, Math.PI * 0.5)) {
        this.resolveSpinHit(u, isPlayer, arm.hammer);
      }
      if (arm.hammer && !isPlayer && u.kind === "delta") {
        // Headed Deltas read heat from the mounted part as well as the spin,
        // and emergency-dump without waiting for the other hammer.
        const headed = u.limbs.head.attached;
        const part = isLeft ? u.limbs.leftArm : u.limbs.rightArm;
        const heat = headed ? Math.max(arm.heat, part.heat) : arm.heat;
        if (lastSecond(heat, HEAT.armSec, 0.5) && (headed || this.deltaDumpOpen(u, arm))) {
          this.launchHeavy(u, arm);
        } else if (arm.windPending && arm.windAngle >= Math.PI * 2) {
          this.launchHeavy(u, arm);
        }
      } else if (arm.hammer && !isPlayer && u.kind !== "alpha") {
        if (!u.limbs.head.attached) return;
        if (arm.windup > 1.65) this.launchHeavy(u, arm);
      } else if (arm.windPending && arm.windAngle >= Math.PI * 2) {
        this.launchHeavy(u, arm);
      }
      return;
    }
    const dur =
      arm.kind === "punch" ? this.punchDur(u, arm) : this.attackDur(arm.kind === "heavy" ? "heavy" : "jab", u);
    const proneDump = isPlayer && this.isProneHammerDump(u, arm);
    // Advance normally through contact. Compress only the authored tail.
    arm.t += dt * (proneDump && arm.t >= dur * .4 ? 3 : 1);
    const t = arm.t / dur;
    const sword = arm.kind === "punch" && this.armIsSword(u, arm);
    const activeStart = sword
      ? 0.4
      : arm.kind === "punch"
        ? arm === u.right
          ? 0.36
          : 0.34
        : arm.kind === "heavy"
          ? 0.08
          : 0.08;
    const activeEnd = sword
      ? 0.64
      : arm.kind === "punch"
        ? arm === u.right
          ? 0.52
          : 0.5
        : arm.kind === "heavy"
          ? 0.4
          : 0.42;
    if (!arm.hitDone && t >= activeStart && t <= activeEnd) {
      if (isPlayer && isHero(u.kind) && this.screen === "playing" && verb === "punch" && arm.kind === "punch" && !this.armIsSword(u, arm)) {
        const hand: Hand = arm === u.left ? "left" : "right";
        const held = MOUSE_HAND.lmb === hand ? input.attackDown : MOUSE_HAND.rmb === hand ? input.heavyDown : false;
        if (held) {
          arm.piston = true;
          arm.cool = 0;
          arm.t = PISTON.sec * 0.42;
          arm.landed = this.resolvePistonHit(u, arm, isPlayer);
          arm.hitDone = true;
          return;
        }
      }
      if (!isPlayer && u.kind === "epsilon" && arm.kind === "punch" && this.isEpsilonJabber?.(u, arm)) {
        // One committed jab per arm instead of an automatic piston loop.
        // Keep the existing Jabber damage, contact test and on-hit stun.
        arm.landed = this.resolvePistonHit(u, arm, false);
        arm.hitDone = true;
        if (!arm.landed) u.epsilonJabRest = 0.62;
        return;
      }
      if (!isPlayer && verb === "punch" && arm.kind === "punch" && !this.armIsSword(u, arm) && arm.hold > 0) {
        arm.piston = true;
        arm.cool = 0;
        arm.t = PISTON.sec * 0.42;
        arm.landed = this.resolvePistonHit(u, arm, false);
        arm.hitDone = true;
        return;
      }
      arm.landed = this.resolveHits(u, arm, isPlayer);
      arm.hitDone = true;
    }
    const recover = !proneDump && !arm.landed && t > activeEnd ? (arm.kind === "heavy" ? 0.4 : arm.kind === "punch" ? 0 : 0.28) : 0;
    if (arm.t >= dur + recover) {
      if (!isPlayer && u.kind === "delta" && arm.hammer && arm.kind === "heavy") {
        u.aiLock = Math.max(u.aiLock, 0.65);
      }
      arm.kind = "idle";
    }
  }

  private tickAttacks(u: Unit, dt: number, isPlayer: boolean) {
    if ((u.stunLock || 0) > 0) return;
    if (u.hitStop > 0 && !u.left.piston && !u.right.piston) return;
    this.tickArm(u, u.left, dt, isPlayer);
    this.tickArm(u, u.right, dt, isPlayer);
    this.tickKick(u, u.leftKick, "left", dt);
    this.tickKick(u, u.rightKick, "right", dt);
    if (isPlayer) {
      this.punchComboT = Math.max(0, this.punchComboT - dt);
      if (this.punchComboT <= 0) this.punchLast = null;
      this.cookLegs(u, dt);
    }
  }

  private pistonHeld(u: Unit, arm: ArmState) {
    if (!isHero(u.kind)) return arm.hold > 0;
    if (this.screen !== "playing") return false;
    const hand: Hand = arm === u.left ? "left" : "right";
    if (MOUSE_HAND.lmb === hand) return input.attackDown;
    if (MOUSE_HAND.rmb === hand) return input.heavyDown;
    return false;
  }

  private tickPiston(u: Unit, arm: ArmState, dt: number, isPlayer: boolean) {
    if (!this.pistonHeld(u, arm) || this.armIsSword(u, arm)) {
      arm.piston = false;
      arm.kind = "idle";
      arm.heatHold = CHIP.jabberHold;
      return;
    }
    const sec = PISTON.sec;
    const prev = arm.t;
    arm.t += dt;
    const prevPhase = (prev / sec) % 1;
    const phase = (arm.t / sec) % 1;
    if (phase < prevPhase) {
      arm.hitDone = false;
      this.sndU(u).swing();
    }
    if (!arm.hitDone && phase >= 0.36 && phase <= 0.55) {
      arm.landed = this.resolvePistonHit(u, arm, isPlayer);
      arm.hitDone = true;
    }
  }

  /** One impact per strike. A hammer dump plays the hammer and a jabber together. */
  private meleeHitCue(verb?: string, dump = false, at?: { x: number; y: number; z: number }) {
    const kinds: HitSoundKind[] = verb === "hammer" ? (dump ? ["hammer", "jabber"] : ["jabber"]) : verb === "punch" || verb === "kick" ? ["jabber"] : [];
    if (!kinds.length) return undefined;
    // Another 20% off the 123d dump cue. Both layers. Other hits stay at full.
    const gain = verb === "hammer" && dump ? 0.64 : 1;
    let played = false;
    return () => {
      if (played) return;
      played = true;
      for (const kind of kinds) {
        const placed = at ? gameAudio.at?.(at.x, at.y, at.z) : null;
        (placed ?? gameAudio).weaponHit(kind, gain);
      }
    };
  }

  private wantJabberHold(u: Unit, arm: ArmState) {
    if (u.kind === "epsilon" && this.isEpsilonJabber?.(u, arm)) return;
    if (isHero(u.kind) || this.screen !== "playing" || (arm.hold || 0) > 0 || (arm.holdWait || 0) > 0) return;
    const other = arm === u.left ? u.right : u.left;
    if ((other?.hold || 0) > 0 || other?.piston) return;
    const id: LimbId = arm === u.left ? "leftArm" : "rightArm";
    if (!u.limbs?.[id]?.attached || this.limbVerb(u, id) !== "punch" || this.armIsSword(u, arm)) return;
    const prey = this.player;
    if (!prey?.alive || Math.hypot(prey.x - u.x, prey.z - u.z) > 2.8) return;
    arm.hold = 1.44;
    arm.holdWait = 3.2;
  }

  private resolvePistonHit(attacker: Unit, arm: ArmState, isPlayer: boolean) {
    const hitCue = this.meleeHitCue?.(this.limbVerb(attacker, arm === attacker.left ? "leftArm" : "rightArm"), false, { x: attacker.x, y: this.chestY(attacker), z: attacker.z });
    const targets = this.hitTargets(attacker);
    if (isPlayer) {
      this.shoulderWorld(attacker, arm, _limb);
      this.punchAim(attacker, _fwd, _limb);
    } else setForward(attacker.yaw, _fwd);
    const reach = isPlayer ? 1.08 : 0.72;
    _hit.copy(_limb);
    if (isPlayer) _hit.addScaledVector(_fwd, reach);
    else {
      _hit.set(
        attacker.x + _fwd.x * reach,
        this.chestY(attacker),
        attacker.z + _fwd.z * reach,
      );
      this.handContactWorld(attacker, arm, _hit);
    }
    const range = isPlayer ? 1.62 : 1.08;
    const dmg = (isPlayer ? PISTON.dmg : PISTON.dmg * 0.55) * (1 + (isPlayer ? Math.min(this.combo, 8) * 0.06 : 0));
    let any = this.hitBossFist?.(attacker,range,dmg,hitCue) ?? false;
    let victim: Unit | null = null;
    for (const t of targets) {
      if (!t.alive) continue;
      const dist = Math.hypot(t.x - attacker.x, t.z - attacker.z);
      if (dist > range + t.rig.radius + (isPlayer ? 0.4 : 0.1)) continue;
      const limb = this.pickLimb(t, _hit, _fwd, range, !isPlayer);
      if (!limb) continue;
      any = true;
      victim = t;
      this.damageLimb(t, limb, dmg, attacker, isPlayer, false, 0, false, undefined, hitCue);
      break;
    }
    if (any) {
      this.popStrike(_hit);
      if (victim) this.jabLock(victim, PISTON.stop);
      if (isPlayer) {
        this.combo += 1;
        this.comboT = 1.35;
      }
    }
    if (isPlayer) this.hurtLoose(_hit.x, _hit.z, range * 0.85, dmg, _fwd.x, _fwd.z, undefined, hitCue);
    return any;
  }

  private tickKick(u: Unit, kick: KickState, side: "left" | "right", dt: number) {
    if (kick.kind !== "kick") return;
    kick.t += dt;
    const dur = 0.34;
    if (!kick.hitDone && kick.t >= 0.11 && kick.t <= 0.2) {
      this.resolveKickHit(u, side);
      kick.hitDone = true;
    }
    if (kick.t >= dur) kick.kind = "idle";
  }

  private handContactWorld(u: Unit, arm: ArmState, out: THREE.Vector3) {
    const fore = arm === u.left ? u.rig.leftFore : u.rig.rightFore;
    if (!fore?.parent) return false;
    fore.updateWorldMatrix(true, false);
    out.set(0, -0.5, 0.14).applyMatrix4(fore.matrixWorld);
    return true;
  }

  private footContactWorld(u: Unit, side: "left" | "right", out: THREE.Vector3) {
    const shin = side === "left" ? u.rig.leftShin : u.rig.rightShin;
    if (!shin?.parent) return false;
    shin.updateWorldMatrix(true, false);
    out.set(0, -0.46, 0.16).applyMatrix4(shin.matrixWorld);
    return true;
  }

  private cookLegs(u: Unit, dt: number) {
    if (this.legs(u) < 2) return;
    const on = u.skating;
    for (const id of ["leftLeg", "rightLeg"] as const) {
      if (!u.limbs[id].attached) continue;
      if (on) {
        const next = fillHeat(u.limbs[id].heat, dt, HEAT.sprintSec);
        this.riseHeat(u, id, next);
        if (u.limbs[id].heat > 0.28 && Math.random() < dt * (3 + u.limbs[id].heat * 12)) {
          limbWorldPos(u.rig, id, _limb);
          this.puffSteam(_limb, 1 + Math.floor(u.limbs[id].heat * 2));
        }
        if (u.limbs[id].heat >= 1) this.overheatLimb(u, id);
      }
    }
  }

  private resolveKickHit(attacker: Unit, side: "left" | "right") {
    const isPlayer = this.screen !== "title" && isHero(attacker.kind);
    const hitCue = this.meleeHitCue?.("kick", false, { x: attacker.x, y: this.chestY(attacker), z: attacker.z });
    const targets = this.hitTargets(attacker);
    setForward(attacker.yaw, _fwd);
    setRight(attacker.yaw, _right);
    const out = side === "left" ? -1 : 1;
    const reach = 1.15;
    _hit.set(
      attacker.x + _fwd.x * reach + _right.x * out * 0.35,
      this.chestY(attacker) - 0.15,
      attacker.z + _fwd.z * reach + _right.z * out * 0.35,
    );
    this.footContactWorld(attacker, side, _hit);
    const range = 1.5;
    const dmg = 22;
    const bonus = isPlayer ? 1 + Math.min(this.combo, 8) * 0.06 : 1;
    let any = this.hitBossFist?.(attacker,range,dmg*bonus,hitCue) ?? false;
    for (const t of targets) {
      if (!t.alive || t.iframes > 0) continue;
      const dist = Math.hypot(t.x - attacker.x, t.z - attacker.z);
      if (dist > range + t.rig.radius + 0.35) continue;
      const limb = this.pickKickLimb(t, attacker);
      if (!limb) continue;
      any = true;
      this.damageLimb(t, limb, dmg * bonus, attacker, isPlayer, false, 0, false, undefined, hitCue);
      break;
    }
    if (any) this.connectRecoil(attacker, "kick", isPlayer);
    if (any) {
      const id: LimbId = side === "left" ? "leftLeg" : "rightLeg";
      this.chipOnHit(attacker, id, CHIP.kickHp);
    }
    if (any && isPlayer) {
      this.combo += 1;
      this.comboT = 1.35;
    }
    if (isPlayer) this.hurtLoose(_hit.x, _hit.z, range * 0.85, dmg * bonus, _fwd.x, _fwd.z, undefined, hitCue);
  }

  private cookArm(u: Unit, arm: ArmState, isLeft: boolean, dt: number) {
    const mesh = isLeft ? u.rig.leftArm : u.rig.rightArm;
    const id: LimbId = isLeft ? "leftArm" : "rightArm";
    if (arm.kind === "beam") {
      this.paintHeat(mesh, Math.max(arm.heat, u.limbs[id]?.heat ?? 0));
      return;
    }
    if (arm.kind === "wind" || (arm.piston && arm.kind === "punch")) {
      const filled = fillHeat(arm.heat, dt, HEAT.armSec);
      const deltaHammer = u.kind === "delta" && arm.hammer;
      // Keep the same rate as Roger, but reserve headroom for the dump decision
      // below even on a large tick or if both hands started winding together.
      const cap = deltaHammer ? (u.limbs.head.attached ? 0.95 : null) : this.heatHoldCap(u);
      const next = cap == null ? filled : Math.min(cap, filled);
      arm.heat = next;
      this.riseHeat(u, id, next);
      if (arm.heat > 0.28 && Math.random() < dt * (3 + arm.heat * 14)) {
        limbWorldPos(u.rig, id, _limb);
        this.puffSteam(_limb, 1 + Math.floor(arm.heat * 2));
      }
      if (arm.heat >= 1) {
        this.paintHeat(u.rig.groups?.[id] ?? mesh, 1, true);
        this.overheatLimb(u, id);
        return;
      }
    } else if (!arm.hammer && arm.heatHold > 0) {
      arm.heatHold = Math.max(0, arm.heatHold - dt);
    } else {
      const rate = arm.laser ? HEAT.laserCool : arm.hammer ? 0.75 : 0.35;
      const next = coolPairHeat(arm.heat, u.limbs[id].attached ? u.limbs[id].heat : 0, dt, rate);
      arm.heat = next.arm;
      if (u.limbs[id].attached) u.limbs[id].heat = next.limb;
    }
    const spinning = arm.hammer && (arm.kind === "wind" || arm.kind === "heavy");
    const dumping = arm.kind === "heavy";
    const glow = hammerDivine(spinning, arm.windup, dumping);
    this.paintHeat(
      u.rig.groups?.[id] ?? mesh,
      hammerShowHeat(Math.max(arm.heat, u.limbs[id]?.heat ?? 0), spinning, arm.windup, dumping),
      glow,
    );
  }

  private riseHeat(u: Unit, id: LimbId, nextHeat: number) {
    const limb = u.limbs[id];
    if (!limb.attached) return;
    const deltaHammer = u.kind === "delta" &&
      ((id === "leftArm" && u.left.hammer) || (id === "rightArm" && u.right.hammer));
    const cap = deltaHammer ? null : this.heatHoldCap(u);
    const want = cap == null ? nextHeat : Math.min(cap, nextHeat);
    const prev = Number.isFinite(limb.heat) ? limb.heat : 0;
    const next = riseHeatValue(prev, want);
    const rose = heatWearRose(prev, next, CHIP.heatFloor);
    limb.heat = next;
    if (rose > 0.0001) this.wearLimb(u, id, limb.max * CHIP.heatHp * rose);
  }

  private chipOnHit(u: Unit, id: LimbId, frac: number) {
    const limb = u.limbs[id];
    if (!limb.attached || limb.heat <= CHIP.heatFloor) return;
    this.wearLimb(u, id, limb.max * frac);
  }

  private wearLimb(u: Unit, id: LimbId, amount: number) {
    const limb = u.limbs[id];
    if (!limb.attached || amount <= 0 || !u.alive) return;
    // Self-generated wear is not a detachment route for a headed Delta's arms.
    // Incoming strikes go through damageLimb directly and can still sever either arm.
    if (u.kind === "delta" && u.limbs.head.attached && (id === "leftArm" || id === "rightArm")) {
      amount = Math.min(amount, Math.max(0, limb.hp - 1));
    }
    limb.hp -= amount;
    this.paintHeat(u.rig.groups[id], limb.heat);
    this.pushHud(true);
    if (limb.hp > 0) return;
    if (id === "torso" || id === "head") {
      limb.hp = 1;
      return;
    }
    limb.hp = 1;
    this.damageLimb(u, id, 99, u, false, false, 0, true);
  }

  private paintHeat(root: THREE.Object3D | undefined, heat: number, even = false, boost = 1) {
    paintHeatMaterials(root, heat, even, boost);
  }

  private puffSteam(pos: THREE.Vector3, n: number) {
    for (let i = 0; i < n; i++) {
      const mesh = this.sparkPool.pop();
      if (!mesh) break;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(0xd8e6e2);
      mesh.position.copy(pos);
      mesh.position.y += 0.08;
      mesh.visible = true;
      this.sparks.push({
        mesh,
        vx: (Math.random() - 0.5) * 1.4,
        vy: 1.6 + Math.random() * 2.4,
        vz: (Math.random() - 0.5) * 1.4,
        life: 0.28 + Math.random() * 0.22,
        max: 0.5,
      });
    }
  }

  private overheatLimb(u: Unit, id: LimbId) {
    if (!u.limbs[id].attached) return;
    if (!isHero(u.kind) && u.limbs.head.attached) return;
    u.limbs[id].hp = 0;
    u.limbs[id].attached = false;
    if (id === "leftArm") {
      u.left.kind = "idle";
      u.left.windPending = false;
      u.left.heat = 0;
    }
    if (id === "rightArm") {
      u.right.kind = "idle";
      u.right.windPending = false;
      u.right.heat = 0;
    }
    if (id === "leftArm" || id === "rightArm") u.hasLaser = this.unitHasLaser(u);
    if (id === "head") {
      u.hasLaser = this.unitHasLaser(u);
      this.resetLaser();
      this.markHeadless(u);
    }
    if (id === "torso") {
      this.stripToHead(u);
      return;
    }
    limbWorldPos(u.rig, id, _limb);
    const group = detachLimb(u.rig, id, this.scene);
    if (group) {
      this.smokeBreak(u, id, group);
      this.debris.push({
        obj: group,
        vx: (Math.random() - 0.5) * 10,
        vy: 8 + Math.random() * 5,
        vz: (Math.random() - 0.5) * 10,
        avx: (Math.random() - 0.5) * 16,
        avy: (Math.random() - 0.5) * 18,
        avz: (Math.random() - 0.5) * 16,
        life: 2,
        loot: null,
        heat: 1,
        spent: true,
      });
    }
    this.trauma = Math.min(1, this.trauma + 0.7);
    this.pairStop?.(u, null, 0.07);
    this.sndU(u).limbBreak(isHero(u.kind) ? "glass" : "explode");
    this.addFloater("OVERHEAT", _limb, "sever");
    if (isHero(u.kind)) {
      if (id === "head") this.banner = "HEAD BLOWN";
      else if (id === "leftLeg" || id === "rightLeg")
        this.banner = this.legs(u) === 1 ? "HOPPING" : this.arms(u) > 0 ? "CRAWLING" : "FLOPPING";
      else this.banner = "ARM BLOWN";
      this.bannerT = 1.8;
    }
    this.pushHud(true);
  }

  private stripToHead(u: Unit) {
    if (!u.alive) return;
    this.resetLaser();
    u.hasLaser = false;
    setForward(u.yaw, _fwd);
    for (const id of ["leftArm", "rightArm", "leftLeg", "rightLeg"] as const) {
      if (u.limbs[id].attached) this.overheatLimb(u, id);
    }
    if (u.limbs.torso.attached) {
      u.limbs.torso.hp = 0;
      u.limbs.torso.attached = false;
      limbWorldPos(u.rig, "torso", _limb);
      const group = detachLimb(u.rig, "torso", this.scene);
      if (group) {
        this.smokeBreak(u, "torso", group);
        this.debris.push({
          obj: group,
          vx: (Math.random() - 0.5) * 10,
          vy: 8 + Math.random() * 5,
          vz: (Math.random() - 0.5) * 10,
          avx: (Math.random() - 0.5) * 16,
          avy: (Math.random() - 0.5) * 18,
          avz: (Math.random() - 0.5) * 16,
          life: 2,
          loot: null,
          heat: 1,
          spent: true,
        });
      }
      this.burst(_limb, _fwd, 0xffaa66, 22);
      this.addFloater("OVERHEAT", _limb, "sever");
    }
    this.trauma = Math.min(1, this.trauma + 0.7);
    this.pairStop?.(u, null, 0.07);
    this.sndU(u).limbBreak(isHero(u.kind) ? "glass" : "explode");
    if (isHero(u.kind)) {
      this.banner = "ROLLING";
      this.bannerT = 1.8;
    }
    this.pushHud(true);
  }

  private finishEnemyAsChest(t: Unit, from: Unit, playerHit: boolean) {
    if (!t.alive) return;
    setForward(from.yaw, _fwd);
    if (t.limbs.head.attached) {
      t.limbs.head.hp = 0;
      t.limbs.head.attached = false;
      limbWorldPos(t.rig, "head", _limb);
      const head = detachLimb(t.rig, "head", this.scene);
      if (head) {
        this.smokeBreak(t, "head", head);
        this.debris.push({
          obj: head,
          vx: (Math.random() - 0.5) * 8,
          vy: 7 + Math.random() * 4,
          vz: (Math.random() - 0.5) * 8,
          avx: (Math.random() - 0.5) * 14,
          avy: (Math.random() - 0.5) * 16,
          avz: (Math.random() - 0.5) * 14,
          life: 4.5,
          loot: null,
          heat: 1,
        });
      }
      this.burst(_limb, _fwd, 0xffaa66, 24);
      this.addFloater("OVERHEAT", _limb, "sever");
      this.noteSnap(t);
    }
    if (t.limbs.torso.attached) this.severTorso(t, from, playerHit);
    t.alive = false;
    t.vx = 0;
    t.vz = 0;
    t.vy = 0;
    t.corpseT = 0.28;
    t.rig.root.visible = false;
    if (this.payKill(t, playerHit)) {
      _limb.set(t.x, 1.1, t.z);
      this.addFloater("CORE RUPTURED", _limb, "kill");
    }
    this.pushHud(true);
    if (this.screen === "title") this.titleDeath = true;
  }

  private scrapHusk(t: Unit, _from: Unit, playerHit: boolean) {
    if (!t.alive || isHero(t.kind)) return false;
    const lost =
      !Number.isFinite(t.x) ||
      !Number.isFinite(t.y) ||
      !Number.isFinite(t.z) ||
      t.y < -2 ||
      t.y > 48 ||
      Math.hypot(t.x, t.z) > this.arena.radius + 8;
    if (t.limbs.torso.attached && !lost) return false;
    t.alive = false;
    t.vx = 0;
    t.vz = 0;
    t.vy = 0;
    t.corpseT = 0.16;
    t.rig.root.visible = false;
    _limb.set(t.x, 0.4, t.z);
    this.burst(_limb, _fwd.set(0, 1, 0), 0xffaa66, 14);
    this.sndU(t).explode();
    if (this.payKill(t, playerHit)) this.addFloater("CORE RUPTURED", _limb, "kill");
    this.pushHud(true);
    if (this.screen === "title") this.titleDeath = true;
    return true;
  }

  private payKill(t: Unit, playerHit: boolean) {
    if (t === this.player) return false;
    if (!creditKill(t, playerHit)) return false;
    this.kills += 1;
    this.score += 120 + this.combo * 10;
    return true;
  }

  private resolveSlapHits(attacker: Unit, arm: ArmState, isPlayer: boolean) {
    const hitCue = this.meleeHitCue?.(this.limbVerb(attacker, arm === attacker.left ? "leftArm" : "rightArm"), false, { x: attacker.x, y: this.chestY(attacker), z: attacker.z });
    const side = arm === attacker.left ? "left" : "right";
    const powered = isPlayer || this.screen === "title";
    const dmg = (24 + (arm.charge > 0.05 ? 4 : 0)) * (powered ? 1 : 0.55);
    const bonus = isPlayer ? 1 + Math.min(this.combo, 8) * 0.06 : 1;
    const beforeTrauma = this.trauma;
    let any = this.hitBossFist?.(attacker,SLAP.reach,dmg*bonus,hitCue) ?? false, playerImpact = false;
    for (const t of this.hitTargets(attacker)) {
      if (!t.alive || t.iframes > 0 || (t === this.player && this.testInvincible)) continue;
      const dx = t.x - attacker.x, dz = t.z - attacker.z;
      if (!inSlapArc(dx, dz, t.y - attacker.y, attacker.yaw, t.rig.radius)) continue;
      // Each target gets its own radial contact ray. The broad arc must not
      // collapse back to the reticle ray, or inherit a prior victim's vectors.
      _hit.set(attacker.x, this.chestY(attacker), attacker.z);
      _fwd.set(dx, 0, dz);
      if (_fwd.lengthSq() < 1e-8) setForward(attacker.yaw, _fwd);
      else _fwd.normalize();
      const limb = this.pickLimb(t, _hit, _fwd, SLAP.reach + t.rig.radius);
      if (!limb) continue;
      const debrisStart = this.debris.length;
      this.damageLimb(t, limb, dmg * bonus, attacker, isPlayer, false, 0, false, side, hitCue);
      // Sever/kill helpers retain their own accounting; redirect only debris
      // emitted by this contact to follow the smack instead of a forward blast.
      slapLaunch(attacker.yaw, side, _fwd, _right);
      for (let i = debrisStart; i < this.debris.length; i++) {
        const d = this.debris[i];
        d.vx = _fwd.x * SLAP.speed; d.vz = _fwd.z * SLAP.speed;
        d.vy = Math.max(d.vy, SLAP.lift);
        d.avx = _right.x * 11; d.avz = _right.z * 11;
      }
      if (!t.alive && t.slapTumble) {
        t.vx = _fwd.x * SLAP.speed; t.vz = _fwd.z * SLAP.speed;
        t.spinX = _right.x * 11; t.spinZ = _right.z * 11;
      }
      any = true;
      playerImpact ||= isPlayer || t === this.player;
    }
    if (any) {
      this.connectRecoil(attacker, "jab", isPlayer);
      this.chipOnHit(attacker, side === "left" ? "leftArm" : "rightArm", CHIP.jabberHp);
      if (!isPlayer && attacker.kind === "epsilon" && this.legs(attacker) === 2 &&
          attacker.dodgeT <= 0 && attacker.backrollT <= 0) {
        attacker.backrollT = MOVE.epsBackroll;
        attacker.backrollDx = attacker.x - this.player.x;
        attacker.backrollDz = attacker.z - this.player.z;
        attacker.aiLock = Math.max(attacker.aiLock, 0.5 + MOVE.epsBackroll);
      }
      if (isPlayer) { this.combo += 1; this.comboT = 1.35; }
    }
    if (isPlayer) {
      slapLaunch(attacker.yaw, side, _fwd, _right);
      const loose = this.hurtLoose(attacker.x, attacker.z, SLAP.reach, dmg * bonus,
        _fwd.x, _fwd.z, attacker, hitCue);
      if (loose) { this.pairStop(attacker, null, SLAP.stop); playerImpact = true; }
    }
    // A crowd hit is one small screen jerk, not N stacked camera explosions.
    this.trauma = Math.min(this.trauma, beforeTrauma + 0.12);
    if (playerImpact && this.screen === "playing") {
      slapLaunch(attacker.yaw, side, _fwd, _right);
      this.slapKickSign = Math.sign(_fwd.x * Math.cos(this.camYaw) - _fwd.z * Math.sin(this.camYaw)) || 1;
      this.slapKickT = SLAP.kickSeconds;
    }
    return any;
  }

  private resolveHits(attacker: Unit, arm: ArmState, isPlayer: boolean) {
    const hitCue = this.meleeHitCue?.(this.limbVerb(attacker, arm === attacker.left ? "leftArm" : "rightArm"), arm.kind === "heavy", { x: attacker.x, y: this.chestY(attacker), z: attacker.z });
    const targets = this.hitTargets(attacker);
    const punch = arm.kind === "punch";
    const heavy = arm.kind === "heavy";
    const ffa = this.screen === "title";
    const powered = isPlayer || ffa;
    const charged = heavy ? arm.charge : 0;
    const sword = this.armIsSword(attacker, arm);
    if (isPlayer && punch) {
      this.shoulderWorld(attacker, arm, _limb);
      this.punchAim(attacker, _fwd, _limb);
    } else setForward(attacker.yaw, _fwd);
    const extra = sword ? SWORD.rangeAdd : 0;
    const reach = powered ? 1.05 + charged * 0.25 + extra : 0.7 + extra * 0.6;
    _hit.copy(_limb);
    if (isPlayer && punch) {
      _hit.addScaledVector(_fwd, reach);
    } else {
      _hit.set(
        attacker.x + _fwd.x * reach,
        this.chestY(attacker) + _fwd.y * reach * 0.35,
        attacker.z + _fwd.z * reach,
      );
      this.handContactWorld(attacker, arm, _hit);
    }
    const range = powered || (heavy && arm.hammer)
      ? (heavy ? 1.7 + charged * 0.55 : punch ? 1.58 + extra : 1.55)
      : heavy
        ? 1.22
        : 1.02 + extra;
    const raw = heavy ? 30 + charged * 72 : punch ? 24 + (arm.charge > 0.05 ? 4 : 0) : 22;
    const dmg =
      (powered ? raw : raw * 0.55) *
      (arm.hammer ? HAMMER.dmgMul * (heavy ? hammerDumpMul(arm.windup) : 1) : 1) *
      this.enemyHammerMul(attacker, arm.hammer, isPlayer, heavy) *
      this.playerHammerMul(isPlayer, arm.hammer);
    const bonus = isPlayer ? 1 + Math.min(this.combo, 8) * 0.06 : 1;
    let any = this.hitBossFist?.(attacker,range,dmg,hitCue) ?? false;
    for (const t of targets) {
      if (!t.alive || (t.iframes > 0 && !heavy)) continue;
      const dist = Math.hypot(t.x - attacker.x, t.z - attacker.z);
      if (dist > range + t.rig.radius + (powered ? 0.4 : 0.1)) continue;
      const limb = this.pickLimb(t, _hit, _fwd, range, !powered);
      if (!limb) continue;
      any = true;
      this.damageLimb(t, limb, dmg * bonus, attacker, isPlayer, heavy, charged, false, undefined, hitCue);
      if (!heavy) break;
    }
    if (any) this.connectRecoil(attacker, heavy ? "heavy" : "jab", isPlayer);
    if (any && punch) {
      const id: LimbId = arm === attacker.left ? "leftArm" : "rightArm";
      this.chipOnHit(attacker, id, CHIP.jabberHp);
    }
    if (any && !isPlayer) {
      if (attacker.kind === "epsilon" && this.legs(attacker) === 2 && attacker.dodgeT <= 0 && attacker.backrollT <= 0) {
        attacker.backrollT = MOVE.epsBackroll;
        attacker.backrollDx = attacker.x - this.player.x;
        attacker.backrollDz = attacker.z - this.player.z;
        attacker.aiLock = Math.max(attacker.aiLock, 0.5 + MOVE.epsBackroll);
      }
      if (attacker.kind === "delta" && heavy && this.isHeadless(attacker)) attacker.aiLock = Math.max(attacker.aiLock, 2.3);
    }
    if (any && isPlayer) {
      this.combo += 1;
      this.comboT = 1.35;
    }
    if (isPlayer) this.hurtLoose(_hit.x, _hit.z, range * 0.9, dmg * bonus, _fwd.x, _fwd.z, undefined, hitCue);
    return any;
  }

  private playerHammerMul(isPlayer: boolean, hammer: boolean) {
    return isPlayer && hammer ? HAMMER.playerDmgMul : 1;
  }

  private enemyHammerMul(u: Unit, hammer: boolean, isPlayer: boolean, dump = false) {
    if (isPlayer || !hammer) return 1;
    if (u.kind !== "delta" && u.kind !== "alpha") return HAMMER.enemyDamageMul;
    return HAMMER.enemyDamageMul * (dump ? HAMMER.enemyMul * HAMMER.enemyDumpMul : HAMMER.enemyMul);
  }

  private resolveSpinHit(attacker: Unit, isPlayer: boolean, hammer = false) {
    const hitCue = this.meleeHitCue?.(hammer ? "hammer" : undefined, false, { x: attacker.x, y: this.chestY(attacker), z: attacker.z });
    const targets = this.hitTargets(attacker);
    setForward(attacker.yaw, _fwd);
    const reach = isPlayer ? 0.92 : 0.62;
    _hit.set(attacker.x + _fwd.x * reach, this.chestY(attacker), attacker.z + _fwd.z * reach);
    const range = isPlayer ? 1.32 : 0.98;
    const dmg = (isPlayer ? 9 : 5) * HAMMER.dmgMul * this.enemyHammerMul(attacker, hammer, isPlayer) * this.playerHammerMul(isPlayer, hammer);
    let any = this.hitBossFist?.(attacker,range,dmg,hitCue) ?? false;
    for (const t of targets) {
      if (!t.alive || t.iframes > 0) continue;
      const dist = Math.hypot(t.x - attacker.x, t.z - attacker.z);
      if (dist > range + t.rig.radius + (isPlayer ? 0.28 : 0.08)) continue;
      const limb = this.pickLimb(t, _hit, _fwd, range, !isPlayer, true);
      if (!limb) continue;
      any = true;
      this.damageLimb(t, limb, dmg, attacker, isPlayer, false, 0, true, undefined, hitCue);
      if (!isPlayer) break;
    }
    if (any) this.popStrike(_hit);
    if (any) this.connectRecoil(attacker, "spin", isPlayer);
    if (any && isPlayer) {
      this.combo += 1;
      this.comboT = 1.35;
    }
    if (isPlayer) this.hurtLoose(_hit.x, _hit.z, range * 0.85, dmg, _fwd.x, _fwd.z, undefined, hitCue);
  }

  private connectRecoil(u: Unit, kind: "jab" | "heavy" | "spin" | "kick", isPlayer: boolean) {
    if (this.windArmor(u) && kind !== "heavy") return;
    setForward(u.yaw, _fwd);
    const mul = isPlayer ? 1 : 0.55;
    const back = (kind === "heavy" ? 3.6 : kind === "kick" ? 2.2 : kind === "spin" ? 0.9 : 2.1) * mul;
    u.vx -= _fwd.x * back;
    u.vz -= _fwd.z * back;
    if (kind === "heavy") {
      u.lungeT = Math.min(u.lungeT, 0.08);
      u.lungeSpd *= 0.45;
    }
    u.recoilT = Math.max(u.recoilT, kind === "heavy" ? 0.22 : 0.16);
  }

  private pickKickLimb(t: Unit, from?: { x: number; z: number }): LimbId | null {
    const low = this.legs(t) === 0 || t.downT > 0 || t.getupT > 0;
    const l = t.limbs.leftLeg.attached;
    const r = t.limbs.rightLeg.attached;
    let picked: LimbId | null = null;
    if (l || r) {
      if (l && !r) picked = "leftLeg";
      else if (r && !l) picked = "rightLeg";
      else {
        limbWorldPos(t.rig, "leftLeg", _limb);
        const dl = Math.hypot(_limb.x - t.x, _limb.z - t.z);
        limbWorldPos(t.rig, "rightLeg", _hit);
        const dr = Math.hypot(_hit.x - t.x, _hit.z - t.z);
        picked = dl <= dr ? "leftLeg" : "rightLeg";
      }
    } else if (low) {
      if (t.limbs.torso.attached) picked = "torso";
      else {
        for (const id of ["leftArm", "rightArm", "head"] as const) {
          if (t.limbs[id].attached) {
            picked = id;
            break;
          }
        }
      }
    }
    if (picked && from) return this.absorbShield(t, picked, from);
    return picked;
  }

  private limbVerb(u: Unit, id: LimbId) {
    return armVerb(u.limbs[id].source ?? u.kind, u.limbs[id].arm);
  }

  private armIsSword(u: Unit, arm: ArmState) {
    const id: LimbId = arm === u.left ? "leftArm" : "rightArm";
    return this.limbVerb(u, id) === "sword";
  }

  private shieldArms(u: Unit): LimbId[] {
    const ids: LimbId[] = [];
    for (const id of ["leftArm", "rightArm"] as const) {
      if (u.limbs[id].attached && this.limbVerb(u, id) === "shield") ids.push(id);
    }
    return ids;
  }

  private shieldUp(u: Unit, id: LimbId): boolean {
    if (!u.limbs[id].attached || this.limbVerb(u, id) !== "shield") return false;
    if (!isHero(u.kind)) return true;
    return !!(id === "leftArm" ? u.left : u.right).planted;
  }

  private shieldLimb(u: Unit): LimbId | null {
    return this.shieldArms(u).find((id) => this.shieldUp(u, id)) ?? null;
  }

  private shieldPlanted(u: Unit): boolean {
    return this.shieldLimb(u) != null;
  }

  private facesThreat(u: Unit, ox: number, oz: number) {
    return isFrontal(frontDot(u.yaw, u.x, u.z, ox, oz), SHIELD.frontDot);
  }

  private roofShieldContact(t: Unit, id: LimbId, from: { x: number; z: number; y?: number; kind?: RobotKind; limbs?: Unit["limbs"] }, sid: LimbId) {
    if (sid !== "leftArm" && sid !== "rightArm") return false;
    const height = from.limbs ? this.chestY(from as Unit) : .9;
    const origin = new THREE.Vector3(from.x, (from.y ?? 0) + height, from.z);
    const destination = limbWorldPos(t.rig, id, new THREE.Vector3());
    return hitsCrawlShield(t.rig, sid === "leftArm" ? "left" : "right", origin, destination);
  }

  private absorbShield(t: Unit, id: LimbId, from: { x: number; z: number }): LimbId {
    if (t === this.player && this.screen === "playing" && this.form(t) === "crawl") {
      return this.shieldArms(t).find(sid=>this.shieldUp(t,sid)&&this.roofShieldContact(t,id,from,sid)) ?? id;
    }
    if (id === "head") return id;
    if ((id === "leftArm" || id === "rightArm") && this.limbVerb(t, id) === "punch") return id;
    const up = this.shieldArms(t).filter((sid) => this.shieldUp(t, sid));
    if (!up.length) return id;
    if (!this.facesThreat(t, from.x, from.z)) return id;
    if (up.includes(id)) return id;
    let best = up[0];
    let bestD = Infinity;
    for (const sid of up) {
      limbWorldPos(t.rig, sid, _limb);
      const d = (from.x - _limb.x) ** 2 + (from.z - _limb.z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = sid;
      }
    }
    return best;
  }

  private pickLimb(
    t: Unit,
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
    tight = false,
    fair = false,
  ): LimbId | null {
    let best: LimbId | null = null;
    let bestScore = Infinity;
    const alongMin = tight ? -0.12 : -0.45;
    const alongMax = tight ? range + 0.22 : range + 0.7;
    const radPad = tight ? 0.22 : 0.7;
    const armExtra = tight ? 0.08 : 0.28;
    for (const id of LIMB_ORDER) {
      if (!t.limbs[id].attached) continue;
      if (id === "head" && t.limbs.torso.attached && isHero(t.kind)) continue;
      limbWorldPos(t.rig, id, _limb);
      const dx = _limb.x - origin.x;
      const dy = _limb.y - origin.y;
      const dz = _limb.z - origin.z;
      const along = dx * dir.x + dz * dir.z;
      if (along < alongMin || along > alongMax) continue;
      const radial = Math.hypot(dx - dir.x * along, dz - dir.z * along, dy * 0.55);
      const extra = id === "leftArm" || id === "rightArm" ? armExtra : id === "head" ? 0.08 : 0;
      const rad = HIT.limbRadius[id] * t.rig.root.scale.x + (tight ? 0.18 : 0.4) + extra;
      if (radial > rad + radPad) continue;
      let score = radial * 1.15 + Math.abs(along - 0.35) * 0.2;
      if (!fair) {
        if (id === "torso") score += 0.7;
        if (id === "head") score -= 0.05;
        if (id === "leftArm" || id === "rightArm") score -= 0.18;
      } else {
        if (id === "torso") score -= 0.12;
        if (id === "leftLeg" || id === "rightLeg") score += 0.28;
      }
      if (score < bestScore) {
        bestScore = score;
        best = id;
      }
    }
    if (!best) {
      const dist = Math.hypot(t.x - origin.x, t.z - origin.z);
      if (dist < range + (tight ? 0.2 : 0.9)) {
        if (t.limbs.head.attached) best = "head";
        else if (t.limbs.torso.attached) best = "torso";
        else {
          for (const id of LIMB_ORDER) {
            if (t.limbs[id].attached) {
              best = id;
              break;
            }
          }
        }
      }
    }
    return best ? this.absorbShield(t, best, origin) : best;
  }

  private damageLimb(
    t: Unit,
    id: LimbId,
    amount: number,
    from: Unit,
    playerHit: boolean,
    heavy = false,
    charge = 0,
    chip = false,
    slapSide?: "left" | "right",
    hitCue?: () => void,
    directTorsoImpact = false,
  ) {
    if (isHero(t.kind) && this.testInvincible) return;
    this.bossFeeding?.interrupt(t.id);
    if (this.screen === "title" && from !== t) amount *= 2;
    if (id === "head" && t.limbs.torso.attached && isHero(t.kind)) id = "torso";
    // A full-body dive transfers its momentum into the chassis, not a held arm.
    const originalTarget = id;
    if (!directTorsoImpact || id !== "torso") id = this.absorbShield(t, id, from);
    if (
      t.kind === "beta" &&
      !isHero(t.kind) &&
      !t.limbs.head.attached &&
      from !== t &&
      !this.facesThreat(t, from.x, from.z)
    ) {
      amount *= 3;
    }
    const limb = t.limbs[id];
    if (!limb.attached) return;
    const headContact = from !== t && this.detachedPlayer(t);
    const firstHeadContact = headContact && !(t.headEscapeT > 0);
    if (slapSide) this.pairStop(from, headContact ? null : t, SLAP.stop);
    // Picking the shield arm by geometry does not mean the attacker hit the
    // braced face. Rear/side strikes can still damage an enemy shield arm.
    const onBracedFace = () => {
      if (from === t) return true;
      if (t === this.player && this.screen === "playing" && this.form(t) === "crawl") {
        return this.shieldArms(t).some(sid=>this.shieldUp(t,sid)&&this.roofShieldContact(t,originalTarget,from,sid));
      }
      return isHero(t.kind) || this.facesThreat(t, from.x, from.z);
    };
    const shieldHit = this.shieldUp(t, id) && onBracedFace();
    if (shieldHit) amount *= GUARD.meleeScale;
    if (isHero(t.kind) && !chip) t.iframes = Math.max(t.iframes, 0.16);
    if (isHero(t.kind) && chip) t.iframes = Math.max(t.iframes, 0.1);
    const hot = THREE.MathUtils.clamp(Number.isFinite(limb.heat) ? limb.heat : 0, 0, 1);
    const dump = heavy && !chip && (from.left.hammer || from.right.hammer);
    const onlyHead = isHero(t.kind) && t.limbs.head.attached && !t.limbs.torso.attached && this.arms(t) === 0 && this.legs(t) === 0;
    const spared = dump && onlyHead && (t.headDumpFree || t.headDumpGrace > 0);
    if (spared && t.headDumpFree) {
      t.headDumpFree = false;
      t.headDumpGrace = 0.45;
    }
    if (!spared) {
      limb.hp -= amount * (1 + hot);
      const spike = shieldHit
        ? shieldHeatGain(amount)
        : chip
          ? 0.2
          : heavy
            ? 0.58 + charge * 0.28
            : 0.45;
      limb.heat = Math.min(1, limb.heat + spike);
      this.paintHeat(t.rig.groups[id], limb.heat);
      if (shieldHit) this.paintShieldDoor(t, id, shieldShownHeat(limb.heat, limb.hp, limb.max));
    }
    if (!spared && this.screen === "playing" && (t === this.player || from === this.player)) {
      input.feedback?.(limb.hp <= 0 ? "break" : t === this.player ? "hurt" : heavy ? "heavy" : "hit");
    }
    hitCue?.();
    t.flash = 1;
    t.hitFx = _fwd.x;
    t.hitFz = _fwd.z;
    if (t.kind === "beta" && !isHero(t.kind) && shieldHit && from !== t) t.brace = true;
    if (shieldHit && from !== t && !chip && from.alive) {
      const dx = from.x - t.x;
      const dz = from.z - t.z;
      const len = Math.hypot(dx, dz) || 1;
      const k = heavyKnock(dx / len, dz / len, GUARD.shoveKnock);
      from.vx = k.vx;
      from.vz = k.vz;
      from.vy = Math.max(from.vy, GUARD.shoveVy);
      from.y = Math.max(from.y, 0.14);
      from.knockT = Math.max(from.knockT, k.knockT);
      from.stun = Math.max(from.stun, 0.35);
      from.recoilT = Math.max(from.recoilT, 0.48);
    }
    setForward(from.yaw, _fwd);
    const planted = this.shieldPlanted(t) && onBracedFace();
    const armored = this.windArmor(t);
    if (armored) t.ringer = Math.max(t.ringer, 0.5);
    const loft = heavy && (isLoft(charge) || from.left.hammer || from.right.hammer);
    const weight = planted ? 0 : t.kind === "delta" || t.kind === "beta" ? 0.5 : isHero(t.kind) && !loft ? 0.76 : 1;
    if (firstHeadContact) {
      // One short reaction per window, regardless of crowd size or weapon.
      // During the window subsequent hits still deal normal damage and heat.
      t.headEscapeT = 0.48;
      t.stun = t.knockT = 0.09;
      const push = heavy ? 6 : 3.8;
      t.vx = _fwd.x * push;
      t.vz = _fwd.z * push;
      if (!this.reducedMotion) t.hitStop = Math.max(t.hitStop, 0.06);
    }
    if (!headContact && !planted && !chip && !armored) {
      if (loft) {
        const send = (13 + charge * 20) * weight;
        setRight(from.yaw, _right);
        if (this.dualHammering(from)) {
          t.vx = _fwd.x * send * 0.55;
          t.vz = _fwd.z * send * 0.55;
          t.vy = 6.4 + charge * 2.8;
          t.y = Math.max(t.y, 0.28);
          t.spinX += _fwd.z * 6 + (Math.random() - 0.5) * 3;
          t.spinZ += -_fwd.x * 6;
          clearDumpPose(t);
        } else {
          beginDump(t, _fwd, _right, charge, send);
        }
        this.cancelWind(t.left);
        this.cancelWind(t.right);
        t.flatKnock = false;
      } else if (slapSide) {
        t.rag = null;
        t.shoveT = 0;
        beginSlapTumble(t, from.yaw, slapSide, weight);
        this.cancelWind(t.left);
        this.cancelWind(t.right);
      } else {
        const k = heavy ? heavyKnock(_fwd.x, _fwd.z, weight) : jabKnock(_fwd.x, _fwd.z, weight);
        t.vx = k.vx;
        t.vz = k.vz;
        t.vy = 0;
        if (t.y < 0.08) t.y = 0;
        t.knockT = k.knockT;
        if (heavy) {
          t.stun = Math.max(t.stun, 0.45);
          t.flipGetup = false;
          t.flipDur = 0;
          t.flipAng = 0;
        }
      }
    }
    const hitStun = chip
      ? 0.03
      : isHero(t.kind)
        ? juggleFull
          ? 0.22
          : juggleOn
            ? 0.16
            : 0.22
        : heavy
          ? 0.38 + charge * 0.32
          : 0.62;
    if (!headContact && !planted && !armored) {
      t.stun = Math.max(t.stun, hitStun);
      if (!isHero(t.kind) && !chip) t.aiLock = Math.max(t.aiLock, heavy ? 0.7 : 0.5);
    }
    if (!headContact && !planted && !armored && isHero(t.kind) && heavy && !chip && isLoft(charge) && !t.flipGetup) {
      this.huntSlow = Math.max(this.huntSlow, 1.45 + charge * 0.55);
      if (t.downT <= 0 && t.getupT <= 0 && this.legs(t) >= 1) {
        t.downT = 0.28;
        t.getupT = 0;
        this.cancelWind(t.left);
        this.cancelWind(t.right);
        t.leftKick.kind = "idle";
        t.rightKick.kind = "idle";
      }
    }
    const slide = Math.hypot(t.vx, t.vz);
    if (!slapSide && !juggleFull && !chip && !armored && t.alive && t.downT <= 0 && t.getupT <= 0 && !t.flatKnock && this.legs(t) === 1 && slide > 7.2) {
      this.knockdown(t, _fwd.x, _fwd.z, false, true);
    }
    limbWorldPos(t.rig, id, _limb);
    this.burst(_limb, _fwd, isHero(t.kind) ? 0x7ec8c4 : 0xffb080, chip ? 4 : 10);
    if (!chip) this.popStrike(_limb);
    if (!spared) this.addFloater(Math.round(amount).toString(), _limb, "dmg");

    if (limb.hp <= 0) {
      limb.hp = 0;
      if (id === "torso") {
        this.severTorso(t, from, playerHit, heavy, charge);
        return;
      }
      if (id === "head" && isHero(t.kind)) {
        this.killUnit(t, from, playerHit, heavy, charge);
        return;
      }
      limb.attached = false;
      if (id === "head") this.markHeadless(t);
      if (id === "leftArm") {
        t.left.kind = "idle";
        t.left.windPending = false;
      }
      if (id === "rightArm") {
        t.right.kind = "idle";
        t.right.windPending = false;
      }
      if (isHero(t.kind) && (id === "leftLeg" || id === "rightLeg")) {
        const n = this.legs(t);
        this.banner = n === 1 ? "HOPPING" : this.arms(t) > 0 ? "CRAWLING" : "FLOPPING";
        this.bannerT = n <= 1 ? 1.7 : this.bannerT;
      }
      const group = detachLimb(t.rig, id, this.scene);
      if (group) {
        this.smokeBreak(t, id, group);
        // Dismembered enemy drops remain rewards. A shattered piece of Roger's
        // own equipment (including one later worn by an enemy) stays debris.
        const dropLoot = t !== this.player && !group.userData.playerDropWear &&
          (id === "leftArm" || id === "rightArm" || id === "leftLeg" || id === "rightLeg");
        this.debris.push({
          obj: group,
          vx: _fwd.x * (7 + Math.random() * 4) + (Math.random() - 0.5) * 3,
          vy: 5.5 + Math.random() * 3,
          vz: _fwd.z * (7 + Math.random() * 4) + (Math.random() - 0.5) * 3,
          avx: (Math.random() - 0.5) * 10,
          avy: (Math.random() - 0.5) * 12,
          avz: (Math.random() - 0.5) * 10,
          life: dropLoot ? 12 : 4.5,
          loot: dropLoot
            ? {
                slot: id === "leftLeg" || id === "rightLeg" ? "leg" : "arm",
                side: viewSideOf(id) ?? "left",
                enemyFood: t !== this.player,
                source: t.limbs[id].source ?? t.kind,
                arm:
                  id === "leftArm" || id === "rightArm"
                    ? armVerb(t.limbs[id].source ?? t.kind, t.limbs[id].arm)
                    : undefined,
              }
            : null,
        heat: Math.max(t.limbs[id].heat, 0.4),
        dropX: group.position.x,
        dropZ: group.position.z,
      });
      }
      this.severs += playerHit ? 1 : 0;
      this.score += playerHit ? 60 : 0;
      this.trauma = Math.min(1, this.trauma + 0.55);
      if (heavy && isLoft(charge) && !this.reducedMotion) {
        this.slowMo = Math.max(this.slowMo, 0.25);
      } else {
        this.pairStop?.(from, t, 10 / 60);
      }
      this.sndU(t).limbBreak(isHero(t.kind) ? "glass" : "sever");
      t.lookT = Math.max(t.lookT || 0, 0.5 + 0.22 * nuance(t.id, 0).glance);
      t.lookSide = id === "leftArm" || id === "leftLeg" ? -1 : id === "rightArm" || id === "rightLeg" ? 1 : t.lookSide || 1;
      this.addFloater(`${pieceName(id, t.limbs[id].source ?? t.kind, t.limbs[id].arm)} SEVERED`, _limb, "sever");
      this.burst(_limb, _fwd, 0xffeeaa, 18);
      if (this.killLeglessBeta(t, from, playerHit, heavy, charge)) return;
      if (!isHero(t.kind) && t.alive && this.arms(t) === 0 && this.legs(t) === 0) {
        this.finishEnemyAsChest(t, from, playerHit);
        return;
      }
      if (!isHero(t.kind) && id === "head" && !t.limbs.torso.attached) {
        this.scrapHusk(t, from, playerHit);
        return;
      }
    } else if (!chip) {
      this.trauma = Math.min(1, this.trauma + (heavy ? 0.22 + charge * 0.35 : 0.18));
      if (!headContact && heavy && isLoft(charge) && !this.reducedMotion) {
        this.slowMo = Math.max(this.slowMo, 0.25);
      } else {
        this.pairStop?.(from, t, heavy ? 12 / 60 : 2 / 60);
      }
      if (!hitCue) {
        if (heavy) this.sndU(t).heavy();
        else this.sndU(t).hit();
      }
    }
    this.pushHud(true);
  }

  private severTorso(t: Unit, from: Unit, playerHit: boolean, heavy = false, charge = 0) {
    const limb = t.limbs.torso;
    limb.hp = 0;
    limb.attached = false;
    t.hasLaser = false;
    if (isHero(t.kind)) this.resetLaser();
    setForward(from.yaw, _fwd);
    limbWorldPos(t.rig, "torso", _limb);
    // A destroyed torso cannot support attached limbs. Drop them before moving
    // the surviving head onto its rolling rig, preserving each graft's provenance.
    for (const id of ["leftArm", "rightArm", "leftLeg", "rightLeg"] as const) {
      if (!t.limbs[id].attached) continue;
      const {hp,max}=t.limbs[id];
      t.limbs[id].attached = false;
      t.limbs[id].hp = 0;
      const isArm = id === "leftArm" || id === "rightArm";
      if (id === "leftArm") {
        t.left.kind = "idle";
        t.left.windPending = false;
      } else if (id === "rightArm") {
        t.right.kind = "idle";
        t.right.windPending = false;
      } else if (id === "leftLeg") {
        t.leftKick.kind = "idle";
      } else {
        t.rightKick.kind = "idle";
      }
      const group = detachLimb(t.rig, id, this.scene);
      if (group) {
        this.smokeBreak(t, id, group);
        this.debris.push({
          obj: group,
          vx: _fwd.x * 5 + (Math.random() - 0.5) * 3,
          vy: 4 + Math.random() * 2,
          vz: _fwd.z * 5 + (Math.random() - 0.5) * 3,
          avx: (Math.random() - 0.5) * 10,
          avy: (Math.random() - 0.5) * 10,
          avz: (Math.random() - 0.5) * 10,
          life: 12,
          loot: {
            graftCondition: t===this.player||group.userData.playerDropWear ? {hp,max} : undefined,
            slot: isArm ? "arm" : "leg",
            side: viewSideOf(id) ?? "left",
            enemyFood: t !== this.player,
            source: t.limbs[id].source ?? t.kind,
            arm: isArm ? armVerb(t.limbs[id].source ?? t.kind, t.limbs[id].arm) : undefined,
          },
          heat: t.limbs[id].heat,
        });
      }
    }
    const group = detachLimb(t.rig, "torso", this.scene);
    if (group) {
      this.smokeBreak(t, "torso", group);
      this.debris.push({
        obj: group,
        vx: _fwd.x * (7 + Math.random() * 4) + (Math.random() - 0.5) * 3,
        vy: 5.5 + Math.random() * 3,
        vz: _fwd.z * (7 + Math.random() * 4) + (Math.random() - 0.5) * 3,
        avx: (Math.random() - 0.5) * 10,
        avy: (Math.random() - 0.5) * 12,
        avz: (Math.random() - 0.5) * 10,
        life: 12,
        loot: t===this.player||group.userData.playerDropWear ? null :
          { slot: "torso", side: "left", source: limb.source ?? t.kind, enemyFood: true },
        heat: Math.max(limb.heat, 0.4),
      });
    }
    this.severs += playerHit ? 1 : 0;
    this.score += playerHit ? 60 : 0;
    this.trauma = Math.min(1, this.trauma + 0.55);
    this.pairStop?.(from, t, 10 / 60);
    this.sndU(t).limbBreak(isHero(t.kind) ? "glass" : "sever");
    this.addFloater(`${pieceName("torso", limb.source ?? t.kind)} SEVERED`, _limb, "sever");
    this.burst(_limb, _fwd, 0xffeeaa, 18);
    if (isHero(t.kind)) {
      this.banner = "ROLLING";
      this.bannerT = 1.7;
    }
    if (!t.limbs.head.attached) {
      if (isHero(t.kind)) this.killUnit(t, from, playerHit, heavy, charge);
      else this.scrapHusk(t, from, playerHit);
      return;
    }
    this.pushHud(true);
  }

  private killUnit(t: Unit, from: Unit, playerHit: boolean, heavy = false, charge = 0) {
    if (!t.alive) return;
    this.bossFeeding?.interrupt(t.id);
    if(t===this.player && this.bossMode){this.bossEncounter.dropArm(t.rig.root.position);this.bossChunks?.clear();}
    t.alive = false;
    setForward(from.yaw, _fwd);
    const boom = (heavy ? 1.15 + charge * 1.1 : 1) * (t.kind === "delta" ? 0.75 : 1);
    t.vx = _fwd.x * (14 + boom * 10) + (Math.random() - 0.5) * 3;
    t.vz = _fwd.z * (14 + boom * 10) + (Math.random() - 0.5) * 3;
    t.vy = 9.5 + boom * 7;
    t.spinX = 3.4 + Math.random() * 4;
    t.spinZ = (Math.random() - 0.5) * 8;
    t.y = Math.max(t.y, 0.2);
    _limb.set(t.x, 1.1, t.z);
    this.burst(_limb, _fwd, 0xffaa66, 36);
    this.trauma = Math.min(1, this.trauma + 0.85);
    if (heavy && isLoft(charge) && !this.reducedMotion) {
      this.slowMo = Math.max(this.slowMo, 0.25);
    } else {
      this.pairStop?.(from, t, 12 / 60);
    }
    this.sndU(t).explode();
    if (t !== this.player) {
      this.shedLimbs(t, from, playerHit);
      t.limbs.torso.heat = 1;
      this.paintHeat(t.rig.torso, 1);
      t.corpseT = 0.55;
      t.rig.core.visible = true;
    } else if (t.limbs.head.attached && t.rig.visor) {
      t.rig.visor.material = t.rig.palette.dark;
      trackRenderMesh(t.rig.visor);
      t.rig.core.visible = false;
    }
    if (this.payKill(t, playerHit && t !== this.player)) {
      this.addFloater("CORE RUPTURED", _limb, "kill");
    }
    if (t === this.player && this.screen !== "title") {
      this.screen = "dead";
      gameAudio.stopRunMusic?.();
      gameAudio.stopBossBeam?.();
      gameAudio.deathDream();
      useGameStore.getState().setHud({ best: persistBest(this.score) });
      document.exitPointerLock?.();
      this.banner = "CHASSIS DESTROYED";
      this.bannerT = 4;
    }
    this.pushHud(true);
    if (this.screen === "title") this.titleDeath = true;
  }

  private shedLimbs(t: Unit, from: Unit, playerHit: boolean) {
    setForward(from.yaw, _fwd);
    for (const id of LIMB_ORDER) {
      if (id === "torso" || !t.limbs[id].attached) continue;
      t.limbs[id].attached = false;
      t.limbs[id].hp = 0;
      limbWorldPos(t.rig, id, _limb);
      const group = detachLimb(t.rig, id, this.scene);
      if (!group) continue;
      this.noteSnap(t);
      this.smokeBreak(t, id, group);
      this.debris.push({
        obj: group,
        vx: _fwd.x * (8 + Math.random() * 6) + (Math.random() - 0.5) * 5,
        vy: 6 + Math.random() * 5,
        vz: _fwd.z * (8 + Math.random() * 6) + (Math.random() - 0.5) * 5,
        avx: (Math.random() - 0.5) * 14,
        avy: (Math.random() - 0.5) * 16,
        avz: (Math.random() - 0.5) * 14,
        life: id === "head" ? 4.5 : 12,
        loot:
          id === "head"
            ? null
            : {
                slot: id === "leftLeg" || id === "rightLeg" ? "leg" : "arm",
                side: viewSideOf(id) ?? "left",
                enemyFood: t !== this.player,
                source: t.limbs[id].source ?? t.kind,
                arm:
                  id === "leftArm" || id === "rightArm"
                    ? armVerb(t.limbs[id].source ?? t.kind, t.limbs[id].arm)
                    : undefined,
              },
        heat: Math.max(t.limbs[id].heat, 0.45),
      });
      if (playerHit) {
        this.severs += 1;
        this.score += 40;
      }
    }
  }

  private tickCorpse(u: Unit, dt: number) {
    u.corpseT = Math.max(0, u.corpseT - dt);
    u.vy -= 42 * dt;
    u.vx *= Math.pow(0.55, dt);
    u.vz *= Math.pow(0.55, dt);
    u.x += u.vx * dt;
    u.z += u.vz * dt;
    u.y += u.vy * dt;
    u.spinX *= Math.pow(0.45, dt);
    u.spinZ *= Math.pow(0.5, dt);
    if (u.y <= 0) {
      u.y = 0;
      if (u.vy < -2.2) {
        u.vy *= -0.48;
        u.vx *= 0.72;
        u.vz *= 0.72;
        u.spinX *= 0.6;
        u.spinZ *= 0.6;
        this.trauma = Math.max(this.trauma, 0.18);
      } else {
        u.vy = 0;
        u.vx *= Math.pow(0.04, dt);
        u.vz *= Math.pow(0.04, dt);
        u.spinX *= Math.pow(0.08, dt);
        u.spinZ *= Math.pow(0.08, dt);
      }
    }
    if (u !== this.player) {
      u.rig.root.position.set(u.x, u.y + 0.25, u.z);
      u.rig.root.rotation.x += u.spinX * dt;
      u.rig.root.rotation.y += dt * 6;
      u.rig.root.rotation.z += u.spinZ * dt;
      this.paintHeat(u.rig.torso, Math.min(1, 0.55 + (0.55 - u.corpseT)));
      return;
    }
    this.syncRoot(u);
    u.rig.root.rotation.x += u.spinX * dt;
    u.rig.root.rotation.z += u.spinZ * dt;
  }

  private moveClipped(u: Unit, dt: number) {
    let nx = u.x + u.vx * dt;
    let nz = u.z + u.vz * dt;
    const lim = this.arena.radius - u.rig.radius;
    const wall = clipArena(nx, nz, lim);
    nx = wall.x;
    nz = wall.z;
    if (wall.hit) {
      const v = killInto(u.vx, u.vz, wall.nx, wall.nz);
      u.vx = v.vx;
      u.vz = v.vz;
      if (u.knockT > 0) {
        u.vx = 0;
        u.vz = 0;
        u.knockT = 0;
      }
    }
    for (const o of this.arena.obstacles) {
      const hit = clipCircle(nx, nz, o.x, o.z, u.rig.radius + o.r);
      if (!hit.hit) continue;
      nx = hit.x;
      nz = hit.z;
      const v = killInto(u.vx, u.vz, hit.nx, hit.nz);
      u.vx = v.vx;
      u.vz = v.vz;
      if (u.knockT > 0) {
        u.vx = 0;
        u.vz = 0;
        u.knockT = 0;
      }
    }
    u.x = nx;
    u.z = nz;
  }

  private resolveWorld(u: Unit) {
    const lim = this.arena.radius - u.rig.radius;
    const wall = clipArena(u.x, u.z, lim);
    u.x = wall.x;
    u.z = wall.z;
    if (wall.hit) {
      const v = killInto(u.vx, u.vz, wall.nx, wall.nz);
      u.vx = v.vx;
      u.vz = v.vz;
    }
    for (const o of this.arena.obstacles) this.circlePush(u, o);
  }

  private circlePush(u: Unit, o: Obstacle) {
    const hit = clipCircle(u.x, u.z, o.x, o.z, u.rig.radius + o.r);
    if (!hit.hit) return;
    u.x = hit.x;
    u.z = hit.z;
    const v = killInto(u.vx, u.vz, hit.nx, hit.nz);
    u.vx = v.vx;
    u.vz = v.vz;
    if (u.knockT > 0) {
      u.vx = 0;
      u.vz = 0;
      u.knockT = 0;
    }
  }

  private collideRadius(u: Unit) {
    if (this.form(u) === "roll") return 0.2;
    if (this.form(u) === "flop") return 0.28;
    return u.rig.radius;
  }

  private separateUnits() {
    const all = [this.player, ...this.enemies.filter((e) => e.alive)];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const b = all[j];
        if (a.ramT > 0 || b.ramT > 0) continue;
        const min = this.collideRadius(a) + this.collideRadius(b) + 0.08;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz) || 0.0001;
        if (d >= min) continue;
        const nx = dx / d;
        const nz = dz / d;
        const pen = min - d;
        a.x -= nx * pen * 0.5;
        a.z -= nz * pen * 0.5;
        b.x += nx * pen * 0.5;
        b.z += nz * pen * 0.5;
        const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        // With a -> b as the normal, positive relative speed is closing.
        if (rel > 0) {
          a.vx -= nx * rel * 0.5;
          a.vz -= nz * rel * 0.5;
          b.vx += nx * rel * 0.5;
          b.vz += nz * rel * 0.5;
        }
      }
    }
  }

  private skatePair(u: Unit) {
    let pair = this.skate.get(u.id);
    if (pair) {
      pair.l.setColor(limbLightColor(u.limbs.leftLeg.source ?? u.kind));
      pair.r.setColor(limbLightColor(u.limbs.rightLeg.source ?? u.kind));
      return pair;
    }
    pair = {
      l: new FootTrail(this.scene, limbLightColor(u.limbs.leftLeg.source ?? u.kind)),
      r: new FootTrail(this.scene, limbLightColor(u.limbs.rightLeg.source ?? u.kind)),
    };
    this.skate.set(u.id, pair);
    return pair;
  }

  private claimBank(
    x: number,
    y: number,
    z: number,
    r: number,
    g: number,
    b: number,
    intensity: number,
    score: number,
    range = SKATE_LIGHT_RANGE,
    light: LightId = "combat",
  ) {
    this.bankClaims.push({ x, y, z, r, g, b, intensity, score, range, light });
  }

  private popStrike(pos: THREE.Vector3) {
    if (this.impactFlashes.length > 10) this.impactFlashes.shift();
    this.impactFlashes.push({
      x: pos.x,
      y: pos.y,
      z: pos.z,
      r: 1,
      g: 0.96,
      b: 0.78,
      intensity: 18,
      range: 7.5,
      life: 0.14,
      max: 0.14,
    });
  }

  private tickImpactFlashes(dt: number) {
    for (let i = this.impactFlashes.length - 1; i >= 0; i--) {
      const f = this.impactFlashes[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.impactFlashes.splice(i, 1);
        continue;
      }
      const k = f.life / f.max;
      const pop = k * k;
      this.claimBank(f.x, f.y, f.z, f.r, f.g, f.b, f.intensity * pop, 28 + f.intensity * pop, f.range, f.light ?? "combat");
    }
  }

  private claimUnitSockets(u: Unit) {
    const ids: LimbId[] = ["leftArm", "rightArm", "leftLeg", "rightLeg"];
    for (const id of ids) {
      if (!u.limbs[id].attached) continue;
      const extra = id === "leftArm" ? u.left.heat : id === "rightArm" ? u.right.heat : 0;
      let heat = Math.max(u.limbs[id].heat, extra);
      const spinning =
        (id === "leftArm" && u.left.hammer && (u.left.kind === "wind" || u.left.kind === "heavy")) ||
        (id === "rightArm" && u.right.hammer && (u.right.kind === "wind" || u.right.kind === "heavy"));
      const arm = id === "leftArm" ? u.left : id === "rightArm" ? u.right : null;
      const dumping = !!arm && arm.kind === "heavy";
      const windup = arm?.windup ?? 0;
      const glow = hammerDivine(spinning, windup, dumping);
      if (id === "leftArm" || id === "rightArm") heat = hammerShowHeat(heat, spinning, windup, dumping);
      if (heat < 0.12) continue;
      const glowCol = glow ? HAMMER_LAVA : moltenLook(heat);
      const score = 2.4 + heat * 4 + (glow ? 2 : 0);
      const anchors = findHeatAnchors(u.rig.groups[id]);
      const place = (mesh: THREE.Mesh | null, intensity: number, range: number, rank: number) => {
        if (!mesh) return;
        mesh.getWorldPosition(_limb);
        this.claimBank(_limb.x, _limb.y, _limb.z, glowCol.r, glowCol.g, glowCol.b, intensity, score * rank, range);
      };
      const lava = glow ? 2.4 : 1;
      place(anchors.socket, (0.16 + heat * 0.85) * lava, 1.15 + heat * 1.05, 1);
      if (glow || heat >= 0.45) place(anchors.mid, (0.12 + heat * 0.7) * lava, 1.05 + heat * 0.85, 0.94);
      if (glow || heat >= 0.5) place(anchors.tip, (0.12 + heat * 0.7) * lava, 1.05 + heat * 0.85, 0.94);
    }
  }

  private flushLightBank() {
    this.bankClaims.sort((a, b) => b.score - a.score);
    // Retain the last requests so paused toggles can both extinguish and restore lamps.
    const previous = this.lastBankClaims;
    this.lastBankClaims = this.bankClaims;
    this.bankClaims = previous;
    this.bankClaims.length = 0;
    this.applyBankLights();
  }

  private applyBankLights() {
    let next = 0;
    this.droppedLightClaims = Math.max(0, this.lastBankClaims.reduce((n, c) => n + (lightOn(c.light) ? 1 : 0), 0) - this.lightBank.length);
    for (let i = 0; i < this.lightBank.length; i++) {
      const lamp = this.lightBank[i];
      while (next < this.lastBankClaims.length && !lightOn(this.lastBankClaims[next].light)) next++;
      const claim = this.lastBankClaims[next++];
      if (!claim) {
        lamp.intensity = 0;
        continue;
      }
      lamp.color.setRGB(claim.r, claim.g, claim.b);
      lamp.position.set(claim.x, claim.y, claim.z);
      lamp.distance = claim.range;
      lamp.intensity = claim.intensity;
    }
  }

  private flushEdgeLights() {
    const on = lightOn("edge");
    this.camera.getWorldPosition(_wp);
    let i = 0;
    const place = (u: Unit) => {
      if (!u.alive || i >= this.edgeBank.length) return;
      const lamp = this.edgeBank[i++];
      if (!on) {
        lamp.intensity = 0;
        return;
      }
      const x = u.x - _wp.x;
      const y = u.y + 1.05 - _wp.y;
      const z = u.z - _wp.z;
      const len = Math.hypot(x, y, z) || 1;
      lamp.position.set(u.x + (x / len) * 0.9, u.y + 1.05 + (y / len) * 0.25, u.z + (z / len) * 0.9);
      lamp.color.setHex(0x6a38c8);
      lamp.intensity = 0.12;
      lamp.distance = 2.4;
    };
    place(this.player);
    for (const e of this.enemies) place(e);
    while (i < this.edgeBank.length) this.edgeBank[i++].intensity = 0;
  }

  private paintSkate(u: Unit, dt: number, idle: boolean, spd: number, advanceTrail = true) {
    const form = this.form(u);
    const grounded =
      u.alive &&
      !idle &&
      u.dodgeT <= 0 &&
      u.slamT <= 0 &&
      form !== "roll" &&
      form !== "flop";
    const moving = grounded && spd > 0.35;
    const leftFoot = grounded && u.limbs.leftLeg.attached && this.footContactWorld(u, "left", _skateL);
    const rightFoot = grounded && u.limbs.rightLeg.attached && this.footContactWorld(u, "right", _skateR);
    if (leftFoot) _skateL.y = SKATE_Y;
    if (rightFoot) _skateR.y = SKATE_Y;
    if (advanceTrail) {
      const pair = this.skatePair(u);
      pair.l.push(moving && leftFoot ? _skateL : null, moving && leftFoot, dt);
      pair.r.push(moving && rightFoot ? _skateR : null, moving && rightFoot, dt);
    }
    if (SKATE_LIGHTS) {
      if (leftFoot) {
        const hex = limbLightColor(u.limbs.leftLeg.source ?? u.kind);
        this.claimBank(
          _skateL.x,
          SKATE_Y + 0.1,
          _skateL.z,
          ((hex >> 16) & 255) / 255,
          ((hex >> 8) & 255) / 255,
          (hex & 255) / 255,
          0.22,
          1.15,
          SKATE_LIGHT_RANGE,
          "skate",
        );
      }
      if (rightFoot) {
        const hex = limbLightColor(u.limbs.rightLeg.source ?? u.kind);
        this.claimBank(
          _skateR.x,
          SKATE_Y + 0.1,
          _skateR.z,
          ((hex >> 16) & 255) / 255,
          ((hex >> 8) & 255) / 255,
          (hex & 255) / 255,
          0.22,
          1.15,
          SKATE_LIGHT_RANGE,
          "skate",
        );
      }
    }
  }

  private paintJet(shin: THREE.Object3D | undefined, skate: number, stance: number, now: number) {
    if (!shin) return;
    const jet = findRole<THREE.Mesh>(shin, "jet");
    if (!jet || !jet.parent) return;
    const on = skate > 0.06;
    jet.visible = on;
    if (!on) return;
    const base = (jet.userData.baseY as number) || 0.18;
    jet.scale.y = base * (0.4 + skate * (0.85 + stance * 0.45 + Math.sin(now * 48) * 0.14));
    const mat = jet.material as THREE.MeshBasicMaterial;
    if (mat.opacity !== undefined) mat.opacity = 0.5 + skate * 0.45;
  }

  private syncPoseCache() {
    const revision = localLookbookRevision();
    if (revision === this.poseRevision) return;
    this.poseRevision = revision;
    this.dumpShotCache.clear();
    this.idleShotCache = null;
    this.jabShotCache.clear();
  }

  private dumpShots(kind: RobotKind) {
    this.syncPoseCache();
    const cached = this.dumpShotCache.get(kind);
    if (cached) return cached;
    let shots = (loadLocalCached(kind)?.shots ?? []).filter((s) => s.clip === "dump");
    if (!shots.length) {
      for (const other of CASTE_LIST) {
        const found = (loadLocalCached(other)?.shots ?? []).filter((s) => s.clip === "dump");
        if (found.length) {
          shots = found;
          break;
        }
      }
    }
    this.dumpShotCache.set(kind, shots);
    return shots;
  }

  private applyDumpLook(u: Unit) {
    const arm =
      u.left.kind === "heavy" && u.left.hammer
        ? u.left
        : u.right.kind === "heavy" && u.right.hammer
          ? u.right
          : null;
    if (!arm) return;
    const shots = this.dumpShots(u.kind);
    if (!shots.length) return;
    const t = Math.min(1, arm.t / Math.max(0.05, this.attackDur("heavy", u)));
    applyDumpShotRipple(u.rig, shots, t);
  }

  private idleShots() {
    this.syncPoseCache();
    if (this.idleShotCache) return this.idleShotCache;
    const book = preferLookbook(loadLocalCached("zeta"), isLookbook(bakedZeta) ? bakedZeta : null);
    const local = (book?.shots ?? []).filter((s) => s.clip === "idle");
    const baked = ((bakedZeta as Lookbook).shots ?? []).filter((s) => s.clip === "idle");
    const shots = local.length ? local : baked;
    this.idleShotCache = shots;
    return shots;
  }

  private applyIdleLook(u: Unit, still: boolean) {
    if (!isHero(u.kind) || !u.alive || !still) return;
    // The generic lookbook idle is upright. Keep the shared crawl pose
    // underneath, even when only one arm remains or a shield was just lost.
    if (u === this.player && this.screen === "playing" && this.form(u) === "crawl") return;
    if (this.anyArm(u) || this.shieldPlanted(u)) return;
    if (this.hasVerb(u, "shield")) return;
    const shots = this.idleShots();
    if (!shots.length) return;
    applyShotBlend(u.rig, shots, shots[0].t);
  }

  private jabShots(clip: "jabL" | "jabR") {
    this.syncPoseCache();
    const cached = this.jabShotCache.get(clip);
    if (cached) return cached;
    const book = preferLookbook(loadLocalCached("zeta"), isLookbook(bakedZeta) ? bakedZeta : null);
    const local = (book?.shots ?? []).filter((s) => s.clip === clip);
    const baked = ((bakedZeta as Lookbook).shots ?? []).filter((s) => s.clip === clip);
    const shots = local.length ? local : baked;
    this.jabShotCache.set(clip, shots);
    return shots;
  }

  private applyJabLook(u: Unit) {
    if (!isHero(u.kind) || !u.alive) return;
    const rShots = this.jabShots("jabR");
    const lShots = this.jabShots("jabL");
    const use = (arm: ArmState, shots: PoseShot[]) => {
      if (arm.kind !== "punch" || arm.hook || this.armIsSword(u, arm)) return;
      if (!shots.length) return;
      applyShotBlend(u.rig, shots, 1);
    };
    use(u.left, lShots.length ? lShots : rShots);
    use(u.right, rShots.length ? rShots : lShots);
  }

  private applyIdleBreathe(u: Unit, still: boolean) {
    if (!u.alive || !still) return;
    if (this.form(u) !== "stand") return;
    if (this.anyArm(u) || this.shieldPlanted(u) || u.brace) return;
    if (u.dodgeT > 0 || u.downT > 0 || u.slamT > 0 || u.getupT > 0) return;
    const r = u.rig;
    const s = Math.sin(this.timer.getElapsed() * 1.35 + u.id * 0.9);
    r.pelvis.position.y += s * 0.004;
    r.pelvis.rotation.x += s * 0.008;
    r.torso.rotation.x += s * 0.012;
    if (u.limbs.head.attached && r.head?.parent) r.head.rotation.x += s * 0.005;
    if (u.limbs.leftArm.attached && r.leftArm) addHangingPose(r.leftArm, "left", { outward: s * 0.016 });
    if (u.limbs.rightArm.attached && r.rightArm) addHangingPose(r.rightArm, "right", { outward: s * 0.016 });
  }

  private poseBetaGuard(u: Unit) {
    if (!u.alive) return;
    const r = u.rig;
    const plantWide = (reach: number, drop: number, out: number) => {
      const p = plantFoot(0.52, 0.5, drop, reach);
      if (u.limbs.leftLeg.attached) {
        applyPlanarChain(
          r.leftLeg,
          r.leftShin,
          "left",
          { proximalX: p.thighX, distalX: p.shinX },
          out,
        );
      }
      if (u.limbs.rightLeg.attached) {
        applyPlanarChain(
          r.rightLeg,
          r.rightShin,
          "right",
          { proximalX: p.thighX, distalX: p.shinX },
          out,
        );
      }
    };
    if (u.shoveT > 0) {
      // The shield does the whap; do not add a second corkscrew through the
      // torso. Beta retains its planted guard; a grafted shield stays upright.
      const beta = u.kind === "beta";
      r.pelvis.rotation.set(beta ? 0.18 : 0, 0, 0);
      r.torso.rotation.set(KIND_STATS[u.kind].hunch + (beta ? 0.16 : 0), 0, 0);
      r.pelvis.position.z = beta ? -0.12 : 0;
      if (beta) {
        r.pelvis.position.y = 0.9;
        plantWide(0.22, 0.84, 0.2);
      }
      return;
    }
    if (!u.brace) return;
    if (isHero(u.kind) && Math.hypot(u.vx, u.vz) > 0.45) return;
    r.pelvis.rotation.x = 0.18;
    r.pelvis.rotation.y = 0;
    r.pelvis.rotation.z = 0;
    r.torso.rotation.x = KIND_STATS.beta.hunch + 0.16;
    r.pelvis.position.y = 0.9;
    r.pelvis.position.z = -0.12;
    plantWide(0.22, 0.84, 0.2);
  }

  private paintShieldDoor(u: Unit, id: LimbId, heat: number) {
    const fore = id === "leftArm" ? u.rig.leftFore : id === "rightArm" ? u.rig.rightFore : undefined;
    fore?.traverse((o) => {
      if (o.userData.role === "shield" && o.userData.part === "shield") this.paintHeat(o, heat, true, 2);
    });
  }

  private standUnitShields(u: Unit) {
    const root = u.rig.root;
    for (const [id, arm, fore] of [["leftArm",u.rig.leftArm,u.rig.leftFore],["rightArm",u.rig.rightArm,u.rig.rightFore]] as const) {
      if (!u.limbs[id].attached || !arm.parent || arm.parent !== u.rig.sockets[id] || fore.parent !== arm) continue;
      fore.traverse((o) => {
        if (o.userData.role === "shield" && o.userData.part === "shield") standShieldTower(o, root);
      });
    }
  }

  private applyShieldDoor(u: Unit, brace: boolean) {
    for (const id of ["leftArm", "rightArm"] as const) {
      if (!u.limbs[id].attached || this.limbVerb(u, id) !== "shield") continue;
      const fore = id === "leftArm" ? u.rig.leftFore : u.rig.rightFore;
      const open = isHero(u.kind) ? this.shieldUp(u, id) : brace;
      const pose = open ? SHIELD_BRACE : SHIELD_REST;
      fore?.traverse((o) => {
        if (o.userData.role !== "shield" || o.userData.part !== "shield") return;
        o.position.set(pose.x, pose.y, pose.z);
        o.rotation.set(pose.rx, pose.ry, pose.rz);
      });
      const shoulder = fore?.parent?.parent;
      if (shoulder && (shoulder.userData.role === "shoulderL" || shoulder.userData.role === "shoulderR")) {
        if (open) {
          const sign = id === "leftArm" ? 1 : -1;
          shoulder.rotation.set(SHOULDER_L_BRACE.rx, sign * SHOULDER_L_BRACE.ry, sign * SHOULDER_L_BRACE.rz);
        } else shoulder.rotation.set(0, 0, 0);
      }
    }
  }

  private applyShieldPlant(u: Unit, mesh: THREE.Object3D, fore: THREE.Object3D, brace: boolean, side: "left" | "right") {
    const hold = loadLocalCached("beta")?.hold.shield ?? DEFAULT_HOLD.shield;
    const mirror = (e: { rx: number; ry: number; rz: number }) =>
      side === "left" ? e : { ...e, ry: -e.ry, rz: -e.rz };
    applyLookbookHold(mesh, fore, { arm: mirror(hold.arm), fore: mirror(hold.fore) });
    this.applyShieldDoor(u, brace);
  }

  private poseShieldSweep(u: Unit, mesh: THREE.Object3D, fore: THREE.Object3D, side: "left" | "right") {
    const hold = loadLocalCached("beta")?.hold.shield ?? DEFAULT_HOLD.shield;
    const t = THREE.MathUtils.clamp(1 - u.shoveT / GUARD.shoveDur, 0, 1);
    const across = smoother01((t - 0.22) / 0.4);
    const rec = t < 0.7 ? 0 : smoother01((t - 0.7) / 0.3);
    const out = side === "right" ? 1 : -1;
    applyLookbookHold(mesh, fore, hold);
    // Premultiply the neutral hold around world up, expressed in the shoulder's
    // parent space. Euler Z is a roll/lift, not a horizontal swing on this rig.
    if (mesh.parent) {
      mesh.parent.updateWorldMatrix(true, false);
      mesh.parent.getWorldQuaternion(_wq);
      _invQ.copy(_wq).invert();
      _right.copy(_up).applyQuaternion(_invQ).normalize();
      _rollQ.setFromAxisAngle(_right, -out * 1.65 * across * (1 - rec));
      mesh.quaternion.premultiply(_rollQ);
    }
    this.applyShieldDoor(u, false);
  }

  private poseArm(
    u: Unit,
    side: "left" | "right",
    arm: ArmState,
    guardBob: number,
    still: boolean,
    phase: number,
    gait = 0,
    crawlPull = 0,
    locomotionArm?: LocomotionArmPose,
  ) {
    const r = u.rig;
    const mesh = side === "left" ? r.leftArm : r.rightArm;
    const fore = side === "left" ? r.leftFore : r.rightFore;
    const attached = side === "left" ? u.limbs.leftArm.attached : u.limbs.rightArm.attached;
    if (!attached || !mesh || !fore || !mesh.parent) return false;
    const out = side === "left" ? -1 : 1;
    if (arm.kind !== "wind") mesh.rotation.order = "XYZ";
    if (this.form(u) === "crawl" && arm.kind === "idle") {
      const crawl = still ? 0.08 : Math.sin(phase + (side === "left" ? 0 : Math.PI));
      const bodyPitch = r.pelvis.rotation.x + r.torso.rotation.x;
      const pull = side === "right" ? Math.max(0, crawlPull) : Math.max(0, -crawlPull);
      const push = side === "right" ? Math.max(0, -crawlPull) : Math.max(0, crawlPull);
      applyHangingPose(mesh, side, {
        forward: 1.15 + crawl * 0.25 + pull * 0.18 - push * 0.22 + bodyPitch,
        outward: 0.16 + (pull + push) * 0.18,
        twist: 0.05 + (pull + push) * (Math.PI * 0.25),
      });
      applyHangingPose(fore, side, { forward: 0.35 - crawl * 0.18 + pull * 0.08 - push * 0.12 });
      return false;
    }
    if (arm.kind === "idle") {
      const id: LimbId = side === "left" ? "leftArm" : "rightArm";
      const verb = this.limbVerb(u, id);
      if (verb === "shield") {
        if (u.shoveT > 0) {
          this.applyShieldPlant(u, mesh, fore, false, side);
          return false;
        }
        const up = isHero(u.kind) ? !!arm.planted : u.brace;
        if (up) {
          this.applyShieldPlant(u, mesh, fore, true, side);
          return false;
        }
        if (this.shieldPlanted(u) || isHero(u.kind) || u.kind === "beta") {
          this.applyShieldPlant(u, mesh, fore, false, side);
          return false;
        }
        applyHangingPose(mesh, side, { forward: 0.35, outward: 0.55, twist: 0.12 });
        applyHangingPose(fore, side, { forward: -0.35 });
        return false;
      }
      if (verb === "sword") {
        const swing = still ? 0 : gait * 0.12;
        applyHangingPose(mesh, side, {
          forward: Math.PI / 180 - guardBob * 0.08 - swing,
          outward: 0.16,
          twist: 0.1,
        });
        applyHangingPose(fore, side, { forward: Math.PI / 2 });
        return false;
      }
      if (locomotionArm) {
        applyHangingPose(mesh, side, {
          forward: locomotionArm.forward,
          outward: locomotionArm.outward,
          twist: locomotionArm.twist,
        });
        applyHangingPose(fore, side, {
          forward: locomotionArm.foreForward,
          outward: locomotionArm.foreOutward,
        });
        return false;
      }
      const swing = still ? 0 : gait * (0.12 + u.skate * 0.58);
      const idleForward = -(0.34 + guardBob * 0.08 + swing);
      applyHangingPose(mesh, side, {
        forward: idleForward,
        outward: 0.22 + Math.abs(gait) * (0.05 + u.skate * 0.08),
        twist: 0.05 + (still ? 0 : gait * 0.04),
      });
      applyHangingPose(fore, side, {
        forward: 1.22 - (still ? 0 : swing * 0.55),
      });
      return false;
    }
    if (arm.kind === "beam") {
      applyHangingPose(mesh, side, { forward: 1.42, outward: 0.07, twist: -0.04 });
      applyHangingPose(fore, side, { forward: 0 });
      return true;
    }
    if (arm.kind === "press") {
      if (!arm.hammer) {
        const k = Math.min(1, arm.t / 0.4);
        applyHangingPose(mesh, side, {
          forward: THREE.MathUtils.lerp(-1.12, -1.48, k),
          outward: THREE.MathUtils.lerp(0.48, 0.68, k),
          twist: THREE.MathUtils.lerp(0.28, 0.58, k),
        });
        applyHangingPose(fore, side, { forward: THREE.MathUtils.lerp(1.72, 2.18, k) });
        r.torso.rotation.y += out * THREE.MathUtils.lerp(0, -0.14, k);
        r.pelvis.rotation.x += 0.06 * k;
        return true;
      }
      const k = Math.min(1, arm.t / 0.14);
      applyHangingPose(mesh, side, {
        forward: -THREE.MathUtils.lerp(0.42, 0.08, k),
        outward: THREE.MathUtils.lerp(0.4, 0.46, k),
        twist: THREE.MathUtils.lerp(0.08, 0, k),
      });
      applyHangingPose(fore, side, { forward: -THREE.MathUtils.lerp(-1.32, -0.5, k) });
      return true;
    }
    if (arm.kind === "wind") {
      mesh.rotation.order = "XYZ";
      const th = arm.windAngle;
      applyHangingPose(mesh, side, { forward: th });
      applyHangingPose(fore, side, { forward: 0.2 });
      r.torso.rotation.y += Math.sin(th) * 0.02 * out;
      r.pelvis.rotation.x += 0.08;
      r.torso.rotation.x += 0.04;
      return true;
    }
    mesh.rotation.order = "XYZ";
    if (arm.kind === "punch" && arm.piston) {
      const phase = (arm.t / PISTON.sec) % 1;
      const fire = phase < 0.42 ? smoother01(phase / 0.42) : 1 - smoother01((phase - 0.42) / 0.58);
      applyHangingPose(mesh, side, {
        forward: THREE.MathUtils.lerp(-0.52, 1.92, fire),
        outward: THREE.MathUtils.lerp(0.26, 0.03, fire),
        twist: THREE.MathUtils.lerp(0.12, 0, fire),
      });
      applyHangingPose(fore, side, { forward: THREE.MathUtils.lerp(1.18, 0.02, fire) });
      r.torso.rotation.y += out * THREE.MathUtils.lerp(-0.04, 0.16, fire);
      r.pelvis.rotation.x += 0.04 * fire;
      return true;
    }
    if (arm.kind === "punch") return true;
    const dur = this.attackDur(arm.kind === "heavy" ? "heavy" : "jab", u);
    const t = Math.min(1, arm.t / dur);
    if (arm.kind === "heavy") {
      const pose = heavyJoint(t, out, moveFrame(u.yaw, u.vx, u.vz).heading);
      applyHangingPose(mesh, side, {
        forward: pose.forward,
        outward: pose.outward,
        twist: pose.limbTwist,
      });
      applyHangingPose(fore, side, { forward: pose.foreForward });
      r.torso.rotation.y += pose.bodyTwist;
      r.pelvis.rotation.x += pose.lean;
      r.torso.rotation.x += pose.lean * 0.45;
    } else {
      const easeS =
        t < 0.12
          ? 0
          : t < 0.2
            ? smoother01((t - 0.12) / 0.08)
            : t < 0.42
              ? 1
              : t < 0.52
                ? 1 - smoother01((t - 0.42) / 0.1)
                : 0;
      applyHangingPose(mesh, side, {
        forward: -THREE.MathUtils.lerp(0.5, -1.4, easeS),
        outward: THREE.MathUtils.lerp(0.22, 0.05, easeS),
        twist: THREE.MathUtils.lerp(0.08, 0, easeS),
      });
      applyHangingPose(fore, side, { forward: -THREE.MathUtils.lerp(-1.05, -0.18, easeS) });
      r.torso.rotation.y += out * THREE.MathUtils.lerp(-0.06, 0.12, easeS);
    }
    return true;
  }

  private poseKick(u: Unit, side: "left" | "right") {
    const kick = side === "left" ? u.leftKick : u.rightKick;
    if (kick.kind !== "kick") return;
    const r = u.rig;
    const out = side === "left" ? -1 : 1;
    const t = Math.min(1, kick.t / 0.34);
    const ks = kickShape(t);
    const twist = (ks.chamber * 0.22 + ks.fire * 0.2) * ks.live;
    r.pelvis.rotation.y -= out * twist;
    r.torso.rotation.y -= out * twist * 1.15;
    r.pelvis.rotation.z += out * 0.12 * ks.fire * ks.live;
    r.torso.rotation.z -= out * 0.08 * ks.fire * ks.live;
    if (u.limbs.head.attached && r.head?.parent) r.head.rotation.y += out * twist * 0.7;

    const thigh = side === "left" ? r.leftLeg : r.rightLeg;
    const shin = side === "left" ? r.leftShin : r.rightShin;
    const plant = side === "left" ? r.rightLeg : r.leftLeg;
    const plantShin = side === "left" ? r.rightShin : r.leftShin;
    const hx = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.12, -1.02, ks.chamber), -1.38, ks.fire);
    const hz =
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.05, 0.28, ks.chamber), 0.42, ks.fire) * out;
    const sx = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.18, 1.22, ks.chamber), 0.1, ks.fire);
    if (thigh && (side === "left" ? u.limbs.leftLeg.attached : u.limbs.rightLeg.attached)) {
      applyHangingPose(thigh, side, {
        forward: -THREE.MathUtils.lerp(hx, -0.08, ks.rec),
        outward: THREE.MathUtils.lerp(hz / out, 0, ks.rec),
      });
      applyHangingPose(shin, side, { forward: -THREE.MathUtils.lerp(sx, 0.12, ks.rec) });
    }
    const plantOn = side === "left" ? u.limbs.rightLeg.attached : u.limbs.leftLeg.attached;
    if (plant && plantOn) {
      const plantSide = side === "left" ? "right" : "left";
      applyHangingPose(plant, plantSide, {
        forward: -(0.22 + ks.fire * 0.08 * ks.live),
        outward: 0.1 * ks.fire * ks.live,
      });
      applyHangingPose(plantShin, plantSide, { forward: -0.28 });
    }
    r.pelvis.position.y -= 0.08 * ks.fire * ks.live;
  }

  private poseDodge(u: Unit) {
    if (u.dodgeT <= 0) return;
    const r = u.rig;
    const t = 1 - u.dodgeT / MOVE.rollDur;
    const curl = Math.sin(Math.min(1, t / 0.92) * Math.PI);
    const ball = (side: "left" | "right") => {
      const leg = side === "left" ? r.leftLeg : r.rightLeg;
      const shin = side === "left" ? r.leftShin : r.rightShin;
      const arm = side === "left" ? r.leftArm : r.rightArm;
      const fore = side === "left" ? r.leftFore : r.rightFore;
      const onLeg = side === "left" ? u.limbs.leftLeg.attached : u.limbs.rightLeg.attached;
      const onArm = side === "left" ? u.limbs.leftArm.attached : u.limbs.rightArm.attached;
      if (onLeg) {
        applyHangingPose(leg, side, {
          forward: 0.1 + 1.12 * curl,
          outward: 0.12 * curl,
        });
        applyHangingPose(shin, side, { forward: -(0.14 + 1.18 * curl) });
      }
      if (onArm && arm && fore) {
        applyHangingPose(arm, side, {
          forward: -0.62 + 1.45 * curl,
          outward: 0.28 - 0.06 * curl,
          twist: 0.1 - 0.04 * curl,
        });
        applyHangingPose(fore, side, { forward: 1.18 - 0.42 * curl });
      }
    };
    ball("left");
    ball("right");
    r.pelvis.rotation.x = -0.42 * curl;
    r.pelvis.rotation.z = 0;
    r.torso.rotation.x = KIND_STATS[u.kind].hunch - 0.28 * curl;
    r.torso.rotation.z = 0;
    if (u.limbs.head.attached && r.head?.parent) {
      r.head.rotation.x = 0.38 * curl;
      r.head.rotation.z = 0;
    }
  }

  private liftProneJabber(u: Unit) {
    if (u !== this.player || this.screen !== "playing" || !u.alive || u.y > .075 ||
        !u.limbs.torso.attached || u.limbs.leftLeg.attached || u.limbs.rightLeg.attached ||
        u.rag || u.flatKnock || u.downT > 0 || u.getupT > 0 || u.flipGetup ||
        u.dodgeT > 0 || u.slamT > 0 || u.shoveT > 0) return;
    for (const side of ["left", "right"] as const) {
      const state = u[side];
      const id = side === "left" ? "leftArm" : "rightArm";
      const arm = u.rig[id];
      if (state.kind !== "punch" || state.t < 0 || !u.limbs[id].attached ||
          this.limbVerb(u, id) !== "punch" || !arm.parent) continue;
      // Level the shoulder frame without re-authoring a single Jabber key.
      // The elbow, stock tap/piston clocks and combat trace stay unchanged.
      arm.parent.getWorldQuaternion(_wq);
      _fwd.set(0, 0, 1).applyQuaternion(_wq);
      const forward = _fwd.x * Math.sin(u.yaw) + _fwd.z * Math.cos(u.yaw);
      if (_fwd.y >= 0) continue;
      // Only the original forward extension points down the prone chest.
      // Leave the retracted arm's stock chamber/recovery alone.
      const extension = THREE.MathUtils.smoothstep(_aimDir.set(0, -1, 0).applyQuaternion(arm.quaternion).z, .56, .83);
      if (extension <= 0) continue;
      setRight(u.yaw, _right);
      _right.applyQuaternion(_invQ.copy(_wq).invert());
      _rollQ.setFromAxisAngle(_right, Math.atan2(_fwd.y, Math.max(0, forward)) * extension);
      arm.quaternion.premultiply(_rollQ);
      const raisedFloor = visibleMinY(arm);
      if (raisedFloor < .035) {
        // Never turn a clear stock pose into a floor clip, or make an
        // existing deep draw worse merely to apply the pitch correction.
        arm.quaternion.premultiply(_rollQ.invert());
        if (visibleMinY(arm) < raisedFloor) arm.quaternion.premultiply(_rollQ.invert());
      }
    }
  }

  private poseSlap(u: Unit) {
    if (!u.alive || u.rag || !u.limbs.torso.attached || u.downT > 0 || u.getupT > 0 ||
        u.flipGetup || u.slamT > 0 || u.dodgeT > 0) return;
    const rec = Math.min(1, (u.recoilT || 0) / 0.16);
    let bodyTwist = 0, bodyLean = 0, bodySide: "left" | "right" | null = null, bodyPose = null as ReturnType<typeof applyJabberLimbs> | null;
    for (const side of ["left", "right"] as const) {
      const arm = side === "left" ? u.left : u.right;
      if (arm.kind !== "punch" || arm.piston || this.armIsSword(u, arm) || arm.t < 0 || !u.limbs[side+"Arm" as LimbId].attached) continue;
      const other = side === "left" ? u.right : u.left;
      const offId: LimbId = side === "left" ? "rightArm" : "leftArm";
      const pose = applyJabberLimbs(
        u.rig,
        side,
        arm.t / Math.max(0.05, this.punchDur(u, arm)),
        other.kind === "idle" && u.limbs[offId].attached && this.limbVerb(u, offId) !== "shield",
        u.limbs.leftLeg.attached && u.limbs.rightLeg.attached,
        rec,
      );
      if (!bodyPose || Math.abs(pose.bodyTwist) >= Math.abs(bodyTwist)) {
        bodyTwist = pose.bodyTwist;
        bodyLean = pose.lean;
        bodySide = side;
        bodyPose = pose;
      }
    }
    if (bodyPose && bodySide) applyJabberBody(u.rig, bodySide, bodyPose, rec);
  }

  private posePunch(u: Unit) {
    const r = u.rig;
    const sides: ("left" | "right")[] = [];
    if (u.left.kind === "punch") sides.push("left");
    if (u.right.kind === "punch") sides.push("right");
    const swords = sides.filter(side => this.armIsSword(u, side === "left" ? u.left : u.right));
    if (!swords.length) return;

    let bodyTwist = 0;
    let bodyLean = 0;
    let bodyOut = 1;
    for (const side of swords) {
      const arm = side === "left" ? u.left : u.right;
      if (arm.t < 0) continue;
      const dur = this.punchDur(u, arm);
      const t01 = arm.t / Math.max(0.05, dur);
      const out = side === "left" ? -1 : 1;
      const pose = sampleAttackTrack(slashKeys, t01);
      const mesh = side === "left" ? r.leftArm : r.rightArm;
      const fore = side === "left" ? r.leftFore : r.rightFore;
      if (mesh && fore) {
        const rec = Math.min(1, (u.recoilT || 0) / 0.16);
        applyHangingPose(mesh, side, {
          forward: pose.forward + 0.2 * rec,
          outward: pose.outward,
          twist: pose.limbTwist,
        });
        applyHangingPose(fore, side, { forward: pose.foreForward - 0.06 * rec });
      }
      const offIdle = side === "left" ? u.right.kind === "idle" : u.left.kind === "idle";
      const offOn = side === "left" ? u.limbs.rightArm.attached : u.limbs.leftArm.attached;
      const offMesh = side === "left" ? r.rightArm : r.leftArm;
      const offFore = side === "left" ? r.rightFore : r.leftFore;
      if (offIdle && offOn && offMesh && offFore) {
        const offId: LimbId = side === "left" ? "rightArm" : "leftArm";
        if (this.limbVerb(u, offId) !== "shield") {
          const offSide = side === "left" ? "right" : "left";
          applyHangingPose(offMesh, offSide, { forward: -0.62, outward: 0.32, twist: 0.16 });
          applyHangingPose(offFore, offSide, { forward: 0.55 });
        }
      }
      if (Math.abs(pose.bodyTwist) >= Math.abs(bodyTwist)) {
        bodyTwist = pose.bodyTwist;
        bodyLean = pose.lean;
        bodyOut = out;
      }
      if (u.limbs.leftLeg.attached && u.limbs.rightLeg.attached) {
        const rear = side === "left" ? r.rightLeg : r.leftLeg;
        const rearShin = side === "left" ? r.rightShin : r.leftShin;
        const lead = side === "left" ? r.leftLeg : r.rightLeg;
        const leadShin = side === "left" ? r.leftShin : r.rightShin;
        const hit = smoother01((t01 - 0.48) / 0.14) * (1 - smoother01((t01 - 0.72) / 0.2));
        addHangingPose(lead, side, { forward: -0.22 * hit });
        addHangingPose(leadShin, side, { forward: -0.18 * hit });
        const rearSide = side === "left" ? "right" : "left";
        addHangingPose(rear, rearSide, { forward: -0.12 * hit });
        addHangingPose(rearShin, rearSide, { forward: -0.14 * hit });
      }
    }
    r.torso.rotation.y += bodyOut * bodyTwist;
    r.torso.rotation.x += bodyLean + Math.min(1, (u.recoilT || 0) / 0.16) * 0.08;
    r.torso.rotation.z += -bodyOut * bodyTwist * 0.48;
    r.pelvis.rotation.y += bodyOut * bodyTwist * 0.45;
    r.pelvis.rotation.x += bodyLean * 0.35;
    r.pelvis.rotation.z += -bodyOut * bodyTwist * 0.18;
    r.pelvis.position.y -= Math.max(0, bodyLean) * 0.12;
    if (u.limbs.head.attached && r.head?.parent) {
      r.head.rotation.x += bodyLean * 0.35;
      r.head.rotation.y += bodyOut * bodyTwist * 0.25;
      r.head.rotation.z += -bodyOut * bodyTwist * 0.22;
    }
  }

  private setWorldQ(g: THREE.Object3D | undefined, q: { x: number; y: number; z: number; w: number }) {
    if (!g) return;
    if (!g.parent) {
      g.quaternion.set(q.x, q.y, q.z, q.w);
      return;
    }
    g.parent.updateWorldMatrix(true, false);
    g.parent.getWorldQuaternion(_wq);
    _invQ.copy(_wq).invert();
    _wq.set(q.x, q.y, q.z, q.w);
    g.quaternion.copy(_invQ).multiply(_wq);
  }

  private applyRagdoll(u: Unit) {
    const rag = u.rag;
    if (!rag) return;
    const pel = ragBody(rag, rag.pelvis);
    u.rig.root.position.set(pel.p.x, pel.p.y, pel.p.z);
    u.rig.root.quaternion.set(pel.q.x, pel.q.y, pel.q.z, pel.q.w);
    u.rig.pelvis.rotation.set(0, 0, 0);
    u.rig.pelvis.position.y = 0;
    this.setWorldQ(u.rig.torso, ragBody(rag, rag.torso).q);
    if (u.limbs.head.attached) this.setWorldQ(u.rig.head, ragBody(rag, rag.head).q);
    if (u.limbs.leftArm.attached && u.rig.leftArm) {
      this.setWorldQ(u.rig.leftArm, ragBody(rag, rag.lArm).q);
      this.setWorldQ(u.rig.leftFore, ragBody(rag, rag.lFore).q);
    }
    if (u.limbs.rightArm.attached && u.rig.rightArm) {
      this.setWorldQ(u.rig.rightArm, ragBody(rag, rag.rArm).q);
      this.setWorldQ(u.rig.rightFore, ragBody(rag, rag.rFore).q);
    }
    if (u.limbs.leftLeg.attached) {
      this.setWorldQ(u.rig.leftLeg, ragBody(rag, rag.lThigh).q);
      this.setWorldQ(u.rig.leftShin, ragBody(rag, rag.lShin).q);
    }
    if (u.limbs.rightLeg.attached) {
      this.setWorldQ(u.rig.rightLeg, ragBody(rag, rag.rThigh).q);
      this.setWorldQ(u.rig.rightShin, ragBody(rag, rag.rShin).q);
    }
  }

  private poseKnock(u: Unit) {
    const r = u.rig;
    if (u.slamT > 0 && !u.rag) {
      const k = smoother01(Math.min(1, (1 - u.slamT / Math.max(MOVE.slamDur, 0.01)) / 0.18));
      const lean = leanIntoMove(1.4 * k, 0);
      r.pelvis.rotation.x = lean.pitch;
      r.pelvis.rotation.z = shoulderDownZ("right", 0.28 * k);
      r.torso.rotation.x = KIND_STATS[u.kind].hunch + lean.pitch * 0.45;
      r.torso.rotation.y = 0.22 * k;
      r.torso.rotation.z = shoulderDownZ("right", 0.12 * k);
      r.pelvis.position.y = 0.16;
      if (u.limbs.head.attached && r.head?.parent) r.head.rotation.x = forwardSwingX(-0.2 * k);
      const plant = plantFoot(0.52, 0.5, 0.82, 0.18);
      if (u.limbs.leftLeg.attached) {
        applyHangingPose(r.leftLeg, "left", { forward: -0.4 * k, outward: 0.08 });
        applyHangingPose(r.leftShin, "left", { forward: 0.85 * k });
      }
      if (u.limbs.rightLeg.attached) {
        applyPlanarChain(
          r.rightLeg,
          r.rightShin,
          "right",
          { proximalX: plant.thighX * k, distalX: plant.shinX * k },
          0.06,
        );
      }
      if (u.limbs.leftArm.attached && r.leftArm) {
        applyHangingPose(r.leftArm, "left", { forward: 0.2 * k, outward: 0.7 * k });
        applyHangingPose(r.leftFore, "left", { forward: 0.9 });
      }
      if (u.limbs.rightArm.attached && r.rightArm) {
        applyHangingPose(r.rightFore, "right", { forward: 1.1 });
        setForward(u.yaw, _aimDir);
        pointArmAt(r.rightArm, _aimDir);
      }
      return;
    }
    if (u.downT > 0 || (u.flatKnock && u.getupT <= 0)) {
      if (u.flatKnock) {
        r.pelvis.rotation.x = Math.PI * 0.5;
        r.torso.rotation.x = 0.02;
        r.pelvis.rotation.y = 0;
        r.pelvis.rotation.z = 0;
        r.torso.rotation.y = 0;
        r.torso.rotation.z = 0;
        r.pelvis.position.y = 0.58;
        if (u.limbs.head.attached && r.head?.parent) r.head.rotation.set(0.08, 0, 0);
        if (u.limbs.leftLeg.attached) {
          applyHangingPose(r.leftLeg, "left", { forward: 0.12, outward: 0.08 });
          applyHangingPose(r.leftShin, "left", { forward: 0.04 });
        }
        if (u.limbs.rightLeg.attached) {
          applyHangingPose(r.rightLeg, "right", { forward: 0.1, outward: 0.08 });
          applyHangingPose(r.rightShin, "right", { forward: 0.04 });
        }
        if (u.limbs.leftArm.attached && r.leftArm) {
          applyHangingPose(r.leftArm, "left", { forward: 0.35, outward: 0.85 });
          applyHangingPose(r.leftFore, "left", { forward: 0.15 });
        }
        if (u.limbs.rightArm.attached && r.rightArm) {
          applyHangingPose(r.rightArm, "right", { forward: 0.35, outward: 0.85 });
          applyHangingPose(r.rightFore, "right", { forward: 0.15 });
        }
        return;
      }
      if (u.flipGetup) {
        u.flipAng = Math.PI * 1.5;
        r.pelvis.rotation.x = 0.02;
        r.torso.rotation.x = 0.04;
        r.pelvis.position.y = 0.42;
        if (u.limbs.leftLeg.attached) {
          applyHangingPose(r.leftLeg, "left", { forward: -0.12 });
          applyHangingPose(r.leftShin, "left", { forward: -0.18 });
        }
        if (u.limbs.rightLeg.attached) {
          applyHangingPose(r.rightLeg, "right", { forward: -0.1 });
          applyHangingPose(r.rightShin, "right", { forward: -0.18 });
        }
        if (u.limbs.leftArm.attached && r.leftArm) {
          applyHangingPose(r.leftArm, "left", { forward: 1.35, outward: -0.62 });
          applyHangingPose(r.leftFore, "left", { forward: 0.22 });
        }
        if (u.limbs.rightArm.attached && r.rightArm) {
          applyHangingPose(r.rightArm, "right", { forward: 1.35, outward: -0.62 });
          applyHangingPose(r.rightFore, "right", { forward: 0.22 });
        }
        return;
      }
      r.pelvis.rotation.x = -1.12;
      r.torso.rotation.x = 0.08;
      r.pelvis.position.y = 0.72;
      if (u.limbs.leftLeg.attached) {
        applyHangingPose(r.leftLeg, "left", { forward: 0.18 });
        applyHangingPose(r.leftShin, "left", { forward: -0.28 });
      }
      if (u.limbs.rightLeg.attached) {
        applyHangingPose(r.rightLeg, "right", { forward: 0.16 });
        applyHangingPose(r.rightShin, "right", { forward: -0.26 });
      }
      if (u.limbs.leftArm.attached && r.leftArm) {
        applyHangingPose(r.leftArm, "left", { forward: 0.28, outward: -0.7 });
        applyHangingPose(r.leftFore, "left", { forward: 0.2 });
      }
      if (u.limbs.rightArm.attached && r.rightArm) {
        applyHangingPose(r.rightArm, "right", { forward: 0.28, outward: -0.7 });
        applyHangingPose(r.rightFore, "right", { forward: 0.2 });
      }
      return;
    }
    if (u.getupT <= 0) {
      u.ringer = 0;
      return;
    }
    const g = 1 - u.getupT / Math.max(0.05, u.getupMax);
    if (u.flipGetup) {
      const press = Math.min(1, g / 0.46);
      const stand = g < 0.46 ? 0 : (g - 0.46) / 0.54;
      const pE = press * press * (3 - 2 * press);
      const sE = stand * stand * (3 - 2 * stand);
      u.flipAng = THREE.MathUtils.lerp(Math.PI * 1.5, Math.PI * 2, pE * 0.35 + sE * 0.65);
      r.pelvis.rotation.x =
        THREE.MathUtils.lerp(0.02, -0.28, pE) * (1 - sE) + THREE.MathUtils.lerp(-0.28, 0.04, sE);
      r.torso.rotation.x =
        THREE.MathUtils.lerp(0.04, 0.18, pE) * (1 - sE) +
        THREE.MathUtils.lerp(0.18, KIND_STATS[u.kind].hunch, sE);
      const upY = THREE.MathUtils.lerp(0.1, 0.48, pE);
      const standY = this.legs(u) === 1 ? 0.86 : 0.95;
      r.pelvis.position.y = THREE.MathUtils.lerp(upY, standY, sE);
      if (u.limbs.leftLeg.attached) {
        applyHangingPose(r.leftLeg, "left", { forward: -(0.12 - pE * 0.55 - sE * 0.08) });
        applyHangingPose(r.leftShin, "left", { forward: -(0.18 + pE * 0.7 * (1 - sE)) });
      }
      if (u.limbs.rightLeg.attached) {
        applyHangingPose(r.rightLeg, "right", { forward: -(0.1 - pE * 0.55 - sE * 0.08) });
        applyHangingPose(r.rightShin, "right", { forward: -(0.18 + pE * 0.7 * (1 - sE)) });
      }
      if (u.limbs.leftArm.attached && r.leftArm) {
        const armX = THREE.MathUtils.lerp(-1.35, -0.15, pE) * (1 - sE) + 0.62 * sE;
        const foreX = THREE.MathUtils.lerp(-0.22, -0.85, pE) * (1 - sE) - 1.18 * sE;
        applyHangingPose(r.leftArm, "left", {
          forward: -armX,
          outward: -THREE.MathUtils.lerp(0.62, 0.22, pE),
        });
        applyHangingPose(r.leftFore, "left", { forward: -foreX });
      }
      if (u.limbs.rightArm.attached && r.rightArm) {
        const armX = THREE.MathUtils.lerp(-1.35, -0.15, pE) * (1 - sE) + 0.62 * sE;
        const foreX = THREE.MathUtils.lerp(-0.22, -0.85, pE) * (1 - sE) - 1.18 * sE;
        applyHangingPose(r.rightArm, "right", {
          forward: -armX,
          outward: THREE.MathUtils.lerp(-0.62, -0.22, pE),
        });
        applyHangingPose(r.rightFore, "right", { forward: -foreX });
      }
      return;
    }
    if (u.flatKnock) {
      const sit = Math.min(1, g / 0.45);
      const stand = g < 0.45 ? 0 : (g - 0.45) / 0.55;
      const sE = sit * sit * (3 - 2 * sit);
      const tE = stand * stand * (3 - 2 * stand);
      r.pelvis.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.5, -0.92, sE) * (1 - tE) + THREE.MathUtils.lerp(-0.92, 0.04, tE);
      r.torso.rotation.x = THREE.MathUtils.lerp(0.02, 0.42, sE) * (1 - tE) + THREE.MathUtils.lerp(0.42, KIND_STATS[u.kind].hunch, tE);
      r.pelvis.position.y = THREE.MathUtils.lerp(0.2, 0.58, sE) * (1 - tE) + THREE.MathUtils.lerp(0.58, this.legs(u) === 1 ? 0.86 : 0.95, tE);
      if (u.limbs.leftLeg.attached) {
        applyHangingPose(r.leftLeg, "left", { forward: THREE.MathUtils.lerp(0.12, -0.35, sE) * (1 - tE) - 0.08 * tE, outward: 0.1 });
        applyHangingPose(r.leftShin, "left", { forward: THREE.MathUtils.lerp(0.04, 0.55, sE) * (1 - tE) + 0.12 * tE });
      }
      if (u.limbs.rightLeg.attached) {
        applyHangingPose(r.rightLeg, "right", { forward: THREE.MathUtils.lerp(0.1, -0.32, sE) * (1 - tE) - 0.08 * tE, outward: 0.1 });
        applyHangingPose(r.rightShin, "right", { forward: THREE.MathUtils.lerp(0.04, 0.52, sE) * (1 - tE) + 0.12 * tE });
      }
      if (u.limbs.leftArm.attached && r.leftArm) {
        applyHangingPose(r.leftArm, "left", { forward: THREE.MathUtils.lerp(0.35, 0.55, sE), outward: THREE.MathUtils.lerp(0.85, 0.28, sE + tE * 0.4) });
        applyHangingPose(r.leftFore, "left", { forward: THREE.MathUtils.lerp(0.15, 0.7, sE) });
      }
      if (u.limbs.rightArm.attached && r.rightArm) {
        applyHangingPose(r.rightArm, "right", { forward: THREE.MathUtils.lerp(0.35, 0.55, sE), outward: THREE.MathUtils.lerp(0.85, 0.28, sE + tE * 0.4) });
        applyHangingPose(r.rightFore, "right", { forward: THREE.MathUtils.lerp(0.15, 0.7, sE) });
      }
      return;
    }
    const ease = g * g * (3 - 2 * g);
    r.pelvis.rotation.x = THREE.MathUtils.lerp(-1.28, 0.04, ease);
    r.torso.rotation.x = KIND_STATS[u.kind].hunch + (1 - ease) * 0.06;
    const standY = this.legs(u) === 1 ? 0.86 : 0.95;
    r.pelvis.position.y = THREE.MathUtils.lerp(0.72, standY, ease);
    const crouch = Math.sin(ease * Math.PI) * 0.35;
    if (u.limbs.leftLeg.attached) {
      applyHangingPose(r.leftLeg, "left", {
        forward: -(THREE.MathUtils.lerp(-0.18, -0.08, ease) - crouch * 0.4),
      });
      applyHangingPose(r.leftShin, "left", {
        forward: -(THREE.MathUtils.lerp(0.28, 0.12, ease) + crouch * 0.5),
      });
    }
    if (u.limbs.rightLeg.attached) {
      applyHangingPose(r.rightLeg, "right", {
        forward: -(THREE.MathUtils.lerp(-0.16, -0.08, ease) - crouch * 0.4),
      });
      applyHangingPose(r.rightShin, "right", {
        forward: -(THREE.MathUtils.lerp(0.26, 0.12, ease) + crouch * 0.5),
      });
    }
    if (u.limbs.leftArm.attached && r.leftArm) {
      applyHangingPose(r.leftArm, "left", {
        forward: -THREE.MathUtils.lerp(-0.28, 0.42, ease),
        outward: -THREE.MathUtils.lerp(0.7, 0.4, ease),
      });
      applyHangingPose(r.leftFore, "left", { forward: -THREE.MathUtils.lerp(-0.2, -1.32, ease) });
    }
    if (u.limbs.rightArm.attached && r.rightArm) {
      applyHangingPose(r.rightArm, "right", {
        forward: -THREE.MathUtils.lerp(-0.28, 0.42, ease),
        outward: THREE.MathUtils.lerp(-0.7, -0.4, ease),
      });
      applyHangingPose(r.rightFore, "right", { forward: -THREE.MathUtils.lerp(-0.2, -1.32, ease) });
    }
    if (u.limbs.head.attached && r.head?.parent && u.ringer > 0) {
      const shake = Math.sin(u.getupT * 26) * 0.45 * Math.min(1, u.getupT / 0.6);
      r.head.rotation.y += shake;
      r.head.rotation.z += Math.sin(u.getupT * 19) * 0.16;
    }
  }

  private animateUnit(u: Unit, dt: number, idle: boolean) {
    resetSlapRig(u.rig);
    u.flash = Math.max(0, (u.flash || 0) - dt * 2.6);
    if (u.getupT <= 0) u.ringer = Math.max(0, (u.ringer || 0) - dt * 2.4);
    u.recoilT = Math.max(0, (u.recoilT || 0) - dt);
    u.landT = Math.max(0, (u.landT || 0) - dt);
    const spdNow = Math.hypot(u.vx, u.vz);
    if ((u.lastSpd || 0) < 0.55 && spdNow > 1.1 && u.y < 0.08) u.startT = 0.2;
    if ((u.lastSpd || 0) > 2.2 && spdNow < 0.45 && u.y < 0.08) u.stopT = 0.22;
    u.startT = Math.max(0, (u.startT || 0) - dt);
    u.stopT = Math.max(0, (u.stopT || 0) - dt);
    u.lookT = Math.max(0, (u.lookT || 0) - dt);
    u.lastSpd = spdNow;
    const r = u.rig;
    const now = this.timer.getElapsed();
    const spd = Math.hypot(u.vx, u.vz);
    const pers = casteFeel(u.kind);
    const nu = nuance(u.id, now);

    if (!u.alive) {
      if (u !== this.player) {
        const k = 1 - Math.max(0, u.corpseT) / 0.55;
        this.paintHeat(r.torso, 1);
        r.root.scale.setScalar(Math.max(0.12, 1 - k * k * 0.9));
        this.paintSkate(u, dt, true, 0);
        return;
      }
      r.torso.rotation.x = 0.5;
      r.torso.rotation.z = Math.sin(u.id) * 0.1;
      if (u.limbs.head.attached && r.head?.parent) {
        r.head.rotation.x = 0.35;
        r.head.rotation.z = Math.sin(u.id * 2.1) * 0.15;
      }
      r.root.position.y = u.y + MOVE.footLift;
      r.pelvis.scale.set(1.04, 0.92, 1.02);
      this.paintSkate(u, dt, true, 0);
      return;
    }

    if (u.rag) {
      this.applyRagdoll(u);
      this.paintSkate(u, dt, true, 0);
      return;
    }
    if (this.rigCalib && u === this.player) {
      applyCalibPose(r);
      r.root.position.y = MOVE.footLift;
      r.root.scale.set(1, 1, 1);
      return;
    }
    u.skate += ((u.skating && !idle ? 1 : 0) - u.skate) * (1 - Math.exp(-10 * dt));
    if (u === this.player && u.alive) r.root.scale.set(1, 1, 1);
    const strikeT01 = (arm: { kind: string; t: number }) => {
      if (arm.kind === "punch") return arm.t / Math.max(0.05, this.punchDur(u, arm as ArmState));
      if (arm.kind === "heavy") return arm.t / Math.max(0.05, this.attackDur("heavy", u));
      return 0;
    };
    const plantedStrike =
      committedStrike(strikeT01(u.left)) || committedStrike(strikeT01(u.right));
    const marching = gaitAllowed({
      idle,
      leftKind: u.left.kind,
      rightKind: u.right.kind,
      stun: u.stun,
      dodgeT: u.dodgeT,
      downT: u.downT,
      getupT: u.getupT,
      shoveT: u.shoveT,
      y: u.y,
      plantedStrike,
    }) && (u.stepDur > 0 || (spd > 0.45 && this.legs(u) === 2));
    const mf = moveFrame(u.yaw, u.vx, u.vz);
    const speed01 = THREE.MathUtils.clamp(mf.spd / 7.2, 0, 1);
    const heading = mf.heading;
    const run = u.skate;
    u.gaitSpd += (spd - (u.gaitSpd || 0)) * (1 - Math.exp(-10 * dt));
    const gait = Math.max(u.gaitSpd || 0, 0.12);
    const ownJab = u === this.player && (u.left.kind === "punch" || u.right.kind === "punch");
    const locked = u.hitStop > 0 && !ownJab;
    if (!locked) {
      u.walk +=
        (idle ? 1.8 : gait) *
        dt *
        (this.legs(u) === 0 ? 7.2 : this.legs(u) === 1 ? 7.2 : locomotionRadiansPerMeter(u.skate));
    }
    const hopping = this.legs(u) === 1 && spd > 0.28 && u.dodgeT <= 0 && u.downT <= 0 && u.getupT <= 0;
    const still = locked || idle || (spd < 0.45 && !this.anyArm(u) && u.dodgeT <= 0 && u.stun <= 0 && u.y < 0.06);
    const legs = this.legs(u);
    const punching =
      u.left.kind === "punch" ||
      u.right.kind === "punch" ||
      u.left.kind === "heavy" ||
      u.right.kind === "heavy";
    const fwdVel = mf.fwd;
    const sideVel = mf.side;
    const strafeW =
      still || legs < 2
        ? 0
        : THREE.MathUtils.clamp((Math.abs(sideVel) - Math.abs(fwdVel) * 0.35) / Math.max(mf.spd, 0.5), 0, 1);
    const side = sideVel >= 0 ? 1 : -1;
    const phase = still ? now * (0.9 * pers.fidget) + u.id * 0.9 : u.walk;
    const poseTurn = wrapPi(u.yaw - u.lastYaw);
    const pivotWeight = still
      ? THREE.MathUtils.clamp((Math.abs(poseTurn) - 0.006) * 30, 0, 1)
      : 0;
    const stopWeight = still ? THREE.MathUtils.clamp((u.stopT || 0) / 0.22, 0, 1) : 0;
    const locomotionWeight = still ? Math.max(pivotWeight, stopWeight) : 1;
    const locomotionHeading =
      pivotWeight > stopWeight ? (poseTurn < 0 ? -Math.PI / 2 : Math.PI / 2) : heading;
    const blockMarch = u.kind === "zeta" && u.brace && spd > 0.45;
    const walkEligible = !idle && u.alive && u.limbs.torso.attached && run <= 0.48 && legs === 2 &&
      u.left.kind === "idle" && u.right.kind === "idle" &&
      u.leftKick.kind === "idle" && u.rightKick.kind === "idle" &&
      u.y < 0.06 && u.stun <= 0 && u.dodgeT <= 0 && u.downT <= 0 &&
      u.getupT <= 0 && u.slamT <= 0 && u.shoveT <= 0 && u.knockT <= 0 &&
      u.flipDur <= 0 && !u.flatKnock && !u.flipGetup && (!u.brace || (u.kind === "zeta" && Math.hypot(u.vx, u.vz) > 0.45));
    let walkCycle = this.walkCycles.get(r);
    if (!walkCycle) { walkCycle = new WalkCycle(); this.walkCycles.set(r, walkCycle); }
    walkCycle.update(u.x, u.z, u.yaw, dt, walkEligible && spd > 0.1);
    const walkingPose = walkEligible
      ? settleWalkPose(sampleWalkPose(walkCycle.phase, walkCycle.heading, speed01, u === this.player), walkCycle.weight, u === this.player) : null;
    const authoredLoco = walkingPose ?? (
      legs === 2 && locomotionWeight > 0
        ? blendLocomotionToIdle(
            sampleLocomotion(run > 0.48 ? "run" : "walk", u.walk / (Math.PI * 2), locomotionHeading, still ? locomotionWeight : speed01),
            locomotionWeight,
          )
        : null);
    const sL = authoredLoco?.left.drive ?? Math.sin(phase);
    const sR = authoredLoco?.right.drive ?? Math.sin(phase + Math.PI);
    const plant = authoredLoco?.compression ?? (still || legs < 2 ? 0 : Math.max(0, Math.cos(phase * 2)));
    const plantSq = plant * plant;
    const stepBob = authoredLoco
      ? { y: authoredLoco.rootY * pers.bounce }
      : gaitBob(phase, still ? 0 : speed01, pers.bounce);

    if (u.limbs.leftLeg.attached) {
      if (legs === 1) {
        if (still) {
          applyHangingPose(r.leftLeg, "left", { forward: 0, outward: 0.04 });
          applyHangingPose(r.leftShin, "left", { forward: 0 });
        } else {
          const air = Math.min(1, u.y * 4);
          const thighX = -0.22 + Math.sin(phase) * 0.42 - air * 0.16;
          const shinX = 0.28 + Math.max(0, -Math.sin(phase)) * 0.42 - air * 0.1;
          applyHangingPose(r.leftLeg, "left", { forward: -thighX });
          applyHangingPose(r.leftShin, "left", { forward: -shinX });
        }
      } else if (walkingPose) {
        // Walking legs are authored once, after their parent pose is final.
      } else if (authoredLoco) {
        applyGroundedLegPose(r.leftLeg, r.leftShin, "left", authoredLoco.left, run > 0.48 ? 0.82 : 0.88);
      } else if (still) {
        applyHangingPose(r.leftLeg, "left", { forward: 0, outward: 0.05 });
        applyHangingPose(r.leftShin, "left", { forward: 0 });
      }
    }
    if (u.limbs.rightLeg.attached) {
      if (legs === 1) {
        if (still) {
          applyHangingPose(r.rightLeg, "right", { forward: 0, outward: 0.04 });
          applyHangingPose(r.rightShin, "right", { forward: 0 });
        } else {
          const air = Math.min(1, u.y * 4);
          const thighX = -0.22 + Math.sin(phase) * 0.42 - air * 0.16;
          const shinX = 0.28 + Math.max(0, -Math.sin(phase)) * 0.42 - air * 0.1;
          applyHangingPose(r.rightLeg, "right", { forward: -thighX });
          applyHangingPose(r.rightShin, "right", { forward: -shinX });
        }
      } else if (walkingPose) {
        // Walking legs are authored once, after their parent pose is final.
      } else if (authoredLoco) {
        applyGroundedLegPose(r.rightLeg, r.rightShin, "right", authoredLoco.right, run > 0.48 ? 0.82 : 0.88);
      } else if (still) {
        applyHangingPose(r.rightLeg, "right", { forward: 0, outward: 0.05 });
        applyHangingPose(r.rightShin, "right", { forward: 0 });
      }
    }

    const missingLean =
      legs === 1 ? (!u.limbs.leftLeg.attached ? -0.2 : !u.limbs.rightLeg.attached ? 0.2 : 0) : 0;
    const hipSway = authoredLoco
      ? authoredLoco.pelvisRoll * pers.sway
      : still
      ? 0
      : legs === 0
        ? Math.sin(phase) * 0.04
        : -sL * 0.08 * pers.sway * (1 - strafeW * 0.6) + side * strafeW * 0.12;
    const crawl = this.form(u) === "crawl";
    const flop = this.form(u) === "flop";
    const roll = this.form(u) === "roll";
    const dumpT = this.uppercutAmount(u);
    if (dumpT > 0.02 && legs === 2 && !flop && !roll && !crawl) {
      const spread = 0.16 + dumpT * 0.22;
      const flopL = 0.1 + Math.sin(now * 14 + u.id) * 0.07 * dumpT;
      const flopR = 0.12 + Math.sin(now * 16 + 1.2) * 0.07 * dumpT;
      if (u.limbs.leftLeg.attached) {
        applyHangingPose(r.leftLeg, "left", { forward: -flopL, outward: spread });
        applyHangingPose(r.leftShin, "left", { forward: 0.18 + flopL });
      }
      if (u.limbs.rightLeg.attached) {
        applyHangingPose(r.rightLeg, "right", { forward: -flopR, outward: spread });
        applyHangingPose(r.rightShin, "right", { forward: 0.2 + flopR });
      }
    }
    if (flop || roll) this.tickHinge(u, dt);
    this.hideHipBalls(u, roll);
    this.hideWaist(u, flop || roll || !u.limbs.torso.attached);
    r.pelvis.rotation.z = hipSway * nu.hip + missingLean;
    r.pelvis.rotation.y = authoredLoco
      ? authoredLoco.pelvisYaw * nu.twist
      : still
      ? 0
      : sL * (crawl ? 0.12 : 0.18) * (1 - strafeW * 0.75);
    r.pelvis.rotation.x = flop || roll
      ? 0
      : crawl
        ? 0.72 + (still ? 0 : Math.sin(phase * 2) * 0.08)
        : authoredLoco
          ? authoredLoco.pelvisPitch * nu.squash
        : still
          ? 0
          : -0.05 - plantSq * 0.04 * nu.squash + strafeW * 0.03;

    const breathe = still ? 1 : 1 + Math.sin(now * nu.breathHz * pers.fidget + u.id) * 0.012 * pers.bounce;
    let sy = breathe * (1 - plantSq * 0.05 * pers.weight);
    let sx = Math.sqrt(1 / sy);
    let sz = sx;

    r.torso.rotation.y =
      (authoredLoco ? authoredLoco.torsoYaw : -hipSway * 0.35 + (still ? 0 : -sL * 0.14 * (1 - strafeW))) +
      this.dumpChestYaw(u);
    r.torso.rotation.z = authoredLoco
      ? authoredLoco.torsoRoll
      : -hipSway * 0.45 - missingLean * 0.35 + side * strafeW * 0.06;
    r.torso.rotation.x =
      KIND_STATS[u.kind].hunch +
      (crawl ? 0.35 : 0) +
      (flop || roll ? 0 : authoredLoco ? authoredLoco.torsoPitch : still ? 0 : 0.04 - plantSq * 0.06 + u.skate * 0.16);
    if (!still && !flop && !roll && !crawl) {
      const sp = spineAccel(mf.fwd, mf.side);
      r.torso.rotation.x += sp.pitch;
      r.torso.rotation.z += sp.roll;
      r.pelvis.rotation.x += sp.pitch * 0.45;
    }
    const land = Math.min(1, (u.landT || 0) / 0.18) * nu.land;
    const start = Math.min(1, (u.startT || 0) / 0.14) * (0.85 + nu.stride * 0.15);
    const halt = Math.min(1, (u.stopT || 0) / 0.16) * nu.squash;
    if (!flop && !roll) {
      r.pelvis.rotation.x += land * 0.28 + start * 0.12 + halt * 0.08;
      r.pelvis.position.y -= land * 0.08 + halt * 0.04;
      r.torso.rotation.x += land * 0.12 + start * 0.1;
    }

    if (!flop && !roll && !crawl && u.dodgeT <= 0 && u.slamT <= 0 && u.downT <= 0) {
      const tw = humanTwist(still ? 0 : heading);
      r.pelvis.rotation.y += tw.pelvisY * nu.twist;
      r.torso.rotation.y += tw.torsoY * nu.twist;
    }

    if (u.limbs.head.attached && r.head?.parent) {
      if (roll) {
        r.head.position.set(0, 0, 0);
        r.head.rotation.set(0, 0, 0);
      } else {
        if (!u.limbs.torso.attached) r.head.position.set(0, 0.22, 0);
        r.head.rotation.y = (authoredLoco ? authoredLoco.headYaw : still ? 0 : -sL * 0.05) - r.torso.rotation.y * 0.45;
        r.head.rotation.x =
          (authoredLoco ? authoredLoco.headPitch : still ? 0 : plantSq * 0.06) - 0.02 - (crawl ? 0.5 : 0);
        r.head.rotation.z = authoredLoco ? authoredLoco.headRoll : hipSway * 0.55;
        const dyaw = wrapPi(u.yaw - (u.lastYaw || u.yaw));
        r.head.rotation.y += THREE.MathUtils.clamp(-dyaw * 8, -0.32, 0.32);
        if (still) {
          const cycle = (now * 0.31 * pers.fidget + u.id) % nu.snapT;
          const snap = cycle > nu.snapT - 0.3 ? 1 - (nu.snapT - cycle) / 0.3 : 0;
          r.head.rotation.y += Math.sin(now * 0.33 + u.id) * nu.headAmt * pers.glance * (1 - snap);
          r.head.rotation.z += Math.sin(now * 0.21 + u.id * 0.7) * 0.05 * pers.glance;
          if (nu.hitch) r.head.rotation.z += 0.08;
        }
        if ((u.lookT || 0) > 0) {
          const g = Math.sin(Math.min(1, u.lookT / 0.18) * Math.PI) * nu.glance;
          r.head.rotation.y += (u.lookSide || 1) * 0.55 * g * pers.glance;
          r.head.rotation.x += 0.2 * g;
          if (nu.glance2 && u.lookT < 0.28) r.head.rotation.y += (u.lookSide || 1) * 0.18;
        }
      }
    }
    u.lastYaw = u.yaw;

    const guardBob = 0;
    const armGait = 1 - strafeW * 0.7;
    let crawlPull = 0;
    if (this.form(u) === "crawl") {
      if (u === this.player) {
        crawlPull = THREE.MathUtils.clamp(this.heldIx + this.lookTurn, -1, 1);
      } else if (spd > 0.12) {
        crawlPull = THREE.MathUtils.clamp((u.vx * _right.x + u.vz * _right.z) / spd, -1, 1);
      }
    }
    this.poseArm(u, "left", u.left, guardBob, still, phase, still ? 0 : sL * armGait, crawlPull, authoredLoco?.leftArm);
    this.poseArm(u, "right", u.right, guardBob, still, phase, still ? 0 : sR * armGait, crawlPull, authoredLoco?.rightArm);
    if (!(crawl && u === this.player && this.screen === "playing")) this.poseBetaGuard(u);
    this.posePunch(u);
    this.applyIdleLook(u, still && !walkingPose);
    this.poseKick(u, "left");
    this.poseKick(u, "right");
    this.poseKnock(u);
    this.plantDowned(u);
    this.poseFlinch(u);
    const landOof = Math.min(1, (u.landT || 0) / 0.18) * nu.land;
    if (landOof > 0.04 && this.form(u) !== "roll" && this.form(u) !== "flop") {
      if (u.limbs.leftArm.attached) addHangingPose(r.leftArm, "left", { outward: 0.28 * landOof });
      if (u.limbs.rightArm.attached) addHangingPose(r.rightArm, "right", { outward: 0.28 * landOof });
    }
    if (u !== this.player || this.screen !== "playing") this.aimCannons(u);
    this.paintJet(r.leftShin, u.skate, Math.max(0, -sL), now);
    this.paintJet(r.rightShin, u.skate, Math.max(0, -sR), now);
    for (const id of LIMB_ORDER) {
      if (!u.limbs[id].attached) continue;
      const laserArm =
        (id === "leftArm" && u.left.kind === "beam") || (id === "rightArm" && u.right.kind === "beam");
      const door = this.limbVerb(u, id) === "shield";
      if (!laserArm && !(u.skating && (id === "leftLeg" || id === "rightLeg"))) {
        u.limbs[id].heat = Math.max(0, u.limbs[id].heat - dt * (door ? SHIELD.heatCool : 0.7));
      }
      let h = u.limbs[id].heat;
      if (id === "leftArm") h = Math.max(h, u.left.heat);
      if (id === "rightArm") h = Math.max(h, u.right.heat);
      const spinning =
        (id === "leftArm" && u.left.hammer && (u.left.kind === "wind" || u.left.kind === "heavy")) ||
        (id === "rightArm" && u.right.hammer && (u.right.kind === "wind" || u.right.kind === "heavy"));
      const windup = id === "leftArm" ? u.left.windup : id === "rightArm" ? u.right.windup : 0;
      const dumping =
        (id === "leftArm" && u.left.kind === "heavy") || (id === "rightArm" && u.right.kind === "heavy");
      const headedDeltaHammer =
        u.kind === "delta" &&
        u.limbs.head.attached &&
        ((id === "leftArm" && u.left.hammer) || (id === "rightArm" && u.right.hammer));
      const glow = headedDeltaHammer ? false : hammerDivine(spinning, windup, dumping);
      if ((id === "leftArm" || id === "rightArm") && !headedDeltaHammer) h = hammerShowHeat(h, spinning, windup, dumping);
      const ejecting = u === this.ejectUnit && this.ejectHold > 0 && id !== "head";
      if (ejecting) h = Math.max(h, Math.pow(Math.min(1, this.ejectHold / EJECT.holdSec), .65));
      this.paintHeat(r.groups[id], h, glow || ejecting, ejecting ? 3 : 1);
      if (door) this.paintShieldDoor(u, id, shieldShownHeat(u.limbs[id].heat, u.limbs[id].hp, u.limbs[id].max));
    }
    if (u.left.kind === "wind" || u.right.kind === "wind") {
      const w = Math.max(u.left.windup, u.right.windup);
      sy *= 0.94 / (1 + Math.min(w, 2) * 0.04);
      sx *= 1 + Math.min(w, 2) * 0.04;
      if (w > 0.8) this.trauma = Math.max(this.trauma, Math.min(0.22, w * 0.08));
    }

    // Final action ownership: dodge is the last full-body action pose.
    this.poseDodge(u);

    if (u.stun > 0) {
      const w = Math.min(1, u.stun * 4);
      if (u.limbs.head.attached && r.head?.parent) {
        r.head.rotation.z += Math.sin(now * 16) * 0.12 * w;
        r.head.rotation.x += Math.sin(now * 13) * 0.05 * w;
      }
      r.torso.rotation.z += Math.sin(now * 11) * 0.05 * w;
    }
    if (u.ringer > 0 && this.windArmor(u)) {
      const s = Math.min(1, u.ringer * 2.2);
      r.pelvis.rotation.x += Math.sin(now * 36 + u.id) * 0.06 * s;
      r.pelvis.rotation.z += Math.sin(now * 29 + u.id) * 0.08 * s;
      r.torso.rotation.x += Math.sin(now * 41 + u.id) * 0.05 * s;
      r.torso.rotation.y += Math.sin(now * 23 + u.id) * 0.07 * s;
      r.root.position.x += Math.sin(now * 48 + u.id) * 0.035 * s;
      r.root.position.z += Math.cos(now * 39 + u.id) * 0.035 * s;
    }

    if (u.flash > 0.45) {
      const hit = (u.flash - 0.45) / 0.55;
      sy *= 1 - hit * (juggleFull ? 0.16 : juggleOn ? 0.12 : 0.08);
      sx *= 1 + hit * (juggleFull ? 0.12 : juggleOn ? 0.09 : 0.06);
      sz *= 1 + hit * (juggleFull ? 0.08 : juggleOn ? 0.04 : 0);
    }

    r.pelvis.scale.set(sx, sy, sz);
    const bob = still ? 0 : 0;
    const form = this.form(u);
    const knockPose = u.downT > 0 || u.getupT > 0;
    const pelvisWant =
      form === "roll"
        ? 0
        : form === "flop"
          ? u.limbs.head.attached
            ? -0.21
            : 0
          : form === "crawl"
            ? 0.26
            : knockPose
              ? r.pelvis.position.y
              : u.slamT > 0
                  ? 0.5
                  : legs === 1
                    ? 0.86
                    : u.dodgeT > 0
                      ? 0.68
                      : 0.9 + (still ? 0 : stepBob.y * 0.8) - (still ? 0 : plantSq * (0.028 * (1 - run * 0.65)));
    const wall = (u.brace && !blockMarch) || (u.kind === "beta" && u.shoveT > 0);
    if (!wall && !knockPose) {
      r.pelvis.position.y = approach(r.pelvis.position.y, pelvisWant + bob, dt);
      r.pelvis.position.x = form === "flop" || form === "roll" ? 0 : hipSway * 0.07 - missingLean * 0.04 + side * strafeW * 0.03;
      r.pelvis.position.z = form === "crawl" ? 0.12 : form === "flop" || form === "roll" ? 0 : still ? 0 : sL * 0.03 * (1 - strafeW);
      if (!still && legs === 2 && form === "stand") {
        r.torso.rotation.x += run * 0.11;
        r.pelvis.rotation.x += run * 0.045;
      }
    }

    const liftWant = form === "roll" ? 0 : form === "flop" ? 0 : form === "crawl" ? 0.08 : legs === 1 ? 0.32 : MOVE.footLift;
    const hop =
      u.y > 0.08
        ? 0
        : u.dodgeT > 0
          ? Math.sin((1 - u.dodgeT / MOVE.rollDur) * Math.PI) * 0.28
          : legs === 1
            ? 0
            : still
              ? 0
              : Math.max(-0.02, stepBob.y);
    r.root.position.y = u.y + hop + liftWant;
    this.applyIdleBreathe(u, still);
    if (u.alive && (flop || roll) && u.dodgeT <= 0 && u.slamT <= 0 && u.flipDur <= 0) {
      this.applyCubeRoll(u);
    } else if (!flop && !roll) {
      u.hinge = 0;
      u.tumble = 0;
      u.rollAng = 0;
      u.rollQ = quatId();
    }

    if (u.y > 0.08 && u.alive && legs === 2) {
      applyAirTuck(r, Math.min(1, u.y * 0.7), KIND_STATS[u.kind].hunch);
    }
    this.applyDumpLook(u);

    const vb = r.visor?.userData.base as THREE.Vector3 | undefined;
    if (u.limbs.head.attached && r.visor?.parent && vb) {
      const cycle = (now * pers.fidget + u.id * 1.3) % 4.2;
      const blink = nu.doubleBlink || cycle > 4.08 ? 0.18 : 1;
      r.visor.scale.set(vb.x, vb.y * blink, vb.z);
    }
    const cb = r.core.userData.base as THREE.Vector3 | undefined;
    if (u.limbs.torso.attached && cb && r.core.parent) {
      const pulse = 1 + Math.sin(now * 2.4 * pers.fidget + u.id) * 0.1;
      if (Number.isFinite(pulse)) r.core.scale.set(cb.x * pulse, cb.y * pulse, cb.z * pulse);
    }
    if (r.hips) r.hips.rotation.y = 0;
    u.waistY = 0;
    if (walkingPose) {
      if (u.limbs.leftLeg.attached) applyWalkLegPose(r.leftLeg, r.leftShin, walkingPose.left, 1, r.root);
      if (u.limbs.rightLeg.attached) applyWalkLegPose(r.rightLeg, r.rightShin, walkingPose.right, 1, r.root);
    }
    // Resolve jabber punches after locomotion, pelvis settling and idle writers.
    this.poseSlap(u);
    const bank = this.crawlHammer(u);
    if (bank) {
      const hammer = u[bank];
      const other = bank === "left" ? "right" : "left";
      const lower = other === "left" ? u.limbs.leftArm : u.limbs.rightArm;
      const lonePelvisHeight = lower.attached ? undefined
        : torsoSideSpan(u.kind) * 0.5 - (r.root.position.y - u.y);
      poseCrawlHammer(r, bank, hammer.kind, hammer.t, this.attackDur("heavy", u),
        lower.attached && u[other].kind === "idle" && !u[other].planted, lonePelvisHeight);
    }
    // Player firing pose uses the final torso/hip transforms, including scale.
    if (u === this.player && this.screen === "playing") this.aimCannons(u);
    // Resolve against final parent transforms, after all torso/hip pose writers.
    if (u.shoveT > 0) {
      for (const side of ["left", "right"] as const) {
        const id = side === "left" ? "leftArm" : "rightArm";
        const mesh = side === "left" ? r.leftArm : r.rightArm;
        const fore = side === "left" ? r.leftFore : r.rightFore;
        if (u.limbs[id].attached && u[side].kind === "idle" && this.limbVerb(u, id) === "shield" && mesh?.parent && fore) {
          this.poseShieldSweep(u, mesh, fore, side);
        }
      }
    }
    this.posePlayerOneLegRest(u, legs, spd, locked, now);
    this.standUnitShields(u);
    if (u === this.player && this.screen === "playing") {
      const groundedGuard = crawl && !bank && u.y <= .075 && !u.flatKnock && u.knockT <= 0 &&
        u.downT <= 0 && u.getupT <= 0 && !u.flipGetup && u.dodgeT <= 0 && u.slamT <= 0;
      if (groundedGuard && this.shieldPlanted(u) && !(u.left.kind === "beam" || u.right.kind === "beam") &&
          (!u.limbs.leftArm.attached || u.left.kind !== "idle" || u.left.planted) &&
          (!u.limbs.rightArm.attached || u.right.kind !== "idle" || u.right.planted)) {
        r.pelvis.rotation.x = 1.06;
        r.torso.rotation.x = .37;
        r.pelvis.position.y = .235;
      }
      for (const side of ["left", "right"] as const) {
        const id = side === "left" ? "leftArm" : "rightArm";
        if (groundedGuard && u.limbs[id].attached && this.limbVerb(u, id) === "shield") {
          poseCrawlShield(r, side, u[side].planted, dt);
        } else resetCrawlShield(r, side);
      }
    }
    if (crawl) this.liftProneJabber(u);
    this.plantSoles(u);
    this.paintSkate(u, dt, idle, spd);
    this.claimUnitSockets(u);
  }

  private posePlayerOneLegRest(u: Unit, legs: number, spd: number, locked: boolean, now: number) {
    if (u === this.player && this.screen === "playing" && legs === 1 && u.limbs.torso.attached &&
        spd < .23 && u.y < .05 && u.stun <= 0 && !locked && !this.anyArm(u) && !u.brace && !u.left.planted && !u.right.planted &&
        !u.flatKnock && !u.flipGetup && u.getupT <= 0 && u.downT <= 0 && u.knockT <= 0 &&
        u.dodgeT <= 0 && u.slamT <= 0 && u.shoveT <= 0 && u.lungeT <= 0 && !(u.flipDur > 0)) {
      const handGuard = (id: "leftArm" | "rightArm") => {
        if (!u.limbs[id].attached) return false;
        const verb = this.limbVerb(u, id);
        return verb !== "shield" && verb !== "sword";
      };
      poseOneLegRest(u.rig, u.limbs.leftLeg.attached ? "left" : "right", now,
        handGuard("leftArm"), handGuard("rightArm"));
    }
  }

  private soleWorldY(shin: THREE.Object3D | undefined) {
    if (!shin) return Number.POSITIVE_INFINITY;
    shin.updateWorldMatrix(true, false);
    _wp.set(0, -0.5, 0.02);
    shin.localToWorld(_wp);
    return _wp.y;
  }

  private plantDowned(u: Unit) {
    if (u.rag || u.slapTumble) return;
    if (u.downT <= 0 && u.getupT <= 0 && !u.flatKnock && !u.flipGetup) return;
    const r = u.rig;
    const scale = r.root.scale.x;
    let lo = Infinity;
    const support = (bone: THREE.Object3D | undefined, down: number, radius: number) => {
      if (!bone) return;
      bone.updateWorldMatrix(true, false);
      _wp.set(0, -down, 0).applyMatrix4(bone.matrixWorld);
      lo = Math.min(lo, _wp.y - radius * scale);
    };
    if (u.limbs.torso.attached) support(r.torso, 0, 0.3);
    support(r.pelvis, 0, 0.2);
    if (u.limbs.head.attached) support(r.head, 0, 0.2);
    if (u.limbs.leftArm.attached) support(r.leftFore, 0.4, 0.16);
    if (u.limbs.rightArm.attached) support(r.rightFore, 0.4, 0.16);
    if (u.limbs.leftLeg.attached) support(r.leftShin, 0.48, 0.06);
    if (u.limbs.rightLeg.attached) support(r.rightShin, 0.48, 0.06);
    if (!Number.isFinite(lo)) return;
    r.root.position.y += Math.max(0, 0.04 - lo);
  }

  private plantSoles(u: Unit) {
    if (!u.alive || u.rag || u.slamT > 0 || u.dodgeT > 0) return;
    if (u.downT > 0 || u.getupT > 0 || u.flipGetup || u.flatKnock) return;
    const form = this.form(u);
    if (form === "roll" || form === "flop" || form === "crawl") return;
    if (u.y > 0.12) return;
    let lo = Number.POSITIVE_INFINITY;
    if (u.limbs.leftLeg.attached) lo = Math.min(lo, this.soleWorldY(u.rig.leftShin));
    if (u.limbs.rightLeg.attached) lo = Math.min(lo, this.soleWorldY(u.rig.rightShin));
    if (!Number.isFinite(lo)) return;
    u.rig.root.position.y += 0.025 - lo;
  }

  private uppercutAmount(u: Unit) {
    const arm = u.left.kind === "heavy" && u.left.hammer ? u.left : u.right.kind === "heavy" && u.right.hammer ? u.right : null;
    if (!arm) return 0;
    const t = Math.min(1, arm.t / Math.max(0.05, this.attackDur("heavy", u)));
    return uppercutSpin(t) / UPPERCUT_YAW;
  }

  private dumpChestYaw(_u: Unit) {
    return 0;
  }

  private uppercutYaw(u: Unit) {
    const left = u.left.kind === "heavy" && u.left.hammer;
    const right = u.right.kind === "heavy" && u.right.hammer;
    const arm = left ? u.left : right ? u.right : null;
    if (!arm) return 0;
    const t = Math.min(1, arm.t / Math.max(0.05, this.attackDur("heavy", u)));
    return uppercutYawSigned(t, left);
  }

  private syncRoot(u: Unit) {
    u.rig.root.position.x = u.x;
    u.rig.root.position.z = u.z;
    const form = this.form(u);
    const cube = form === "flop" || form === "roll";
    const lean = !cube && form !== "crawl";
    const rootZ =
      lean && (u.y > 0.12 || u.flipGetup || u.slamT > 0 || u.dodgeT > 0)
        ? Number.isFinite(u.flopZ)
          ? u.flopZ
          : 0
        : 0;
    u.rig.root.rotation.set(
      lean && Number.isFinite(u.flopX) ? u.flopX : 0,
      u.yaw + this.uppercutYaw(u),
      rootZ,
    );
    if (u.alive && cube && u.dodgeT <= 0 && u.slamT <= 0 && u.flipDur <= 0) {
      this.applyCubeRoll(u);
    }
    if (u.flipGetup && (u.flipDur ?? 0) > 0) {
      if (u.slapTumble) _aimAt.set(u.flipRx, 0, u.flipRz);
      else _aimAt.set(u.flipRx || 1, 0, u.flipRz || 0);
      if (_aimAt.lengthSq() < 0.0001) _aimAt.set(1, 0, 0);
      _aimAt.normalize();
      _rollQ.setFromAxisAngle(_aimAt, Number.isFinite(u.flipAng) ? u.flipAng : 0);
      u.rig.root.quaternion.premultiply(_rollQ);
      if (u.slapTumble) placeSlapTumble(u);
    } else if (u.dodgeT > 0 && u.alive) {
      const t = 1 - u.dodgeT / MOVE.rollDur;
      _aimAt.set(u.rollDz, 0, -u.rollDx);
      if (_aimAt.lengthSq() < 0.0001) _aimAt.set(1, 0, 0);
      _aimAt.normalize();
      _rollQ.setFromAxisAngle(_aimAt, t * Math.PI * 2);
      u.rig.root.quaternion.premultiply(_rollQ);
    }
  }

  private spawnPickup(d: Debris) {
    if (!d.loot) {
      disposeRenderTree(d.obj);
      return;
    }
    this.pinDebris(d);
    d.obj.updateWorldMatrix(true, true);
    d.obj.getWorldPosition(_wp);
    const stampX = d.dropX ?? 0;
    const stampZ = d.dropZ ?? 0;
    const fromStamp = Math.hypot(stampX, stampZ) > 0.45;
    const dropX = fromStamp ? stampX : Number.isFinite(_wp.x) ? _wp.x : d.obj.position.x;
    const dropZ = fromStamp ? stampZ : Number.isFinite(_wp.z) ? _wp.z : d.obj.position.z;
    this.makePickup(d.obj as THREE.Group, d.loot, d.heat, dropX, dropZ);
  }

  private makePickup(limb: THREE.Group, spec: LootSpec, heat = 0, dropX?: number, dropZ?: number) {
    if(spec.graftCondition && (!(spec.graftCondition.hp>0)||!(spec.graftCondition.max>0))){
      disposeRenderTree(limb);
      return;
    }
    limb.updateWorldMatrix(true, true);
    limb.getWorldPosition(_wp);
    limb.getWorldQuaternion(_wq);
    const x = Number.isFinite(dropX) ? dropX! : _wp.x;
    const z = Number.isFinite(dropZ) ? dropZ! : _wp.z;
    const root = new THREE.Group();
    _bouncePos.x = Number.isFinite(x) ? x : 0;
    _bouncePos.z = Number.isFinite(z) ? z : 0;
    if (Math.hypot(_bouncePos.x, _bouncePos.z) < 0.45 && Math.hypot(_wp.x, _wp.z) > 0.6) {
      _bouncePos.x = _wp.x;
      _bouncePos.z = _wp.z;
    }
    _bounceVel.vx = 0;
    _bounceVel.vz = 0;
    this.bounceXZ(_bouncePos, _bounceVel, 1.05, 0.2);
    this.separatePickup(_bouncePos);
    this.scene.add(root);
    root.position.set(_bouncePos.x, 0, _bouncePos.z);
    limb.removeFromParent();
    root.add(limb);
    // Keep the incoming horizontal heading rather than lining up every part.
    _wp.set(0, spec.slot === "head" ? 0 : 1, spec.slot === "head" ? 1 : 0).applyQuaternion(_wq);
    if (_wp.x * _wp.x + _wp.z * _wp.z < .01) _wp.set(0, 0, 1).applyQuaternion(_wq);
    root.rotation.y = Math.atan2(_wp.x, _wp.z);
    limb.position.set(0, 0, 0);
    limb.scale.set(1, 1, 1);
    settleHeavyLoot(root, limb, spec.slot);
    const max = spec.slot === "torso" ? 48 : 42;
    this.pickups.push({
      root,
      limb,
      enemyFood: spec.enemyFood,
      graftCondition: spec.graftCondition,
      slot: spec.slot,
      side: spec.side,
      source: spec.source,
      arm: spec.arm,
      heat,
      hp: max,
      max,
      vx: 0,
      vz: 0,
    });
    while (this.pickups.length > FLOOR_PART_CAP) {
      const old = this.pickups.find(f=>f.carrier===undefined);
      if(!old)break;
      this.popLoose(old.root.position);
      this.disposePickup(old);
    }
  }

  private popLoose(pos: THREE.Vector3) {
    _limb.copy(pos);
    _limb.y = Math.max(0.2, pos.y);
    this.burst(_limb, _up, 0xffd0a0, 9);
    this.snd(pos.x, Math.max(0.2, pos.y), pos.z).hit();
  }

  private disposePickup(loot: Pickup) {
    this.rigidLoot?.remove(loot);
    this.bossFeeding?.cancel(loot);
    disposeRenderTree(loot.root);
    const idx = this.pickups.indexOf(loot);
    if (idx >= 0) this.pickups.splice(idx, 1);
  }

  private clearPickups() {
    while (this.pickups.length) this.disposePickup(this.pickups[0]);
  }

  private nearSwap: Pickup | null = null;
  private swapCool = 0;
  private swapHeldSide: "left" | "right" | null = null;

  private pickupReach(p: Unit) {
    let r = 0.78;
    const add = (obj?: THREE.Object3D | null) => {
      if (!obj?.parent) return;
      obj.getWorldPosition(_look);
      r = Math.max(r, Math.hypot(_look.x - p.x, _look.z - p.z) + 0.34);
    };
    if (p.limbs.leftArm.attached) add(p.rig.leftFore);
    if (p.limbs.rightArm.attached) add(p.rig.rightFore);
    return r;
  }

  private tickPickups(dt: number) {
    const drag = floorDrag(dt);
    const p = this.player;
    this.nearSwap = null;
    if (!input.useDown || input.useSide !== this.swapHeldSide) this.swapHeldSide = null;
    this.swapCool = Math.max(0, this.swapCool - dt);
    let nearest: Pickup | null = null;
    let nearestD = Infinity;
    let recovery: Pickup | null = null;
    let recoveryD = Infinity;
    const leftAttached = p?.limbs.leftLeg.attached;
    const rightAttached = p?.limbs.rightLeg.attached;
    const emptyLeg = p?.limbs.torso.attached && leftAttached !== rightAttached
      ? (leftAttached ? "right" : "left") : null;
    const reach = p?.alive ? this.pickupReach(p) : 0;
    const lootR = 0.5;
    for (const loot of [...this.pickups]) {
      if (!loot.root.parent || !loot.limb.parent || loot.carrier!==undefined) continue;
      const airborne = this.bossFeeding?.isAirborne(loot);
      if (!this.rigidLoot?.has(loot)) {
        if (!airborne && (loot.root.position.y || loot.root.rotation.x || loot.root.rotation.z) &&
            loot.root.position.x ** 2 + loot.root.position.z ** 2 <= this.arena.radius ** 2) {
          settleHeavyLoot(loot.root, loot.limb, loot.slot);
        }
        const slide = Math.hypot(loot.vx, loot.vz);
        if (slide > 0.05 && !airborne) {
          loot.vx *= drag;
          loot.vz *= drag;
          loot.root.position.x += loot.vx * dt;
          loot.root.position.z += loot.vz * dt;
          _bouncePos.x = loot.root.position.x;
          _bouncePos.z = loot.root.position.z;
          _bounceVel.vx = loot.vx;
          _bounceVel.vz = loot.vz;
          this.bounceXZ(_bouncePos, _bounceVel, 1.05, 0.15);
          loot.root.position.x = _bouncePos.x;
          loot.root.position.z = _bouncePos.z;
          loot.vx = _bounceVel.vx;
          loot.vz = _bounceVel.vz;
        } else {
          loot.vx = 0;
          loot.vz = 0;
        }
        if (!airborne && Math.abs(loot.turn ?? 0) > .05) {
          loot.turn = (loot.turn ?? 0) * drag;
          loot.root.rotation.y += loot.turn * dt;
        } else if (loot.turn) loot.turn = 0;
      }
      loot.heat = Math.max(0, loot.heat - dt * 0.85);
      const consume=loot.consumeGlow??0;
      this.paintHeat(loot.limb, consume>0?consume:Math.max(loot.heat, 1 - loot.hp / loot.max),consume>0,consume>0?4:1);
      if (!p?.alive) continue;
      if (loot.slot === "head") continue;
      const d = Math.hypot(loot.root.position.x - p.x, loot.root.position.z - p.z);
      if (d < reach + lootR) {
        if (d < nearestD) {
          nearestD = d;
          nearest = loot;
        }
        if (emptyLeg && loot.slot === "leg" && loot.limb.parent === loot.root &&
            d < recoveryD && canGraft(loot.source)) {
          recoveryD = d;
          recovery = loot;
        }
      }
    }
    const target = recovery ?? nearest;
    if (!target || !p?.alive) return;
    this.nearSwap = target;
    if (input.useDown && input.useSide && input.useSide !== this.swapHeldSide && this.swapCool <= 0 && !(this.bossMode && (this.bossEncounter.carried || this.bossChunks?.carrying || this.bossPickupOffer()?.near))) {
      const slot = target.slot === "leg" ? VIEW_LEG_SOCKET[input.useSide] : VIEW_ARM_SOCKET[input.useSide];
      const preferred = recovery && emptyLeg ? emptyLeg : slot === "leftArm" || slot === "leftLeg" ? "left" : "right";
      // Recovery must never detach the only leg, even if the target socket changes.
      this.graftPickup(target, !recovery, p, preferred);
      if (!this.pickups.includes(target)) { this.swapCool = 1; this.swapHeldSide = input.useSide; }
    }
  }

  /** One crack at the socket. The piece itself does not carry the sound. */
  private noteSnap(at: { x: number; y?: number; z: number }) {
    this.sndU(at).limbBreak();
  }

  private snd(x: number, y: number, z: number) {
    return gameAudio.at(x, y, z);
  }

  private sndU(u: { x: number; y?: number; z: number }) {
    return gameAudio.at(u.x, (u.y ?? 0) + 1.05, u.z);
  }

  private separatePickup(pos: { x: number; z: number }) {
    const gap = 0.9;
    for (let pass = 0; pass < 8; pass++) {
      let moved = false;
      for (const other of this.pickups) {
        if (other.carrier !== undefined || !other.root?.parent) continue;
        let dx = pos.x - other.root.position.x;
        let dz = pos.z - other.root.position.z;
        let dist = Math.hypot(dx, dz);
        if (dist >= gap) continue;
        if (dist < 0.001) {
          const ang = (this.pickups.length + pass) * 1.7;
          dx = Math.sin(ang);
          dz = Math.cos(ang);
          dist = 1;
        }
        const push = gap - dist + 0.04;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
        moved = true;
      }
      const vel = { vx: 0, vz: 0 };
      this.bounceXZ(pos, vel, 0.7, 1);
      if (!moved) break;
    }
  }

  private bounceXZ(
    pos: { x: number; z: number },
    vel: { vx: number; vz: number },
    rad: number,
    rest: number,
  ) {
    const wall = this.arena.radius - rad;
    const d = Math.hypot(pos.x, pos.z);
    if (d > wall) {
      const nx = pos.x / (d || 1);
      const nz = pos.z / (d || 1);
      pos.x = nx * wall;
      pos.z = nz * wall;
      const vn = vel.vx * nx + vel.vz * nz;
      if (vn > 0) {
        vel.vx -= 2 * vn * nx;
        vel.vz -= 2 * vn * nz;
      }
      vel.vx *= rest;
      vel.vz *= rest;
    }
    for (const o of this.arena.obstacles) {
      const dx = pos.x - o.x;
      const dz = pos.z - o.z;
      const min = o.r + rad;
      const od = Math.hypot(dx, dz) || 0.0001;
      if (od < min) {
        const nx = dx / od;
        const nz = dz / od;
        pos.x = o.x + nx * min;
        pos.z = o.z + nz * min;
        const vn = vel.vx * nx + vel.vz * nz;
        if (vn < 0) {
          vel.vx -= 2 * vn * nx;
          vel.vz -= 2 * vn * nz;
        }
        vel.vx *= rest;
        vel.vz *= rest;
      }
    }
  }

  private hurtLoose(x: number, z: number, range: number, dmg: number, nx: number, nz: number, slapFrom?: Unit, hitCue?: () => void) {
    let hits = 0;
    const n = Math.hypot(nx, nz) || 1;
    const kx = (nx / n) * 6;
    const kz = (nz / n) * 6;
    for (const loot of [...this.pickups]) {
      if (!loot.root.parent || loot.carrier!==undefined) continue;
      const d = Math.hypot(loot.root.position.x - x, loot.root.position.z - z);
      if (d > range + 0.45) continue;
      if (slapFrom && !inSlapArc(loot.root.position.x - x, loot.root.position.z - z,
        loot.root.position.y - slapFrom.y, slapFrom.yaw, 0.45)) continue;
      hits++;
      loot.hp -= dmg;
      hitCue?.();
      loot.vx += kx;
      loot.vz += kz;
      loot.heat = Math.min(1, loot.heat + 0.35);
      this.paintHeat(loot.limb, Math.max(loot.heat, 1 - loot.hp / loot.max));
      if (loot.hp <= 0) {
        _limb.set(loot.root.position.x, 0.35, loot.root.position.z);
        this.addFloater("SCRAP", _limb, "sever");
        this.popLoose(loot.root.position);
        this.disposePickup(loot);
      }
    }
    return hits;
  }

  private graftPickup(loot: Pickup, swap: boolean, u: Unit = this.player, prefer?: "left" | "right") {
    if(loot.carrier!==undefined)return;
    noteVerb("graft");
    const p = u;
    if (!p?.alive) return;
    if (!canGraft(loot.source)) return;
    if (!this.pickups.includes(loot) || !loot.root.parent || !loot.limb || loot.limb.parent !== loot.root) return;
    const condition=loot.graftCondition;
    if(loot.hp<=0||(condition&&(!(condition.hp>0)||!(condition.max>0))))return;
    // Loose-object durability is independent of mounted HP. If worn gear was
    // hit while loose, apply that additional wear only when reclaiming it.
    const mountedHP=(max:number)=>condition ?
      Math.min(max,condition.max===max?condition.hp:condition.hp/condition.max*max)*
        Math.max(0,Math.min(1,loot.hp/loot.max)) : max;
    const dropCondition=(id:LimbId,obj:THREE.Group)=>p===this.player||obj.userData.playerDropWear?
      {hp:p.limbs[id].hp,max:p.limbs[id].max}:undefined;
    if ((loot.slot === "arm" || loot.slot === "leg") && !p.limbs.torso.attached) {
      if (p === this.player) {
        this.banner = "NEED CHEST";
        this.bannerT = 1.2;
      }
      return;
    }
    p.poseReady = false;
    if (loot.slot === "torso") {
      const extras: { obj: THREE.Group; spec: LootSpec }[] = [];
      if (p.limbs.torso.attached) {
        if (!swap) return;
        for (const id of ["leftArm", "rightArm"] as const) {
          if (!p.limbs[id].attached) continue;
          const side = viewSideOf(id) ?? "left";
          const src = p.limbs[id].source ?? "zeta";
          const verb = armVerb(src, p.limbs[id].arm);
          const arm = detachLimb(p.rig, id, this.scene);
          const graftCondition=arm?dropCondition(id,arm):undefined;
          p.limbs[id].attached = false;
          p.limbs[id].hp = 0;
          if (id === "leftArm") p.left = idleArm(false);
          else p.right = idleArm(false);
          if (arm) extras.push({ obj: arm, spec: { slot: "arm", side, source: src, arm: verb, graftCondition } });
          this.noteSnap(p);
        }
      }
      let dropped: THREE.Group | null = null;
      let droppedSpec: LootSpec | null = null;
      if (p.limbs.torso.attached) {
        dropped = detachLimb(p.rig, "torso", this.scene);
        if (!dropped) return;
        droppedSpec = { slot: "torso", side: "left", source: p.limbs.torso.source ?? "zeta",
          graftCondition: dropCondition("torso",dropped) };
        p.limbs.torso.attached = false;
        p.hasLaser = false;
        this.resetLaser();
        this.noteSnap(p);
      }
      attachTorso(p.rig, loot.limb, KIND_STATS[loot.source].hunch);
      const max = KIND_STATS.zeta.hp.torso;
      loot.limb.userData.playerDropWear=!!condition;
      p.limbs.torso = { hp: mountedHP(max), max, attached: true, heat: 0, source: loot.source };
      loot.limb.userData.source = loot.source;
      p.hasLaser = this.unitHasLaser(p);
      this.restoreHead(p);
      this.finishGraft(loot, `${pieceNameLoot("torso", "left", loot.source)} GRAFTED`, p);
      if (dropped && droppedSpec) this.tossDropped(dropped, droppedSpec, p);
      for (const extra of extras) this.tossDropped(extra.obj, extra.spec, p);
      return;
    }
    if (loot.slot === "head") return;
    if (loot.slot === "leg") {
      const side = prefer ?? this.pickSideSocket("leg", loot, swap, p);
      if (!side) return;
      const id: LimbId = side === "left" ? "leftLeg" : "rightLeg";
      let dropped: THREE.Group | null = null;
      let droppedSpec: LootSpec | null = null;
      if (p.limbs[id].attached) {
        if (!swap) return;
        dropped = detachLimb(p.rig, id, this.scene);
        if (!dropped) return;
        const src = (dropped.userData.source as RobotKind | undefined) ?? "zeta";
        droppedSpec = { slot: "leg", side: viewSideOf(id) ?? "left", source: p.limbs[id].source ?? src,
          graftCondition: dropCondition(id,dropped) };
        p.limbs[id].attached = false;
        this.noteSnap(p);
      }
      const socket = p.rig.sockets[id];
      if (!socket) return;
      fitLimbSide(loot.limb, side === "left" ? -1 : 1);
    attachLimb(socket, loot.limb);
      const shin = findRole<THREE.Group>(loot.limb, "shin");
      if (side === "left") {
        p.rig.leftLeg = loot.limb;
        if (shin) p.rig.leftShin = shin;
      } else {
        p.rig.rightLeg = loot.limb;
        if (shin) p.rig.rightShin = shin;
      }
      p.rig.groups[id] = loot.limb;
      const stump = p.rig.stumps[id];
      if (stump) stump.visible = false;
      const max = KIND_STATS.zeta.hp[id];
      loot.limb.userData.playerDropWear=!!condition;
      p.limbs[id] = { hp: mountedHP(max), max, attached: true, heat: 0, source: loot.source };
      this.finishGraft(loot, `${pieceNameLoot("leg", viewSideOf(id) ?? "left", loot.source)} GRAFTED`, p);
      if (dropped && droppedSpec) this.tossDropped(dropped, droppedSpec, p);
      return;
    }
    const side = prefer ?? this.pickSideSocket("arm", loot, swap, p);
    if (!side) return;
    const id: LimbId = side === "left" ? "leftArm" : "rightArm";
    let dropped: THREE.Group | null = null;
    let droppedSpec: LootSpec | null = null;
    if (p.limbs[id].attached) {
      if (!swap) return;
      dropped = detachLimb(p.rig, id, this.scene);
      if (!dropped) return;
      const src = (dropped.userData.source as RobotKind | undefined) ?? "zeta";
      droppedSpec = {
        slot: "arm",
        side: viewSideOf(id) ?? "left",
        source: p.limbs[id].source ?? src,
        arm: armVerb(p.limbs[id].source ?? src, p.limbs[id].arm),
        graftCondition: dropCondition(id,dropped),
      };
      p.limbs[id].attached = false;
      this.noteSnap(p);
      if (id === "leftArm") {
        p.left.kind = "idle";
        p.left.windPending = false;
      } else {
        p.right.kind = "idle";
        p.right.windPending = false;
      }
    }
    const socket = p.rig.sockets[id];
    if (!socket) return;
    fitLimbSide(loot.limb, side === "left" ? -1 : 1);
      attachLimb(socket, loot.limb);
    const fore = findRole<THREE.Group>(loot.limb, "fore");
    const verb = armVerb(loot.source, loot.arm);
    if (side === "left") {
      p.rig.leftArm = loot.limb;
      if (fore) p.rig.leftFore = fore;
      p.left = idleArm(verb === "hammer", verb === "laser");
    } else {
      p.rig.rightArm = loot.limb;
      if (fore) p.rig.rightFore = fore;
      p.right = idleArm(verb === "hammer", verb === "laser");
    }
    p.rig.groups[id] = loot.limb;
    const stump = p.rig.stumps[id];
    if (stump) stump.visible = false;
    const max = this.carryMax(p, id, verb);
    loot.limb.userData.playerDropWear=!!condition;
    p.limbs[id] = { hp: mountedHP(max), max, attached: true, heat: 0, source: loot.source, arm: verb };
    dressArmVerb(fore, p.rig.palette, side === "left" ? -1 : 1, verb);
    loot.limb.userData.source = loot.source;
    p.hasLaser = this.unitHasLaser(p);
    this.finishGraft(loot, `${pieceNameLoot("arm", viewSideOf(id) ?? "left", loot.source, verb)} GRAFTED`, p);
    if (dropped && droppedSpec) this.tossDropped(dropped, droppedSpec, p);
  }

  private pinDebris(d: Debris) {
    const x = d.obj.position.x;
    const z = d.obj.position.z;
    if (Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x, z) > 0.45) {
      d.dropX = x;
      d.dropZ = z;
      return;
    }
    const stampX = d.dropX ?? 0;
    const stampZ = d.dropZ ?? 0;
    if (Math.hypot(stampX, stampZ) > 0.45) {
      d.obj.position.x = stampX;
      d.obj.position.z = stampZ;
    }
  }

  private tossDropped(obj: THREE.Group, spec: LootSpec, from: Unit = this.player) {
    setForward(from.yaw, _fwd);
    this.debris.push({
      obj,
      vx: -_fwd.x * 2.4 + (Math.random() - 0.5) * 1.8,
      vy: 3.4 + Math.random() * 1.2,
      vz: -_fwd.z * 2.4 + (Math.random() - 0.5) * 1.8,
      avx: (Math.random() - 0.5) * 8,
      avy: (Math.random() - 0.5) * 10,
      avz: (Math.random() - 0.5) * 8,
      life: 12,
      loot: { ...spec, enemyFood: from !== this.player },
      heat: 0,
      dropX: obj.position.x,
      dropZ: obj.position.z,
    });
  }

  private pickSideSocket(
    kind: "arm" | "leg",
    loot: Pickup,
    allowFilled = false,
    u: Unit = this.player,
  ): "left" | "right" | null {
    const leftId: LimbId = kind === "arm" ? "leftArm" : "leftLeg";
    const rightId: LimbId = kind === "arm" ? "rightArm" : "rightLeg";
    const l = !u.limbs[leftId].attached;
    const r = !u.limbs[rightId].attached;
    if (l && !r) return "left";
    if (r && !l) return "right";
    if (!l && !r) {
      if (!allowFilled || kind === "leg") return null;
      const id = VIEW_ARM_SOCKET[loot.side];
      return id === leftId ? "left" : "right";
    }
    const want = kind === "arm" ? VIEW_ARM_SOCKET[loot.side] : VIEW_LEG_SOCKET[loot.side];
    if (want === leftId && l) return "left";
    if (want === rightId && r) return "right";
    const ls = u.rig.sockets[leftId];
    const rs = u.rig.sockets[rightId];
    if (!ls || !rs) return "left";
    ls.getWorldPosition(_limb);
    const dl = Math.hypot(_limb.x - loot.root.position.x, _limb.z - loot.root.position.z);
    rs.getWorldPosition(_limb);
    const dr = Math.hypot(_limb.x - loot.root.position.x, _limb.z - loot.root.position.z);
    return dl <= dr ? "left" : "right";
  }

  private restoreHead(u: Unit) {
    if (!u.limbs.head.attached) return;
    u.limbs.head.hp = u.limbs.head.max;
  }

  private finishGraft(loot: Pickup, label: string, u: Unit = this.player) {
    this.rigidLoot?.remove(loot);
    this.sndU(u).graft();
    if (u === this.player && this.screen === "playing") input.feedback?.("graft");
    _limb.set(u.x, 1.4, u.z);
    this.addFloater(label, _limb, "sever");
    if (u === this.player) this.trauma = Math.min(1, this.trauma + 0.2);
    disposeRenderTree(loot.root);
    const idx = this.pickups.indexOf(loot);
    if (idx >= 0) this.pickups.splice(idx, 1);
    this.pushHud(true);
  }

  private tickFx(dt: number) {
    this.tickEjectBooms(dt);
    this.jointGas.tick(dt);
    this.trauma = Math.max(0, this.trauma - dt * 10);
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      this.pinDebris(d);
      d.vy -= 18 * dt;
      d.obj.position.x += d.vx * dt;
      d.obj.position.y += d.vy * dt;
      d.obj.position.z += d.vz * dt;
      d.obj.rotation.x += d.avx * dt;
      d.obj.rotation.y += d.avy * dt;
      d.obj.rotation.z += d.avz * dt;
      if (d.spent) {
        d.heat = 1;
        this.paintHeat(d.obj, 1);
        if (Math.random() < dt * 5) {
          _limb.copy(d.obj.position);
          this.puffSteam(_limb, 1);
        }
      } else {
        d.heat = Math.max(0, d.heat - dt * 0.85);
        this.paintHeat(d.obj, d.heat);
      }
      _bouncePos.x = d.obj.position.x;
      _bouncePos.z = d.obj.position.z;
      _bounceVel.vx = d.vx;
      _bounceVel.vz = d.vz;
      this.bounceXZ(_bouncePos, _bounceVel, d.loot ? 1.0 : 0.55, 0.55);
      d.obj.position.x = _bouncePos.x;
      d.obj.position.z = _bouncePos.z;
      d.vx = _bounceVel.vx;
      d.vz = _bounceVel.vz;
      // A long boot or shield can hit while its spinning pivot is well above the grate.
      const supportY = d.loot ? (d.floorSupport ??= new LootFloorSupport(d.obj)).floorY(d.obj) : d.obj.position.y;
      const floorY = d.loot ? LOOT_FLOOR_Y : .12;
      if (supportY < floorY) {
        d.obj.position.y += floorY - supportY;
        if (!d.loot || d.vy < 0) d.vy *= d.loot ? -0.18 : -0.28;
        d.vx *= d.loot ? 0.42 : 0.6;
        d.vz *= d.loot ? 0.42 : 0.6;
        d.avx *= 0.55;
        d.avy *= 0.55;
        d.avz *= 0.55;
        if (Math.abs(d.vy) < 1.2) d.vy = 0;
      }
      this.pinDebris(d);
      d.life -= dt;
      const settled =
        d.loot &&
        supportY <= floorY + .01 &&
        Math.abs(d.vy) < 1.4 &&
        Math.hypot(d.vx, d.vz) < 1.8;
      if (settled && d.loot) {
        this.spawnPickup(d);
        this.debris.splice(i, 1);
        continue;
      }
      if (d.life <= 0) {
        this.popLoose(d.obj.position);
        disposeRenderTree(d.obj);
        this.debris.splice(i, 1);
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.vy -= 22 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.life -= dt;
      const k = s.life / s.max;
      s.mesh.scale.setScalar(Math.max(0.05, k));
      if (s.mesh.position.y < 0) s.life = 0;
      if (s.life <= 0) {
        s.mesh.visible = false;
        this.sparkPool.push(s.mesh);
        this.sparks.splice(i, 1);
      }
    }
  }

  private burst(pos: THREE.Vector3, dir: THREE.Vector3, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const mesh = this.sparkPool.pop();
      if (!mesh) break;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(color);
      mesh.position.copy(pos);
      mesh.visible = true;
      this.sparks.push({
        mesh,
        vx: dir.x * (2 + Math.random() * 6) + (Math.random() - 0.5) * 4,
        vy: 3 + Math.random() * 6,
        vz: dir.z * (2 + Math.random() * 6) + (Math.random() - 0.5) * 4,
        life: 0.35 + Math.random() * 0.35,
        max: 0.6,
      });
    }
  }

  private addFloater(text: string, pos: THREE.Vector3, kind: Floater["kind"]) {
    const dur = kind === "dmg" ? 0.7 : kind === "sever" ? 1.05 : 1.25;
    this.floaters.push({
      id: floaterId++,
      text,
      kind,
      born: this.timer.getElapsed(),
      dur,
      wx: pos.x,
      wy: pos.y,
      wz: pos.z,
      jitter: (Math.random() - 0.5) * 28,
    });
    if (this.floaters.length > 8) this.floaters.shift();
  }

  private presentBattleText() {
    const now = this.timer.getElapsed();
    const out: Floater[] = [];
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      const age = now - f.born;
      if (age >= f.dur) {
        this.floaters.splice(i, 1);
        continue;
      }
      const t = age / f.dur;
      _limb.set(f.wx, f.wy, f.wz);
      const v = _limb.project(this.camera);
      if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) continue;
      const rise = t * (f.kind === "dmg" ? 36 : 48);
      const fade = t < 0.12 ? t / 0.12 : 1 - Math.pow((t - 0.12) / 0.88, 1.6);
      out.push({
        id: f.id,
        text: f.text,
        kind: f.kind,
        x: (v.x * 0.5 + 0.5) * this.size.w + f.jitter,
        y: (-v.y * 0.5 + 0.5) * this.size.h - rise,
        opacity: Math.max(0, fade),
        scale: f.kind === "dmg" ? 0.92 + (1 - t) * 0.1 : 1 + (1 - t) * 0.08,
      });
    }
    out.reverse();
    const store = useGameStore.getState();
    if (out.length || store.floaters.length) store.setFloaters(out);
  }

  private presentPrompt() {
    const store = useGameStore.getState();
    const loot = this.nearSwap;
    if (!loot || this.screen !== "playing") {
      if (store.promptX !== null) store.setHud({ promptX: null, promptY: null, promptName: null });
      return;
    }
    _limb.set(loot.root.position.x, 1.72, loot.root.position.z);
    const v = _limb.project(this.camera);
    if (v.z > 1) {
      if (store.promptX !== null) store.setHud({ promptX: null, promptY: null, promptName: null });
      return;
    }
    const x = (v.x * 0.5 + 0.5) * this.size.w;
    const y = (-v.y * 0.5 + 0.5) * this.size.h;
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      if (store.promptX !== null) store.setHud({ promptX: null, promptY: null, promptName: null });
      return;
    }
    const name = pieceNameLoot(loot.slot, loot.side, loot.source, loot.arm);
    if (
      store.promptX !== null &&
      Math.abs(store.promptX - x) < 0.7 &&
      Math.abs((store.promptY ?? 0) - y) < 0.7 &&
      store.promptName === name
    )
      return;
    store.setHud({ promptX: x, promptY: y, promptName: name });
  }

  private updateMotionTrails(renderAlpha = 1) {
    const fx = this.motionTrails;
    if (this.reducedMotion || (this.screen !== "playing" && this.screen !== "title")) { fx.clear(); return; }
    fx.begin(this.motionDt, useGameStore.getState().motionAmount / 10);
    if (this.hasBody()) {
      const sampleUnit = (u: Unit) => {
        const r = u.rig;
        const color = KINDS[u.kind].colors.visor;
        if (u === this.player && u.alive && u.limbs.head.attached && !u.limbs.torso.attached) {
          if (!this.froze(u)) {
            // Root skin and hidden bones tumble around the head. Only the
            // interpolated travel position should drive a detached-head trail.
            const a = u.poseReady ? u.posePrev : null, b = u.poseReady ? u.poseSim : null;
            if (a && b) _wp.set(THREE.MathUtils.lerp(a.x,b.x,renderAlpha),
              THREE.MathUtils.lerp(a.y,b.y,renderAlpha)+.19,THREE.MathUtils.lerp(a.z,b.z,renderAlpha));
            else _wp.set(u.x,u.y+.19,u.z);
            fx.sampleHead(u.id + ":head", _wp, color);
          }
          return;
        }
        for (const side of ["left", "right"] as const) {
          const arm = side === "left" ? u.left : u.right;
          const fore = side === "left" ? r.leftFore : r.rightFore;
          const id = side === "left" ? "leftArm" : "rightArm";
          if (this.froze(u)) continue;
          if (u.limbs[id].attached && fore && (["punch", "jab", "wind", "heavy"].includes(arm.kind) || u.shoveT > 0)) {
            fore.updateWorldMatrix(true, false);
            _wp.set(0, -0.48, 0.03); fore.localToWorld(_wp);
            fx.sample(u.id + ":" + id + ":" + arm.kind, _wp, color,
              arm.kind === "heavy" ? 0.12 : 0.065, arm.kind === "heavy" ? 0.075 : 0.045,
              4, r.root.position);
          }
          const kick = side === "left" ? u.leftKick : u.rightKick;
          const shin = side === "left" ? r.leftShin : r.rightShin;
          if (kick.kind === "kick" && u.limbs[side === "left" ? "leftLeg" : "rightLeg"].attached) {
            shin.updateWorldMatrix(true, false); _wp.set(0, -0.5, 0.02); shin.localToWorld(_wp);
            fx.sample(u.id + ":kick:" + side, _wp, color, 0.09, 0.055, 4, r.root.position);
          }
        }
        if (u.y > 0.18 || u.dodgeT > 0 || u.rag) {
          r.torso.getWorldPosition(_wp);
          fx.sample(u.id + ":body", _wp, color, 0.22, 0.1, 3);
          r.pelvis.getWorldPosition(_wp);
          fx.sample(u.id + ":pelvis", _wp, color, 0.15, 0.075, 3);
        }
      };
      sampleUnit(this.player); for (const u of this.enemies) sampleUnit(u);
    }
    for (const d of this.debris) if (Math.hypot(d.vx, d.vy, d.vz) > 3) {
      d.obj.getWorldPosition(_wp); fx.sample("debris:" + d.obj.id, _wp, 0xeab388, 0.08, 0.08, 3);
    }
    for (const beam of this.beams) if (beam.visible) {
      beam.updateWorldMatrix(true, false); _wp.set(0, 0, 1); beam.localToWorld(_wp);
      beam.getWorldPosition(_limb);
      fx.sampleBeam("beam:" + beam.id, _limb, _wp, 0xffdab0);
    }
    fx.paint(this.camera);
  }

  private withWarmSkateTrail(draw: () => void) {
    if (!this.warmSkateTrail) {
      const trail = new FootTrail(this.scene, 0xffffff);
      this.warmSkateTrail = trail;
      // An idle trail has a zero draw range even if made visible by the warmup.
      // One real strip covers the fogged, mapped transparent front/back variants.
      trail.push(new THREE.Vector3(0, SKATE_Y, 0), true, 0);
      trail.push(new THREE.Vector3(0.25, SKATE_Y, 0), true, 0);
    }
    const trail = this.warmSkateTrail;
    this.scene.add(trail.group);
    try { draw(); }
    finally {
      // Keep the material/program lease only. Never render it on a playable frame.
      trail.group.removeFromParent();
    }
  }

  private warmArenaFrame(pack: boolean) {
    const boss = this.mastermind;
    if (!boss) throw new Error("Title boss was not prepared");
    this.withWarmSkateTrail(() =>
      warmArenaVariants(this.scene, boss.group, () =>
        this.ejectEffects.warm(this.camera, () => this.jointGas.warm(this.camera, () => this.renderScene(pack))),
      ),
    );
  }

  private warmMastermindFrame(pack: boolean) {
    const boss = this.mastermind;
    if (!boss) throw new Error("Title boss was not prepared");
    this.bossPass.configure(boss.group);
    if (this.dofOn) this.dofPass.configure(this.focusGlobe, _look.set(0, 1.3, 0), boss.group);
    // Each preparation step yields a paint with the live camera and pose restored.
    const cameraPosition = this.camera.position.clone();
    const cameraRotation = this.camera.quaternion.clone();
    boss.elapsed = bossStandTime();
    boss.update(0, this.player.rig.root.position);
    const bossSide = boss.stage.position;
    this.camera.position.set(-bossSide.x * .32, 7, -bossSide.z * .32);
    this.camera.lookAt(bossSide.x, 10, bossSide.z);
    try {
      this.withWarmSkateTrail(() =>
        warmRenderVariants(this.scene, () =>
          this.ejectEffects.warm(this.camera, () => this.jointGas.warm(this.camera, () => this.renderScene(pack))),
        ),
      );
    } finally {
      this.camera.position.copy(cameraPosition);
      this.camera.quaternion.copy(cameraRotation);
      boss.start(this.camYaw, this.arena.radius);
      this.dofPass.configure(this.focusGlobe, _look.set(0, 1.3, 0), null);
    }
  }

  private renderScene(pack?: boolean) {
    const populated = pack ?? (this.screen === "title" || (this.enemies?.length ?? 0) >= 2);
    this.opaqueBatches?.begin(this.camera, populated);
    try { this.composer.render(); }
    finally { this.opaqueBatches?.end(); }
  }

  private draw() {
    const rollAlpha = this.screen === "paused" || this.screen === "dead"
      ? 1 : THREE.MathUtils.clamp(this.acc / FIXED, 0, 1);
    try {
      if (this.screen !== "garage" && this.hasBody()) {
        this.rollPresentation.apply(this.player, rollAlpha, KIND_STATS[this.player.kind].hunch, this.screen !== "title");
        for (const u of this.enemies) this.rollPresentation.apply(u, rollAlpha, KIND_STATS[u.kind].hunch);
        this.getupPresentation.apply(this.player, rollAlpha, KIND_STATS[this.player.kind].hunch);
        for (const u of this.enemies) this.getupPresentation.apply(u, rollAlpha, KIND_STATS[u.kind].hunch);
      }
    // Attached joint flashes follow the temporary displayed pose; simulation stays authoritative.
    this.jointGas.syncRender();
    this.updateMotionTrails(rollAlpha);
    this.bossPass.configure(this.mastermind?.active ? this.mastermind.group : null);
    this.dofPass.enabled = this.dofOn && this.screen !== "garage";
    this.smaaPass.enabled = this.smaaOn && this.screen !== "garage" && !this.reducedMotion;
    if (this.player) {
      const focus = this.screen === "title"
        ? _look.set(0, 1.3, 0)
        : _look.set(this.player.x, this.player.y + 1.3, this.player.z);
      this.dofPass.configure(this.focusGlobe,
        focus, this.mastermind?.active && this.mastermind.body.visible ? this.mastermind.group : null);
    }
    // Static focus is safe in reduced motion; preserve that mode's bloom bypass.
    const bloom = this.composer.passes[this.composer.passes.length - 1];
    const bloomEnabled = bloom.enabled;
    if (this.reducedMotion) bloom.enabled = false;
    const autoReset = this.renderer.info.autoReset;
    this.renderer.info.autoReset = false;
    this.renderer.info.reset();
    try { this.renderScene(); } finally {
      this.frameDrawCalls = this.renderer.info.render.calls;
      this.frameTriangles = this.renderer.info.render.triangles;
      this.renderer.info.autoReset = autoReset;
      bloom.enabled = bloomEnabled;
    }
    } finally {
      this.getupPresentation.restore();
      this.rollPresentation.restore();
    }
  }

  private followCamera(dt: number) {
    if (this.screen === "title") {
      this.driveTitleCamera(dt);
      return;
    }
    if (!this.hasBody()) return;
    this.cameraPlacement(_desired, _look);
    if (!this.camFollowReady) {
      this.camFollow.copy(_desired);
      this.camLookFollow.copy(_look);
      this.camFollowReady = true;
    }
    this.camFollow.lerp(_desired, 1 - Math.exp(-this.cameraSettings.follow * dt));
    this.containCamera(this.camFollow);
    this.camLookFollow.lerp(_look, 1 - Math.exp(-this.cameraSettings.turn * dt));
    this.camera.position.copy(this.camFollow);
    this.camera.lookAt(this.camLookFollow);
    this.camera.fov = this.cameraSettings.fov;
    this.camera.updateProjectionMatrix();
  }

  private applyBossCameraShake(dt: number, enabled: boolean) {
    const slam = (this.bossSlamShake || 0) / .40;
    const ignition = (this.bossIgnitionShake || 0) / .20;
    this.bossSlamShake = Math.max(0, (this.bossSlamShake || 0) - dt);
    this.bossIgnitionShake = Math.max(0, (this.bossIgnitionShake || 0) - dt);
    if (!enabled || !this.bossMode) return;
    const frame = this.bossEncounter?.phase === "beam" ? this.bossAttack.frame : null;
    const laser = frame?.kind === "fire"
      ? THREE.MathUtils.clamp(Math.min(frame.u, 1 - frame.u) * 24, 0, 1) : 0;
    if (slam <= 0 && ignition <= 0 && laser <= 0) return;
    this.bossShakeClock += dt;
    const t = this.bossShakeClock;
    const ground = slam * slam, zap = ignition * ignition;
    const groundAge = .40 * (1 - slam), zapAge = .20 * (1 - ignition);
    // The impact hits at contact/ignition, regardless of the sustain oscillator phase.
    this.camera.position.x += Math.sin(groundAge * 49 + .35) * (.29 * ground) +
      Math.sin(zapAge * 71 + 1.1) * (.12 * zap) + Math.sin(t * 56) * (.007 * laser);
    this.camera.position.y += Math.cos(groundAge * 45) * (.52 * ground) -
      Math.cos(zapAge * 64) * (.095 * zap) + Math.sin(t * 63 + .7) * (.0038 * laser);
    this.camera.fov += 2.8 * ground + .8 * zap;
    this.containCamera(this.camera.position);
  }

  private applySlapKick(dt: number, enabled: boolean) {
    if (enabled && !this.reducedMotion && this.slapKickT > 0) {
      const kick = slapKickEnvelope(this.slapKickT) * this.slapKickSign;
      this.camera.translateX(kick * 0.025);
      this.camera.rotateZ(kick * 0.014);
      this.camera.rotateY(kick * 0.007);
      this.containCamera(this.camera.position);
    }
    this.slapKickT = Math.max(0, this.slapKickT - dt);
  }

  private updateAudioListener() {
    this.camera.getWorldDirection(this.bossListenerForward);
    this.bossListenerUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
    gameAudio.hear(this.camera.position, this.bossListenerForward, this.bossListenerUp);
  }

  private present(dt: number) {
    if (this.screen !== "playing") this.slapKickT = 0;
    this.motionDt = dt;
    if (this.screen === "title") {
      if (this.hasBody()) {
        const alpha = THREE.MathUtils.clamp(this.acc / FIXED, 0, 1);
        this.blendVisiblePoses(alpha);
      }
      this.driveTitleCamera(dt);
      this.updateAudioListener();
      const steamPhases = this.renderGovernor.scale < 1 ? 2 : 1;
      pulseSteam(this.arena, this.timer.getElapsed(), this.camera, this.steamPhase % steamPhases, steamPhases);
      this.steamPhase += 1;
      if (this.mastermind?.active && this.hasBody()) {
        this.mastermind.update(dt, this.player.rig.root.position);
      }
      this.draw();
      return;
    }
    if (!this.hasBody()) {
      this.draw();
      return;
    }
    const p = this.player;
    if (this.screen === "playing" && !this.froze(p)) {
      p.yaw = this.liveYaw();
    }
    const alpha =
      this.screen === "paused" || this.screen === "dead" ? 1 : THREE.MathUtils.clamp(this.acc / FIXED, 0, 1);
    this.blendVisiblePoses(alpha, this.screen === "playing" ? this.camYaw : undefined);
    const lookTarget =
      this.form(p) === "roll"
        ? 0.38
        : this.form(p) === "flop"
          ? 0.34
          : this.form(p) === "crawl"
            ? 0.62
            : this.legs(p) === 1
              ? 1.18
              : 1.52;
    this.camLookY += (lookTarget - this.camLookY) * (1 - Math.exp(-5 * dt));
    const lookYw = this.camLookY;
    this.cameraPlacement(_desired, _look);
    const pY = p.y;
    if (this.lastPy > 0.18 && pY < 0.04) this.camDip = 0.14;
    this.lastPy = pY;
    this.camDip = approach(this.camDip, 0, dt, 16);
    let kickWant = 0;
    const sa = p.left.kind === "punch" ? p.left : p.right.kind === "punch" ? p.right : null;
    if (sa && this.screen === "playing") {
      kickWant = camPunch(sa.t / Math.max(0.05, this.punchDur(p, sa))) * 0.45;
    }
    this.camKick = approach(this.camKick, kickWant, dt, 10);
    _desired.y -= this.cameraSettings.impact ? this.camDip : 0;
    _look.y -= this.cameraSettings.impact ? this.camDip * 0.6 : 0;
    if (!this.camFollowReady) {
      this.camFollow.copy(_desired);
      this.camLookFollow.copy(_look);
      this.camFollowReady = true;
    }
    const k = 1 - Math.exp(-this.cameraSettings.follow * dt);
    this.camFollow.lerp(_desired, k);
    this.containCamera(this.camFollow);
    this.camLookFollow.lerp(_look, 1 - Math.exp(-this.cameraSettings.turn * dt));
    this.camera.position.copy(this.camFollow);
    this.camera.lookAt(this.camLookFollow);

    const shakeOn = this.screen === "playing" && this.cameraSettings.impact && useGameStore.getState().shake && !this.reducedMotion;
    this.camera.fov = this.cameraSettings.fov + (this.cameraSettings.impact ? this.camKick * 2.4 - this.camDip * 4 : 0);
    if (shakeOn && this.trauma > 0.01) {
      const s = this.trauma;
      this.shakeClock += dt;
      const g = this.shakeClock;
      this.camera.position.x += Math.sin(g * 37.2) * s * 0.1;
      this.camera.position.y += Math.sin(g * 44.8 + 1.1) * s * 0.06;
      this.camera.fov = this.cameraSettings.fov + s * 3.5;
      this.containCamera(this.camera.position);
    }
    this.applyBossCameraShake(dt, shakeOn);
    this.applySlapKick(dt, shakeOn);
    this.camera.updateProjectionMatrix();
    const steamPhases = this.renderGovernor.scale < 1 ? 2 : 1;
    pulseSteam(this.arena, this.timer.getElapsed(), this.camera, this.steamPhase % steamPhases, steamPhases);
    this.steamPhase += 1;

    // Use unscaled presentation time and the displayed player position. Pausing
    // freezes both reveal and gaze; combat slow motion does not stretch the cue sheet.
    if (this.mastermind?.active && this.screen === "playing") {
      this.mastermind.update(dt, p.rig.root.position, true,
        this.bossMode && this.bossEncounter.phase === "beam" ? this.bossAttack.frame : null,
        !this.bossMode && this.wave >= MASTERMIND_GLOW_WAVE);
    } else if (this.mastermind?.active && this.bossMode && this.screen === "dead") {
      // Death ends the discharge instead of leaving a frozen active beam over the corpse.
      this.mastermind.update(0, p.rig.root.position, true, null);
    }
    if(this.bossMode&&this.bossEncounter.carried&&this.mastermind){
      const bat=giantBatPose(p.rig.root.position,this.mastermind.carryYaw,this.bossEncounter.swingTime);
      gripGiantBat(p.rig,bat.grip,bat.axis);
    }
    if(this.bossMode&&this.bossEncounter.chunkCombat&&this.bossChunks?.carrying&&this.mastermind){
      const grip=this.bossChunkGrip(p);
      gripGiantBat(p.rig,grip,new THREE.Vector3(Math.cos(p.yaw),0,-Math.sin(p.yaw)));
      this.bossChunks.tick(0,grip,bossHeadCenter(this.mastermind.head),3.4,this.arena.radius);
    }
    this.frameBossBat(dt);
    this.updateAudioListener();
    this.syncBossConsumeAudio?.();
    // Pulling away otherwise fogs the entire arena to black. Compensate only
    // this temporary lens distance; restore the authored fog after drawing.
    const batFog=this.scene.fog instanceof THREE.FogExp2?this.scene.fog:null;
    const fogDensity=batFog?.density??0;
    if(batFog)batFog.density*=1-this.bossBatCameraWeight*.72;
    try{this.draw();}finally{if(batFog)batFog.density=fogDensity;}
    this.presentBattleText();
    this.presentPrompt();

    this.hudAcc += dt;
    if (this.hudAcc > 0.08) {
      this.hudAcc = 0;
      this.pushHud(false);
    }
  }

  private pushHud(_force: boolean) {
    const missingArm = this.player && (!this.player.limbs.leftArm.attached || !this.player.limbs.rightArm.attached);
    const missingLeg = this.player && (!this.player.limbs.leftLeg.attached || !this.player.limbs.rightLeg.attached);
    const graftHint = this.nearSwap
      ? this.nearSwap.slot === "torso"
        ? "Q / E  graft chest"
        : this.nearSwap.slot === "leg"
          ? this.player && (this.player.limbs.leftLeg.attached !== this.player.limbs.rightLeg.attached)
            ? "Either swap fills your missing leg"
            : "Q: left leg · E: right leg"
          : "Q: left arm · E: right arm"
      : missingArm
        ? "Your punch is gone until you graft an arm"
        : this.form(this.player) === "roll"
          ? "Graft a chest to get a body back"
          : this.form(this.player) === "flop"
            ? "Graft an arm or a leg"
          : missingLeg
          ? "Graft a leg to get off the floor"
          : null;
    const hint =
      this.rigCalib
        ? CALIB_BANNER
        : this.screen === "title"
        ? "WASD move · Drag to look · Click to strike"
        : this.bannerT > 0
          ? this.banner
          : graftHint;
    const hot = this.overheatParts();
    const playerLimbs = toHud(this.player.limbs);
    playerLimbs.leftArm.heat = Math.max(playerLimbs.leftArm.heat, this.player.left.heat);
    playerLimbs.rightArm.heat = Math.max(playerLimbs.rightArm.heat, this.player.right.heat);
    useGameStore.getState().setHud({
      screen: this.screen,
      wave: this.wave,
      kills: this.kills,
      severs: this.severs,
      combo: this.combo,
      score: this.score,
      playerLimbs,
      message: this.bannerT > 0 ? this.banner : null,
      muted: gameAudio.muted,
      look: this.lookScale,
      pointerLocked: input.pointerLocked,
      hint: this.bossMode ? this.bossEncounter.hint : hint,
      bossFight: this.bossMode ? {health:this.bossEncounter.health,max:BOSS_FIGHT.health,arms:[...this.bossEncounter.arms],armMax:BOSS_FIGHT.armHealth,detached:this.bossEncounter.detached,phase:this.bossEncounter.hint,chunkMode:this.bossEncounter.chunkCombat,chunkHeld:!!this.bossChunks?.carrying,carry:this.bossEncounter.phase==="armed"&&this.bossEncounter.carried?Math.max(0,this.bossEncounter.carryLeft):null,pickup:this.bossPickupOffer()} : null,
      hasLaser: this.unitHasLaser(this.player),
      laserReady:
        (this.player.left.laser && this.player.left.kind !== "beam" && this.player.left.heat < 0.85) ||
        (this.player.right.laser && this.player.right.kind !== "beam" && this.player.right.heat < 0.85),
      canSwap: !!this.nearSwap,
      overheat: hot.length > 0 || this.ejectHold > 0 || this.husks.length > 0,
      overheatParts: hot,
      crashLine: useGameStore.getState().crashLine,
      test: this.testArena,
      boss: this.bossMode,
      invincible: this.testInvincible,
      fps: this.fps,
      lightFlags: this.lightFlags,
      dof: this.dofOn,
      focusGlobe: this.focusGlobe,
      smaa: this.smaaOn,
      comic: this.comicOn,
      bootBlack: !this.bootReady,
      bootLoad: this.bootLoad,
    });
    markSession(this.wave, this.score, this.screen);
  }

  private overheatParts(): LimbId[] {
    const p = this.player;
    const parts: LimbId[] = [];
    if (!p?.alive || this.screen !== "playing") return parts;
    const warn = HEAT.warnSec;
    if (p.left.kind === "wind" && lastSecond(p.left.heat, HEAT.armSec, warn)) parts.push("leftArm");
    if (p.right.kind === "wind" && lastSecond(p.right.heat, HEAT.armSec, warn)) parts.push("rightArm");
    if (p.left.laser && lastSecond(p.left.heat, LASER.playerSec, warn)) parts.push("leftArm");
    if (p.right.laser && lastSecond(p.right.heat, LASER.playerSec, warn)) parts.push("rightArm");
    if (p.skating) {
      if (p.limbs.leftLeg.attached && lastSecond(p.limbs.leftLeg.heat, HEAT.sprintSec, warn)) parts.push("leftLeg");
      if (p.limbs.rightLeg.attached && lastSecond(p.limbs.rightLeg.heat, HEAT.sprintSec, warn)) parts.push("rightLeg");
    }
    if (this.ejectHold > 0) {
      for (const id of ["torso", "leftArm", "rightArm", "leftLeg", "rightLeg"] as const) {
        if (p.limbs[id].attached && !parts.includes(id)) parts.push(id);
      }
    }
    return parts;
  }

  private exposeProbe() {
    window.__controlsTest = {
      getYaw: () => this.player.yaw,
      getSpeed: () => Math.hypot(this.player.vx, this.player.vz),
      setKeys: (codes: string[]) => input.setOverride(codes.length ? codes : null),
    };
  }
}

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      setKeys?: (codes: string[]) => void;
    };
    __sever?: GameEngine;
  }
}



declare global { interface Window { __severPerformance?: () => ReturnType<PerformanceCapture["snapshot"]> & { reset: () => void }; } }

