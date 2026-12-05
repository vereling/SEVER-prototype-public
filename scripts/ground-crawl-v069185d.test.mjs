import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {engineMethods,gameModule} from "./game-test-support.mjs";
const support=()=>({attached:true});
const v=(...q)=>new T.Vector3(...q);

test("one-arm crawler cannot move during charge, melee, laser, or shield; knockback and free-hand crawl are preserved",()=>{
 const E=engineMethods(["oneArmCrawl","stopOneArmCrawlAttack","legs","arms","form","startLunge","startUppercut","startStep"],{setForward:(a,v)=>v.set(0,0,1),_fwd:v()});
 const g=new E(),p={kind:"zeta",alive:true,vy:0,y:0,vx:3,vz:2,knockT:0,
  limbs:{torso:support(),leftLeg:{attached:false},rightLeg:{attached:false},leftArm:support(),rightArm:{attached:false}},left:{kind:"idle"},right:{kind:"idle"}};
 Object.assign(g,{screen:"playing",player:p});
 for(const kind of ["press","wind","jab","heavy","punch","beam","shield"]){
  p.left={kind:kind==="shield"?"idle":kind,planted:kind==="shield"};p.vx=2;p.vz=2;p.lungeT=.2;p.shoveT=0;
  g.stopOneArmCrawlAttack(p);assert.deepEqual([p.vx,p.vz,p.lungeT],[0,0,0]);
 }
 p.left={kind:"heavy"};g.startLunge(p,.9);g.startUppercut(p,.9);g.startStep(p,2,.2);
 assert.deepEqual([p.vx,p.vz,p.lungeT],[0,0,0]);
 p.knockT=.1;p.vx=2;g.stopOneArmCrawlAttack(p);assert.equal(p.vx,2);
 p.knockT=0;p.limbs.rightArm.attached=true;g.stopOneArmCrawlAttack(p);assert.equal(p.vx,2);
});
