import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import ts from "typescript";
import { engineMethods, gameModule, gameSource, transpile } from "./game-test-support.mjs";

const tuning = gameModule("tuning.ts"), types = gameModule("types.ts");
const kinds = gameModule("kinds.ts"), unit = gameModule("unit.ts");
const look = gameModule("lookbook.ts"), math = gameModule("auditMath.ts");
const gameAudio = new Proxy({}, { get: () => () => {} });

function deltaFixture() {
  const C = engineMethods([
    "controlAi", "tickAlphaPartLoss", "tryJabberLock", "idleJabber", "limbVerb", "armIsSword",
    "controlDeltaHeaded", "controlAlphaHeaded", "unitHasLaser", "pickDeltaHammer", "deltaHammerDown", "aiCanCommit", "anyArm",
    "driveArm", "startPress", "tickArm", "cookArm", "riseHeat", "heatHoldCap",
    "feintWind", "releaseWind", "launchHeavy", "attackDur", "arms", "isHeadless",
    "titleZeta", "hammerOn", "deltaHasHammer", "startDeltaWind", "windHammers", "deltaDumpOpen", "crossedPhase", "windArmor", "hammerCommit", "headedRange", "legs",
  ], { THREE, ...tuning, ...types, ...kinds, ...math, ...gameModule("combat.ts"),
    ...gameModule("motor.ts"), ...gameModule("motion.ts"),
    gameAudio, noteVerb() {}, _limb: new THREE.Vector3(), limbWorldPos() {} });
  const g = new C();
  const u = { kind: "delta", alive: true, x: 0, y: 0, z: 0, vx: 0, vz: 0, stun: 0, aiLock: 0, shoveT: 0, dodgeT: 0,
    limbs: unit.copyLimbs(kinds.KINDS.delta.hp, "delta"),
    left: unit.idleArm(true), right: unit.idleArm(true), leftKick: unit.idleKick(), rightKick: unit.idleKick(),
    rig: { leftArm: {}, rightArm: {} } };
  const launches = [], states = new Set();
  let walked = 0;
  Object.assign(g, { screen: "playing", huntSlow: 0,
    player: { alive: true, x: 0, y: 0, z: 1.3, left: unit.idleArm(), right: unit.idleArm() },
    aiFocus() { return this.player; }, tickKnockdown() {}, steerYaw() {},
    usesAlphaBrain: () => false, controlAlphaHold: () => false, controlAlphaPats: () => false,
    tickLunge: () => false, moveSpeed: () => 1.4, moveClipped() {}, tickGravity() {}, syncRoot() {},
    driveHeaded() { walked++; }, startUppercut(body) { launches.push(body.left.kind === "heavy" ? "left" : "right"); },
    resolveSpinHit() {}, resolveHits: () => true, paintHeat() {}, wearLimb() {}, puffSteam() {},
    overheatLimb() { assert.fail("ordinary hammer cycle must not overheat"); },
  });
  const step = (dist = 1.3, dt = 1 / 60) => {
    g.player.z = dist;
    g.controlAi(u, dt);
    states.add(u.left.kind);
    if (u.left.kind === "wind" || u.right.kind === "wind") {
      assert.equal(g.windArmor(u), true, "headed Delta retains armor while advancing its hold");
    }
    g.tickArm(u, u.left, dt, false);
    g.tickArm(u, u.right, dt, false);
  };
  return { g, u, step, launches, states, walked: () => walked };
}

test("headed Delta advances press -> wind -> release, then uses the other hammer", () => {
  const { u, step, launches, states, walked } = deltaFixture();
  for (let i = 0; i < 360 && launches.length < 2; i++) step();
  assert.deepEqual(launches, ["left", "right"]);
  for (const state of ["press", "wind", "heavy"]) assert.ok(states.has(state), state);
  assert.ok(walked() > 20);
  assert.equal(u.aiLock, 0, "headed launch must not add the headless two-second lock");
});

