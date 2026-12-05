import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const T=createRequire(import.meta.url)("three");
import {gameModule,engineMethods} from "./game-test-support.mjs";
const {Mastermind}=gameModule("mastermind.ts");
const {BossEncounter,BOSS_FIGHT:B}=gameModule("bossEncounter.ts");
const {BossSurfaceContact}=gameModule("bossSurface.ts");
const point=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();

function setup(boss,yaw=0,sides=[0],across=0,along=8){
 boss.start(yaw,19.1);boss.elapsed=19;
 const e=new BossEncounter(),front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
 const player=front.clone().multiplyScalar(along).addScaledVector(new T.Vector3(front.z,0,-front.x),across);
 e.sides=sides;e.enter("wind");e.tick(.05,player,front,19.1);boss.encounter=e;
 return{e,player,front};
}
function pose(boss,e,player,phase,u){e.enter(phase);e.time=e.duration*u;boss.update(0,player);}
function armMeshes(boss){const meshes=[];for(const arm of boss.upperArms)arm.traverse(o=>{if(o.isMesh&&!o.userData.noBossCollision)meshes.push(o);});return meshes;}
// Also intersect real triangle edges with the deck plane. Checking low vertices
// alone misses a large face whose vertices sit outside opposite sides of the pit.
function deckClear(meshes,label){
 const floor=.031,radius=19.42,cuts=[new T.Vector3(),new T.Vector3()];
 for(const mesh of meshes){
  const p=mesh.geometry.attributes.position,index=mesh.geometry.index;
  for(let i=0;i<p.count;i++){
   point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
   if(point.y<floor)assert.ok(Math.hypot(point.x,point.z)>=radius,`${label}: vertex under deck ${point.toArray()}`);
  }
  const read=(i,out)=>out.fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(mesh.matrixWorld);
  for(let i=0;i<(index?index.count:p.count);i+=3){
   read(i,a);read(i+1,b);read(i+2,c);let count=0;
   for(const [v,w] of [[a,b],[b,c],[c,a]])if((v.y<floor)!==(w.y<floor))cuts[count++].copy(v).lerp(w,(floor-v.y)/(w.y-v.y));
   if(count===2){
    const dx=cuts[1].x-cuts[0].x,dz=cuts[1].z-cuts[0].z;
    const t=T.MathUtils.clamp(-(cuts[0].x*dx+cuts[0].z*dz)/(dx*dx+dz*dz||1),0,1);
    assert.ok(Math.hypot(cuts[0].x+dx*t,cuts[0].z+dz*t)>=radius,`${label}: triangle cuts the deck`);
   }
  }
 }
}
function sever(boss,e,player,side){pose(boss,e,player,"exposed",.2);assert.ok(e.hitFist(side,999));boss.update(0,player);}

test("complete wind and withdrawal paths clear the real deck surface, including edge targets and double swats",()=>{
 const boss=new Mastermind(new T.Scene()),meshes=armMeshes(boss);
 for(const yaw of [0,.4,Math.PI/2,Math.PI])for(const sides of [[0],[1],[0,1]])for(const across of [-8,8]){
  const {e,player}=setup(boss,yaw,sides,across,14);
  for(const phase of ["wind","slam","withdraw"])for(let frame=0;frame<=40;frame++){
   pose(boss,e,player,phase,frame/40);deckClear(meshes,`${yaw}/${sides}/${across}/${phase}/${frame}`);
  }
 }
 boss.dispose();
});

test("the raised open hand reaches above the actual crown in the reference's folded-elbow pose",()=>{
 const boss=new Mastermind(new T.Scene());
 for(const yaw of [0,.4,Math.PI/2,Math.PI])for(const sides of [[0],[1],[0,1]]){
  const {e,player}=setup(boss,yaw,sides,8,14);pose(boss,e,player,"lock",0);
  const crown=new T.Box3().setFromObject(boss.head,true).max.y;
  // .93c photo4/5 folds the elbow and points the fingers up. The old test
  // required the entire palm above the crown, forcing a nearly straight arm.
  for(const side of sides){const top=new T.Box3().setFromObject(boss.fists[side],true).max.y;assert.ok(top>crown+1,`hand top ${top}, crown ${crown}`);}
 }
 boss.dispose();
});

