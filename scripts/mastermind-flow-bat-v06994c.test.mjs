import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gameModule,engineMethods} from './game-test-support.mjs';
const {Mastermind}=gameModule('mastermind.ts'),{BossEncounter,BOSS_FIGHT}=gameModule('bossEncounter.ts');
const {giantBatPose,gripGiantBat,giantBatEnvelope,frameGiantBat,BAT_GRIP}=gameModule('bossBat.ts');
const {buildRobot}=gameModule('robot.ts'),{CAMERA_DEFAULTS}=gameModule('cameraSettings.ts');
const {slapCurve}=gameModule('bossSlapMotion.ts');

test('motion curves preserve interior velocity without overshooting and stop only at reversals',()=>{
 const times=[0,.7,1.6,2.65,3.2,3.63],v=[0,1,4,5,4,0],h=1e-5;
 for(let i=1;i<times.length-1;i++){
  const t=times[i],left=(slapCurve(t,times,v)-slapCurve(t-h,times,v))/h,right=(slapCurve(t+h,times,v)-slapCurve(t,times,v))/h;
  assert.ok(Math.abs(left-right)<.003);
  if(i!==3)assert.ok(Math.abs(left)>.1,'interior waypoint stopped');
 }
 for(let i=0;i<times.length-1;i++)for(let f=0;f<=100;f++){
  const x=slapCurve(T.MathUtils.lerp(times[i],times[i+1],f/100),times,v);
  assert.ok(x>=Math.min(v[i],v[i+1])-1e-8&&x<=Math.max(v[i],v[i+1])+1e-8);
 }
});

test('committed warning keeps the hand in motion and joins wind and drive with continuous velocity',()=>{
 const boss=new Mastermind(new T.Scene());
 for(const sides of [[0],[1],[0,1]]){
  boss.start(.4,19.1);boss.elapsed=19;const e=new BossEncounter();e.sides=sides;boss.encounter=e;
  const player=new T.Vector3(4,0,10);e.enter('wind');e.tick(.01,player,new T.Vector3(Math.sin(.4),0,Math.cos(.4)),19.1);
  const pose=(phase,time)=>{e.enter(phase);e.time=time;boss.update(0,player);return boss.fistWorlds[sides[0]].clone();};
  const h=1e-4;
  for(const [a,b] of [['rest','wind'],['wind','lock'],['lock','slam']]){
   e.enter(a);const d=e.duration,prev=pose(a,d-h),join=pose(a,d),next=pose(b,h),zero=pose(b,0);
   assert.ok(join.distanceTo(zero)<1e-6);
   const before=join.clone().sub(prev).divideScalar(h),after=next.clone().sub(zero).divideScalar(h);
   assert.ok(before.distanceTo(after)<.15,`${a} velocity jump ${before.distanceTo(after)}`);
  }
  const first=pose('lock',.1),last=pose('lock',.45);
  assert.ok(first.distanceTo(last)>.5,'warning froze the raised hand');
 }
 boss.dispose();
});

test('both player hands remain at the shared handle through the full bat swing',()=>{
 const rig=buildRobot('zeta');
 for(const yaw of [0,.4,Math.PI/2,Math.PI])for(let i=0;i<=120;i++){
  rig.root.position.set(2,0,-4);rig.root.rotation.y=yaw;
  const p=giantBatPose(rig.root.position,yaw,BOSS_FIGHT.swing*i/120);
  rig.torso.rotation.set(.16,p.turn,0);rig.pelvis.rotation.y=p.turn*.38;
  gripGiantBat(rig,p.grip,p.axis);
  for(const [fore,sign] of [[rig.leftFore,-1],[rig.rightFore,1]]){
   const tip=fore.localToWorld(new T.Vector3(0,-.44,0)),target=p.grip.clone().addScaledVector(p.axis,sign*.15);
   assert.ok(tip.distanceTo(target)<.08,`hand detached ${yaw}/${i}/${sign}: ${tip.distanceTo(target)}`);
  }
 }
});

