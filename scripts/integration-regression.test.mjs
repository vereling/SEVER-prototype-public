import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";
import * as THREE from "three";
import { placedAudio, quietJointGas } from "./game-test-support.mjs";

// Load actual TypeScript modules without changing application imports or requiring a browser.
const require = createRequire(import.meta.url);
const gameDir = fileURLToPath(new URL("../src/game/", import.meta.url));
const cache = new Map();
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
function load(name) {
  const path = resolve(gameDir, name.endsWith(".ts") ? name : `${name}.ts`);
  if (cache.has(path)) return cache.get(path).exports;
  const module = { exports: {} };
  cache.set(path, module);
  const localRequire = (id) => id.startsWith(".") ? load(resolve(dirname(path), id)) : require(id);
  new Function("require", "module", "exports", compile(readFileSync(path, "utf8")))(localRequire, module, module.exports);
  return module.exports;
}
const tuning = load("tuning"), math = load("auditMath"), kinds = load("kinds");
const robot = load("robot"), unit = load("unit"), motion = load("motion"), types = load("types");
const source = ts.createSourceFile("engine.ts", readFileSync(resolve(gameDir, "engine.ts"), "utf8"), ts.ScriptTarget.Latest, true);
const engine = source.statements.find(n => ts.isClassDeclaration(n) && n.name?.text === "GameEngine");
const audio = placedAudio({ ...Object.fromEntries(["hit", "heavy", "swing", "sever", "glass", "explode", "ejectBoom", "headJump", "graft", "laserZap", "laserCharge", "dodge", "jump", "weaponHit"].map(name => [name, () => {}])) });
const input = { laserDown: false };
function probe(names, extra = {}) {
  const prone = names.some(name => ["driveArm", "tickArm", "controlPlayer"].includes(name))
    ? ["isProneHammerDump", "proneDumpFollowThrough"] : [];
  const methods = [...new Set([...names, ...prone, ...(names.includes("startPunch") ? ["wantJabberHold"] : []), "snd", "sndU", "detachedPlayer", "tickHeadEscape", "carryMax", "paintShieldDoor", "noteSnap", "smokeBreak", "playerHammerMul"])].map(name => {
    const method = engine.members.find(n => n.name?.getText(source) === name);
    assert.ok(method, name);
    return method.getText(source);
  }).join("\n");
  const bindings = { THREE, ...tuning, ...math, ...unit, ...types, ...robot, ...load("motor"), ...load("anim"), ...load("rig"),
    isHero: kinds.isHero, KINDS: kinds.KINDS, KIND_STATS: kinds.KINDS, ...load("combat"), ...load("slap"), ...load("slapImpact"), ...load("slapRig"),
    _fwd: new THREE.Vector3(), _right: new THREE.Vector3(), _limb: new THREE.Vector3(),
    _hit: new THREE.Vector3(),
    _aimAt: new THREE.Vector3(), _aimDir: new THREE.Vector3(1, 0, 0), _rollQ: new THREE.Quaternion(),
    input, gameAudio: audio, noteVerb() {}, ...extra };
  bindings.gameAudio = placedAudio(bindings.gameAudio);
  const Factory = new Function(...Object.keys(bindings), compile(`class Probe { ${methods} }`) + ";return Probe;");
  const g = new (Factory(...Object.values(bindings)))();
  g.jointGas = quietJointGas;
  if (typeof g.popStrike !== "function") g.popStrike = () => {};
  return g;
}
function body(kind = "gamma") {
  return { kind, alive: true, x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0,
    stun: 0, downT: 0, getupT: 0, dodgeT: 0, slamT: 0, ramT: 0, knockT: 0,
    limbs: unit.copyLimbs(kinds.KINDS[kind].hp, kind), rig: robot.buildRobot(kind),
    left: unit.idleArm(kind === "delta"), right: unit.idleArm(kind === "delta"),
    leftKick: unit.idleKick(), rightKick: unit.idleKick(), flipAge: 0, flipDur: 0,
    flipAng: 0, flipPeak: 0, flipGetup: false, flopX: 0, flopZ: 0 };
}

test("laser slot contract and Gamma randomized kit survive integration", () => {
  assert.equal(load("abilities").ABILITY.laser.slot, "arm");
  for (const k of Object.keys(kinds.KINDS)) assert.equal(types.torsoHasLaser(k), false);
  const g = probe(["kitGamma", "unitHasLaser"]);
  for (let i = 0; i < 16; i++) {
    const u = body(); g.kitGamma(u);
    assert.equal(Number(u.left.laser) + Number(u.right.laser), 1);
    assert.deepEqual([u.limbs.leftArm.arm, u.limbs.rightArm.arm].sort(), ["laser", "punch"]);
    assert.equal(g.unitHasLaser(u), true);
  }
});

test("v0.69.50c actual laser resolver halves both damage tiers and preserves scoring", () => {
  const g = probe(["resolveLaserHits"]);
  for (const [kind, damage] of [["zeta", 25], ["gamma", 3.125]]) {
    let hit, loose;
    g.combo = 0; g.damageLimb = (...args) => hit = args; g.hurtLoose = (...args) => loose = args;
    g.resolveLaserHits({ target: {}, limb: "leftArm", point: { x: 0, z: 0 } }, { kind });
    assert.equal(hit[2], damage); assert.equal(hit[4], kind === "zeta");
    assert.equal(g.combo, kind === "zeta" ? 1 : 0); assert.equal(loose[3], kind === "zeta" ? 25 : 1.5625);
  }
});

test("actual grounded dump progresses through brick/getup and clears pose", () => {
  const u = body("delta");
  Object.assign(u, { flipDur: 0.62, flipGetup: true, y: 0.03, vy: 0.02 });
  assert.equal(motion.tickDumpArc(u, 1 / 60), "brick");
  const g = probe(["tickKnockdown", "legs"], { clearDumpPose: motion.clearDumpPose });
  g.tickKnockdown(u, tuning.DUMP.brickHold + 0.01);
  assert.ok(u.getupT > 0); assert.equal(motion.tickDumpArc(u, 0.01), "skip");
  g.tickKnockdown(u, 1);
  assert.equal(u.flipGetup, false); assert.equal(u.flipDur, 0); assert.equal(u.flipAng, 0);
  const crawler = body("epsilon");
  crawler.limbs.leftLeg.attached = crawler.limbs.rightLeg.attached = false;
  Object.assign(crawler, { flipDur: 0.62, flipGetup: true });
  assert.equal(motion.tickDumpArc(crawler, 1 / 60), "crawl");
  assert.equal(crawler.flipGetup, false);
});

test("actual arm state machine cuts/restarts Gamma beam and overheats player arm", () => {
  const g = probe(["tickArm", "holdGammaLaser", "holdGammaLaserArm", "driveLaserArm", "cookArm", "riseHeat", "titleZeta", "heatHoldCap", "isHeadless"]);
  Object.assign(g, { player: body("zeta"), paintHeat() {}, wearLimb() {}, puffSteam() {}, chestY: () => 1 });
  let overheated = null; g.overheatLimb = (_u, id) => overheated = id;
  const u = body(); u.limbs.leftArm.arm = "laser"; u.left = unit.idleArm(false, true);
  u.left.kind = "beam"; u.left.heat = 0.85;
  g.tickArm(u, u.left, 0.01, false);
  assert.equal(u.left.kind, "idle"); assert.equal(overheated, null);
  g.holdGammaLaser(u, true); assert.equal(u.left.kind, "idle");
  u.left.heat = 0.54; g.holdGammaLaser(u, true); assert.equal(u.left.kind, "beam");
  const p = body("zeta"); p.left = unit.idleArm(false, true); p.limbs.leftArm.arm = "laser";
  p.left.kind = "beam"; p.left.heat = 1;
  g.tickArm(p, p.left, 0.01, true); assert.equal(overheated, "leftArm");
});

test("a Beta with no legs dies; one leg and other castes do not", () => {
  const g = probe(["killLeglessBeta", "legs"]);
  let killed = 0;
  g.killUnit = () => killed++;
  const beta = body("beta");
  beta.limbs.leftLeg.attached = false;
  beta.limbs.rightLeg.attached = false;
  assert.equal(g.killLeglessBeta(beta, beta, true), true);
  assert.equal(killed, 1);
  const hopping = body("beta");
  hopping.limbs.leftLeg.attached = false;
  assert.equal(g.killLeglessBeta(hopping, hopping, true), false);
  const zeta = body("zeta");
  zeta.limbs.leftLeg.attached = false;
  zeta.limbs.rightLeg.attached = false;
  assert.equal(g.killLeglessBeta(zeta, zeta, true), false);
  assert.equal(killed, 1);
});

test("both Delta variants forced-dump in the last half-second, not earlier", () => {
  const g = probe(["tickArm", "deltaDumpOpen", "heatHoldCap", "isHeadless"]);
  let launches = 0;
  Object.assign(g, { player: { x: 100, z: 100, alive: true }, cookArm() {}, crossedPhase: () => false,
    launchHeavy: () => launches++ });
  const u = body("delta"); u.left.kind = "wind"; u.left.hammer = true; u.left.heat = 0.88;
  g.tickArm(u, u.left, 0.01, false); assert.equal(launches, 0);
  u.left.heat = 0.94;
  g.tickArm(u, u.left, 0.01, false); assert.equal(launches, 1);
  u.limbs.head.attached = false;
  g.tickArm(u, u.left, 0.01, false); assert.equal(launches, 2);
});

test("eject hold cancels on release and incapacitation and fires once after threshold", () => {
  const g = probe(["tickEject"]); let pops = 0;
  Object.assign(g, { ejectHold: 0, paintEjectBody() {}, repaintBodyHeat() {},
    popEject(p) { pops++; p.limbs.torso.attached = false; } });
  const p = body("zeta"); input.laserDown = true;
  g.tickEject(p, 1); assert.equal(pops, 0);
  input.laserDown = false; g.tickEject(p, 0.1); assert.equal(g.ejectHold, 0);
  input.laserDown = true; p.stun = 0.5; g.tickEject(p, 3); assert.equal(pops, 0);
  p.stun = 0; g.tickEject(p, 2); g.tickEject(p, 2); assert.equal(pops, 1);
  input.laserDown = false;
});

