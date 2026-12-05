import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { gameModule } from "./game-test-support.mjs";

const { Mastermind, bossStandTime } = gameModule("mastermind.ts");
const { BossEncounter, BOSS_SLAP_TIMING } = gameModule("bossEncounter.ts");
const radius = 19.1;
const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
function fixture(yaw, sides) {
  const boss = new Mastermind(new THREE.Scene());
  const fight = new BossEncounter(), front = V(Math.sin(yaw),0,Math.cos(yaw));
  boss.start(yaw, radius); boss.elapsed = bossStandTime(); boss.encounter = fight; fight.sides = sides;
  const player = front.clone().multiplyScalar(3);
  const update = () => boss.update(0,player);
  fight.enter("rest"); update();
  return {boss,fight,front,player,update};
}

// The physical arm on the deck is graftable and intentionally excluded.
// Measure attached mesh projection along the radial platform normal, not just
// the rig origin. This also rejects a hovering body with no floor collision.
function nearestAttachedProjection(boss,front,detached) {
  const p=V();
  let nearest=Infinity;
  boss.group.updateWorldMatrix(true,true);
  boss.body.traverseVisible(o=>{
    if(!o.isMesh||!o.geometry.attributes.position)return;
    if(detached>=0)for(let n=o;n;n=n.parent)if(n===boss.upperArms[detached])return;
    const position=o.geometry.attributes.position;
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld);
      nearest=Math.min(nearest,p.dot(front));
    }
  });
  return nearest;
}

test("the standing slam can plant on a genuinely deeper mark without changing the locked target",()=>{
 for(const yaw of [0,.4,Math.PI/2,Math.PI])for(const sides of [[0],[1],[0,1]]){
   const {boss,fight,front,player,update}=fixture(yaw,sides);
   try {
     const neutralHeight=boss.body.position.y;
     fight.enter("wind");fight.tick(1/60,player,front,radius);
     // Sample the end of the actual stand, not the earlier hold removed in 165d.
     fight.time=BOSS_SLAP_TIMING.wind-.30;update();
     assert.ok(boss.body.position.y>neutralHeight+5.5,"wind-up never stood above ready posture");
     const targets=fight.targets.map(t=>t.clone());
     for(const side of sides)assert.ok(targets[side].dot(front)<=5.6,"old near-only mark");
     fight.enter("lock");
     fight.tick(.025,player.clone().negate(),front,radius);
     fight.enter("exposed");update();
     for(const side of sides)assert.ok(boss.fistWorlds[side].distanceTo(targets[side])<.09,
       `unreachable deeper mark at yaw ${yaw} for arm ${side}`);
   } finally { boss.dispose(); }
 }
});

test("from the first rendered stagger frame the boss body clears the board and does not look at Roger",()=>{
 for(const yaw of [0,.4,Math.PI/2,Math.PI])for(const side of [0,1]){
   const {boss,fight,front,player,update}=fixture(yaw,[side]);
   try {
     player.copy(front).multiplyScalar(10);fight.enter("wind");fight.tick(1/60,player,front,radius);
     fight.enter("exposed");update();
     const fist=boss.fistWorlds[side].clone();
     assert.ok(fight.hitFist(side,999));
     for(const time of [0,.025,.12,.32,.65,1.02,1.4,1.79]){
       fight.time=time;player.set(5,0,-6);update();
       const direction=boss.head.getWorldDirection(V()),light=boss.eyeTarget.position.clone();
       assert.ok(direction.y>.06,`not looking up at phase time ${time}: ${direction.y}`);
       const near=nearestAttachedProjection(boss,front,side);
       assert.ok(near>=radius-.04,`mesh projection ${near} crosses the ${radius} board at phase time ${time}`);
       if(time===0)assert.ok(boss.fistWorlds[side].distanceTo(fist)<.12,"severed arm moved with the retreating body");
       player.set(-7,0,5);update();
       assert.ok(direction.distanceTo(boss.head.getWorldDirection(V()))<1e-7,"head stayed locked onto Roger");
       assert.ok(light.distanceTo(boss.eyeTarget.position)<1e-7,"spotlight stayed locked onto Roger");
     }
   } finally { boss.dispose(); }
 }
});
