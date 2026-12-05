import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { gameModule } from "./game-test-support.mjs";

const { Mastermind } = gameModule("mastermind.ts");
const { BossEncounter } = gameModule("bossEncounter.ts");
const { bossBeamPhase, BOSS_BEAM } = gameModule("bossBeam.ts");
const front = new T.Vector3(0, 0, -1), player = new T.Vector3(5, 0, -12);
const point = (o) => o.getWorldPosition(new T.Vector3());
const angle = (o) => o.getWorldQuaternion(new T.Quaternion());
const fixture = () => {
  const boss = new Mastermind(new T.Scene()), e = new BossEncounter(true);
  boss.start(0, 19.1); boss.elapsed = 19;
  boss.encounter = e;
  const place = (phase, time, frame = null) => {
    if (e.phase !== phase) e.enter(phase);
    e.time = time; boss.update(0, player, true, frame);
  };
  return { boss, e, place };
};

test("the beam joins and leaves the same seated silhouette without a shoulder or head snap", () => {
  const { boss, e, place } = fixture();
  const mark = player.clone().add(new T.Vector3(2, .7, 3));
  const beamPose = (t) => place("beam", t, { ...bossBeamPhase(t), target: mark });
  place("rest", 0);
  const start = point(boss.fists[0]), startHead = angle(boss.head);
  beamPose(0);
  assert.ok(start.distanceTo(point(boss.fists[0])) < .001);
  assert.ok(startHead.angleTo(angle(boss.head)) < .001);
  beamPose(BOSS_BEAM.charge + BOSS_BEAM.lock + .2);
  assert.ok(start.distanceTo(point(boss.fists[0])) > .7, "beam still visibly shifts his weight");
  const eyeAim = new T.Vector3(0, 0, 1).applyQuaternion(angle(boss.head));
  assert.ok(eyeAim.dot(mark.clone().sub(point(boss.head)).normalize()) > .98);
  beamPose(e.duration - .001);
  const after = point(boss.fists[0]), afterHead = angle(boss.head);
  place("rest", 0);
  assert.ok(after.distanceTo(point(boss.fists[0])) < .001);
  assert.ok(afterHead.angleTo(angle(boss.head)) < .001);
  boss.dispose();
});

test("double far slap releases from a held pose without a root/foot step and lands on the unchanged mark", () => {
  const { boss, e, place } = fixture();
  e.sides = [0, 1]; e.enter("wind"); e.tick(.01, player, front, 19.1);
  place("lock", 0); place("lock", e.duration - .00001);
  const locked = [boss.body, ...boss.ankles, ...boss.fists].map(point);
  place("slam", (1 / 120) * e.attackClockRate);
  const launch = [boss.body, ...boss.ankles, ...boss.fists].map(point);
  for (let i = 0; i < locked.length; i++) assert.ok(locked[i].distanceTo(launch[i]) < .45, `joint ${i} jumped ${locked[i].distanceTo(launch[i])}m`);
  place("exposed", 0);
  for (const i of e.sides) assert.ok(boss.fistWorlds[i].distanceTo(e.targets[i]) < .08);
  boss.dispose();
});

test("a fatal hit uses the current attack pose and backs out before completing the fall", () => {
  const { boss, e, place } = fixture();
  e.sides = [0,1]; e.enter("wind"); e.tick(.01, player, front, 19.1);
  place("exposed", .42);
  const bones = [boss.body,boss.spine,boss.head,...boss.hips,...boss.knees,...boss.ankles,...boss.fists];
  const before = bones.map(point), rotation = bones.map(angle);
  assert.ok(e.hitHead(1e6));
  boss.update(0,player);
  for (let i=0; i<bones.length; i++) {
    assert.ok(before[i].distanceTo(point(bones[i])) < .002);
    assert.ok(rotation[i].angleTo(angle(bones[i])) < .002);
  }
  let prior=before[2], peak=0;
  for(let frame=1;frame<=120;frame++){
    place("defeat",frame/120);
    const current=point(boss.head);
    peak=Math.max(peak,current.distanceTo(prior));prior=current;
  }
  assert.ok(peak < 1.5, `fall relocated the head by ${peak}m in one frame`);
  assert.ok(prior.distanceTo(before[2]) > 10, "the defeat still reads as a full recoil");
  boss.dispose();
});
