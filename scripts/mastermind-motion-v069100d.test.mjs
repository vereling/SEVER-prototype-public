import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gameModule} from './game-test-support.mjs';
const {Mastermind}=gameModule('mastermind.ts');
const {BossEncounter,BOSS_SLAP_TIMING:B}=gameModule('bossEncounter.ts');

function setup(boss,sides,across=0){
 boss.start(0,19.1);boss.elapsed=19;
 const e=new BossEncounter(),player=new T.Vector3(across,0,10);
 e.sides=sides;e.enter('wind');e.tick(.01,player,new T.Vector3(0,0,1),19.1);boss.encounter=e;
 const pose=(phase,time)=>{e.enter(phase);e.time=time;boss.update(0,player);};
 return{e,player,pose};
}

test('reference overhead rises once and keeps the fist high through the extended hold',()=>{
 const boss=new Mastermind(new T.Scene());
 try{
  assert.equal(B.wind,3.83);assert.equal(B.lock,.375);assert.equal(B.slam,7/12);
  assert.equal(B.exposed,19/3);assert.equal(B.withdraw,2.15);
  for(const sides of [[0],[1],[0,1]])for(const across of [-8,0,8]){
   const {pose}=setup(boss,sides,across);
   for(let t=1.27;t<=B.wind-.56+1e-8;t+=.05){
    pose('wind',t);
    const top=boss.head.getWorldPosition(new T.Vector3()).y;
    for(const side of sides) assert.ok(boss.fistWorlds[side].y>top+4,
       `fist dropped during the reference hold ${sides}/${across}/${t}`);
   }
  }
 }finally{boss.dispose();}
});

test('commitment freezes the landing marks while retimed pose still lands on them',()=>{
 const boss=new Mastermind(new T.Scene());
 try{for(const sides of [[0],[1],[0,1]]){
  const {e,player,pose}=setup(boss,sides);
  pose('wind',B.wind);e.enter('lock');const targets=e.targets.map(p=>p.clone());
  for(let n=0;n<12;n++)e.tick(.02,new T.Vector3(-8,0,-12),new T.Vector3(0,0,1),19.1);
  for(let i=0;i<2;i++)assert.ok(e.targets[i].equals(targets[i]),'committed mark tracked player');
  pose('slam',B.slam);
  for(const i of sides)assert.ok(boss.fistWorlds[i].distanceTo(targets[i])<.02,'contact missed committed mark');
  const before=boss.fistWorlds.map(p=>p.clone());boss.update(0,player);
  for(const i of sides)assert.ok(boss.fistWorlds[i].distanceTo(before[i])<1e-7,'paused pose drift');
 }}finally{boss.dispose();}
});