test("headed Delta feints a short missed wind and releases only within reach", () => {
  const { u, step, launches } = deltaFixture();
  for (let i = 0; i < 15; i++) step();
  assert.equal(u.left.kind, "wind");
  step(16);
  assert.equal(u.left.kind, "idle");
  assert.deepEqual(launches, []);
  for (let i = 0; i < 80; i++) step(3);
  assert.equal(launches.length, 0, "hold while closing, do not dump out of reach");
  for (let i = 0; i < 30 && !launches.length; i++) step(1.3);
  assert.equal(launches.length, 1);
});

test("a distant Delta heats exactly like Roger, then dumps before redline and cannot immediately re-wind", () => {
  const {g,u,step,launches}=deltaFixture();
  const dt=1/60;
  for(let i=0;i<20&&u.left.kind!=="wind";i++)step(4,dt);
  assert.equal(u.left.kind,"wind");
  const roger={
    ...u,kind:"zeta",limbs:unit.copyLimbs(kinds.KINDS.zeta.hp,"zeta"),
    left:unit.idleArm(true),right:unit.idleArm(),
  };
  roger.limbs.leftArm.source="delta";
  Object.assign(roger.left,{kind:"wind",heat:u.left.heat,windup:u.left.windup,windAngle:u.left.windAngle});
  roger.limbs.leftArm.heat=u.limbs.leftArm.heat;
  for(let i=0;i<481&&!launches.length;i++){
    step(4,dt);
    g.tickArm(roger,roger.left,dt,true);
    assert.equal(u.left.heat,roger.left.heat);
    assert.equal(u.limbs.leftArm.heat,roger.limbs.leftArm.heat);
  }
  assert.deepEqual(launches,["left"]);
  assert.equal(roger.left.kind,"wind","Roger still owns the release decision");
  assert.ok(u.left.heat>=.9375&&u.left.heat<.95);
  assert.equal(u.left.kind,"heavy");
  for(let i=0;i<180&&u.left.kind==="heavy";i++)step(4,dt);
  assert.equal(u.left.kind,"idle");
  assert.ok(u.aiLock>=.65-1e-9);
  for(let i=0;i<35;i++){
    step(4,dt);
    assert.ok([u.left,u.right].every(arm=>arm.kind==="idle"));
  }
  for(let i=0;i<10&&u.right.kind==="idle";i++)step(4,dt);
  assert.ok(["press","wind"].includes(u.right.kind));
});

test("a blind Delta's two hammers release in sequence before either overheats",()=>{
  const {g,u}=deltaFixture();
  u.limbs.head.attached=false;
  const dt=1/60, strikes=[];
  g.startUppercut=()=>{};
  g.startDeltaWind(u);
  for(let i=0;i<500&&strikes.length<2;i++){
    for(const [side,arm] of [["left",u.left],["right",u.right]]){
      const before=arm.kind;
      g.tickArm(u,arm,dt,false);
      if(before==="wind"&&arm.kind==="heavy")strikes.push({side,i,heat:arm.heat});
    }
  }
  assert.deepEqual(strikes.map(s=>s.side),["left","right"]);
  assert.ok(strikes[1].i-strikes[0].i>=23,"second hammer should wait for first attack");
  assert.ok(strikes.every(s=>s.heat<1&&s.heat>=.9375));
  u.left.kind=u.right.kind="idle";
  g.startDeltaWind(u);
  assert.equal(u.left.kind,"idle");
  assert.equal(u.right.kind,"idle");
});

test("new Delta holds still respect other attacks and interruption guards", () => {
  for (const block of [u => u.stun = 1, u => u.aiLock = 1, u => u.shoveT = 1,
    u => u.leftKick.kind = "kick", u => u.right.kind = "jab"]) {
    const { g, u } = deltaFixture();
    block(u);
    g.controlDeltaHeaded(u, 1 / 60, 0, 1, 1.3, 1.32, 1.4);
    assert.equal(u.left.kind, "idle");
  }
  for (const field of ["stun", "aiLock", "shoveT"]) {
    const { g, u } = deltaFixture();
    Object.assign(u.left, { kind: "press", t: 0.2 }); u[field] = 1;
    g.controlDeltaHeaded(u, 1 / 60, 0, 1, 1.3, 1.32, 1.4);
    assert.equal(u.left.kind, "press");
  }
});

