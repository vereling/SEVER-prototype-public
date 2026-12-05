import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as THREE from "three";
import { gameModule } from "./game-test-support.mjs";

// Execute the real draw method. Ensure rendering changes cannot borrow camera
// focus from Mastermind or skip the effect merely because reduced motion is on.
const source = ts.createSourceFile(
  "engine.ts",
  readFileSync(new URL("../src/game/engine.ts", import.meta.url), "utf8"),
  ts.ScriptTarget.Latest,
  true,
);
const cls = source.statements.find(
  (n) => ts.isClassDeclaration(n) && n.name?.text === "GameEngine",
);
const draw = ["draw", "renderScene"].map(name=>cls.members.find((n) => n.name?.getText(source) === name).getText(source)).join("\n");
const js = ts.transpileModule("class Probe {" + draw + "}", {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;
test("draw centers the globe on the player, tags the complete boss including reparented arms and supports pause/reduced motion", () => {
  const look = {
    set(x, y, z) {
      return { x, y, z };
    },
  };
  const Probe = new Function("_look", "gameAudio", "THREE", "FIXED", js + "; return Probe;")(look, {updateLimbBreaks(){}}, THREE, 1 / 60),
    g = new Probe();
  let config, root, enabledAtDraw, bloomAtDraw;
  const bloom = { enabled: true };
  Object.assign(g, {
    renderer: { info: { autoReset: true, reset() {}, render: { calls: 0, triangles: 0 } } },
    acc: 0,
    hasBody: () => false,
    rollPresentation: new (gameModule("rollPresentation.ts").RollPresentation)(),
    getupPresentation: new (gameModule("getupPresentation.ts").GetupPresentation)(),
    jointGas: new (gameModule("jointGas.ts").JointGasEffects)(new THREE.Scene()),
    player: { x: 8, y: 4, z: -2 },
    mastermind: { active: true, body: { visible: true }, group: {} },
    focusGlobe: { size: 3.5, softness: 18, blur: 18 },
    dofOn: true,
    smaaOn: true,
    reducedMotion: false,
    screen: "playing",
    updateMotionTrails() {},
    bossPass: {
      configure(v) {
        root = v;
      },
    },
    dofPass: {
      configure(...v) {
        config = v;
      },
    },
    smaaPass: {},
    composer: {
      passes: [{}, bloom],
      render() {
        enabledAtDraw = g.dofPass.enabled;
        bloomAtDraw = bloom.enabled;
      },
    },
  });
  g.draw();
  assert.deepEqual(config[1], { x: 8, y: 5.3, z: -2 });
  // The body hierarchy loses a severed arm; only the complete group retains it.
  assert.equal(config[2], g.mastermind.group);
  assert.equal(root, g.mastermind.group);
  for (const screen of ["playing", "paused"]) {
    g.screen = screen;
    g.reducedMotion = true;
    g.draw();
    assert.equal(enabledAtDraw, true);
    assert.equal(bloomAtDraw, false);
    assert.equal(bloom.enabled, true);
  }
  g.dofOn = false;
  g.draw();
  assert.equal(enabledAtDraw, false);
  assert.equal(root, g.mastermind.group);
  g.mastermind.body.visible = false;
  g.dofOn = true;
  g.draw();
  assert.equal(root, g.mastermind.group, "the horizon color layer still draws");
  assert.equal(config[2], null, "the invisible solid body does not require the boss depth pass");
  g.mastermind.active = false;
  g.dofOn = true;
  g.screen = "garage";
  g.draw();
  assert.equal(enabledAtDraw, false);
  assert.equal(root, null);
  assert.equal(config[2], null);
});