test("sever and drop preserve posed geometry; falling and retrieval clear the deck and reattach without a snap",()=>{
 const boss=new Mastermind(new T.Scene()),meshes=armMeshes(boss);
 for(const yaw of [0,.4,Math.PI/2,Math.PI])for(const side of [0,1])for(const sides of [[side],[0,1]]){
  const {e,player}=setup(boss,yaw,sides,0,8);pose(boss,e,player,"exposed",.2);
  const before=new T.Box3().setFromObject(boss.upperArms[side]);
  const hand=boss.fistWorlds[side].clone();assert.ok(e.hitFist(side,999));boss.update(0,player);
  const after=new T.Box3().setFromObject(boss.upperArms[side]);
  assert.ok(before.min.distanceTo(after.min)<1e-8&&before.max.distanceTo(after.max)<1e-8,"sever geometry teleported");
  assert.ok(hand.distanceTo(boss.fistWorlds[side])<1e-8);
  for(let frame=0;frame<=40;frame++){e.time=e.duration*frame/40;boss.update(0,player);deckClear(meshes,`fall ${yaw}/${side}/${frame}`);}
  pose(boss,e,player,"pickup",0);player.copy(e.drop).setY(0);
  assert.ok(e.pickup(player,boss.armPickupPoint(player)));boss.carryYaw=yaw;boss.update(0,player);
  for(let frame=0;frame<=60;frame++){e.swingTime=B.swing*frame/60;boss.update(0,player);deckClear(meshes,`carry ${yaw}/${side}/${frame}`);}
  const held=boss.fistWorlds[side].clone();e.dropArm(player);boss.update(0,player);
  assert.ok(held.distanceTo(boss.fistWorlds[side])<1e-8,"drop geometry teleported");
  for(let frame=0;frame<=40;frame++){e.time+=1/40;boss.update(0,player);deckClear(meshes,`drop ${yaw}/${side}/${frame}`);}
  for(let frame=0;frame<=80;frame++){pose(boss,e,player,"reclaim",frame/80);deckClear(meshes,`reclaim ${yaw}/${side}/${frame}`);}
  const returned=new T.Box3().setFromObject(boss.upperArms[side]);
  e.tick(.01,player,new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),19.1);boss.update(0,player);
  const home=new T.Box3().setFromObject(boss.upperArms[side]);
  assert.ok(returned.min.distanceTo(home.min)<1e-5&&returned.max.distanceTo(home.max)<1e-5,"reattach pose snapped");
 }
 boss.dispose();
});

test("swept physical weapon contact damages once per swing at every heading with either stolen arm",()=>{
 const boss=new Mastermind(new T.Scene());
 for(const yaw of [0,.4,Math.PI/2,Math.PI])for(const side of [0,1])for(const depth of [4.6,8])for(const delay of [0,1.2,4]){
  const {e,player,front}=setup(boss,yaw,[side],0,depth);sever(boss,e,player,side);pose(boss,e,player,"stagger",1);pose(boss,e,player,"pickup",delay/6);
  player.copy(e.drop).setY(0);assert.ok(e.pickup(player,boss.armPickupPoint(player)));boss.carryYaw=yaw;
  // A deep planted fist can be picked up farther out than the arm can hit.
  // Step into visible physical swing range, rather than extending its collider.
  player.addScaledVector(front,Math.max(0,7-player.dot(front)));
  assert.ok(e.swing());let contacts=0;
  for(let frame=0;frame<160;frame++){
   e.swingTime=frame/60;e.time=frame/60;boss.update(0,player);const hit=boss.stolenArmContact(e.striking&&!e.swingSpent);
   if(hit&&e.hitBody(true))contacts++;
  }
  assert.equal(contacts,1,`${yaw}/${side}/${depth}/${delay}: physical swing failed`);assert.equal(e.health,B.health-B.swingDamage);
 }
 boss.dispose();
});

test("the good arm retrieves a carried weapon safely even when the player walks to the far side or faces across the pit",()=>{
 const boss=new Mastermind(new T.Scene()),meshes=armMeshes(boss);
 for(const side of [0,1])for(const xz of [[0,-16],[16,0],[-16,0]])for(const yaw of [0,Math.PI/2]){
  const {e,player}=setup(boss,.4,[side]);sever(boss,e,player,side);pose(boss,e,player,"stagger",1);pose(boss,e,player,"pickup",0);
  player.copy(e.drop).setY(0);assert.ok(e.pickup(player,boss.armPickupPoint(player)));
  player.set(xz[0],0,xz[1]);boss.carryYaw=yaw;boss.update(0,player);
  const held=new T.Box3().setFromObject(boss.upperArms[side],true);pose(boss,e,player,"reclaim",0);
  const entry=new T.Box3().setFromObject(boss.upperArms[side],true);
  assert.ok(held.min.distanceTo(entry.min)<1e-8&&held.max.distanceTo(entry.max)<1e-8,"reclaim changed the carried wrist before taking the arm");
  for(let frame=0;frame<=40;frame++){pose(boss,e,player,"reclaim",frame/40);deckClear(meshes,`carried reclaim ${side}/${xz}/${yaw}/${frame}`);}
 }
 boss.dispose();
});

test("the old proximity/facing false positive is a miss when the real weapon and body are separated",()=>{
 const boss=new Mastermind(new T.Scene()),{e,player}=setup(boss);
 sever(boss,e,player,0);pose(boss,e,player,"stagger",1);pose(boss,e,player,"pickup",0);
 player.copy(e.drop).setY(0);e.pickup(player,boss.armPickupPoint(player));
 player.set(0,0,-5);boss.carryYaw=75*Math.PI/180;e.swingTime=1.25;boss.update(0,player);
 boss.stolenArmContact(false);assert.equal(boss.stolenArmContact(true),null);assert.equal(e.health,B.health);
 // Facing away for a complete swing is also a physical whiff.
 boss.carryYaw=Math.PI;e.swingTime=0;e.swingSpent=false;
 for(let i=0;i<150;i++){e.swingTime=i/60;boss.update(0,player);const hit=boss.stolenArmContact(e.striking);if(hit)e.hitBody(true);}
 assert.equal(e.health,B.health);boss.dispose();
});