const Camera=engineMethods(['containCamera','frameBossBat'],{THREE:T,giantBatEnvelope,frameGiantBat,CAMERA_DEFAULTS});
function fixture(){
 const g=new Camera();Object.assign(g,{bossMode:true,screen:'playing',hasBody:()=>true,camLookY:1.52,camYaw:0,player:{x:0,y:0,z:0,rig:{root:new T.Group()}},cameraSettings:{...CAMERA_DEFAULTS},
  camera:new T.PerspectiveCamera(55,16/9,.1,250),arena:{radius:19.1,obstacles:[]},camLookFollow:new T.Vector3(0,1.5,0),
  bossBatCameraWeight:0,bossBatEyeOffset:new T.Vector3(),bossBatLookOffset:new T.Vector3(),bossBatFovOffset:0});
 return g;
}
test('the wide camera fits both real stolen arms for a whole swing at center and rim',()=>{
 const boss=new Mastermind(new T.Scene()),g=fixture();
 for(const side of [0,1])for(const xz of [[0,0],[0,16],[16,0],[-16,0]])for(const yaw of [0,Math.PI/2])for(const aspect of [16/9,4/3]){
  boss.start(0,19.1);boss.elapsed=19;const e=new BossEncounter();boss.encounter=e;e.sides=[side];e.enter('exposed');boss.update(0,new T.Vector3());
  e.hitFist(side,999);boss.update(0,new T.Vector3());e.enter('pickup');e.carried=true;e.enter('armed');boss.carryYaw=yaw;
  const player=new T.Vector3(xz[0],0,xz[1]);Object.assign(g.player,{x:player.x,z:player.z});g.camYaw=yaw;
  g.camera.aspect=aspect;g.camera.position.copy(player).add(new T.Vector3(-Math.sin(yaw)*4,2.5,-Math.cos(yaw)*4));g.camera.lookAt(player.clone().setY(1.5));
  const bounds=giantBatEnvelope(player,yaw),frame=frameGiantBat(g.camera,bounds,player,55,p=>g.containCamera(p));
  const camera=g.camera.clone();camera.position.copy(frame.eye);camera.lookAt(frame.center);camera.fov=frame.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  // 131g intentionally permits the camera beyond the pit; retain floor and
  // complete player/weapon framing checks below rather than the obsolete wall clamp.
  assert.ok(frame.eye.toArray().every(Number.isFinite));assert.ok(frame.eye.y>=.4);
  for(let j=0;j<8;j++){
   const v=player.clone().add(new T.Vector3(j&1?.7:-.7,j&2?2.2:0,j&4?.7:-.7)).project(camera);
   assert.ok(Math.abs(v.x)<.98&&Math.abs(v.y)<.98,'player cropped by weapon framing');
  }
  for(let i=0;i<=50;i++){
   e.swingTime=BOSS_FIGHT.swing*i/50;boss.update(0,player);
   const handle=boss.upperArms[side].localToWorld(BAT_GRIP.clone()),pose=giantBatPose(player,yaw,e.swingTime);
   assert.ok(handle.distanceTo(pose.grip)<1e-7,'weapon and player do not share a handle');
   boss.upperArms[side].traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position;
    for(let n=0;n<a.count;n++){const v=new T.Vector3().fromBufferAttribute(a,n).applyMatrix4(o.matrixWorld).project(camera);
     assert.ok(Math.abs(v.x)<.98&&Math.abs(v.y)<.98&&v.z>-1&&v.z<1,`cropped ${side}/${xz}/${yaw}/${i}: ${v.toArray()}`);}
   });
  }
 }
 boss.dispose();
});

test('camera eases into the bat view and restores the unchanged saved settings after release',()=>{
 const g=fixture(),arm=new T.Mesh(new T.BoxGeometry(2,24,2));arm.position.y=12;
 g.mastermind={upperArms:[arm],carryYaw:0};g.bossEncounter={carried:true,detached:0};
 const saved={...g.cameraSettings},base=new T.Vector3(0,2.5,-4);
 const render=()=>{g.camera.position.copy(base);g.camera.lookAt(g.camLookFollow);g.camera.fov=g.cameraSettings.fov;g.frameBossBat(1/60);};
 render();assert.ok(g.bossBatCameraWeight>0&&g.bossBatCameraWeight<.2);const first=g.camera.position.distanceTo(base);
 for(let i=0;i<90;i++)render();assert.ok(g.camera.position.distanceTo(base)>first*5);
 g.bossEncounter.carried=false;const before=g.camera.position.clone();render();
 assert.ok(g.camera.position.distanceTo(before)<5,'release snapped home');
 for(let i=0;i<180;i++)render();
 assert.ok(g.camera.position.distanceTo(base)<.01);assert.equal(g.camera.fov,saved.fov);assert.deepEqual(g.cameraSettings,saved);
});
