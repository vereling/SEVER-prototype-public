import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const {EjectEffects}=gameModule("ejectEffects.ts");
const robot = gameModule("robot.ts");
const resources = gameModule("renderResources.ts");
const unit = gameModule("unit.ts");
const { KINDS } = gameModule("kinds.ts");
const { EJECT } = gameModule("tuning.ts");

function fixture(screen = "title") {
  const C = engineMethods([
    "fixed", "tickTitleBrawl", "popEject", "tickHusks", "explodeHusk", "tickFx",
    "spawnEjectBoom", "tickEjectBooms",
  ], {
    THREE, ...robot, ...resources, ...unit, EJECT,
    noteVerb() {}, gameAudio: { glass() {}, explode() {}, ejectBoom() {} },
    _limb: new THREE.Vector3(), _fwd: new THREE.Vector3(),
    _bouncePos: { x: 0, z: 0 }, _bounceVel: { vx: 0, vz: 0 },
  });
  const g = Object.assign(new C(), {
    screen, scene: new THREE.Scene(), enemies: [], husks: [], debris: [],
    sparks: [], bankClaims: [], testArena: true, spawnT: 0, trauma: 0,
    comboT: 0, bannerT: 0, huntSlow: 0, titleCurtain: 0, blasts: [],
    booms: [], impactFlashes: [],
    hasBody() { return Boolean(this.player.rig.root.parent); },
    froze: () => false,
    splashEject(x, z) { this.blasts.push({ x, z }); },
  });
  // Keep the real fixed-step routing, ejection, fuse, blast/debris lifetime and
  // render-resource disposal. Isolate them from input, unrelated AI and audio.
  for (const name of [
    "restoreSimPoses", "tickPairStops", "controlAi", "controlPlayer", "resolveWorld",
    "separateUnits", "tickAttacks", "tickGammaAim", "animateUnit", "stashPose",
    "tickLaser", "tickBossBeams", "tickBossEncounter", "poseBossCarry", "separateBossFists", "tickPickups", "tickImpactFlashes", "flushLightBank", "flushEdgeLights",
    "titleFill", "cancelWind", "resetLaser", "hideHipBalls", "hideWaist", "paintHeat",
    "addFloater", "startRam", "pushHud", "puffSteam", "burst", "pinDebris", "bounceXZ", "popLoose",
  ]) g[name] = () => {};
  g.ejectEffects = new EjectEffects(g.scene);
  g.newPlayer = () => {
    if (g.player) robot.disposeRobot(g.player.rig);
    const rig = robot.buildRobot("zeta");
    g.scene.add(rig.root);
    g.player = {
      rig, kind: "zeta", x: 3, z: -2, alive: true,
      limbs: unit.copyLimbs(KINDS.zeta.hp, "zeta"),
      left: unit.idleArm(false), right: unit.idleArm(false),
    };
  };
  g.newPlayer();
  g.advance = seconds => {
    for (let frame = 0; frame < Math.round(seconds * 60); frame++) g.fixed(1 / 60, 0, 0);
  };
  return g;
}

for (const screen of ["title", "playing"]) {
  test(`ejected bodies in ${screen} explode once after their fuse and leave no standing parts`, () => {
    const g = fixture(screen);
    g.popEject(g.player);
    assert.equal(g.husks.length, 1);
    const parts = [...g.husks[0].parts];
    assert.equal(parts.length, 5);
    assert.ok(parts.every(part => part.parent === g.scene));

    g.advance(0.5);
    assert.ok(Math.abs(g.husks[0].fuse - (EJECT.fuseSec - 0.5)) < 1e-9);
    assert.equal(g.blasts.length, 0, "body must stay until its fuse expires");

    g.advance(EJECT.fuseSec - 0.5 + 1 / 60);
    assert.equal(g.husks.length, 0, "title AI must not leave a frozen ejected body");
    assert.deepEqual(g.blasts, [{ x: 3, z: -2 }]);
    assert.equal(g.debris.length, parts.length, "preserve the normal explosion effect");
    assert.ok(g.debris.every(d => d.spent && parts.includes(d.obj)));

    g.advance(2.1);
    assert.equal(g.debris.length, 0);
    assert.ok(parts.every(part => part.parent === null));
    assert.equal(g.scene.children.length, 2, "only the live player and fixed effect pool remain");
    assert.equal(g.blasts.length, 1);
    robot.disposeRobot(g.player.rig);
  });
}

test("pausing freezes the ejection fuse; resuming continues without a duplicate explosion", () => {
  const g = fixture("playing");
  g.popEject(g.player);
  g.advance(0.5);
  const remaining = g.husks[0].fuse;
  g.screen = "paused";
  g.advance(5);
  assert.equal(g.husks[0].fuse, remaining);
  assert.equal(g.blasts.length, 0);
  g.screen = "playing";
  g.advance(remaining + 1 / 60);
  assert.equal(g.husks.length, 0);
  assert.equal(g.blasts.length, 1);
  g.advance(2.1);
  assert.equal(g.debris.length, 0);
  robot.disposeRobot(g.player.rig);
});

test("repeated title ejections never accumulate standing bodies or expired debris", () => {
  const g = fixture();
  for (let cycle = 0; cycle < 24; cycle++) {
    g.newPlayer();
    g.popEject(g.player);
    g.advance(EJECT.fuseSec + 2.1);
    assert.equal(g.husks.length, 0, `standing body retained in cycle ${cycle}`);
    assert.equal(g.debris.length, 0, `expired debris retained in cycle ${cycle}`);
    assert.equal(g.scene.children.length, 2);
    assert.equal(g.blasts.length, cycle + 1);
  }
  robot.disposeRobot(g.player.rig);
});
