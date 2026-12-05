import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {engineMethods,gameModule} from "./game-test-support.mjs";
const {buildRobot,limbWorldPos,detachLimb}=gameModule("robot.ts");
const Probe=engineMethods(["beginHijackSweep","resolveHijackSweep","startRam","tickRam","steerRam","ramAim","ramSocket","ramPoint","ramContact","checkRamHits","pickRamLimb","fixed","holdsAirDive","froze","airborne","tickPairStops"],{
 THREE,limbWorldPos, MOVE:gameModule("tuning.ts").MOVE, cylinderEntry:gameModule("shotTrace.ts").cylinderEntry,
 setForward:(yaw,out)=>out.set(Math.sin(yaw),0,Math.cos(yaw)),_fwd:new THREE.Vector3(),_aimDir:new THREE.Vector3(),_wp:new THREE.Vector3(),_limb:new THREE.Vector3()
});
function unit(scene,id,kind,x,y,z,head,body) {
 const rig=buildRobot(kind);scene.add(rig.root);
 if(!head)detachLimb(rig,"head",scene);
 if(!body)detachLimb(rig,"torso",scene);
 // Rolled live head is attached at the head-only rig origin. Use the authored
 // body pose for sockets (including hunch), then move actor roots like fixed().
 if(head&&!body){rig.pelvis.position.set(0,0,0);rig.head.position.set(0,0,0);}
 rig.root.position.set(x,y,z);rig.root.updateWorldMatrix(true,true);
 return {id,rig,x,y,z,yaw:0,alive:true,vx:0,vy:0,vz:0,ramT:.2,ramHit:false,
  limbs:{head:{attached:head},torso:{attached:body}}};
}
function scene() {
 const world=new THREE.Scene(),takes=[];
 const g=Object.assign(new Probe(),{screen:"playing",enemies:[],ramHitIds:new Set(),liveYaw:()=>0,
  steerRam(){},syncRoot(u){u.rig.root.position.set(u.x,u.y,u.z);u.rig.root.updateWorldMatrix(true,true);},
  possessBody(p,t){takes.push(t.id);t.alive=false;p.ramT=0;p.ramHit=true;p.limbs.torso.attached=true;},
 });
 const p=unit(world,0,"zeta",0,1,0,true,false);g.player=p;
 return {world,g,p,takes};
}
test("active head ram sweeps through the actual posed neck rather than the chest pivot or endpoint",()=>{
 const {world,g,p,takes}=scene();
 const e=unit(world,2,"gamma",1.1,0,0,false,true);
 g.enemies=[e];
 const v=g.ramSocket(e,new THREE.Vector3());
 assert.ok(v.distanceTo(limbWorldPos(e.rig,"torso",new THREE.Vector3()))>.4);
 p.y=v.y+.062;p.z=v.z;p.vx=22;g.syncRoot(p);
 assert.equal(g.ramContact(p,e),false);
 g.tickRam(p,.1);
 assert.ok(p.x>2);assert.equal(g.ramContact(p,e),false);
 assert.deepEqual(takes,[],"resolve once both poses have advanced");
 g.resolveHijackSweep();
 assert.deepEqual(takes,[2]);
 g.resolveHijackSweep();assert.deepEqual(takes,[2]);
});
test("moving socket is swept in relative time, while an offset or wrong-height pass misses",()=>{
 for(const [caseName,offset,shouldHit] of [["moving",0,true],["late cross",.7,false],["wrong height",1.3,false]]){
  const {world,g,p,takes}=scene();
  const e=unit(world,2,"delta",1,0,-1,false,true);g.enemies=[e];
  const v=g.ramSocket(e,new THREE.Vector3());
  p.y=v.y+(caseName==="wrong height"?offset:0);p.z=v.z+1;g.syncRoot(p);
  g.beginHijackSweep(p);
  p.x=2;g.syncRoot(p);
  e.z+=caseName==="late cross"?.35:2;g.syncRoot(e);
  g.resolveHijackSweep();
  assert.equal(takes.length,+shouldHit,caseName);
 }
});
test("the earliest open neck wins even when enemies are stored in reverse order",()=>{
 const {world,g,p,takes}=scene();
 const a=unit(world,5,"epsilon",.8,0,0,false,true);
 const b=unit(world,2,"epsilon",1.2,0,0,false,true);
 g.enemies=[b,a];
 const v=g.ramSocket(a,new THREE.Vector3());p.y=v.y;p.z=v.z;g.syncRoot(p);
 g.beginHijackSweep(p);p.x=2;g.syncRoot(p);g.resolveHijackSweep();
 assert.deepEqual(takes,[5]);
});
test("the real fixed entry uses after-AI/animation socket travel, not predicted velocity",()=>{
 const {world,g,p,takes}=scene(),e=unit(world,4,"gamma",1,0,-1,false,true);
 const v=g.ramSocket(e,new THREE.Vector3());
 g.enemies=[e];p.y=v.y+.11;p.z=v.z+1;p.vx=20;e.vz=0;
 g.syncRoot(p);
 for(const name of ["restoreSimPoses","tickBossEncounter","tickHusks","resolveWorld","separateUnits","separateBossFists",
  "tickHeadDump","tickAttacks","tickGammaAim","poseBossCarry","stashPose","tickLaser","tickBossBeams","tickPickups",
  "tickFx","tickImpactFlashes","flushLightBank","flushEdgeLights","disposeUnit","popLoose"])g[name]=()=>{};
 Object.assign(g,{bankClaims:[],hasBody:()=>true,scrapHusk:()=>false,controlBossCarrier:()=>false,testArena:true,
  controlPlayer(dt){this.tickRam(p,dt);},
  controlAi(u){u.z+=1;g.syncRoot(u);},
  animateUnit(u){if(u===e){u.rig.root.position.z+=1;u.rig.root.updateWorldMatrix(true,true);}}
 });
 p.hitStop=0;p.stunLock=0;p.left={};p.right={};e.hitStop=0;e.corpseT=1;
 g.fixed(.1,0,0);
 assert.deepEqual(takes,[4]);assert.ok(p.limbs.torso.attached);
});