test("actual eject detaches body, preserves head, and expires husk into spent non-loot debris", () => {
  const g = probe(["popEject", "tickHusks", "explodeHusk", "startRam", "ramAim", "ramPoint", "cancelWind", "resetLaser", "hideHipBalls", "hideWaist"]);
  const p = body("zeta"); const scene = new THREE.Scene(); scene.add(p.rig.root);
  Object.assign(g, { player: p, scene, husks: [], debris: [], beams: [], camYaw: 0, enemies: [],
    ramHitIds: new Set(), trauma: 0, paintHeat() {}, addFloater() {}, pushHud() {},
    puffSteam() {}, burst() {}, splashEject() {}, spawnEjectBoom() {} });
  g.popEject(p);
  assert.equal(p.limbs.head.attached, true); assert.equal(p.rig.head.parent, p.rig.pelvis);
  let leftover = 0;
  p.rig.hips.traverse((o) => {
    if ((o.userData.role === "waist" || o.userData.part === "waistBearing") && o.visible) leftover++;
  });
  assert.equal(leftover, 0);
  assert.equal(g.husks.length, 1); assert.equal(g.husks[0].parts.length, 5);
  assert.ok(p.ramT > 0);
  for (const id of ["torso", "leftArm", "rightArm", "leftLeg", "rightLeg"]) assert.equal(p.limbs[id].attached, false);
  g.tickHusks(1.9); assert.equal(g.husks.length, 1);
  g.tickHusks(0.11); assert.equal(g.husks.length, 0); assert.equal(g.debris.length, 5);
  assert.ok(g.debris.every(d => d.spent && d.loot === null));
});

test("head ram steers toward an enemy in the frontal view cone, not a side target", () => {
  const g = probe(["ramAim", "ramPoint"]);
  const p = body("zeta");
  p.x = 0; p.z = 0;
  p.rig.root.position.set(0, 0, 0);
  const front = body("epsilon");
  front.alive = true;
  front.x = 0.5; front.z = 2.4;
  front.rig.root.position.set(front.x, 0, front.z);
  front.rig.root.updateMatrixWorld(true);
  const side = body("delta");
  side.alive = true;
  side.x = 3.2; side.z = 0.15;
  side.rig.root.position.set(side.x, 0, side.z);
  side.rig.root.updateMatrixWorld(true);
  Object.assign(g, { camYaw: 0, enemies: [front], player: p });
  const pull = g.ramAim(p, 1, 0);
  assert.ok(pull.z > 0.75, `wanted a forward pull, got ${pull.x},${pull.z}`);
  assert.ok(Math.abs(pull.x) < 0.45);
  g.enemies = [side];
  const miss = g.ramAim(p, 1, 0);
  assert.ok(Math.abs(miss.x - 1) < 1e-6);
  assert.ok(Math.abs(miss.z) < 1e-6);
});


test("headless Delta still winds both hammers; a headed one does not", () => {
  const g = probe(["beginAttack", "startDeltaWind", "deltaHasHammer", "deltaCommit", "hammerCommit", "isHeadless", "windHammers", "deltaHammerDown"]);
  const headed = body("delta");
  g.beginAttack(headed);
  assert.equal(headed.left.kind, "idle");
  assert.equal(headed.right.kind, "idle");
  const e = body("delta");
  g.startDeltaWind(e);
  assert.equal(e.left.kind, "wind");
  assert.equal(e.right.kind, "wind");
  assert.equal(e.left.hammer, true);
  assert.equal(e.right.hammer, true);
  e.left.t = 0.5;
  e.left.windup = 1.2;
  g.startDeltaWind(e);
  assert.equal(e.left.kind, "wind");
  assert.equal(e.left.t, 0.5);
  assert.equal(e.left.windup, 1.2);
  const hold = { kind: "wind", windup: 0.2, windAngle: 0 };
  assert.equal(g.deltaHammerDown(hold, 3, 1.32, false), true);
  assert.equal(g.deltaHammerDown(hold, 6, 1.32, false), true);
  assert.equal(g.deltaHammerDown(hold, 9, 1.32, false), true);
  assert.equal(g.deltaHammerDown(hold, 16, 1.32, false), false);
  hold.windup = 1;
  hold.windAngle = Math.PI * 2;
  assert.equal(g.deltaHammerDown(hold, 1.4, 1.32, false), false);
  assert.equal(g.deltaHammerDown(hold, 4, 1.32, false), true);
});

test("actual tickHinge/applyCubeRoll use floor-frame increment after quarter roll (GP-006)", () => {
  const g = probe(["tickHinge", "applyCubeRoll", "cubeDims", "form", "arms", "legs"]);
  const u = body("zeta");
  for (const id of ["torso", "leftArm", "rightArm", "leftLeg", "rightLeg"]) u.limbs[id].attached = false;
  Object.assign(u, { vx: 0.6, rollQ: math.quatAxisAngle(1, 0, 0, -Math.PI / 2), rollAng: -Math.PI / 2, rollF: -1, rollS: 1 });
  const before = new THREE.Quaternion(u.rollQ.x, u.rollQ.y, u.rollQ.z, u.rollQ.w);
  g.tickHinge(u, 1 / 60); g.applyCubeRoll(u);
  const delta = u.rig.root.quaternion.clone().multiply(before.clone().invert());
  assert.ok(Math.abs(delta.z) > 1e-5); assert.ok(Math.abs(delta.y) < 1e-6);
});

test("Beta kit is one shield and one jabber, with fat shield HP", () => {
  assert.equal(kinds.KINDS.beta.brain, "guard");
  assert.equal(kinds.KINDS.beta.fists, kinds.KINDS.gamma.fists);
  assert.equal(kinds.KINDS.beta.fists, 0.92);
  assert.equal(kinds.KINDS.beta.speed, 1.4);
  assert.equal(kinds.KINDS.beta.colors.armor, 0xb42828);
  assert.ok(tuning.WAVES.some((wave) => wave.includes("beta")));
  assert.equal(tuning.SHIELD.hp, 150);
  const g = probe(["kitBeta", "shieldLimb", "shieldArms", "shieldUp", "facesThreat", "absorbShield", "limbVerb", "armIsSword", "shieldPlanted", "anyArm"]);
  const expectKit = (roll, leftShield, rightShield) => {
    const u = body("beta");
    g.kitBeta(u, roll);
    assert.equal(u.limbs.leftArm.arm, leftShield ? "shield" : "punch");
    assert.equal(u.limbs.rightArm.arm, rightShield ? "shield" : "punch");
    const shields = [leftShield ? "leftArm" : null, rightShield ? "rightArm" : null].filter(Boolean);
    const jab = leftShield ? "rightArm" : "leftArm";
    for (const id of shields) {
      assert.equal(u.limbs[id].max, tuning.SHIELD.hp);
      assert.equal(u.limbs[id].hp, tuning.SHIELD.hp);
    }
    assert.deepEqual(g.shieldArms(u), shields);
    assert.equal(g.shieldLimb(u), shields[0]);
    if (!leftShield || !rightShield) assert.equal(g.armIsSword(u, jab === "leftArm" ? u.left : u.right), false);
    u.yaw = 0; u.x = 0; u.z = 0;
    assert.equal(g.shieldPlanted(u), true);
    const soaked = g.absorbShield(u, "torso", { x: 0, z: 5 });
    assert.ok(shields.includes(soaked), soaked);
    assert.equal(g.absorbShield(u, "torso", { x: 0, z: -5 }), "torso");
    assert.equal(g.absorbShield(u, "head", { x: 0, z: 5 }), "head");
    if (shields.length === 1) assert.equal(g.absorbShield(u, jab, { x: 0, z: 5 }), jab,
      "127g leaves the jabber arm exposed even behind a raised shield");
  };
  expectKit(0, true, false);
  expectKit(0.49, true, false);
  expectKit(0.5, false, true);
  expectKit(0.9, false, true);
});

test("tower shield is a door and saber is a long blade", () => {
  const pal = robot.makePalette("beta");
  const shieldFore = new THREE.Group();
  robot.dressShield(shieldFore, pal, -1);
  let shieldH = 0;
  let shieldPieces = 0;
  let plate = null;
  shieldFore.traverse((o) => {
    if (o.userData.role === "shield" && o.scale) {
      shieldPieces += 1;
      shieldH = Math.max(shieldH, o.scale.y);
      plate = o;
    }
  });
  assert.equal(shieldPieces, 1);
  assert.ok(shieldH >= 1.4, `shield height ${shieldH}`);
  assert.equal(plate.position.x, 0);
  assert.equal(plate.position.y, -0.42);
  assert.equal(plate.position.z, 0);
  assert.ok(Math.abs(plate.rotation.x - Math.PI / 2) < 1e-9);
  assert.equal(plate.rotation.y, 0);
  assert.equal(plate.rotation.z, 0);
  const swordFore = new THREE.Group();
  robot.dressSword(swordFore, pal, 1);
  let bladeH = 0;
  let pommel = null;
  let guard = null;
  swordFore.traverse((o) => {
    if (o.userData.role === "sword" && o.scale) bladeH = Math.max(bladeH, o.scale.y);
    if (o.userData.part === "swordPommel") pommel = o;
    if (o.userData.part === "swordGuard") guard = o;
  });
  assert.ok(bladeH >= 1.2, `blade height ${bladeH}`);
  assert.ok(Math.abs(pommel.rotation.x - (72 * Math.PI) / 180) < 1e-9);
  assert.ok(Math.abs(guard.rotation.x - (-0.75 * Math.PI) / 180) < 1e-9);
});

