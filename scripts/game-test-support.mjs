// Load the game's mixed extensionless/explicit TS imports without changing
// production imports or needing a second bundler. Tests execute real modules.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../src/game/", import.meta.url));
const cache = new Map();
export const gameSource = name => readFileSync(resolve(root, name), "utf8");
export const transpile = code => ts.transpileModule(code, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;

export function gameModule(name) {
  const filename = resolve(root, name);
  if (cache.has(filename)) return cache.get(filename).exports;
  const mod = { exports: {} };
  cache.set(filename, mod);
  const compiled = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const localRequire = id => {
    if (!id.startsWith(".")) return require(id);
    let file = resolve(dirname(filename), id);
    if (file.endsWith(".json")) return JSON.parse(readFileSync(file, "utf8"));
    if (!extname(file)) file += ".ts";
    return gameModule(file);
  };
  new Function("module", "exports", "require", compiled)(mod, mod.exports, localRequire);
  return mod.exports;
}

const engine = ts.createSourceFile("engine.ts", gameSource("engine.ts"), ts.ScriptTarget.Latest, true);
const cls = engine.statements.find(n => ts.isClassDeclaration(n) && n.name?.text === "GameEngine");
export function engineMethods(names, bindings = {}) {
  // These small adapters became dependencies of existing probes. Execute the
  // production methods rather than stubbing sound routing, limb HP or shield paint.
  const helpers = ["snd", "sndU", "detachedPlayer", "tickHeadEscape", "carryMax", "paintShieldDoor", "noteSnap", "smokeBreak", "playerHammerMul", "tickHeadDump", "hammerCruise", "holdHammer", "renderScene", "onlyHeadTarget", "dropExtraShield", "limbVerb"];
  if (names.includes("controlPlayer")) helpers.push("stopOneArmCrawlAttack","oneArmCrawl");
  if (["startLunge","startStep","startUppercut"].some(name=>names.includes(name))) helpers.push("oneArmCrawl");
  if (helpers.includes("oneArmCrawl")) helpers.push("legs","arms","form");
  if (names.some(name => ["stopOneArmCrawlAttack", "controlPlayer", "driveArm", "tickArm"].includes(name))) {
    helpers.push("isProneHammerDump", "proneDumpFollowThrough");
  }
  if (names.includes("tickBossEncounter")) helpers.push("crushBossSlam");
  const body = [...new Set([...names, ...helpers])].map(name => {
    const method = cls.members.find(n => n.name?.getText(engine) === name);
    if (!method) throw Error("Missing engine method: " + name);
    return method.getText(engine);
  }).join("\n");
  const tuning = gameModule("tuning.ts");
  const kinds = gameModule("kinds.ts");
  bindings = { isHero: kinds.isHero, armVerb: gameModule("types.ts").armVerb, KIND_STATS: kinds.KINDS, HAMMER: tuning.HAMMER, SHIELD: tuning.SHIELD, ...bindings };
  if (names.some(name => name === "tickFx" || name === "makePickup" || name === "tickPickups")) {
    bindings = { ...gameModule("lootFloor.ts"), ...gameModule("floorPartPhysics.ts"), ...bindings };
  }
  // Only frame probes need document visibility. Supplying a fake global document
  // to every probe incorrectly selects the browser canvas texture path in Node.
  if (names.includes("frame") || names.includes("stepFrame")) bindings.document ??= { hidden: false };
  if (bindings.gameAudio) bindings.gameAudio = placedAudio(bindings.gameAudio);
  const Probe = new Function(...Object.keys(bindings), transpile("class Probe {" + body + "}") + "; return Probe;")(...Object.values(bindings));
  // Legacy combat probes omit renderer construction. Keep their VFX boundary
  // inert; joint-gas tests replace this with the real preallocated effect.
  Probe.prototype.jointGas = quietJointGas;
  // Renderer-free gameplay probes still execute draw's telemetry boundary.
  // Telemetry wiring is tested separately; this is not a GPU render test.
  if (names.includes("draw")) Probe.prototype.renderer = { info: { autoReset: true, reset() {}, render: { calls: 0, triangles: 0 } } };
  return Probe;
}

export const quietJointGas = { start() {}, startLimb() {}, startPiece() {}, tick() {}, stopOwner() {}, clear() {}, dispose() {} };

/** Preserve each test's cue spies; add the fluent positional API at the I/O boundary. */
export function placedAudio(cues) {
  return Object.assign(Object.create(cues), {
    // Existing gameplay probes spy on synthetic cue categories; the new sample
    // boundary retains that fallback category while dedicated audio tests run it.
    hammerSpinTick() {
      // Legacy engine probes spy on the original rotation cue category.
      return typeof cues.hammerSpinTick === "function" ? cues.hammerSpinTick() : cues.swing?.();
    },
    limbBreak(fallback = "sever") {
      if (typeof cues.limbBreak === "function") return cues.limbBreak(fallback);
      return cues[fallback]?.();
    },
    at(x, y, z) {
    if (typeof cues.at === "function") return cues.at(x, y, z) ?? this;
    this.lastPoint = { x, y, z };
    return this;
  } });
}
