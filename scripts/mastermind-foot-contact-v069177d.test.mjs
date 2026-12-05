import * as T from "three";
import test from "node:test";
import assert from "node:assert/strict";
import { gameModule } from "./game-test-support.mjs";

const {Mastermind,bossStandTime}=gameModule("mastermind.ts");
const {BossEncounter,BOSS_SLAP_TIMING:B,BOSS_DECK_Y}=gameModule("bossEncounter.ts");
const R=19.1;
const v=new T.Vector3(),a=new T.Vector3(), inverse=new T.Matrix4();
function contacts(ankle){
 let low=Infinity,pad=Infinity,padInside=0;
 inverse.copy(ankle.matrixWorld).invert();
 ankle.traverse(o=>{
  if(!o.isMesh)return;
  const points=o.geometry.attributes.position;
  for(let i=0;i<points.count;i++){
   v.fromBufferAttribute(points,i).applyMatrix4(o.matrixWorld);
   if(Math.hypot(v.x,v.z)>R-.025)continue;
   low=Math.min(low,v.y);
   if(Math.abs(a.copy(v).applyMatrix4(inverse).y+.34)<.001){pad=Math.min(pad,v.y);padInside++;}
  }
 });
 return {low,pad,padInside};
}

test("the rendered sole pads, not the ankle pivot, rest on the deck through impact and hold",()=>{
 const boss=new Mastermind(new T.Scene()),e=new BossEncounter();
 try{
  for(const yaw of [0,.45,Math.PI/2,2.72])for(const sides of [[0],[1],[0,1]]){
   const front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),right=new T.Vector3(front.z,0,-front.x);
   for(const depth of [-19,-13,-8,-5])for(const lateral of [-8,0,8]){
    const p=front.clone().multiplyScalar(depth).addScaledVector(right,lateral);
    boss.start(yaw,R);boss.elapsed=bossStandTime();boss.encounter=e;e.sides=sides;
    e.enter("wind");e.tick(1/60,p,front,R);
    for(const [phase,t] of [["slam",B.slam],["exposed",0],["exposed",.19],["exposed",B.exposed]]){
     e.enter(phase);e.time=t;boss.update(0,p);
     let landed=0;
     for(const ankle of boss.ankles){const {pad,padInside}=contacts(ankle);
      if(!padInside)continue;
      landed++;
      assert.ok(Math.abs(pad-BOSS_DECK_Y)<.007,`${yaw}/${sides}/${depth}/${lateral}/${phase} sole=${pad}`);
     }
     assert.ok(landed>=1,`no landing ${yaw}/${sides}/${depth}/${lateral}/${phase}`);
     if(depth<=-8)assert.equal(landed,2,"long strikes plant both soles");
    }
   }
  }
 }finally{boss.dispose();}
});

test("the visible step does not dip through the grate on approach or early withdrawal",()=>{
 const boss=new Mastermind(new T.Scene()),e=new BossEncounter(),front=new T.Vector3(0,0,1);
 try{
  for(const [x,z] of [[0,-17],[8,-7],[-8,-5]])for(const sides of [[0],[1],[0,1]]){
   const p=new T.Vector3(x,0,z);
   boss.start(0,R);boss.elapsed=bossStandTime();boss.encounter=e;e.sides=sides;
   e.enter("wind");e.tick(1/60,p,front,R);
   for(const phase of ["lock","slam","exposed","withdraw"]){
    e.enter(phase);
    for(let i=0;i<=42;i++){
     // Once the retreat folds the rig below the platform it is no longer a deck step.
     if(phase==="withdraw"&&i>27)continue;
     e.time=e.duration*i/42;boss.update(0,p);
     for(const ankle of boss.ankles){
      const {low}=contacts(ankle);
      assert.ok(low>=BOSS_DECK_Y-.009,`${x}/${z}/${sides}/${phase} ${i}: foot through rim at y=${low}`);
     }
    }
   }
  }
 }finally{boss.dispose();}
});