test("baked sword rest is idle and slash start/end", () => {
  const src = readFileSync(resolve(gameDir, "engine.ts"), "utf8") + readFileSync(resolve(gameDir, "attackPoses.ts"), "utf8");
  assert.ok(src.includes("forward: Math.PI / 180 - guardBob * 0.08 - swing"));
  assert.ok(src.includes("applyHangingPose(fore, side, { forward: Math.PI / 2 })"));
  assert.equal([...src.matchAll(/forward: Math\.PI \/ 180,\s+outward: 0\.16,\s+limbTwist: 0\.1,\s+foreForward: Math\.PI \/ 2/g)].length, 2);
  assert.ok(src.includes("limbTwist: -0.92"));
  assert.ok(src.includes("private applyShieldPlant"));
  assert.ok(src.includes("DEFAULT_HOLD.shield"));
  const pal = robot.makePalette("beta");
  const beta = robot.buildRobot("beta");
  let pad = null;
  beta.root.traverse((o) => {
    if (o.userData.part === "chestPad") pad = o;
  });
  assert.ok(pad);
  assert.equal(pad.scale.x, 0.36);
  assert.equal(pad.scale.y, 0.33);
});

test("chest holograms sit on the breathing core", () => {
  assert.equal(robot.CASTE_GLYPH.zeta, "Z");
  assert.equal(robot.CASTE_GLYPH.epsilon, "ε");
  assert.equal(robot.CASTE_GLYPH.delta, "δ");
  assert.equal(robot.CASTE_GLYPH.gamma, "Y");
  assert.equal(robot.CASTE_GLYPH.beta, "β");
  assert.equal(robot.CASTE_GLYPH.alpha, "α");
  for (const kind of ["zeta", "epsilon", "delta", "gamma", "beta", "alpha"]) {
    const rig = robot.buildRobot(kind);
    let core = null;
    let glyph = null;
    rig.root.traverse((o) => {
      if (o.userData.part === "core") core = o;
      if (o.userData.part === "chestGlyph") glyph = o;
    });
    assert.ok(core, kind);
    assert.ok(glyph, kind);
    assert.equal(glyph.parent, core);
    assert.ok(glyph.position.z > 0.5);
    assert.ok(glyph.scale.x >= 3);
    assert.equal(glyph.material.emissiveIntensity >= 2.5, true);
  }
});

test("player shield absorbs only while planted", () => {
  const g = probe(["shieldLimb", "shieldArms", "shieldUp", "facesThreat", "absorbShield", "limbVerb", "shieldPlanted", "anyArm"]);
  const u = body("zeta");
  u.limbs.leftArm.arm = "shield";
  u.yaw = 0; u.x = 0; u.z = 0;
  assert.equal(g.shieldPlanted(u), false);
  assert.equal(g.absorbShield(u, "torso", { x: 0, z: 5 }), "torso");
  u.left.planted = true;
  assert.equal(g.shieldPlanted(u), true);
  assert.equal(g.absorbShield(u, "torso", { x: 0, z: 5 }), "leftArm");
  assert.equal(g.absorbShield(u, "head", { x: 0, z: 5 }), "head");
});

test("sword swing steps the body forward", () => {
  const g = probe(["startPunch", "startStep", "armIsSword", "limbVerb", "legs", "heatHoldCap", "isHeadless"]);
  g.riseHeat = () => {};
  g.overheatLimb = () => {};
  const u = body("beta");
  u.limbs.rightArm.arm = "sword";
  u.yaw = 0;
  g.startPunch(u, u.right, false);
  assert.ok(u.lungeT > 0.15);
  assert.ok(u.lungeSpd > 3);
  assert.ok(u.lungeDz > 0.5);
});

