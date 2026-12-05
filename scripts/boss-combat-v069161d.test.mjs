import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const { BOSS_FIGHT: B, BossEncounter } = gameModule("bossEncounter.ts");
const { giantBatPose } = gameModule("bossBat.ts");
const { BossImpactFragments } = gameModule("bossImpactFragments.ts");

test("each fist starts at 270 HP; damage and giant-arm reward are still unchanged", () => {
  const e = new BossEncounter();
  assert.deepEqual(e.arms, [270, 270]);
  e.enter("exposed"); e.sides = [0];
  assert.equal(e.hitFist(0, 135), true);
  assert.equal(e.detached, -1);
  assert.equal(e.hitFist(0, 135), true);
  assert.equal(e.detached, 0);
  assert.equal(e.health, 1200);
  assert.equal(B.swingDamage, 52.5);
});

test("stolen arm reacts immediately, reaches live contact under .7 seconds, commits to recovery, and deals damage once", () => {
  const e = new BossEncounter(), player = new THREE.Vector3(), front = new THREE.Vector3(0, 0, 1);
  e.enter("pickup");
  assert.ok(e.pickup(player));
  assert.ok(e.swing());
  assert.ok(giantBatPose(player, 0, .08).axis.distanceTo(giantBatPose(player, 0, 0).axis) > .04);
  const events = [];
  let firstDamage = null;
  while (e.swingTime >= 0) {
    e.tick(1/60, player, front, 19.1);
    if (e.swingTime >= B.swingContact && e.striking && e.hitBody(true)) firstDamage = e.swingTime;
    if (e.swingTime >= 0) assert.equal(e.swing(), false);
    events.push(...e.drain());
  }
  assert.ok(firstDamage > .60 && firstDamage < .7);
  assert.ok(B.swing - firstDamage > 1.35);
  assert.equal(events.filter(e => e === "swing").length, 1);
  assert.equal(e.health, B.health - B.swingDamage);
  assert.ok(e.swing());
});

test("dark fragments reuse one depth-layer draw pool and clear after the hit", () => {
  const fx = new BossImpactFragments();
  const g = new THREE.Group();
  g.rotation.y = Math.PI / 3;
  g.add(fx.mesh);
  assert.equal(fx.mesh.count, 0);
  assert.equal(fx.mesh.layers.mask, 2);
  fx.emit(new THREE.Vector3(2, 8, -3), new THREE.Vector3(1,0,0), new THREE.Vector3(0,0,1), -1);
  assert.equal(fx.mesh.count, 18);
  const before = new THREE.Matrix4(), after = new THREE.Matrix4();
  fx.mesh.getMatrixAt(0, before);
  fx.tick(0);
  fx.mesh.getMatrixAt(0, after); assert.ok(before.equals(after));
  fx.tick(.1);
  fx.mesh.getMatrixAt(0, after); assert.ok(!before.equals(after));
  for (let i=0; i<12; i++) fx.tick(.1);
  assert.equal(fx.mesh.count, 0); assert.equal(fx.mesh.visible, false);
  fx.dispose(); assert.equal(fx.mesh.parent, null);
});

test("furnace helpers run at normal speed approaching and exactly half when holding loot", () => {
  const Probe = engineMethods(["controlBossCarrier"], {
    THREE, wrapPi: a => a, carrierRoute: (_from, to) => [to],
  });
  const e = {id:1,x:0,y:0,z:0,dodgeT:0,iframes:0,left:{},right:{},rig:{radius:.5},limbs:{head:{attached:true}}};
  for (const held of [false,true]) {
    const engine = Object.assign(new Probe(), {
      bossMode:true, bossEncounter:{feeding:true},
      bossFeeding:{assigned:()=>true,recovery:new Map(),goals:new Map([[1,new THREE.Vector3(4,0,3)]]),claims:new Map([[1,{held}]])},
      bossRoutes:new Map(), arena:{obstacles:[],radius:19.1},
      cancelWind(){}, moveSpeed:()=>8, tickGravity(){}, moveClipped(){}, syncRoot(){},
    });
    assert.equal(engine.controlBossCarrier(e,1/60),true);
    assert.equal(Math.hypot(e.vx,e.vz),held?4:8);
  }
});

test("decapitated carriers drop held loot immediately and relinquish their route to normal AI", () => {
  const {BossFeeding}=gameModule("bossFeeding.ts");
  const Probe=engineMethods(["controlBossCarrier","markHeadless","isHeadless"],{isHero:()=>false});
  const scene=new THREE.Scene(), root=new THREE.Group(), marker=new THREE.Object3D();
  scene.add(root);root.add(marker);
  const food={root,marker,enemyFood:true,vx:0,vz:0}, feeding=new BossFeeding();
  const e={id:1,alive:true,kind:"alpha",x:0,y:0,z:0,yaw:0,headlessT:0,limbs:{head:{attached:true},torso:{attached:true}}};
  feeding.tick(1/60,[{...e,ready:true}],[food],new THREE.Vector3(0,0,10),()=>{});
  assert.ok(feeding.claims.get(1)?.held);
  assert.equal(marker.visible,false);
  const g=Object.assign(new Probe(),{bossMode:true,bossEncounter:{feeding:true},bossFeeding:feeding,bossRoutes:new Map([[1,{}]])});
  e.limbs.head.attached=false;
  g.markHeadless(e);
  assert.ok(e.headlessT>0);
  assert.equal(food.carrier,undefined);
  assert.equal(food.root.position.y,0);
  assert.equal(marker.visible,true);
  assert.equal(g.bossRoutes.has(1),false);
  assert.equal(g.controlBossCarrier(e,1/60),false);
});
