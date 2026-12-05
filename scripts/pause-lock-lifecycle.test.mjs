import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { gameModule } from "./game-test-support.mjs";
const {invalidateLocalLookbooks} = gameModule("lookbook.ts");

const readGame = (name) => readFileSync(new URL(`../src/game/${name}`, import.meta.url), "utf8");
const transpile = (source) => ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const helpers = await import(`data:text/javascript;base64,${Buffer.from(transpile(readGame("pauseLock.ts"))).toString("base64")}`);

// Execute the actual engine lifecycle methods without constructing WebGL.
// Only browser/renderer dependencies are stubbed; the lock logic is not copied.
const source = ts.createSourceFile("engine.ts", readGame("engine.ts"), ts.ScriptTarget.Latest, true);
const engine = source.statements.find((node) => ts.isClassDeclaration(node) && node.name?.text === "GameEngine");
const names = ["resume", "pause", "tryLock", "wantsLock", "cancelLock", "dispose"];
const methods = names.map((name) => {
  const method = engine.members.find((node) => node.name?.getText(source) === name);
  assert.ok(method, `GameEngine.${name} must exist`);
  return method.getText(source);
});
const createEngine = new Function("input", "document", "window", "gameAudio", "invalidateLocalLookbooks", ...Object.keys(helpers),
  `${transpile(`class LifecycleProbe { ${methods.join("\n")} }`)}\nreturn LifecycleProbe;`);
const flush = () => new Promise((resolve) => setImmediate(resolve));

function fixture() {
  const input = { pauseHeld: false, detach() {} };
  const document = {
    pointerLockElement: null,
    exitPointerLock() { this.pointerLockElement = null; },
    removeEventListener() {},
  };
  const Probe = createEngine(input, document, { removeEventListener() {} }, {clearLimbBreaks(){}}, invalidateLocalLookbooks, ...Object.values(helpers));
  const game = new Probe();
  const requests = [];
  const canvas = {
    focus() {},
    removeEventListener() {},
    requestPointerLock(options) {
      return new Promise((resolve, reject) => requests.push({
        kind: options ? "initial" : "fallback",
        grant() { document.pointerLockElement = canvas; resolve(); },
        reject,
      }));
    },
  };
  Object.assign(game, {
    bootAbort: new AbortController(), glyphs: {dispose(){}},
    screen: "paused", disposed: false, lockGen: 0, lockPending: false, canvas,
    pushHud() {}, clearUnits() {}, ro: { disconnect() {} },
    renderer: { setAnimationLoop() {}, dispose() {} },
    ejectEffects: { dispose() {} },
    jointGas: { dispose() {} },
    motionTrails: { dispose() { game.motionDisposed = true; } },
  });
  game.resume();
  game.tryLock();
  return { game, document, canvas, requests };
}

test("dispose releases a delayed initial grant even when screen still says playing", async () => {
  const { game, document, requests } = fixture();
  game.dispose();
  requests[0].grant();
  await flush();
  assert.equal(game.disposed, true);
  assert.equal(game.screen, "playing");
  assert.equal(document.pointerLockElement, null);
  assert.equal(requests.length, 1);
});

test("dispose releases a delayed fallback grant", async () => {
  const { game, document, requests } = fixture();
  requests[0].reject(new Error("raw mouse input unavailable"));
  await flush();
  assert.equal(requests[1].kind, "fallback");
  game.dispose();
  requests[1].grant();
  await flush();
  assert.equal(document.pointerLockElement, null);
});

test("dispose prevents a fallback after delayed rejection", async () => {
  const { game, document, requests } = fixture();
  game.dispose();
  requests[0].reject(new Error("lock denied"));
  await flush();
  assert.equal(requests.length, 1);
  assert.equal(document.pointerLockElement, null);
});

test("a live engine keeps a granted lock and avoids duplicate pending requests", async () => {
  const { game, document, canvas, requests } = fixture();
  game.tryLock();
  assert.equal(requests.length, 1);
  requests[0].grant();
  await flush();
  assert.equal(document.pointerLockElement, canvas);
  assert.equal(game.lockPending, false);
});
