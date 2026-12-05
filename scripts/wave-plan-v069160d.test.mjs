import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const plan = gameModule("wavePlan.ts");
const { Mastermind, bossStandTime } = gameModule("mastermind.ts");
const { BossEncounter } = gameModule("bossEncounter.ts");

test("rosters obey every inclusive boundary, independently of request order and other random draws", () => {
  const seed = 0x5475bec9;
  const bands = [[1,1],[2,2],[3,3],[4,4],[5,5],[6,5],[10,5],[11,6],[15,6],
    [16,7],[20,7],[21,8],[30,8],[31,9],[40,9],[41,10],[101,10],[1_000_000,10]];
  for (const [number, count] of bands) {
    const first = plan.planWave(seed, number);
    assert.equal(first.length, count);
    Math.random();
    plan.planWave(seed, number + 1);
    assert.deepEqual(plan.planWave(seed, number), first);
  }
  const allowed = ["alpha", "beta", "delta", "epsilon", "gamma"];
  const seen = new Set(Array.from({ length: 40 }, (_, i) => plan.planWave(seed, 6 + i)).flat());
  assert.deepEqual([...seen].sort(), allowed);
  assert.notDeepEqual(plan.planWave(seed, 42), plan.planWave(seed + 1, 42));
  assert.notDeepEqual(plan.planWave(seed, 42), plan.planWave(seed, 42 + 0x1_0000_0000));
  assert.deepEqual([16, 31, 46, 61, 76, 15_000_001].map(plan.hasBossBeforeWave), Array(6).fill(true));
  assert.ok([NaN, -14, 1, 10, 11, 15, 16.5, 17, 21, 30, 45, 51, 60, 62].every(n => !plan.hasBossBeforeWave(n)));
});

test("the real Mastermind renderer holds the red glow, then releases the passive body", () => {
  const mm = new Mastermind(new THREE.Scene());
  const player = new THREE.Vector3(0, 0, 0);
  mm.start(.4, 20);
  for (let i = 0; i < 240; i++) mm.update(.1, player, true, null, true);
  assert.equal(mm.body.visible, false);
  assert.equal(mm.atmosphere.uniforms.glow.value, 1);
  assert.ok(mm.elapsed < bossStandTime());
  for (let i = 0; i < 100; i++) mm.update(.1, player, true);
  assert.equal(mm.body.visible, true);
  assert.ok(mm.elapsed >= bossStandTime());
  assert.equal(mm.encounter, null);
  mm.dispose();
});

test("defeat finishes recurring encounters without replacing the run, then stages the original successor roster", () => {
  const sounds = [];
  const E = engineMethods(["waveKinds", "needsRunBossBefore", "nextWave", "prepareNextWaveUnit",
    "dropPendingWave", "beginBossFight", "finishRunBoss", "restartCurrentMode",
    "tickBossEncounter"], {
    ...plan, BossEncounter, Mastermind, bossStandTime,
    gameAudio: {
      pauseRunMusic: () => sounds.push("pause"), prepareRunMusicAfterBoss: () => sounds.push("prepare"),
      advanceRunMusicAfterBoss: () => sounds.push("advance"),
      stopBossConsume() {},
    },
    spawnFx() {}, input: { useDown:false, useEdge:false },
  });
  const player = { alive:true, rig:{root:{position:new THREE.Vector3()}}, limbs:{torso:{attached:true,hp:78}},
    yaw:0, downT:0, dodgeT:0, slamT:0 };
  const loot = [{enemyFood:true}];
  const fakeBoss = { active:false, elapsed:0, stage:{position:new THREE.Vector3(1,0,1)},
    start() { this.active = true; this.elapsed = 0; },
    update() {}, setBeamHits() {}, stolenArmContact() { return null; },
    stop() { this.active = false; }
  };
  const e = Object.assign(new E(), {
    wave:20, runSeed:123456, clearedRunBossBefore:0, runBossBefore:null, bossMode:false, testArena:false,
    mastermind:fakeBoss, bossAttack:{reset(){}},
    bossFeeding:{reset(){},ignored:new Set()}, bossChunks:{clear(){}}, handleBossChunkInput(){}, bossRoutes:new Map(), arena:{radius:20},
    screen:"playing", player, enemies:[], pickups:loot, debris:[], scene:{add(){}}, camYaw:.7,
    kills:14, score:5276, pendingWave:null,
    clearEnemies(){this.dropPendingWave();this.enemies.length = 0;}, spawnBossDoors(){}, pushHud(){},
    bossPickupOffer(){return null;}, spawnWaveUnit(kind){return {kind,rig:{root:{}}};}, disposeUnit(){},
    startBoss(){this.restarted="boss";}, startRun(){this.restarted="run";},
  });
  for (const [current, next, size] of [[15,16,7],[30,31,9],[45,46,10],[60,61,10],[75,76,10]]) {
    e.wave = current;
    e.clearEnemies();
    e.prepareNextWaveUnit();
    assert.equal(e.pendingWave, null);
    const state = player.limbs.torso.hp;
    e.nextWave();
    assert.equal(e.bossMode,true);
    assert.equal(e.wave,current);
    assert.equal(e.runBossBefore,next);
    assert.equal(e.enemies.length,0);
    e.restartCurrentMode();
    assert.equal(e.restarted,"run");
    e.bossEncounter.enter("defeat");
    e.tickBossEncounter(1/60);
    assert.equal(e.bossMode,true,"fade begins before the defeat animation ends");
    assert.equal(sounds.at(-1),"advance");
    e.tickBossEncounter(1/60);
    e.bossEncounter.time=e.bossEncounter.duration;
    e.tickBossEncounter(1/60);
    assert.equal(e.bossMode,false);
    assert.equal(e.screen,"playing");
    assert.equal(e.player,player);
    assert.equal(player.limbs.torso.hp,state);
    assert.equal(e.pickups,loot);
    assert.deepEqual([e.score,e.kills,e.runSeed],[5276,14,123456]);
    for (let i = 0; i < size; i++) e.prepareNextWaveUnit();
    const prepared = e.pendingWave.units.slice();
    e.nextWave();
    assert.equal(e.wave,next);
    assert.deepEqual(e.enemies,prepared);
    assert.deepEqual(e.enemies.map(u=>u.kind),plan.planWave(e.runSeed,next));
    assert.equal(e.bossMode,false);
  }
  assert.deepEqual(sounds, Array.from({length:5},()=>["prepare","advance"]).flat());
  e.wave=0;
  e.bossMode=true;
  e.runBossBefore=null;
  e.restartCurrentMode();
  assert.equal(e.restarted,"boss");
});