test("surface contact catches motion between non-overlapping poses and rejects a parallel near miss",()=>{
 const root=new T.Group(),body=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial());root.add(body);
 const weapon=new T.Mesh(new T.BoxGeometry(.5,.5,.5),new T.MeshBasicMaterial()),contact=new BossSurfaceContact(root,[]);
 root.updateMatrixWorld(true);weapon.position.set(-2,0,0);weapon.updateMatrixWorld(true);contact.advance(weapon,false,[]);
 weapon.position.x=2;weapon.updateMatrixWorld(true);assert.ok(contact.advance(weapon,true,[]));
 contact.reset();weapon.position.set(-2,0,3);weapon.updateMatrixWorld(true);contact.advance(weapon,false,[]);
 weapon.position.x=2;weapon.updateMatrixWorld(true);assert.equal(contact.advance(weapon,true,[]),null);
 body.geometry.dispose();body.material.dispose();weapon.geometry.dispose();weapon.material.dispose();
});

test("pickup follows any visible arm segment and cannot refresh the existing damage window",()=>{
 const boss=new Mastermind(new T.Scene()),{e,player,front}=setup(boss);
 sever(boss,e,player,0);pose(boss,e,player,"stagger",1);pose(boss,e,player,"pickup",0);
 const wrist=boss.fistWorlds[0],elbow=boss.forearms[0].getWorldPosition(new T.Vector3());
 player.copy(wrist).lerp(elbow,.75).setY(0);
 assert.ok(player.distanceTo(e.drop)>4.5,"fixture must be away from the old hidden pickup center");
 assert.ok(e.pickup(player,boss.armPickupPoint(player)));boss.update(0,player);e.tick(2,player,front,19.1);const left=e.carryLeft;
 e.dropArm(player);boss.update(0,player);assert.ok(e.pickup(player,boss.armPickupPoint(player)));assert.equal(e.carryLeft,left);
 boss.dispose();
});

test("real engine pickup accepts held E, buffered taps and the HUD request; holding never immediately drops it",()=>{
 const input={useDown:false,useEdge:false,attackEdge:false,heavyEdge:false};
 const C=engineMethods(["tickBossEncounter","bossPickupOffer","requestBossArmPickup"],{input,BOSS_FIGHT:B,gameAudio:{breakLimb(){},bossDischarge(){},bossBlock(){},swing(){}},_up:new T.Vector3(0,1,0)});
 for(const gesture of ["hold","tap","button"]){
  const boss=new Mastermind(new T.Scene()),{e,player}=setup(boss);sever(boss,e,player,0);
  const p={alive:true,x:player.x,z:player.z,y:0,yaw:0,rig:{root:{position:player},radius:.7},limbs:{torso:{attached:true}},left:{},right:{},downT:0,dodgeT:0,slamT:0};
  const g=Object.assign(new C(),{bossMode:true,screen:"playing",player:p,mastermind:boss,bossEncounter:e,bossFeeding:{ignored:new Set()},bossPickupBuffer:0,bossUseHeld:false,arena:{radius:19.1},enemies:[],pickups:[],debris:[],bossAttack:{frame:null},arms:()=>2,froze:()=>false});
  for(const name of ["cancelWind","resetLaser","addFloater","claimBank","burst","pairStop"])g[name]=()=>{};
  input.useDown=gesture==="hold";input.useEdge=gesture!=="button";
  if(gesture==="button")g.requestBossArmPickup();
  for(let i=0;i<70;i++){g.tickBossEncounter(1/60);input.useEdge=false;}
  assert.equal(e.carried,false,"pickup skipped the falling/stagger pose");
  for(let i=0;i<60;i++)g.tickBossEncounter(1/60);
  assert.ok(e.carried,`${gesture}: failed pickup`);
  for(let i=0;i<30;i++)g.tickBossEncounter(1/60);assert.ok(e.carried,"holding retriggered drop");
  input.useDown=false;g.tickBossEncounter(1/60);input.useEdge=true;g.tickBossEncounter(1/60);input.useEdge=false;
  assert.equal(e.carried,false,"fresh E did not drop");boss.dispose();
 }
});

test("solid arm armor shares the torso's matte black material without emissive or metallic highlights",()=>{
 const boss=new Mastermind(new T.Scene()),bodyMaterials=new Set();
 for(const child of boss.spine.children)if(child.isMesh)bodyMaterials.add(child.material);
 let shared=false;
 for(const mesh of armMeshes(boss))for(const mat of (Array.isArray(mesh.material)?mesh.material:[mesh.material])){
  assert.ok(mat.roughness>=.9);assert.ok(mat.metalness<=.1);assert.equal(mat.emissive.getHex(),0);
  assert.ok(mat.color.r<.001&&mat.color.g<.001&&mat.color.b<.002);shared ||= bodyMaterials.has(mat);
 }
 assert.ok(shared);boss.dispose();
});