test("a severed hammer is not driven and a hammerless Delta retains its jab route", () => {
  const { g, u } = deltaFixture();
  u.limbs.leftArm.attached = false;
  g.controlDeltaHeaded(u, 1 / 60, 0, 1, 1.3, 1.32, 1.4);
  assert.equal(u.left.kind, "idle"); assert.equal(u.right.kind, "press");
  u.right.kind = "idle"; u.limbs.rightArm.arm = "punch";
  let jabs = 0; g.jabReady = () => true; g.beginAttack = () => jabs++;
  g.controlDeltaHeaded(u, 1 / 60, 0, 1, 1.3, 1.32, 1.4);
  assert.equal(jabs, 1);
});

test("the full AI route retains 137g Alpha hammer advance and headless Delta's separate controller", () => {
  const alpha = deltaFixture(); alpha.u.kind = "alpha"; alpha.u.left.kind = "wind";
  alpha.g.controlAi(alpha.u, 1 / 60);
  assert.equal(alpha.walked(), 1); assert.equal(alpha.g.windArmor(alpha.u), true);
  const delta = deltaFixture(); delta.u.limbs.head.attached = false; delta.u.headlessT = 1;
  let headless = 0; delta.g.controlHeadless = () => headless++;
  delta.g.controlAi(delta.u, 1 / 60);
  assert.equal(headless, 1); assert.equal(delta.walked(), 0);
});

// Execute the actual garage methods without constructing a WebGL renderer.
const garageSource = ts.createSourceFile("garage.ts", gameSource("garage.ts"), ts.ScriptTarget.Latest, true);
const garageClass = garageSource.statements.find(n => ts.isClassDeclaration(n) && n.name?.text === "GarageSession");
const garageMethods = ["adoptProject", "boot", "loadFile", "setSelectedXf", "storeSelected", "selectedObject",
  "setHold", "deleteShot", "reset", "applySnap", "save", "saveShot"];
const garageBody = garageMethods.map(name => garageClass.members.find(n => n.name?.getText(garageSource) === name).getText(garageSource)).join("\n");

function garageFixture() {
  const pending = [], saved = [];
  let local = null;
  const bindings = { ...look, loadLocal: () => local,
    loadProject: kind => new Promise(resolve => pending.push({ kind, resolve })),
    saveLocal: book => saved.push(structuredClone(book)), saveProject: async () => true,
    captureShotJoints: () => ({ torso: { rx: 0, ry: 0, rz: 0 } }), DUMP_APEX_T: 0.22,
  };
  const C = new Function(...Object.keys(bindings), transpile(`class Probe {${garageBody}}`) + "; return Probe;")(...Object.values(bindings));
  const g = new C(), mesh = new THREE.Group();
  Object.assign(g, { kind: "beta", book: look.emptyLookbook("beta"), bookToken: 0, poseHeld: false,
    layer: "model", selected: "shield", clip: "dump", clipT: 0.2, playing: false, status: "Editing",
    parts: new Map([["shield", mesh]]), joints: new Map(), rest: new Map([["shield", look.readXf(mesh)]]),
    dirty() {}, paintSelect() {}, scheduleHistory() {}, pushHistory() {}, captureJointRest() {}, applyHold() {},
    useBook(book) { this.book = book; }, clipT01: () => 0.22, poseKey: () => "dump:0.22:0",
  });
  const project = (kind = "beta", x = 2) => ({ ...look.emptyLookbook(kind), updatedAt: "2026-10-03T23:00:00Z",
    parts: { shield: { ...look.readXf(mesh), x } } });
  const start = mode => mode === "auto" ? g.adoptProject(g.kind) : mode === "boot" ? g.boot() : g.loadFile();
  const finish = async (index = 0, book = project()) => { pending[index].resolve(book); await new Promise(resolve => setImmediate(resolve)); };
  return { g, mesh, pending, saved, project, start, finish, setLocal: book => local = book };
}

