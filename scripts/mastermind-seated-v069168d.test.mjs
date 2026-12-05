import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { gameModule } from "./game-test-support.mjs";
const { Mastermind, bossStandTime } = gameModule("mastermind.ts");
const { BossEncounter, BOSS_SLAP_TIMING: beats, BOSS_FAR_RIM_MARGIN } = gameModule("bossEncounter.ts");
const R = 19.1;
function fixture(yaw=0) {
  const boss=new Mastermind(new T.Scene()), fight=new BossEncounter();
  const front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
  boss.start(yaw,R);boss.elapsed=bossStandTime();boss.encounter=fight;
  return {boss,fight,front};
}
test("seated portrait preserves head height and uses the torso's light pass until an arm drops",()=>{
 const {boss,fight,front}=fixture();
 try{
  const p=front.clone().multiplyScalar(9);
  fight.enter("rest");boss.update(0,p);
  assert.ok(Math.abs(boss.head.getWorldPosition(new T.Vector3()).y-13.12)<.005);
  assert.ok(boss.hips.every(hip=>hip.rotation.x<-1.1));
  assert.ok(boss.knees.every(knee=>knee.rotation.x>1));
  assert.ok(Math.abs(boss.spine.rotation.y)>.18);
  assert.ok(boss.eyes.every(eye=>Math.abs(eye.position.x)>.6));
  assert.ok(boss.head.children.some(child=>child.isMesh&&child.geometry.attributes.position.count>1000));
  const masks = (arm,mask)=>arm.traverse(o=>assert.equal(o.layers.mask,mask));
  boss.upperArms.forEach(arm=>masks(arm,boss.spine.layers.mask));
  fight.enter("wind");fight.tick(1/60,p,front,R);
  fight.enter("exposed");boss.update(0,p);
  const side=fight.sides[0];assert.ok(fight.hitFist(side,999));
  boss.update(0,p);masks(boss.upperArms[side],1);masks(boss.upperArms[1-side],2);
  fight.arms[side]=540;fight.detached=-1;fight.enter("rest");boss.update(0,p);
  masks(boss.upperArms[side],2);
 } finally{boss.dispose();}
});
test("the full cranial shell clears the actual reveal deck before the seated stance",()=>{
 const {boss,fight,front}=fixture(.6), p=front.clone().multiplyScalar(-R);
 try{
  for(let i=1;i<=100;i++){
   boss.elapsed=11+8*i/100;boss.update(0,p);
   boss.head.traverseVisible(o=>{
    if(!o.isMesh)return;
    const v=new T.Vector3(),a=o.geometry.getAttribute("position");
    for(let j=0;j<a.count;j++){
     v.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld);
     if(v.y<=.60)assert.ok(v.dot(front)>R+.10,"low head geometry crossed reveal rim");
    }
   });
  }
 }finally{boss.dispose();}
});
test("standing long-reach lock and impact use the same far-side mark for either fist",()=>{
 for(const yaw of [0,.4,Math.PI/2,Math.PI])for(const sides of [[0],[1],[0,1]]){
  const {boss,fight,front}=fixture(yaw),p=front.clone().multiplyScalar(-R);
  try{
   fight.enter("rest");boss.update(0,p);const seat=boss.body.position.y;
   fight.enter("wind");fight.sides=sides;fight.tick(1/60,p,front,R);
   const marks=fight.targets.map(v=>v.clone());
   fight.enter("lock");fight.tick(.01,p.clone().negate(),front,R);
   assert.ok(fight.targets.every((v,i)=>v.equals(marks[i])));
   fight.enter("slam");fight.time=beats.slam;boss.update(0,p);
   for(const i of sides){
    assert.ok(Math.abs(marks[i].dot(front)+R-BOSS_FAR_RIM_MARGIN)<.001);
    assert.ok(boss.fistWorlds[i].distanceTo(marks[i])<.065);
   }
   assert.ok(boss.body.position.y>seat+17);
   for(let i=0;i<2;i++){
     const ankle=boss.ankles[i].getWorldPosition(new T.Vector3());
     const hip=boss.hips[i].getWorldPosition(new T.Vector3());
     assert.ok(ankle.y>1.10 && ankle.y<1.15, "ankle includes only the authored sole depth above the grate");
     assert.ok(hip.y-ankle.y>6.5, "the lunge must rise out of the seat");
   }
   fight.enter("exposed");boss.update(0,p);
   for(const i of sides)assert.ok(boss.fistWorlds[i].distanceTo(marks[i])<.065);
  }finally{boss.dispose();}
 }
});

test("deep attack feet step independently and hold their planted contact through a locked impact",()=>{
 const {boss,fight,front}=fixture(.4),p=front.clone().multiplyScalar(-R);
 try{
  fight.sides=[0];fight.enter("wind");fight.tick(1/60,p,front,R);
  const ankles=()=>boss.ankles.map(a=>a.getWorldPosition(new T.Vector3()));
  fight.enter("rest");boss.update(0,p);const seated=ankles();
  fight.enter("wind");fight.time=beats.wind;boss.update(0,p);const walking=ankles();
  fight.enter("slam");fight.time=beats.slam;boss.update(0,p);const planted=ankles();
  for(let i=0;i<2;i++){
   assert.ok(planted[i].distanceTo(seated[i])>9);
   assert.ok(planted[i].distanceTo(walking[i])>2);
  }
  const yaw=planted.map(v=>v.dot(front));
  assert.ok(Math.abs(yaw[0]-yaw[1])>2,"alternating feet should not land abreast");
  fight.enter("exposed");boss.update(0,p);
  for(let i=0;i<2;i++)assert.ok(ankles()[i].distanceTo(planted[i])<1e-8);
 }finally{boss.dispose();}
});
