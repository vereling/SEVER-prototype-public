import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { gameModule, placedAudio } from "./game-test-support.mjs";

const readGame = (name) => readFileSync(new URL(`../src/game/${name}`, import.meta.url), "utf8");
const transpile = (source) =>
  ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;

const mathUrl = `data:text/javascript;base64,${Buffer.from(transpile(readGame("auditMath.ts"))).toString("base64")}`;
const math = await import(mathUrl);

const source = ts.createSourceFile("engine.ts", readGame("engine.ts"), ts.ScriptTarget.Latest, true);
const engine = source.statements.find((node) => ts.isClassDeclaration(node) && node.name?.text === "GameEngine");
const methodText = (name) => {
  const method = engine.members.find((node) => node.name?.getText(source) === name);
  assert.ok(method, `GameEngine.${name} must exist`);
  return method.getText(source);
};

test("GP-003 applyCubeRoll uses stored rollQ, not current-axis * rollAng", () => {
  const text = methodText("applyCubeRoll");
  assert.match(text, /rollQ/);
  assert.doesNotMatch(text, /setFromAxisAngle\(\s*_aimAt,\s*u\.rollAng/);
});

test("GP-003 spinCube keeps orientation when the travel axis changes at dt=0", () => {
  const q0 = math.quatAxisAngle(1, 0, 0, -Math.PI / 2);
  const prev = { f: -1, s: 1, strafe: false };
  const stopped = math.spinCube(q0, 0.11, 0, 0, prev, 0, 0.3);
  const reverse = math.spinCube(stopped.q, 0.13, 0.13, 0, stopped.drive, 0, 0.3);
  const strafe = math.spinCube(reverse.q, 0.4, 0, 0.4, reverse.drive, 0, 0.3);
  const deg = (math.quatAngleBetween(q0, strafe.q) * 180) / Math.PI;
  assert.ok(deg < 1, `axis change at dt=0 jumped ${deg} degrees`);
});

test("GP-006 after a quarter roll, strafe tips in the floor frame", () => {
  const q0 = math.quatAxisAngle(1, 0, 0, -Math.PI / 2);
  const stepped = math.spinCube(q0, 0.4, 0, 0.4, { f: 1, s: 1, strafe: false }, 1 / 60, 0.3);
  const dir = stepped.drive.s >= 0 ? -1 : 1;
  const delta = dir * (0.4 / 0.3) * (Math.PI * 0.5) * (1 / 60);
  const floor = math.quatMul(math.quatAxisAngle(0, 0, 1, delta), q0);
  const local = math.quatMul(q0, math.quatAxisAngle(0, 0, 1, delta));
  const toFloor = (math.quatAngleBetween(stepped.q, floor) * 180) / Math.PI;
  const toLocal = (math.quatAngleBetween(stepped.q, local) * 180) / Math.PI;
  assert.ok(toFloor < 0.5, `wanted floor-frame increment, off by ${toFloor} deg`);
  assert.ok(toLocal > 1, `still using tumbled local increment (${toLocal} deg from local)`);
});

const heatNames = ["startPunch", "wantJabberHold", "cookArm", "riseHeat", "sndU"];
const HeatProbe = new Function(
  "CHIP",
  "coolPairHeat",
  "fillHeat",
  "HEAT",
  "riseHeatValue",
  "heatWearRose",
  "gameAudio",
  "hammerShowHeat",
  "hammerDivine",
  "isHero",
  `${transpile(`class HeatProbe { ${heatNames.map(methodText).join("\n")}
    wearLimb() {}
    paintHeat() {}
    overheatLimb() {}
    puffSteam() {}
    armIsSword() { return false; }
    startStep() {}
    heatHoldCap() { return null; }
    punchDur() { return 0.68; }
  }`)}\nreturn HeatProbe;`,
);

test("GP-004 actual startPunch/riseHeat keep received Jabber heat", () => {
  const CHIP = { jabberHeat: 0.08, jabberHp: 0.015, heatHp: 0.08, heatFloor: 0.16 };
  const Probe = HeatProbe(
    CHIP,
    math.coolPairHeat,
    (h) => h,
    { armSec: 4 },
    math.riseHeatValue,
    math.heatWearRose,
    placedAudio({ swing() {} }),
    (h) => h,
    () => false,
    (kind) => kind === "zeta",
  );
  const game = new Probe();
  const left = { kind: "idle", heat: 0, t: 0, hitDone: false, charge: 0, cool: 0 };
  const u = {
    left,
    right: { heat: 0 },
    alive: true,
    limbs: {
      leftArm: { attached: true, heat: 0.8, hp: 62, max: 62 },
      rightArm: { attached: true, heat: 0, hp: 62, max: 62 },
    },
    rig: { leftArm: {}, rightArm: {} },
  };
  game.cookArm(u, left, true, 1 / 60);
  game.startPunch(u, left, false);
  assert.ok(u.limbs.leftArm.heat > 0.7, `heat became ${u.limbs.leftArm.heat}`);
});

const killNames = ["finishEnemyAsChest", "severTorso", "scrapHusk", "payKill", "sndU", "smokeBreak", "noteSnap"];
const KillProbe = new Function(
  "creditKill",
  "isHero",
  "setForward",
  "limbWorldPos",
  "detachLimb",
  "gameAudio",
  "pieceName",
  "_limb",
  "_fwd",
  "armVerb",
  "viewSideOf",
  `${transpile(`class KillProbe { ${killNames.map(methodText).join("\n")}
    jointGas = { startLimb() {}, startPiece() {} };
    burst() {}
    addFloater() {}
    pushHud() {}
    resetLaser() {}
    killUnit() {}
  }`)}\nreturn KillProbe;`,
);

test("GP-001 actual finishEnemyAsChest awards one kill", () => {
  const _limb = { set() {}, x: 0, y: 0, z: 0 };
  const _fwd = { set() {}, x: 0, y: 1, z: 0 };
  const Probe = KillProbe(
    math.creditKill,
    () => false,
    () => {},
    () => {},
    () => ({ visor: null }),
    placedAudio({ explode() {}, sever() {}, glass() {} }),
    () => "CHEST",
    _limb,
    _fwd,
  );
  const game = new Probe();
  Object.assign(game, {
    kills: 0,
    score: 0,
    combo: 0,
    severs: 0,
    trauma: 0,
    freeze: 0,
    reducedMotion: true,
    debris: [],
    scene: {},
    player: { id: 1 },
    banner: "",
    bannerT: 0,
  });
  const limb = (heat = 0) => ({ hp: 10, max: 10, attached: true, heat, source: "epsilon" });
  const t = {
    kind: "epsilon",
    alive: true,
    scored: false,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    hasLaser: false,
    left: { kind: "idle", windPending: false },
    right: { kind: "idle", windPending: false },
    limbs: {
      head: limb(),
      torso: limb(),
      leftArm: { ...limb(), attached: false, hp: 0 },
      rightArm: { ...limb(), attached: false, hp: 0 },
      leftLeg: { ...limb(), attached: false, hp: 0 },
      rightLeg: { ...limb(), attached: false, hp: 0 },
    },
    rig: { root: { visible: true, scale: { x: 1 } } },
  };
  game.finishEnemyAsChest(t, { yaw: 0 }, true);
  assert.equal(game.kills, 1);
  assert.equal(t.scored, true);
  assert.equal(t.limbs.torso.attached, false);
  assert.equal(game.debris.some((d) => d.loot?.slot === "torso"), true);
});

const typesUrl = `data:text/javascript;base64,${Buffer.from(transpile(readGame("types.ts"))).toString("base64")}`;
const types = await import(typesUrl);

test("chest pop labels arms by the back view, not the socket name", () => {
  const _limb = { set() {}, x: 0, y: 0, z: 0 };
  const _fwd = { set() {}, x: 0, y: 0, z: 1 };
  const dropped = new Map();
  const Probe = KillProbe(
    math.creditKill,
    () => false,
    () => {},
    () => {},
    (_rig, id) => {
      const obj = { id };
      dropped.set(id, obj);
      return obj;
    },
    placedAudio({ explode() {}, sever() {}, glass() {} }),
    () => "CHEST",
    _limb,
    _fwd,
    types.armVerb,
    types.viewSideOf,
  );
  const game = new Probe();
  Object.assign(game, {
    kills: 0,
    score: 0,
    combo: 0,
    severs: 0,
    trauma: 0,
    debris: [],
    scene: {},
  });
  const limb = (extra = {}) => ({ hp: 10, max: 10, attached: true, heat: 0, source: "epsilon", ...extra });
  const t = {
    kind: "epsilon",
    alive: true,
    hasLaser: true,
    left: { kind: "idle", windPending: false },
    right: { kind: "punch", windPending: false },
    limbs: {
      head: limb(),
      torso: limb(),
      leftArm: limb({ source: "gamma", arm: "laser" }),
      rightArm: limb({ source: "beta", arm: "shield" }),
      leftLeg: limb({ attached: false, hp: 0 }),
      rightLeg: limb({ attached: false, hp: 0 }),
    },
    rig: { root: { visible: true, scale: { x: 1 } } },
  };
  game.severTorso(t, { yaw: 0 }, true);
  const sideOf = (id) => game.debris.find((d) => d.obj?.id === id)?.loot?.side;
  assert.equal(sideOf("rightArm"), "left");
  assert.equal(sideOf("leftArm"), "right");
  assert.equal(types.lootMark("arm", sideOf("rightArm")), "A");
  assert.equal(types.lootMark("arm", sideOf("leftArm")), "A");
  assert.equal(types.pieceNameLoot("arm", sideOf("rightArm"), "beta", "shield"), "SHIELD L");
  assert.equal(types.pieceNameLoot("arm", sideOf("leftArm"), "gamma", "laser"), "BUSTER R");
});

// Load actual dependencies rather than stripping a single hard-coded import.
const { GameAudio } = gameModule("audio.ts");

test("GP-002 actual GameAudio does not start after stop during fetch", async () => {
  let fetchResolve;
  const pending = new Promise((resolve) => {
    fetchResolve = resolve;
  });
  globalThis.fetch = async () => {
    await pending;
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  };
  let starts = 0;
  const Ctx = class {
    currentTime = 0;
    state = "running";
    sampleRate = 44100;
    createGain() {
      return { gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} }, connect() {} };
    }
    createBiquadFilter() {
      return { type: "", frequency: { value: 0 }, Q: { value: 0 }, connect() {} };
    }
    createPanner() { return { connect() {} }; }
    createConvolver() { return { buffer: null, connect() {} }; }
    createBufferSource() {
      return {
        buffer: null,
        playbackRate: { value: 1 },
        connect() {},
        disconnect() {},
        start() {
          starts += 1;
        },
        stop() {},
        onended: null,
      };
    }
    createOscillator() {
      return { type: "sine", frequency: { value: 0 }, connect() {}, start() {} };
    }
    createBuffer(channels=1,length=8,sampleRate=44100) {
      return { length,numberOfChannels:channels,sampleRate,duration:length/sampleRate,getChannelData: () => new Float32Array(length) };
    }
    decodeAudioData(buf) {
      return Promise.resolve(this.createBuffer());
    }
    resume() {
      return Promise.resolve();
    }
    get destination() {
      return {};
    }
  };
  globalThis.window = { AudioContext: Ctx, webkitAudioContext: Ctx };
  const audio = new GameAudio();
  audio.deathDream();
  audio.stopDeathDream();
  fetchResolve();
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.equal(starts, 0);
});
