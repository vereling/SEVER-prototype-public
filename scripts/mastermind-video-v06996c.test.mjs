import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gameModule} from './game-test-support.mjs';
const {BossEncounter,BOSS_SLAP_TIMING:B}=gameModule('bossEncounter.ts');
const {Mastermind}=gameModule('mastermind.ts');
const {buildBossArm}=gameModule('bossArmModel.ts');

test('fixed reference motion lands once at 2.5 times authored speed across frame rates',()=>{
 const rest=new BossEncounter();rest.enter('rest');
 const contact=6.288333333333333,end=contact+6.333333333333333;
 const actualContact=1+.30+(contact-rest.duration)/2.5, actualEnd=1+.30+(end-rest.duration)/2.5;
 assert.ok(Math.abs(rest.duration+B.wind+B.lock+B.slam-contact)<1e-10);
 assert.ok(Math.abs(contact+B.exposed-end)<1e-10);
 for(const fps of [24,30,60,120,144]){
  const e=new BossEncounter();e.enter('rest');let hit=-1,withdraw=-1,hits=0;
  for(let n=1;n<Math.ceil(16*fps);n++){
   e.tick(1/fps,new T.Vector3(0,0,10),new T.Vector3(0,0,1),19.1);
   for(const ev of e.drain())if(ev==='slam'){hit=n/fps;hits++;}
   if(e.phase==='withdraw'){withdraw=n/fps;break;}
  }
  assert.equal(hits,1);assert.ok(hit>=actualContact-1e-8&&hit-actualContact<=1/fps+1e-8,`${fps}: ${hit}`);
  assert.ok(withdraw>=actualEnd-1e-8&&withdraw-actualEnd<=1/fps+1e-8);
 }
});

test('reference robot arm has planar armor, open mechanical links and individual articulated digits within contact dimensions',()=>{
 const armor=new T.MeshStandardMaterial(),joint=new T.MeshStandardMaterial(),geometries=[];
 for(const side of [-1,1]){
  const a=buildBossArm(side,armor,joint,g=>{geometries.push(g);return g});a.upper.updateMatrixWorld(true);
  const names=[];let count=0,triangles=0;
  a.upper.traverse(o=>{if(!o.isMesh)return;names.push(o.name);count++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;assert.notEqual(o.geometry.type,'SphereGeometry');});
  for(const label of ['Exposed elbow hinge','Paired forearm linkage','Square wrist cuff','Opposed thumb base'])assert.ok(names.includes(label));
  assert.equal(a.fingers.length,4);assert.equal(a.tips.length,4);assert.ok(triangles<6500,`${triangles} triangles`);
  const palm=a.hand.getObjectByName('Broad beveled palm');palm.geometry.computeBoundingBox();
  assert.ok(Math.abs(palm.geometry.boundingBox.max.z+palm.position.z-.735)<1e-6);
  assert.ok(new T.Box3().setFromObject(a.upper).getSize(new T.Vector3()).x<1.7,'bulky silhouette');
  assert.ok(count>25,'missing modeled joints and panels');
 }
 for(const g of geometries)g.dispose();armor.dispose();joint.dispose();
});

test('the reference high hold progresses without twitching and the torso settles behind a fixed planted palm',()=>{
 const b=new Mastermind(new T.Scene()),player=new T.Vector3(0,0,10);
 for(const sides of [[0],[1],[0,1]]){
  b.start(0,19.1);b.elapsed=19;const e=new BossEncounter();e.sides=sides;b.encounter=e;e.enter('wind');e.tick(.01,player,new T.Vector3(0,0,1),19.1);
  const pose=(phase,time)=>{e.enter(phase);e.time=time;b.update(0,player);};
  // Owner shortened the high hold. Inspect its final 1.125s before the drive.
  const holdEnd=B.wind-.54,holdStart=holdEnd-1.125;
  pose('wind',holdStart);const chest=b.spine.getWorldQuaternion(new T.Quaternion());let previous=b.fistWorlds[sides[0]].clone(),travel=0;
  for(let t=holdStart;t<=holdEnd;t+=1/60){pose('wind',t);const next=b.fistWorlds[sides[0]].clone();assert.ok(next.distanceTo(previous)<.15,'moving hold jerk');travel+=next.distanceTo(previous);previous=next;}
  assert.ok(travel>.5&&travel<8,'frozen or wandering load');
  pose('exposed',0);assert.ok(chest.angleTo(b.spine.getWorldQuaternion(new T.Quaternion()))>.7,'waist failed to fold into impact');
  const height=b.body.position.y;pose('exposed',.11);assert.ok(b.body.position.y<height-.1,'no weight absorption');
  for(let t=0;t<B.exposed;t+=.05){pose('exposed',t);for(const i of sides)assert.ok(b.fistWorlds[i].distanceTo(e.targets[i])<.02,'planted palm skates');}
 }
 b.dispose();
});

