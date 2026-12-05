import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gameModule} from './game-test-support.mjs';
const {Mastermind}=gameModule('mastermind.ts');
const {BossEncounter}=gameModule('bossEncounter.ts');

function setup(boss,sides,yaw=0){
 boss.start(yaw,19.1);boss.elapsed=19;
 const e=new BossEncounter(),front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),player=front.clone().multiplyScalar(10);
 e.sides=sides;e.enter('wind');e.tick(.01,player,front,19.1);boss.encounter=e;
 const pose=(phase,u)=>{e.enter(phase);e.time=e.duration*u;boss.update(0,player);};
 return{e,player,pose};
}

test('the giant gathers, coils his body and folds the arm before driving a planted slap',()=>{
 const boss=new Mastermind(new T.Scene());
 for(const sides of [[0],[1],[0,1]]){
  const {e,pose}=setup(boss,sides);
  pose('rest',0);const restHeight=boss.body.position.y;
  // The same gather starts after the new quiet half of rest.
  pose('rest',.86);
  const gathered=sides.map(i=>boss.upperArms[i].getWorldPosition(new T.Vector3()).distanceTo(boss.fistWorlds[i]));
  e.enter('wind');pose('wind',1.27/e.duration);
  const loadedReach=sides.map(i=>boss.upperArms[i].getWorldPosition(new T.Vector3()).distanceTo(boss.fistWorlds[i]));
  pose('lock',0);const loaded=boss.spine.getWorldQuaternion(new T.Quaternion());
  // The explicit upright extension supplants the old requirement to curl
  // the chest back sharply; the strike still needs a strong subsequent drive.
  assert.ok(Math.abs(boss.spine.rotation.x)<.25,'body folded instead of extending upright');
  const loadedHeight=boss.body.position.y;
  pose('lock',.85);const preDriveHeight=boss.body.position.y;
  assert.ok(loadedHeight-restHeight>6.8,'hips did not drive an upright extension');
  for(let n=0;n<sides.length;n++)
   assert.ok(gathered[n]<loadedReach[n]*.70,'hand stayed on a rigid shoulder circle');
  pose('exposed',0);
  assert.ok(loaded.angleTo(boss.spine.getWorldQuaternion(new T.Quaternion()))>.45,'chest did not drive into the slap');
  assert.ok(preDriveHeight-boss.body.position.y>.75,'weight never came down');
  for(const i of sides)assert.ok(boss.fistWorlds[i].distanceTo(e.targets[i])<.02);
 }
 boss.dispose();
});

test('full-body single and double slaps keep every joint continuous through wind, strike and recovery',()=>{
 const boss=new Mastermind(new T.Scene());
 for(const yaw of [0,.4,Math.PI/2])for(const sides of [[0],[1],[0,1]]){
  const {e,pose}=setup(boss,sides,yaw);
  const bones=[boss.spine,boss.head,...sides.flatMap(i=>[boss.upperArms[i],boss.forearms[i],boss.fists[i]])];
  let before=null;
  for(const phase of ['wind','lock','slam','exposed','withdraw','rest']){
   e.enter(phase);const frames=Math.ceil(e.duration*120);
   for(let f=0;f<=frames;f++){
   pose(phase,f/frames);const now=bones.map(b=>b.getWorldQuaternion(new T.Quaternion()));
   if(before)for(let i=0;i<now.length;i++)assert.ok(now[i].angleTo(before[i])<.30,`${yaw}/${sides}/${phase}/${f}: joint ${i} snapped ${now[i].angleTo(before[i])}`);
   before=now;
   }
  }
 }
 boss.dispose();
});
