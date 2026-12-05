import * as T from "three";
import test from "node:test";
import assert from "node:assert/strict";
import {gameModule,engineMethods} from "./game-test-support.mjs";
const {Mastermind,bossStandTime}=gameModule("mastermind.ts");
const {BossEncounter,BOSS_SLAP_TIMING:B,BOSS_DECK_Y,BOSS_FIGHT}=gameModule("bossEncounter.ts");
const floor=BOSS_DECK_Y, radius=19.1;
const v=new T.Vector3();
const underside=fist=>{
 let y=Infinity;
 fist.traverseVisible(o=>{
  if(!o.isMesh||o.userData.noBossCollision)return;
  const a=o.geometry.attributes.position;
  for(let i=0;i<a.count;i++)y=Math.min(y,v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).y);
 });
 return y;
};

test("first damaging frame and grounded hold place actual fist metal on the grate at real arena sizes",()=>{
 const boss=new Mastermind(new T.Scene());
 const e=new BossEncounter();
 try{
  for(const yaw of [0,.42,Math.PI/2,2.59,Math.PI])for(const sides of [[0],[1],[0,1]]){
   const front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),right=new T.Vector3(front.z,0,-front.x);
   for(const along of [-20,-12,-6,0,6,14])for(const lateral of [-9,0,9]){
    const player=front.clone().multiplyScalar(along).addScaledVector(right,lateral);
    boss.start(yaw,radius);boss.elapsed=bossStandTime();boss.encounter=e;e.sides=sides;
    e.enter("wind");e.tick(1/60,player,front,radius);
    for(const [phase,t] of [["slam",B.slam],["exposed",0],["exposed",.04],["exposed",B.exposed]]){
     e.enter(phase);e.time=t;boss.update(0,player);
     for(const side of sides){
      assert.ok(boss.fistWorlds[side].distanceTo(e.targets[side])<.09);
      const y=underside(boss.fists[side]);
      assert.ok(Math.abs(y-floor)<.006,`${yaw}/${sides}/${along}/${lateral}/${phase}: underside y=${y}`);
      assert.equal(boss.slamFloorPoint(side).y,floor);
     }
    }
   }
  }
 }finally{boss.dispose();}
});

test("engine emits the slam's knock, sparks and attack footprint on the same grate point",()=>{
 const C=engineMethods(["tickBossEncounter"],{THREE:T,BOSS_FIGHT,input:{},gameAudio:{},_up:new T.Vector3(0,1,0)});
 const g=new C(),e=new BossEncounter(),boss=new Mastermind(new T.Scene());
 const root=new T.Object3D();root.position.z=-12;
 const p={alive:true,rig:{root},x:0,z:-12,limbs:{torso:{attached:true}}};
 const positions=[],sounds=[];let impactPlayed=0;
 boss.start(0,radius);boss.elapsed=bossStandTime();boss.encounter=e;e.sides=[0,1];
 e.enter("wind");e.tick(1/60,root.position,new T.Vector3(0,0,1),radius);
 e.enter("slam");e.time=B.slam-.01;
 Object.assign(g,{bossMode:true,screen:"playing",bossEncounter:e,mastermind:boss,arena:{radius},player:p,enemies:[],pickups:[],debris:[],
  bossFeeding:{ignored:new Set()},claimBank(){},arms(){return 2;},snd(x,y,z){sounds.push([x,y,z]);return{bossBlock(){assert.fail("a ground impact is not a block");},bossSlam(){impactPlayed++;}};},
  burst(at){positions.push(at.clone());},crushBossSlam(at){positions.push(at.clone());}});
 try{
  g.tickBossEncounter(1/60);
  assert.equal(e.phase,"exposed");
  assert.equal(impactPlayed,1);assert.equal(sounds.length,1);assert.equal(sounds[0][1],floor);
  assert.equal(positions.length,4);assert.ok(positions.every(p=>p.y===floor));
  assert.ok(positions[0].equals(positions[1]));assert.ok(positions[2].equals(positions[3]));
  assert.ok(positions[0].distanceTo(positions[2])>4);
 }finally{boss.dispose();}
});

test("sequential medium lunge plants the actual knuckle mesh where rested leg bounds used to force it back",()=>{
 const boss=new Mastermind(new T.Scene());
 try {
  for(const yaw of [0,.73,2.63])for(const attack of [0,1,3])for(const along of [-6,-5.84,-4.25,-3.8]){
   const front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
   const right=new T.Vector3(front.z,0,-front.x);
   const p=front.clone().multiplyScalar(along).addScaledVector(right,attack===0?8:-8);
   const e=new BossEncounter();e.attack=attack;
   boss.start(yaw,radius);boss.elapsed=bossStandTime();boss.encounter=e;e.enter("rest");
   let actualImpact=false;
   for(let tick=0;tick<400;tick++){
    e.tick(1/60,p,front,radius);
    boss.update(1/60,p);
    if(e.drain().includes("slam"))actualImpact=true;
    if(e.phase==="exposed")for(const side of e.sides){
      const gap=underside(boss.fists[side])-floor;
      assert.ok(Math.abs(gap)<.006,`${yaw}/${e.sides}/${along}/${e.time}: rendered contact gap ${gap}`);
      assert.ok(boss.fistWorlds[side].distanceTo(e.targets[side])<.09,"wrist no longer reaches locked mark");
    }
    if(e.phase==="exposed"&&e.time>.85)break;
   }
   assert.ok(actualImpact,"fixture didn't reach real damaging frame");
  }
 }finally{boss.dispose();}
});