test("a real 60 Hz jump step catches a skim that neither endpoint overlaps",()=>{
 const {world,g,p,takes}=scene(),dt=1/60;
 const e=unit(world,2,"gamma",0,0,0,false,true);
 g.enemies=[e];
 const neck=g.ramSocket(e,new THREE.Vector3());
 const radius=.18*p.rig.root.scale.x+.18*e.rig.root.scale.x+.22;
 p.x=neck.x-.19;p.y=neck.y;p.z=neck.z+radius-.012;p.vx=.38/dt;p.vy=22*dt;
 g.syncRoot(p);
 assert.ok(g.ramPoint(p,new THREE.Vector3()).distanceTo(neck)>radius);
 g.tickRam(p,dt);
 assert.ok(g.ramPoint(p,new THREE.Vector3()).distanceTo(neck)>radius);
 g.resolveHijackSweep();
 assert.deepEqual(takes,[2]);
});

function clustered({offset=.68, depth=2.35, height=0, valid=true, cover=false}={}) {
 const {world,g,p,takes}=scene();
 p.y=0;p.ramT=0;g.syncRoot(p);
 const headed=unit(world,2,"epsilon",0,0,2.35,true,true);
 const open=unit(world,3,"gamma",offset,height,depth,false,valid);
 g.enemies=[headed,open];
 g.arena={obstacles:cover?[{x:offset*.5,z:depth*.5,h:5,r:.15}]:[]};
 Object.assign(g,{camYaw:0,sndU:()=>({headJump(){},swing(){},hit(){}}),cancelWind(){},combo:0,trauma:0,addFloater(){}});
 delete g.steerRam;
 const hits=[];
 g.damageLimb=(u)=>hits.push(u.id);
 return {g,p,headed,open,takes,hits};
}

test("ambiguous shoulder-to-shoulder aim biases the valid neck and real ram contact hijacks it first",()=>{
 for(const reverse of [false,true]){
  const {g,p,headed,open,takes,hits}=clustered();
  if(reverse)g.enemies=[open,headed];
  const neck=g.ramSocket(open,new THREE.Vector3());
  g.startRam(p);
  assert.ok(p.ramDx>.2 && p.ramDz>.9,"launch steers toward the open neck, not centered face");
  assert.ok(Math.abs(p.ramDx*neck.z-p.ramDz*neck.x)<1e-8);
  for(let i=0;i<36&&!p.ramHit&&p.ramT>0;i++){g.tickRam(p,1/60);g.resolveHijackSweep();}
  assert.deepEqual(takes,[open.id]);
  assert.deepEqual(hits,[],"no normal ram damage before taking the open chassis");
 }
});

test("separate, out-of-reach, blocked, dead and empty targets cannot steal a deliberate headbutt",()=>{
 for(const args of [{offset:1.45},{depth:5.6},{height:4},{valid:false},{cover:true},{dead:true}]){
  const {g,p,headed,open,hits,takes}=clustered(args);
  if(args.dead)open.alive=false;
  g.startRam(p);
  assert.ok(Math.abs(p.ramDx)<.03,JSON.stringify(args));
  for(let i=0;i<36&&!p.ramHit&&p.ramT>0;i++){g.tickRam(p,1/60);g.resolveHijackSweep();}
  assert.deepEqual(hits,[headed.id],JSON.stringify(args));
  assert.deepEqual(takes,[],JSON.stringify(args));
 }
});

test("an intentionally aimed isolated open socket remains eligible without a nearby headed target",()=>{
 const {g,p,open,takes}=clustered();
 g.enemies=[open];
 g.startRam(p);
 for(let i=0;i<36&&!p.ramHit&&p.ramT>0;i++){g.tickRam(p,1/60);g.resolveHijackSweep();}
 assert.deepEqual(takes,[open.id]);
});