test("planted shield ignores stun; Beta braces without initiating a shield swing", () => {
  const src = readFileSync(resolve(gameDir, "engine.ts"), "utf8") + readFileSync(resolve(gameDir, "attackPoses.ts"), "utf8");
  assert.ok(src.includes("if (this.shieldPlanted(u)) return;"));
  assert.ok(src.includes("private controlBeta("));
  assert.ok(src.includes("private advanceShove("));
  assert.ok(src.includes("type PunchKey ="));
  assert.ok(src.includes("const slashKeys: PunchKey[] ="));
  assert.ok(src.includes("const plantWide = (reach: number, drop: number, out: number) =>"));
  assert.ok(src.includes("const p = plantFoot(0.52, 0.5, drop, reach)"));
  assert.ok(src.includes("driveGears"));
  assert.ok(src.includes("t.brace = true"));
  assert.ok(src.includes("amount *= GUARD.meleeScale"));
  assert.ok(src.includes("if (arm.windup > 1.65) this.launchHeavy"));
  assert.ok(src.includes("rightArm.arm = \"punch\""));
  assert.ok(!src.includes("if (!rogerRoll && facing && !pressure && this.aiCanCommit(e)"));
  assert.match(src, /if \(!headContact && !planted && !armored\) \{\r?\n\s+t\.stun = Math\.max\(t\.stun, hitStun\);/);
  const g = probe(["poseFlinch", "shieldPlanted", "shieldLimb", "shieldArms", "shieldUp", "limbVerb", "anyArm", "controlBeta", "facesThreat", "moveSpeed", "advanceShove", "livingInFront", "livingInSweep", "knockShove", "moveClipped", "driveSteps", "legs", "hitTargets", "brawlRoster", "deltaCommit", "windArmor", "isHeadless", "hammerCommit"]);
  g.tickGravity = () => {};
  g.syncRoot = () => {};
  g.moveSpeed = () => 1.8;
  g.chestY = () => 1;
  g.pickLimb = () => "torso";
  g.damageLimb = () => {};
  g.reducedMotion = true;
  g.freeze = 0;
  g.arena = { radius: 20, obstacles: [] };
  g.player = Object.assign(body("zeta"), { recoilT: 0 });
  g.enemies = [];
  const u = body("beta");
  u.limbs.leftArm.arm = "shield";
  u.limbs.rightArm.arm = "punch";
  u.stun = 1;
  u.flash = 1;
  const pelX = u.rig.pelvis.rotation.x;
  g.poseFlinch(u);
  assert.equal(u.rig.pelvis.rotation.x, pelX);
  Object.assign(u, { brace: false, shoveT: 0, shoveHit: false, shoveHitIds: new Set(), aiLock: 0, downT: 0, stun: 0 });
  u.yaw = 0; u.x = 0; u.z = 0;
  g.player.x = 0; g.player.z = 1.2; g.player.vx = 0; g.player.vz = 0;
  g.controlBeta(u, 0.016, 0, 1, 1.2);
  assert.equal(u.shoveT, 0, "walk-up does not ram");
  u.brace = true;
  g.controlBeta(u, 0.016, 0, 1, 1.2);
  assert.equal(u.shoveT, 0, "bracing no longer starts the removed shield attack");
  // Retain coverage for finishing a pre-existing legacy shove state.
  u.shoveT = 0.55;
  u.shoveHit = false;
  g.controlBeta(u, 0.03, 0, 1, 1.2);
  assert.equal(u.shoveHit, true);
  assert.ok(g.player.vz > 8);
  u.brace = true;
  u.shoveT = 0;
  g.player.x = 5; g.player.z = 0;
  g.controlBeta(u, 0.016, 1, 0, 5);
  assert.equal(u.brace, false);
  u.limbs.leftArm.arm = "punch";
  u.limbs.rightArm.arm = "punch";
  u.rig.leftFore = null;
  g.timer = { getElapsed: () => 0 };
  g.poseFlinch(u);
});

test("test spawn and invincible stay in the test pit", () => {
  const testBody = load("testBody");
  assert.deepEqual(testBody.TEST_SPAWN, ["epsilon", "delta", "gamma", "beta", "alpha"]);
  const g = probe(["spawnTestEnemy", "toggleTestInvincible", "damageLimb", "windArmor", "isHeadless", "hammerCommit", "markHeadless"]);
  g.player = body("zeta");
  g.player.yaw = 0;
  g.player.x = 0;
  g.player.z = 0;
  g.enemies = [];
  g.screen = "paused";
  g.testArena = false;
  g.spawnEnemy = () => {
    throw new Error("spawned outside test pit");
  };
  g.spawnTestEnemy("beta");
  g.toggleTestInvincible();
  assert.equal(g.testInvincible, undefined);
  g.testArena = true;
  g.testInvincible = false;
  g.spawned = [];
  g.spawnEnemy = function (kind, x, z) {
    this.spawned.push({ kind, x, z });
    this.enemies.push({ kind, x, z, yaw: 0 });
  };
  g.pushHud = () => {};
  g.spawnTestEnemy("gamma");
  assert.equal(g.spawned[0].kind, "gamma");
  assert.ok(g.spawned[0].z > 2);
  g.spawnTestEnemy("alpha");
  assert.equal(g.spawned.length, 2);
  assert.equal(g.spawned[1].kind, "alpha");
  g.toggleTestInvincible();
  assert.equal(g.testInvincible, true);
  const hp = g.player.limbs.torso.hp;
  g.damageLimb(g.player, "torso", 24, body("epsilon"), true, false, 0);
  assert.equal(g.player.limbs.torso.hp, hp);
});

test("Beta garage dummy tags shield and keeps a jabber fist", () => {
  const rig = robot.buildRobot("beta");
  robot.dressArmVerb(rig.leftFore, rig.palette, -1, "shield");
  const parts = new Set();
  rig.root.traverse((o) => {
    if (typeof o.userData.part === "string") parts.add(o.userData.part);
  });
  assert.ok(parts.has("shield"));
  assert.equal(parts.has("swordBlade"), false);
  assert.ok(parts.has("chest"));
  let shield = null;
  let fist = null;
  rig.root.traverse((o) => {
    if (o.userData.part === "shield") shield = o;
    if (o.userData.role === "fist" && o.parent === rig.rightFore) fist = o;
  });
  assert.equal(shield.parent, rig.leftFore);
  assert.ok(fist);
});

test("garage pick walks an untagged hip ball up to the thigh", () => {
  const rig = robot.buildRobot("beta");
  let hipBall = null;
  rig.root.traverse((o) => {
    if (o.userData.role === "socketBall" && o.parent?.userData.part === "thighL") hipBall = o;
  });
  assert.ok(hipBall);
  assert.equal(robot.partIdOn(hipBall, rig.root), "thighL");
  robot.dressArmVerb(rig.leftFore, rig.palette, -1, "shield");
  let plate = null;
  rig.leftFore.traverse((o) => {
    if (o.userData.part === "shield") plate = o;
  });
  assert.equal(robot.partIdOn(plate, rig.root), "shield");
});

test("world-axis move stays correct under a rotated parent", () => {
  const parent = new THREE.Group();
  parent.rotation.y = Math.PI / 2;
  parent.updateMatrixWorld(true);
  const child = new THREE.Group();
  parent.add(child);
  robot.moveAlongWorldAxis(child, new THREE.Vector3(1, 0, 0), 1);
  assert.ok(Math.abs(child.position.x) < 1e-6);
  assert.ok(Math.abs(child.position.y) < 1e-6);
  assert.ok(Math.abs(child.position.z - 1) < 1e-6);
});

test("Alpha is an epsilon-sized scavenger", () => {
  assert.equal(kinds.KINDS.alpha.scale, kinds.KINDS.epsilon.scale);
  assert.equal(kinds.KINDS.alpha.speed, kinds.KINDS.epsilon.speed);
  assert.equal(kinds.KINDS.alpha.oversized, false);
  assert.equal(kinds.KINDS.alpha.arm, "punch");
  assert.equal(kinds.KINDS.alpha.brain, "scavenge");
  assert.equal(kinds.KINDS.alpha.colors.visor, 0xb46aff);
  assert.equal(kinds.armLootRank("punch"), 0);
  assert.equal(kinds.armLootRank("hammer"), 1);
  assert.equal(kinds.armLootRank("shield"), 2);
  assert.equal(kinds.armLootRank("laser"), 3);
  assert.equal(kinds.canGraftSource("alpha"), true);
});

test("Alpha scavenger falls through to fight when it's the last one", () => {
  const src = readFileSync(resolve(gameDir, "engine.ts"), "utf8");
  assert.ok(src.includes("controlAlphaScav"));
  assert.ok(src.includes("if (this.alphaWantsFight(e)) return false"));
  assert.ok(src.includes("private anyBuster"));
  assert.ok(src.includes("otherEnemies(e) <= 1"));
  assert.ok(src.includes("usesAlphaBrain"));
  assert.ok(src.includes("controlAlphaScav"));
});

test("v0.58.4 every spawn HP is 90% of the v0.16.3 table", () => {
  assert.equal(kinds.KINDS.zeta.hp.head, 520);
  assert.equal(kinds.KINDS.zeta.hp.torso, 203);
  assert.equal(kinds.KINDS.epsilon.hp.head, 300);
  assert.equal(kinds.KINDS.delta.hp.torso, 338);
  assert.equal(kinds.KINDS.gamma.hp.torso, 203);
  assert.equal(kinds.KINDS.beta.hp.head, 380);
  assert.equal(kinds.KINDS.alpha.hp.torso, 223);
  assert.equal(tuning.SHIELD.hp, 150);
});


test("motor: jab knock stays grounded and then plants", () => {
  const motor = load("motor");
  const k = motor.jabKnock(0, 1, 1);
  assert.equal(k.vy, 0);
  const end = motor.tickKnock(k.knockT, k.knockT);
  assert.equal(end.done, true);
});

test("motor: releasing stick plants without a long skate", () => {
  const motor = load("motor");
  let vx = 8, vz = 0;
  for (let i = 0; i < 6; i++) {
    const g = motor.driveGears({
      vx, vz, dt: tuning.FIXED, wantX: 0, wantZ: 0,
      moving: false, attacking: false,
      lunge: { vx: 0, vz: 0, lunging: false },
      knockT: 0, planted: false,
    });
    vx = g.vx; vz = g.vz;
  }
  assert.ok(Math.abs(vx) < 1e-9);
});

test("motor: walls clip a lunge", () => {
  const motor = load("motor");
  const hit = motor.clipCircle(0, 2.5, 0, 3, 1.2);
  assert.equal(hit.hit, true);
  const v = motor.killInto(0, 14, hit.nx, hit.nz);
  assert.ok(v.vz <= 0 + 1e-9);
});

test("motor: gait is off during the committed strike", () => {
  const motor = load("motor");
  assert.equal(motor.gaitAllowed({
    idle: false, leftKind: "punch", rightKind: "idle",
    stun: 0, dodgeT: 0, downT: 0, getupT: 0, y: 0, plantedStrike: true,
  }), false);
  assert.equal(motor.gaitAllowed({
    idle: false, leftKind: "punch", rightKind: "idle",
    stun: 0, dodgeT: 0, downT: 0, getupT: 0, y: 0, plantedStrike: false,
  }), true);
});

test("motor: graft enters ready, sever during strike is idle", () => {
  const u = body("zeta");
  u.left = unit.idleArm(false, true);
  assert.equal(u.left.kind, "idle");
  u.left.kind = "punch";
  u.left.t = 0.2;
  u.limbs.leftArm.attached = false;
  const g = probe(["tickArm", "cookArm", "riseHeat", "heatHoldCap", "isHeadless"]);
  g.tickArm(u, u.left, 0.016, true);
  assert.equal(u.left.kind, "idle");
});

test("motor: pause does not advance a punch", () => {
  const src = readFileSync(resolve(gameDir, "engine.ts"), "utf8");
  assert.ok(src.includes("if (this.screen === \"paused\") return;"));
  assert.equal(src.includes("steps === 0 && this.screen === \"playing\" && this.anyArm"), false);
});

test("motor: hitstop does not tick attacks", () => {
  const src = readFileSync(resolve(gameDir, "engine.ts"), "utf8");
  assert.ok(src.includes("private pairStop"));
  assert.ok(src.includes("if (u.hitStop > 0 && !u.left.piston && !u.right.piston) return;"));
  assert.equal(src.includes("if (this.freeze > 0) {\n      this.freeze = Math.max(0, this.freeze - dt);"), false);
});

test("title HUD matches the training protocol board", () => {
  const overlay = readFileSync(resolve(gameDir, "overlay.tsx"), "utf8");
  assert.ok(overlay.includes("ARENA SIM // TRAINING PROTOCOL"));
  assert.match(overlay, /STEAL<br\/>\/\/<br\/>UPGRADE<br\/>\/\/<br\/>SURVIVE/);
  assert.ok(overlay.includes("BEST SCORE"));
  assert.ok(overlay.includes("ARENA SIM // TEST PROTOCOL"));
  assert.ok(overlay.includes("MASTER THE MOVEMENT"));
  assert.ok(overlay.includes("chamferPath"));
});

test("laser skate trails use visor colors", () => {
  const skate = load("skate");
  assert.equal(skate.visorTrailColor("zeta"), kinds.KINDS.zeta.colors.visor);
  assert.equal(skate.visorTrailColor("epsilon"), kinds.KINDS.epsilon.colors.visor);
  assert.equal(skate.visorTrailColor("delta"), kinds.KINDS.delta.colors.visor);
  assert.equal(skate.visorTrailColor("gamma"), kinds.KINDS.gamma.colors.visor);
  assert.equal(skate.visorTrailColor("beta"), kinds.KINDS.beta.colors.visor);
  assert.equal(skate.visorTrailColor("alpha"), kinds.KINDS.alpha.colors.visor);
  assert.equal(skate.limbLightColor("gamma"), kinds.KINDS.gamma.colors.accent);
  assert.equal(skate.limbLightColor("beta"), kinds.KINDS.beta.colors.accent);
  assert.equal(skate.TRAIL_MAX, 48);
  assert.equal(skate.SKATE_Y, 0.09);
  assert.ok(skate.SKATE_Y > 0.035);
  assert.equal(skate.SKATE_LIGHT_RANGE, 1.5);
  const skateSrc = readFileSync(resolve(gameDir, "skate.ts"), "utf8");
  assert.ok(skateSrc.includes("PointLight"));
  assert.ok(skateSrc.includes("LIGHT_BANK_CAP"));
  assert.ok(skateSrc.includes("fillLightBank"));
  assert.equal(skateSrc.includes("trailLight"), false);
  assert.ok(readFileSync(resolve(gameDir, "ps1.ts"), "utf8").includes("SKATE_LIGHTS = true"));
  assert.ok(readFileSync(resolve(gameDir, "ps1.ts"), "utf8").includes("BUSTER_LIGHTS = false"));
  const engine = readFileSync(resolve(gameDir, "engine.ts"), "utf8");
  assert.ok(engine.includes("limbLightColor"));
  assert.ok(engine.includes("SKATE_LIGHTS"));
  assert.ok(engine.includes("findHeatAnchors"));
  assert.ok(engine.includes("fillEdgeBank"));
  assert.ok(engine.includes("uppercutYawSigned"));
  assert.ok(engine.includes("hammerShowHeat"));
  assert.equal(engine.includes("flashHit"), false);
  assert.ok(engine.includes("userData.hot"));
  const robotSrc = readFileSync(resolve(gameDir, "robot.ts"), "utf8");
  assert.ok(readFileSync(resolve(gameDir, "arena.ts"), "utf8").includes("rim.layers.set(1)"));
  assert.ok(readFileSync(resolve(gameDir, "engine.ts"), "utf8").includes("startUppercut"));
  assert.ok(readFileSync(resolve(gameDir, "anim.ts"), "utf8").includes("dumpFromTorso"));
  assert.ok(readFileSync(resolve(gameDir, "engine.ts"), "utf8").includes("HAMMER_LAVA"));
  assert.ok(engine.includes("hasBody"));
  assert.ok(engine.includes("stashPose"));
  assert.ok(engine.includes("if (!allowFilled || kind === \"leg\") return null"));
  assert.ok(engine.includes("claimBank(bolt.x"));
  assert.ok(engine.includes("blendVisiblePoses"));
  assert.ok(engine.includes("if (this.crashed) return"));
  assert.ok(robotSrc.includes("p.boot"));
  assert.ok(robotSrc.includes("const knuckle = mesh(g.box, p.visor"));
  assert.ok(robotSrc.includes("mesh(g.cyl, p.visor, 0.22, 0.06, 0.22"));
  const engineSource = readFileSync(resolve(gameDir, "engine.ts"), "utf8");
  const heatPaint = readFileSync(resolve(gameDir, "heatPaint.ts"), "utf8");
  assert.ok(engineSource.includes("paintHeatMaterials"));
  assert.ok(heatPaint.includes("moltenLook"));
  assert.ok(readFileSync(resolve(gameDir, "engine.ts"), "utf8").includes("alphaTakesLoot"));
  const pal = robot.makePalette("gamma");
  assert.equal(pal.boot.emissive.getHex(), kinds.KINDS.gamma.colors.visor);
  assert.ok(pal.boot.emissiveIntensity >= 2.5);
  const ps1 = readFileSync(resolve(gameDir, "ps1.ts"), "utf8");
  assert.ok(ps1.includes("shadowMap.enabled = false"));
});



test("v0.69 gameplay and Garage sample the same jab motion at the same elapsed time", () => {
  const clips = load("garageClips");
  const g = probe(["posePunch", "poseSlap", "legs", "punchDur", "limbVerb"], load("attackPoses"));
  g.armIsSword = () => false;
  for (const side of ["left", "right"]) for (const phase of [0, 0.2, 0.34, 0.4, 0.56, 0.8, 1]) {
    const u = body("zeta"), preview = robot.buildRobot("zeta");
    u[side].kind = "punch"; u[side].t = g.punchDur(u, u[side]) * phase;
    g.posePunch(u); g.poseSlap(u); clips.applyGarageClip(preview, side === "left" ? "jabL" : "jabR", phase, "zeta");
    const arm = side + "Arm", fore = side + "Fore";
    assert.ok(u.rig[arm].quaternion.angleTo(preview[arm].quaternion) < 1e-6);
    assert.ok(u.rig[fore].quaternion.angleTo(preview[fore].quaternion) < 1e-6);
    assert.equal(clips.CLIP_SECONDS[side === "left" ? "jabL" : "jabR"], g.punchDur(u, u[side]));
  }
});

test("combat foot planting preserves authored leg rotations on every caste", () => {
  const g = probe(["posePunch", "poseSlap", "punchDur", "limbVerb", "plantSoles", "soleWorldY", "form", "legs"], {
    ...load("attackPoses"), _wp: new THREE.Vector3(),
  });
  g.armIsSword = () => false;
  for (const kind of Object.keys(kinds.KINDS)) for (const side of ["left", "right"]) {
    const u = body(kind);
    u[side].kind = "punch"; u[side].t = g.punchDur(u, u[side]) * .44;
    g.posePunch(u); g.poseSlap(u);
    const joints = [u.rig.leftLeg, u.rig.rightLeg, u.rig.leftShin, u.rig.rightShin];
    const poses = joints.map(n => n.quaternion.clone());
    g.plantSoles(u);
    joints.forEach((n,i) => assert.ok(n.quaternion.angleTo(poses[i]) < 1e-6, kind + " combat leg retained"));
  }
});

test("moving walk uses the accepted run leg application on every real caste rig and heading", () => {
  const { sampleWalkPose, applyWalkLegPose, walkCycleMeters } = load("walking");
  const { sampleLocomotion } = load("locomotion");
  const { applyGroundedLegPose } = load("rig");
  for (const kind of Object.keys(kinds.KINDS)) for (let direction = 0; direction < 8; direction++) {
    const r = body(kind).rig, reference = body(kind).rig, heading = direction * Math.PI / 4;
    for (let frame = 0; frame < 90; frame++) {
      const distance = frame * kinds.KINDS.zeta.speed * .75 * tuning.MOVE.walkSpeedMul / 60;
      const phase = distance / walkCycleMeters(heading);
      const pose = sampleWalkPose(phase, heading), run = sampleLocomotion("run", phase, heading);
      for (const rig of [r,reference]) {
        rig.root.position.set(Math.sin(heading) * distance, 0, Math.cos(heading) * distance);
        rig.pelvis.rotation.set(pose.pelvisPitch, pose.pelvisYaw, pose.pelvisRoll);
      }
      const root = r.root.position.clone(), pelvis = r.pelvis.quaternion.clone();
      for (const side of ["left", "right"]) {
        applyWalkLegPose(r[side+"Leg"], r[side+"Shin"], pose[side], 1, r.root);
        applyGroundedLegPose(reference[side+"Leg"], reference[side+"Shin"], side, run[side], .82);
        for (const part of ["Leg", "Shin"]) assert.ok(r[side+part].quaternion.angleTo(reference[side+part].quaternion) < 1e-6);
        r.root.updateMatrixWorld(true); reference.root.updateMatrixWorld(true);
        const sole = r[side+"Shin"].localToWorld(new THREE.Vector3(0,-.5,.02));
        const expected = reference[side+"Shin"].localToWorld(new THREE.Vector3(0,-.5,.02));
        assert.ok(sole.distanceTo(expected) < 1e-6, kind + " run foot parity " + direction + ":" + frame);
      }
      assert.ok(r.root.position.distanceTo(root) < 1e-10);
      assert.ok(r.pelvis.quaternion.angleTo(pelvis) < 1e-6);
    }
  }
});

test("the actual walking gate excludes running and every combat override", () => {
  const animate = engine.members.find(n => n.name?.getText(source) === "animateUnit");
  const declaration = animate.body.statements.filter(ts.isVariableStatement)
    .flatMap(n => [...n.declarationList.declarations]).find(n => n.name.getText(source) === "walkEligible");
  const eligible = new Function("idle", "run", "legs", "u", `return ${declaration.initializer.getText(source)}`);
  const u = Object.assign(body("zeta"), { knockT:0, shoveT:0, flatKnock:false, flipGetup:false, brace:false });
  assert.equal(eligible(false,0,2,u),true);
  for (const run of [.480001,.7,1]) assert.equal(eligible(false,run,2,u),false);
  assert.equal(eligible(true,0,2,u),false);
  for (const legs of [0,1]) assert.equal(eligible(false,0,legs,u),false);
  for (const field of ["stun","dodgeT","downT","getupT","slamT","shoveT","knockT","flipDur","y"]) {
    const old=u[field]; u[field]=1; assert.equal(eligible(false,0,2,u),false,field); u[field]=old;
  }
  for (const field of ["flatKnock","flipGetup","brace"]) {
    u[field]=true; assert.equal(eligible(false,0,2,u),false,field); u[field]=false;
  }
  for (const side of ["left","right","leftKick","rightKick"]) {
    u[side].kind="punch"; assert.equal(eligible(false,0,2,u),false,side); u[side].kind="idle";
  }
  u.alive = false; assert.equal(eligible(false,0,2,u),false); u.alive = true;
  u.limbs.torso.attached = false; assert.equal(eligible(false,0,2,u),false);
});

test("live neutral selection follows player identity through different body castes", () => {
  const animate = engine.members.find(n => n.name?.getText(source) === "animateUnit");
  const declaration = animate.body.statements.filter(ts.isVariableStatement)
    .flatMap(n => [...n.declarationList.declarations]).find(n => n.name.getText(source) === "walkingPose");
  const { sampleWalkPose, settleWalkPose, sampleNeutralPose } = load("walking");
  const select = new Function("walkEligible", "walkCycle", "speed01", "u", "sampleWalkPose", "settleWalkPose", `return ${declaration.initializer.getText(source)}`);
  for (const kind of Object.keys(kinds.KINDS)) {
    const u = body(kind), clock = { phase:.25, heading:1, weight:0 };
    const p = select.call({player:u}, true,clock,0,u,sampleWalkPose,settleWalkPose);
    const e = select.call({player:{}}, true,clock,0,u,sampleWalkPose,settleWalkPose);
    assert.deepEqual(p.leftArm, sampleNeutralPose(true).leftArm);
    assert.deepEqual(e.leftArm, sampleNeutralPose(false).leftArm);
    assert.equal(select.call({player:u},false,clock,0,u,sampleWalkPose,settleWalkPose),null);
  }
});

test("real arm presentation hangs player and enemy hands at the same idle height", () => {
  const { sampleNeutralPose } = load("walking");
  const g = probe(["poseArm", "form", "legs", "limbVerb", "shieldPlanted", "shieldLimb", "shieldArms", "shieldUp"]);
  for (const kind of ["zeta","epsilon","gamma","delta","alpha"]) {
    const u = body(kind);
    u.limbs.leftArm.arm = "punch"; u.limbs.rightArm.arm = "punch";
    const heights = [];
    for (const player of [true,false]) {
      const pose = sampleNeutralPose(player);
      g.poseArm(u,"left",u.left,0,true,0,0,0,pose.leftArm);
      g.poseArm(u,"right",u.right,0,true,0,0,0,pose.rightArm);
      u.rig.root.updateMatrixWorld(true);
      heights.push(u.rig.leftFore.localToWorld(new THREE.Vector3(0,-.45,0)).y);
    }
    assert.ok(Math.abs(heights[1] - heights[0]) < .01, kind);
  }
});

test("ordinary walking moves 25 percent faster in eight directions; sprint and actions retain their targets", () => {
  const g = probe(["driveSteps", "form", "legs", "shieldPlanted", "shieldLimb", "shieldArms", "shieldUp", "limbVerb"]);
  for (const kind of Object.keys(kinds.KINDS)) for (let dir=0;dir<8;dir++) {
    const u=body(kind), x=Math.sin(dir*Math.PI/4)*3, z=Math.cos(dir*Math.PI/4)*3;
    u.limbs.leftArm.arm="punch"; u.limbs.rightArm.arm="punch";
    const k=1-Math.exp(-11/60);
    g.driveSteps(u,x,z,true,false,1/60,false);
    assert.ok(Math.abs(u.vx-x*1.25*k)<1e-10,kind+" x");
    assert.ok(Math.abs(u.vz-z*1.25*k)<1e-10,kind+" z");
  }
  const cases=[
    ["sprint flag",u=>{},true,false], ["AI sprint",u=>{u.skating=true;},false,false],
    ["committed strike",u=>{},false,true],
    ...["punch","heavy","wind","beam","press"].map(kind=>[kind,u=>{u.left.kind=kind;},false,false]),
    ["kick",u=>{u.rightKick.kind="kick";},false,false],
    ...["y","stun","dodgeT","slamT","downT","getupT","knockT","shoveT","lungeT","ramT","flipDur"].map(f=>[f,u=>{u[f]=1;},false,false]),
    ["brace",u=>{u.brace=true;},false,false],
    ["headless",u=>{u.limbs.head.attached=false;},false,false],
    ["one leg",u=>{u.limbs.leftLeg.attached=false;},false,false],
    ["dead",u=>{u.alive=false;},false,false],
  ];
  for(const [name,set,sprint,attacking] of cases) {
    const u=body("zeta"); set(u);
    g.driveSteps(u,3,4,true,sprint,1/60,attacking);
    const k=(1-Math.exp(-(attacking ? 9 : 11)/60))*(attacking ? .55 : 1);
    assert.ok(Math.abs(u.vx-3*k)<1e-10,name);
    assert.ok(Math.abs(u.vz-4*k)<1e-10,name);
  }
  const u=body("zeta"); u.vx=2; u.vz=-1;
  g.driveSteps(u,0,0,false,false,1/60,false);
  assert.ok(Math.abs(u.vx-2*Math.exp(-9/60))<1e-10,"release damping unchanged");
});

function punchCombat() {
  const g = probe(["resolveHits", "resolvePistonHit", "jabLock", "windImmune", "dropLockedAttacks", "poseFlinch",
    "enemyHammerMul", "pickLimb", "damageLimb", "legs", "arms",
    "armIsSword", "limbVerb", "shieldLimb", "shieldArms", "shieldUp", "shieldPlanted", "facesThreat", "absorbShield",
    "severTorso", "form", "pairStop", "tickPairStops", "cancelWind", "connectRecoil"], {
      _hit: new THREE.Vector3(), juggleFull: false, juggleOn: true,
    });
  const make = (x, z, y = 0, kind = "epsilon") => {
    const u = body(kind);
    Object.assign(u, { x, z, y, id: 7, iframes: 0, hitStop: 0, stunLock: 0, recoilT: 0, aiLock: 0,
      backrollT: 0, spinX: 0, spinZ: 0, ringer: 0, lookT: 0 });
    for (const limb of Object.values(u.limbs)) limb.hp = limb.max = 10000;
    u.rig.root.position.set(x, y, z); u.rig.root.updateMatrixWorld(true);
    return u;
  };
  Object.assign(g, { player: make(0, 0, 0, "zeta"), enemies: [], screen: "playing",
    combo: 0, trauma: 0, debris: [], camYaw: 0, reducedMotion: false,
    hitTargets() { return this.enemies; }, chestY: u => u.y + 1.25,
    shoulderWorld(u, _arm, out) { out.set(u.x, this.chestY(u), u.z); },
    punchAim(u, out) { out.set(Math.sin(u.yaw), 0, Math.cos(u.yaw)); },
    paintHeat() {}, burst() {}, addFloater() {}, pushHud() {}, windArmor: () => false,
    chipOnHit() { this.wearCount = (this.wearCount || 0) + 1; }, hurtLoose: () => 0 });
  return { g, make };
}

test("a real piston connect locks only its victim; attacker contact hit-stop cannot become victim wobble", () => {
  const { g, make } = punchCombat();
  const victim = make(0, 1);
  g.enemies = [victim];
  Object.assign(g.player.right, { kind: "punch", piston: true });
  Object.assign(victim.left, { kind: "punch", piston: true, hold: 1 });
  const totalHp = u => Object.values(u.limbs).reduce((sum, limb) => sum + limb.hp, 0);
  const beforeVictim = totalHp(victim), beforePlayer = totalHp(g.player);
  assert.equal(g.resolvePistonHit(g.player, g.player.right, true), true);
  assert.equal(beforeVictim - totalHp(victim), tuning.PISTON.dmg);
  assert.equal(totalHp(g.player), beforePlayer);
  assert.equal(victim.stunLock, tuning.PISTON.stop);
  assert.equal(victim.hitStop, tuning.PISTON.stop);
  assert.equal(victim.left.kind, "idle");
  assert.equal(victim.left.piston, false);
  assert.equal(g.player.stunLock, 0);
  assert.equal(g.player.hitStop, 2 / 60, "preserve the ordinary outgoing contact stop");
  assert.equal(g.player.right.kind, "punch");
  assert.equal(g.player.right.piston, true);
  g.timer = { getElapsed: () => .25 };
  const pose = () => ["pelvis", "torso", "head", "rightArm", "rightFore"]
    .map(name => g.player.rig[name].rotation.toArray());
  const beforePose = pose();
  g.poseFlinch(g.player);
  assert.deepEqual(pose(), beforePose, "HOLD keeps its attack pose after a real contact");
});

test("120c melee can target the torso of a fully equipped player", () => {
  const { g } = punchCombat();
  const center = robot.limbWorldPos(g.player.rig, "torso", new THREE.Vector3());
  const origin = center.clone().add(new THREE.Vector3(0, 0, -1));
  assert.equal(g.pickLimb(g.player, origin, new THREE.Vector3(0, 0, 1), 2, true, true), "torso");
  assert.ok(["leftArm", "rightArm", "leftLeg", "rightLeg"].every(id => g.player.limbs[id].attached));
});

test("120c torso and routed head hits damage torso rather than attached arms", () => {
  for (const target of ["torso", "head"]) {
    const { g, make } = punchCombat();
    const hp = g.player.limbs.torso.hp;
    g.damageLimb(g.player, target, 20, make(0, -1), false);
    assert.equal(g.player.limbs.torso.hp, hp - 20);
    for (const id of ["head", "leftArm", "rightArm", "leftLeg", "rightLeg"]) {
      assert.equal(g.player.limbs[id].hp, 10000, id);
    }
  }
});

for (const present of [
  ["leftArm", "rightArm", "leftLeg", "rightLeg"],
  ["rightArm", "leftLeg"],
  ["leftLeg", "rightLeg"],
  [],
]) {
  test(`120c lethal torso hit leaves a rolling head and drops each remaining limb once: ${present.join(",") || "none"}`, () => {
    const { g, make } = punchCombat();
    const p = g.player;
    Object.assign(g, { scene: new THREE.Scene(), score: 0, severs: 0, resetLaser() { this.laserReset = true; } });
    g.scene.add(p.rig.root);
    for (const id of ["leftArm", "rightArm", "leftLeg", "rightLeg"]) {
      if (!present.includes(id)) {
        p.limbs[id].attached = false;
        p.limbs[id].hp = 0;
        robot.detachLimb(p.rig, id, g.scene);
      }
    }
    p.limbs.rightArm.source = "gamma"; p.limbs.rightArm.arm = "laser";
    p.limbs.leftLeg.source = "delta"; p.limbs.leftLeg.heat = 0.6;
    p.hasLaser = true;
    for (const state of [p.left, p.right, p.leftKick, p.rightKick]) state.kind = "punch";
    p.limbs.torso.hp = 5;
    const torsoGroup = p.rig.torso, head = p.rig.groups.head;
    const enemy = make(0, -1);
    g.damageLimb(p, "torso", 20, enemy, false, false, 0, true);
    assert.equal(p.limbs.torso.hp, 0);
    assert.equal(p.limbs.torso.attached, false);
    assert.equal(p.alive, true);
    assert.equal(p.limbs.head.hp, 10000);
    assert.equal(head.parent, p.rig.pelvis);
    assert.equal(g.form(p), "roll");
    assert.equal(p.hasLaser, false); assert.equal(g.laserReset, true);
    assert.equal(g.debris.length, present.length + 1);
    assert.equal(torsoGroup.parent, g.scene);
    for (const id of ["leftArm", "rightArm", "leftLeg", "rightLeg"]) {
      assert.equal(p.limbs[id].attached, false, id);
      assert.equal(p.limbs[id].hp, 0, id);
      const drops = g.debris.filter(d => d.obj === p.rig.groups[id]);
      assert.equal(drops.length, present.includes(id) ? 1 : 0, id);
      if (!present.includes(id)) continue;
      const drop = drops[0], arm = id.endsWith("Arm");
      assert.equal(drop.obj.parent, g.scene);
      assert.equal(drop.loot.slot, arm ? "arm" : "leg");
      assert.equal(drop.loot.side, types.viewSideOf(id));
      assert.equal(drop.loot.source, p.limbs[id].source);
      assert.equal(drop.loot.enemyFood, false);
      assert.equal(drop.heat, p.limbs[id].heat);
      assert.equal(drop.loot.arm, arm ? types.armVerb(p.limbs[id].source, p.limbs[id].arm) : undefined);
      const state = id === "leftArm" ? p.left : id === "rightArm" ? p.right : id === "leftLeg" ? p.leftKick : p.rightKick;
      assert.equal(state.kind, "idle");
    }
    // Repeated contact with an already destroyed torso cannot duplicate loot.
    g.damageLimb(p, "torso", 20, enemy, false);
    assert.equal(g.debris.length, present.length + 1);
  });
}

test("120c enemy torso can also break with legs attached, preserving enemy-food drops", () => {
  const { g, make } = punchCombat();
  Object.assign(g, { scene: new THREE.Scene(), score: 0, severs: 0 });
  const enemy = make(0, 1);
  g.scene.add(enemy.rig.root);
  enemy.limbs.torso.hp = 5;
  g.damageLimb(enemy, "torso", 20, g.player, true, false, 0, true);
  assert.equal(enemy.limbs.torso.attached, false);
  assert.equal(g.form(enemy), "roll");
  assert.equal(g.debris.length, 5);
  assert.ok(g.debris.every(d => d.loot.enemyFood));
  assert.equal(g.score, 60);
});

test("120c actual planted shield and Test invincibility still protect the player", () => {
  const { g, make } = punchCombat();
  const p = g.player, enemy = make(0, 1);
  g.testInvincible = true;
  g.damageLimb(p, "torso", 20, enemy, false);
  assert.equal(p.limbs.torso.hp, 10000);
  g.testInvincible = false;
  p.limbs.leftArm.source = "beta"; p.limbs.leftArm.arm = "shield"; p.left.planted = true;
  g.damageLimb(p, "torso", 20, enemy, false, false, 0, true);
  assert.equal(p.limbs.torso.hp, 10000);
  assert.ok(p.limbs.leftArm.hp < 10000);
  // A raised shield only intercepts frontal hits.
  g.damageLimb(p, "torso", 20, make(0, -1), false, false, 0, true);
  assert.equal(p.limbs.torso.hp, 9980);
});

test("v0.9.2 jabbers hit one target, shove with jabKnock, and never tumble", () => {
  const { g, make } = punchCombat();
  const first = make(0, 1.2), second = make(0, 1.4);
  g.enemies = [first, second];
  g.player.right.kind = "punch";
  assert.equal(g.resolveHits(g.player, g.player.right, true), true);
  const damaged = [first, second].filter(u => Object.values(u.limbs).some(l => l.hp < l.max));
  assert.equal(damaged.length, 1);
  const victim = damaged[0];
  const damage = Object.values(victim.limbs).reduce((n, l) => n + l.max - l.hp, 0);
  assert.equal(damage, 24);
  assert.equal(victim.slapTumble, undefined);
  assert.equal(victim.flipGetup, false);
  assert.equal(victim.vy, 0);
  assert.ok(victim.knockT > 0);
  assert.ok(victim.vz > 0);
  assert.equal(second === victim ? first.knockT || 0 : second.knockT || 0, 0);
  assert.equal(g.combo, 1);
  assert.equal(g.wearCount, 1);
});

test("ordinary jabber damage exposes the jabber arm but keeps torso shielding, wind armor and non-slap motion", () => {
  const { g, make } = punchCombat();
  const beta = make(0, 1, 0, "beta"); beta.yaw = Math.PI;
  beta.limbs.leftArm.arm = "shield";
  const armored = make(0, 1.2, 0, "delta");
  g.windArmor = u => u === armored;
  for (const t of [beta, armored]) {
    g.damageLimb(t, "rightArm", 24, g.player, true);
    assert.equal(t.flipGetup, false); assert.equal(t.vy, 0);
    assert.equal(!!t.slapTumble, false);
  }
  assert.equal(beta.limbs.rightArm.hp, 9976, "127g permits damage to the exposed jabber arm");
  assert.equal(beta.limbs.leftArm.hp, 10000, "an exposed-arm hit must not drain the shield");
  g.damageLimb(beta, "torso", 24, g.player, true);
  assert.equal(beta.limbs.torso.hp, 10000, "the same frontal shield still intercepts body hits");
  assert.ok(beta.limbs.leftArm.hp < 10000 && beta.limbs.leftArm.hp > 9976,
    "shield interception retains its damage reduction");
  assert.equal(armored.stun, 0, "wind armor still rejects ordinary hit stun");
  const ordinary = make(0, 1);
  g.player.right.kind = "punch";
  g.damageLimb(ordinary, "rightArm", 24, g.player, true);
  assert.equal(ordinary.flipGetup, false); assert.equal(ordinary.vy, 0);
  assert.equal(!!ordinary.slapTumble, false);
  assert.ok(ordinary.knockT > 0);
});

test("side tumble spins head along travel at every yaw, then lands and fully clears on get-up", () => {
  const { beginSlapTumble, slapLaunch } = load("slapImpact");
  const g = probe(["tickKnockdown", "legs", "syncRoot"], { clearDumpPose: motion.clearDumpPose });
  Object.assign(g, { form: () => "stand", uppercutYaw: () => 0 });
  for (const side of ["left", "right"]) for (const yaw of [0, Math.PI/2, Math.PI, -Math.PI/2, Math.atan2(-.28,.96)]) {
    const u = body("epsilon"); u.yaw = yaw;
    beginSlapTumble(u,yaw,side,1);
    const travel = new THREE.Vector3(), axis = new THREE.Vector3();
    slapLaunch(yaw,side,travel,axis);
    assert.ok(new THREE.Vector3().crossVectors(axis, new THREE.Vector3(0,1,0)).distanceTo(travel) < 1e-8);
    u.flipAng = .1; g.syncRoot(u);
    const top = new THREE.Vector3(0,1,0).applyQuaternion(u.rig.root.quaternion);
    assert.ok(top.dot(travel) > 0, "visible head tips in the actual world launch direction");
    let state = "air", peak = 0, distance = 0, elapsed = 0;
    while (state === "air" && elapsed < 3) {
      distance += Math.hypot(u.vx,u.vz) / 60;
      state = motion.tickDumpArc(u,1/60); peak = Math.max(peak,u.y); elapsed += 1/60;
    }
    assert.equal(state,"brick"); assert.ok(peak > 1.5 && peak < 3.5);
    assert.ok(distance > 7 && distance < 14); assert.equal(u.vy,0); assert.equal(u.vx,0);
    assert.ok(u.flipAng > Math.PI, "head over heels, not a sideways slide");
    g.tickKnockdown(u,.6); assert.ok(u.getupT > 0);
    g.tickKnockdown(u,1); assert.equal(u.slapTumble,false); assert.equal(u.flipGetup,false);
  }
});

test("slap scraps only front-arc loose parts and camera impulse retires without accumulating", () => {
  const g = probe(["hurtLoose"], { _hit: new THREE.Vector3() });
  const make = z => { const root = new THREE.Group(); new THREE.Scene().add(root); root.position.z=z;
    return { root, hp: 100, max: 100, vx: 0,vz: 0, heat: 0, limb: root }; };
  const front = make(1), rear = make(-1);
  Object.assign(g, { pickups: [front,rear], paintHeat() {} });
  assert.equal(g.hurtLoose(0,0,2.05,24,-1,0,{yaw:0,y:0}),1);
  assert.equal(front.hp,76); assert.ok(front.vx<0); assert.equal(rear.hp,100);
  const { slapKickEnvelope } = load("slapImpact");
  let prior = 1;
  for(let t=.11;t>=0;t-=.001) {const value=slapKickEnvelope(t); assert.ok(value>=0&&value<=prior); prior=value;}
  assert.equal(slapKickEnvelope(-1),0); assert.equal(slapKickEnvelope(10),1);
});

test("v0.9.2 jabber pose cocks then snaps and recovers to rest on every caste", () => {
  const { applyJabberPose } = load("attackPoses");
  for (const kind of Object.keys(kinds.KINDS)) for (const side of ["left", "right"]) {
    const cock = robot.buildRobot(kind), hit = robot.buildRobot(kind), rest = robot.buildRobot(kind);
    applyJabberPose(cock, side, 0.24); applyJabberPose(hit, side, 0.44); applyJabberPose(rest, side, 1);
    const arm = side + "Arm";
    const cockFwd = cock[arm].rotation.x, hitFwd = hit[arm].rotation.x;
    assert.ok(cockFwd > hitFwd + 0.8, kind + " " + side + " snap is a forward hang");
    const recovered = robot.buildRobot(kind);
    applyJabberPose(recovered, side, 1);
    const neutral = robot.buildRobot(kind);
    applyJabberPose(neutral, side, 0);
    for (const id of ["leftArm", "rightArm", "leftFore", "rightFore"]) {
      assert.ok(neutral[id].quaternion.angleTo(recovered[id].quaternion) < 1e-6);
    }
    assert.deepEqual(cock.root.position.toArray(), [0, 0, 0]);
  }
});

test("a sideways tumble keeps the head and body above the floor throughout the arc", () => {
  const { beginSlapTumble } = load("slapImpact");
  const g = probe(["syncRoot"]); Object.assign(g,{form:()=>"stand",uppercutYaw:()=>0});
  for (const kind of ["epsilon","delta","beta","zeta"]) {
    const u=body(kind); beginSlapTumble(u,0,"right",1);
    let state="air", lowest=Infinity;
    for(let frame=0; frame<180 && state==="air"; frame++) {
      state=motion.tickDumpArc(u,1/60); u.rig.root.position.y=u.y+.025;
      g.syncRoot(u); u.rig.root.updateMatrixWorld(true);
      for(const bone of [u.rig.head,u.rig.torso,u.rig.pelvis]) {
        lowest=Math.min(lowest,bone.getWorldPosition(new THREE.Vector3()).y);
      }
    }
    assert.ok(lowest>=0, kind+" body below floor: "+lowest);
  }
});

test("actual v0.9.2 jabber clock hits once in the old window, whooshes at start, and mashes the opposite fist", () => {
  const whooshes = [];
  const g = probe(["tickArm", "tickAttacks", "punchDur", "armIsSword", "limbVerb", "pairStop", "tickPairStops",
    "drivePunch", "startPunch", "armRecovering", "riseHeat", "heatHoldCap", "overheatLimb"], {
    gameAudio: { swing: () => whooshes.push(p.right.kind === "punch" ? p.right.t / Math.max(0.05, g.punchDur(p, p.right)) : 0) },
  });
  const p = body("zeta"); p.hitStop = 0; p.right.kind = "idle"; p.right.t = 0; p.right.hitDone = false;
  p.right.armed = true; p.right.cool = 0; p.left.armed = true; p.left.cool = 0;
  Object.assign(g, { player: p, enemies: [], punchComboT: 0, punchLast: null, reducedMotion: false,
    cookArm() {}, cookLegs() {}, tickKick() {} });
  g.heatHoldCap = () => null;
  g.riseHeat = (_u, _id, heat) => { p.right.heat = heat; };
  g.overheatLimb = () => {};
  g.drivePunch(p, p.right, true);
  assert.equal(whooshes.length, 1);
  assert.ok(whooshes[0] < 0.01);
  assert.equal(p.right.cool, 0.36);
  let hits = 0, hitAt = 0;
  g.resolveHits = () => { hits++; hitAt = p.right.t / g.punchDur(p, p.right); return true; };
  for (let frame = 0; frame < 180; frame++) {
    g.tickPairStops(1 / 60);
    g.tickAttacks(p, 1 / 60, true);
  }
  assert.equal(hits, 1);
  assert.ok(hitAt >= 0.36 && hitAt <= 0.52, "cross window " + hitAt);
  assert.equal(p.right.kind, "idle");
  p.left.armed = true; p.left.kind = "idle"; p.left.cool = 0;
  g.punchLast = "right"; g.punchComboT = 0.42;
  g.drivePunch(p, p.left, true);
  assert.equal(p.left.kind, "punch");
  assert.equal(p.left.cool, 0.08);
  assert.equal(p.left.charge, 0.2);
});

test("hold jabber becomes a heating piston that hit-stops and keeps firing", () => {
  const g = probe(["tickArm", "tickAttacks", "punchDur", "armIsSword", "limbVerb", "pairStop", "tickPairStops",
    "drivePunch", "startPunch", "armRecovering", "riseHeat", "heatHoldCap", "overheatLimb", "tickPiston",
    "pistonHeld", "cookArm"], {
    gameAudio: { swing() {} },
  });
  const p = body("zeta");
  p.hitStop = 0;
  p.right.armed = true;
  p.right.cool = 0;
  Object.assign(g, {
    player: p, enemies: [], punchComboT: 0, punchLast: null, reducedMotion: false, screen: "playing",
    combo: 0, comboT: 0, cookLegs() {}, tickKick() {}, puffSteam() {}, paintHeat() {},
  });
  g.heatHoldCap = () => null;
  g.riseHeat = (_u, _id, heat) => { p.right.heat = heat; };
  g.overheatLimb = () => {};
  let jabHits = 0;
  let pistonHits = 0;
  g.resolveHits = () => { jabHits++; return true; };
  g.resolvePistonHit = () => {
    pistonHits++;
    g.pairStop(p, p, tuning.PISTON.stop);
    return true;
  };

  g.drivePunch(p, p.right, true);
  input.attackDown = false;
  for (let frame = 0; frame < 40; frame++) {
    g.tickPairStops(1 / 60);
    g.tickAttacks(p, 1 / 60, true);
  }
  assert.equal(jabHits, 1);
  assert.equal(pistonHits, 0);
  assert.equal(p.right.piston, false);
  assert.equal(p.right.kind, "idle");

  jabHits = 0;
  pistonHits = 0;
  p.right.kind = "idle";
  p.right.t = 0;
  p.right.hitDone = false;
  p.right.landed = false;
  p.right.armed = true;
  p.right.cool = 0;
  p.right.piston = false;
  p.right.heat = 0;
  p.right.heatHold = 0;
  p.hitStop = 0;
  input.attackDown = true;
  g.drivePunch(p, p.right, true);
  const heat0 = p.right.heat;
  for (let frame = 0; frame < 90; frame++) {
    g.drivePunch(p, p.right, true);
    g.tickPairStops(1 / 60);
    g.tickAttacks(p, 1 / 60, true);
  }
  assert.equal(jabHits, 0);
  assert.ok(pistonHits >= 4, "machine-gun hits " + pistonHits);
  assert.equal(p.right.piston, true);
  assert.ok(p.hitStop > 0, "lock holds while the stream connects");
  assert.ok(p.right.heat > heat0 + 0.12, "wind heat " + p.right.heat);
  input.attackDown = false;
  g.drivePunch(p, p.right, false);
});

test("actual camera kick is small, returns to the base view and respects motion settings", () => {
  const g=probe(["applySlapKick"]);g.camera=new THREE.PerspectiveCamera();g.containCamera=()=>{};
  g.slapKickSign=1;g.slapKickT=.11;g.reducedMotion=false;
  g.applySlapKick(1/60,true);
  assert.ok(g.camera.position.length()<=.025001);assert.ok(g.camera.quaternion.angleTo(new THREE.Quaternion())<.018);
  for(let frame=0;frame<12;frame++) {
    g.camera.position.set(0,0,0);g.camera.quaternion.identity(); // normal camera follow precedes the impulse
    g.applySlapKick(1/60,true);
  }
  assert.equal(g.slapKickT,0);assert.equal(g.camera.position.length(),0);assert.equal(g.camera.quaternion.w,1);
  for(const reduced of [false,true]) {
    g.slapKickT=.11;g.reducedMotion=reduced;
    g.applySlapKick(1/60,!reduced ? false : true);
    assert.equal(g.camera.position.length(),0);assert.equal(g.camera.quaternion.w,1);
  }
});

test("jabber punches do not lunge and use the v0.9.2 durations", () => {
  const engineSource = readFileSync(resolve(gameDir, "engine.ts"), "utf8");
  assert.equal(engineSource.includes("slapLunge"), false);
  assert.equal(engineSource.includes("private slapBusy"), false);
  assert.ok(engineSource.includes("arm.charge > 0.05 ? 0.3 : 0.34"));
  assert.ok(engineSource.includes("arm.charge > 0.05 ? 0.24 : 0.28"));
  const g = probe(["punchDur", "armIsSword", "limbVerb"]);
  const u = body("zeta");
  u.left.kind = "punch"; u.right.kind = "punch";
  assert.equal(g.punchDur(u, u.left), 0.28);
  assert.equal(g.punchDur(u, u.right), 0.34);
  u.left.charge = 0.2; u.right.charge = 0.2;
  assert.equal(g.punchDur(u, u.left), 0.24);
  assert.equal(g.punchDur(u, u.right), 0.3);
});

test("jabber pose is a SET of hanging arms and garage clips replace it", () => {
  const { applyJabberPose } = load("attackPoses");
  const r = robot.buildRobot("zeta");
  applyJabberPose(r, "right", 0.44);
  applyJabberPose(r, "right", 0.44);
  const clips = load("garageClips"), reference = robot.buildRobot("zeta");
  clips.applyGarageClip(r, "run", 0.4); clips.applyGarageClip(reference, "run", 0.4);
  for (const key of ["pelvis", "torso", "head", "leftArm", "rightArm", "leftFore", "rightFore", "leftLeg", "rightLeg", "leftShin", "rightShin"])
    assert.ok(r[key].quaternion.angleTo(reference[key].quaternion) < 1e-6, key);
});

test("v0.9.2 punch snap holds then squares and does not depend on previous samples", () => {
  const { samplePunchSnap, applyJabberPose, jabKeys } = load("attackPoses");
  const peak = (from, to) => {
    let largest = 0, at = 0;
    for (let t = from; t < to; t += 0.001) {
      const v = Math.abs((samplePunchSnap(jabKeys, t + 0.0001).forward - samplePunchSnap(jabKeys, t - 0.0001).forward) / 0.0002);
      if (v > largest) { largest = v; at = t; }
    }
    return at;
  };
  const snapAt = peak(0.28, 0.4);
  assert.ok(snapAt > 0.28 && snapAt < 0.4, "the snap lives between the cock hold and the hit hold");
  const a = robot.buildRobot("zeta"), scrubbed = robot.buildRobot("zeta");
  applyJabberPose(a, "right", 0.44);
  applyJabberPose(a, "right", 0.8);
  applyJabberPose(scrubbed, "right", 0.8);
  assert.ok(a.rightArm.quaternion.angleTo(scrubbed.rightArm.quaternion) < 1e-7);
  assert.ok(a.rightFore.quaternion.angleTo(scrubbed.rightFore.quaternion) < 1e-7);
});

test("pit floor correction follows jabber soles without a cinematic sole override", () => {
  const { applyJabberPose } = load("attackPoses"), { resetSlapRig, slapSoleWorldY } = load("slapRig");
  const g = probe(["plantSoles", "soleWorldY"], { _wp: new THREE.Vector3() }); g.form = () => "stand";
  for (const kind of ["zeta", "epsilon", "gamma", "delta", "beta"]) for (const side of ["left", "right"]) {
    const u = body(kind);
    for (let frame = 0; frame <= 120; frame++) {
      resetSlapRig(u.rig); u.rig.root.position.y = 0.025;
      applyJabberPose(u.rig, side, frame / 120); g.plantSoles(u);
      const lo = Math.min(g.soleWorldY(u.rig.leftShin), g.soleWorldY(u.rig.rightShin));
      assert.ok(Math.abs(lo - 0.025) < 1e-5, kind + " sole below or hovering above floor");
    }
    resetSlapRig(u.rig); assert.equal(slapSoleWorldY(u.rig), null);
  }
});

test("resetting unused cinematic controls leaves detached debris transforms alone", () => {
  const { applyJabberPose } = load("attackPoses"), { resetSlapRig } = load("slapRig"), r = robot.buildRobot("zeta");
  applyJabberPose(r, "right", 0.44);
  const scene = new THREE.Scene(); scene.add(r.root); scene.attach(r.rightArm);
  r.rightArm.rotation.set(0.7, 0.4, 0.2); r.rightArm.position.set(4, 2, 3);
  const debris = []; r.rightArm.traverse(n => debris.push({ n, p: n.position.clone(), q: n.quaternion.clone() }));
  resetSlapRig(r);
  for (const b of debris) { assert.ok(b.n.position.distanceTo(b.p) < 1e-9); assert.ok(b.n.quaternion.angleTo(b.q) < 1e-7); }
});