for (const mode of ["auto", "boot", "file"]) {
  test(`garage ${mode}: loads normally but preserves numeric model edits made during loading`, async () => {
    const fresh = garageFixture(); fresh.start(mode); const book = fresh.project();
    await fresh.finish(0, book); assert.equal(fresh.g.book, book);
    const f = garageFixture(); f.start(mode);
    f.g.setSelectedXf({ x: 99 });
    await f.finish();
    assert.equal(f.g.book.parts.shield.x, 99);
    assert.equal(f.mesh.position.x, 99);
    assert.equal(f.saved.length, 0, "stale explicit loads must not replace browser storage");
  });
  test(`garage ${mode}: a response for an old character cannot replace the new character`, async () => {
    const f = garageFixture(); f.start(mode);
    f.g.kind = "gamma"; f.g.book = look.emptyLookbook("gamma");
    await f.finish(); assert.equal(f.g.book.kind, "gamma"); assert.equal(f.saved.length, 0);
  });
}

test("garage ignores an older response even when both requests are for the same character", async () => {
  const f = garageFixture(); f.start("auto"); f.start("file");
  const chosen = f.project("beta", 7);
  await f.finish(1, chosen); await f.finish(0);
  assert.equal(f.g.book, chosen); assert.equal(f.saved.length, 1);
});

test("garage hold, snapshot, deletion, reset, save and undo invalidate pending loads", async () => {
  const edits = [
    g => g.setHold("arm", { rx: 1 }),
    g => g.saveShot(),
    g => g.deleteShot("old"),
    g => g.reset(),
    g => g.save(),
    g => g.applySnap({ kind: "beta", book: look.emptyLookbook("beta"), layer: "model", clip: "dump",
      clipT: 0, selected: "shield", parts: {}, joints: {} }),
  ];
  for (const edit of edits) {
    const f = garageFixture(); f.g.holdTarget = "shield"; f.start("auto");
    await edit(f.g); const edited = structuredClone(f.g.book);
    await f.finish(); assert.deepEqual(f.g.book, edited);
  }
});

test("a new explicit garage load after an edit still applies; fresh browser saves win automatic loading", async () => {
  const f = garageFixture(); f.start("auto"); f.g.setSelectedXf({ x: 99 }); f.start("file");
  const chosen = f.project("beta", 5); await f.finish(1, chosen); await f.finish(0);
  assert.equal(f.g.book, chosen);
  for (const mode of ["auto", "boot"]) {
    const b = garageFixture(); b.start(mode);
    const local = { ...b.project(), updatedAt: "2026-10-04T00:00:00Z" }; b.setLocal(local);
    await b.finish(); assert.equal(b.g.book, local);
  }
});

test("headed Delta waits for a hot mounted hammer to cool or picks the cool arm",()=>{
 const {g,u,step}=deltaFixture();
 u.limbs.leftArm.heat=.82;
 assert.equal(g.pickDeltaHammer(u).id,"rightArm");
 u.limbs.rightArm.heat=.82;
 assert.equal(g.pickDeltaHammer(u),null);
 step();assert.equal(u.left.kind,"idle");assert.equal(u.right.kind,"idle");
 for(let i=0;i<45;i++)step();
 assert.ok([u.left,u.right].some(a=>a.kind!=="idle"),"resumes after cooling");
});

test("headed emergency dump reads mounted heat and does not wait on the other hand",()=>{
 const {g,u}=deltaFixture();
 Object.assign(u.left,{kind:"wind",windAngle:1});
 Object.assign(u.right,{kind:"wind",windAngle:1,heat:.975});
 u.limbs.rightArm.heat=.99;
 g.tickArm(u,u.right,1/60,false);
 assert.equal(u.right.kind,"heavy");
 assert.ok(u.right.heat<1);
 assert.equal(u.left.kind,"wind");
});
