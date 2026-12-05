import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const planning = gameModule("wavePlan.ts");
const planned = planning.planWave(42, 10);
const source = readFileSync(new URL("../src/game/engine.ts", import.meta.url), "utf8");
const staged = source.includes("private prepareNextWaveUnit(");
const methods = [
  "spawn", "kitAlpha", "kitBeta", "kitGamma", "spawnEnemy", "nextWave", "needsRunBossBefore",
  "clearEnemies", "disposeUnit", "makeUnitRig", "syncRoot", "uppercutYaw", "form", "arms", "legs",
  ...(staged ? ["waveKinds", "spawnWaveUnit", "prepareNextWaveUnit", "dropPendingWave"] : []),
];

function fixture(wave = 9) {
  const fx = [], bossStarts = [];
  const glyph = gameModule("renderResources.ts").keepRenderResource(new THREE.Texture());
  const E = engineMethods(methods, {
    THREE, ...gameModule("robot.ts"), ...gameModule("unit.ts"), ...gameModule("lookbook.ts"),
    ...gameModule("lookbookBake.ts"), ...gameModule("types.ts"), ...gameModule("auditMath.ts"),
    ...gameModule("tuning.ts"), ...planning, gameAudio: {}, nextId: 1,
    bakedZeta: JSON.parse(readFileSync(new URL("../src/game/lookbook/zeta.json", import.meta.url))),
    spawnFx(kind, x, z) { fx.push({ kind, x, z }); },
    MASTERMIND: gameModule("mastermind.ts").MASTERMIND,
    Mastermind: class { start(...args) { bossStarts.push(args); } },
  });
  return Object.assign(new E(), {
    wave, runSeed: 42, clearedRunBossBefore: 0, scene: new THREE.Scene(), enemies: [], skate: new Map(), pendingWave: null,
    glyphs: { texture: () => glyph },
    arena: { radius: 20 }, camYaw: 0.25, spawnT: 1,
    fx, bossStarts,
  });
}

function verifyReveal(e) {
  assert.equal(e.pendingWave, null);
  assert.equal(e.wave, 10);
  assert.equal(e.banner, "WAVE 10");
  assert.equal(e.bannerT, 2.2);
  assert.equal(e.spawnT, 0);
  assert.deepEqual(e.enemies.map(u => u.kind), planned);
  assert.equal(e.scene.children.length, planned.length);
  assert.ok(e.enemies.every(u => u.alive && u.rig.root.parent === e.scene));
  assert.deepEqual(e.fx, e.enemies.map(({ kind, x, z }) => ({ kind, x, z })));
}

if (!process.env.SEVER_WAVE_CPU_PROFILE) {
  test("staging does one real build per presentation call, off-scene until activation", () => {
    const e = fixture();
    for (let i = 0; i < 8; i++) {
      e.prepareNextWaveUnit();
      assert.equal(e.pendingWave.units.length, Math.min(i + 1, planned.length));
      assert.ok(e.pendingWave.units.every(u => u.rig.root.parent === null));
      assert.equal(e.enemies.length, 0);
      assert.equal(e.scene.children.length, 0);
      assert.equal(e.fx.length, 0);
    }
    const prepared = e.pendingWave.units.slice();
    e.spawn = () => { throw Error("reveal must not rebuild a prepared rig"); };
    e.nextWave();
    assert.deepEqual(e.enemies, prepared);
    verifyReveal(e);
    e.clearEnemies();
  });

  test("falling behind preparation or starting directly still reveals the complete wave", () => {
    for (const prepared of [0, 2]) {
      const e = fixture();
      for (let i = 0; i < prepared; i++) e.prepareNextWaveUnit();
      e.nextWave();
      verifyReveal(e);
      e.clearEnemies();
    }
  });

  test("cancelling clears dormant render resources and never starts the boss early", () => {
    const e = fixture(9);
    e.prepareNextWaveUnit();
    const u = e.pendingWave.units[0];
    let disposed = 0;
    u.rig.palette.armor.addEventListener("dispose", () => disposed++);
    assert.deepEqual(e.bossStarts, []);
    e.clearEnemies();
    assert.equal(disposed, 1);
    assert.equal(e.pendingWave, null);
    assert.equal(e.scene.children.length, 0);
    e.nextWave();
    assert.equal(e.bossStarts.length, 1);
    assert.deepEqual(e.bossStarts[0], [0.25, 20]);
    assert.equal(e.enemies.length, 5);
    e.clearEnemies();
    assert.equal(disposed, 1);
  });

  test("active enemies stop staging, and catch-up simulation does not run the staging hook", () => {
    const e = fixture();
    e.spawnEnemy("epsilon", 1, 1);
    e.prepareNextWaveUnit();
    assert.equal(e.pendingWave, null);
    e.clearEnemies();
    e.wave = 15;
    e.prepareNextWaveUnit();
    assert.equal(e.pendingWave, null, "the boss gate does not bake its successor early");
    const frame = source.slice(source.indexOf("private stepFrame("), source.indexOf("private fixed("));
    assert.match(frame, /!this\.testArena && !this\.bossMode && this\.spawnT > 0 && visibleSample/);
    assert.ok(frame.indexOf("this.prepareNextWaveUnit()") < frame.indexOf("while (this.acc >= FIXED"));
  });
} else {
  // CPU-only: real Three.js rig construction/grafting + wave activate, no GPU/RAF.
  // Teardown is intentionally outside both timings. Use a fresh process per variant.
  const e = fixture();
  const sample = [];
  for (let i = 0; i < 400; i++) {
    e.wave = 9;
    e.fx.length = 0;
    const times = [];
    const time = (run) => {
      const start = performance.now();
      run();
      times.push(performance.now() - start);
    };
    if (staged) {
      for (let step = 0; step < planned.length; step++) time(() => e.prepareNextWaveUnit());
    }
    time(() => e.nextWave());
    verifyReveal(e);
    sample.push({ peak: Math.max(...times), reveal: times.at(-1), total: times.reduce((sum, t) => sum + t, 0) });
    e.clearEnemies();
  }
  const stats = key => {
    const a = sample.slice(25).map(s => s[key]).sort((a, b) => a - b);
    const pct = n => Number(a[Math.ceil(a.length * n) - 1].toFixed(4));
    return { p50: pct(.5), p95: pct(.95), p99: pct(.99) };
  };
  console.log(JSON.stringify({ staged, cold: sample[0], warm: { peak: stats("peak"), reveal: stats("reveal"), total: stats("total") } }));
}
