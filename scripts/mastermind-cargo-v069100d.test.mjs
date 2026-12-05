import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gameModule,engineMethods} from './game-test-support.mjs';
const {BossFeeding,TOSS,tossPose}=gameModule('bossFeeding.ts');
const {frameGiantBat,giantBatEnvelope}=gameModule('bossBat.ts');
function setup(){const scene=new T.Scene(),root=new T.Group(),marker=new T.Object3D();scene.add(root);root.add(marker);const food={root,marker,enemyFood:true,vx:0,vz:0},agent={id:1,x:0,y:0,z:0,yaw:0,ready:true,grip:new T.Vector3(0,1.5,1)};return {f:new BossFeeding(),food,foods:[food],agent,mouth:new T.Vector3(0,1.8,6)};}
for(const removal of ['graft','destroy','expiry','scene removal'])test(`released cargo ${removal} cancels flight without heal`,()=>{
 const s=setup();let heals=0;const tick=()=>s.f.tick(1/60,[s.agent],s.foods,s.mouth,()=>heals++);
 for(let i=0;i<25&&!s.f.flights.length;i++)tick();assert.equal(s.f.flights.length,1);assert.equal(s.food.carrier,undefined);
 if(removal!=='scene removal')s.foods.length=0;s.food.root.removeFromParent();
 for(let i=0;i<90;i++)tick();assert.equal(heals,0);assert.equal(s.f.flights.length,0);assert.equal(s.f.isAirborne(s.food),false);
});
test('live food heals once, starts at hand grip, leaves recovery after release',()=>{
 const s=setup();let heals=0;for(let i=0;i<25&&!s.f.flights.length;i++)s.f.tick(1/60,[s.agent],s.foods,s.mouth,()=>heals++);
 assert.ok(s.f.recovery.has(1));assert.equal(s.f.assigned(1),false);assert.equal(s.f.flights[0].y,s.agent.grip.y);
 for(let i=0;i<60;i++)s.f.tick(1/60,[s.agent],s.foods,s.mouth,()=>{heals++;s.foods.length=0;s.food.root.removeFromParent();});assert.equal(heals,1);assert.equal(s.f.recovery.size,0);
});
test('stationary carrier outside range receives full six-second stall grace',()=>{
 const s=setup();s.mouth.z=20;for(let i=0;i<359;i++)s.f.tick(1/60,[s.agent],s.foods,s.mouth,()=>{});assert.equal(s.f.ignored.size,0);
 for(let i=0;i<5;i++)s.f.tick(1/60,[s.agent],s.foods,s.mouth,()=>{});assert.equal(s.f.ignored.size,1);
});
test('carrier cannot wind up backwards; throw extends forward and recovers',()=>{
 const s=setup();s.agent.yaw=Math.PI;for(let i=0;i<120;i++)s.f.tick(1/60,[s.agent],s.foods,s.mouth,()=>{});assert.equal(s.f.flights.length,0);assert.equal(s.f.claims.get(1).wind,0);
 s.agent.yaw=0;for(let i=0;i<25&&!s.f.flights.length;i++)s.f.tick(1/60,[s.agent],s.foods,s.mouth,()=>{});assert.equal(s.f.flights.length,1);assert.ok(TOSS.follow>.2);assert.ok(tossPose(1).arm<0);
});
test('ordinary enemies are not canceled or captured by feeding controller',()=>{
 const C=engineMethods(['controlBossCarrier']);const f=new BossFeeding();let canceled=0;
 const g=Object.assign(new C(),{bossMode:true,bossEncounter:{feeding:true},bossFeeding:f,cancelWind:()=>canceled++});
 assert.equal(g.controlBossCarrier({id:7,limbs:{head:{attached:true}}},1/60),false);assert.equal(canceled,0);
});
test('retained bat framing contains whole swing at rim and center without geometry resizing',()=>{
 for(const fov of [45,55,70])for(const yaw of [0,.8,Math.PI])for(const z of [0,18]){
  const player=new T.Vector3(0,0,z),camera=new T.PerspectiveCamera(fov,16/9,.1,250);camera.position.set(0,4,z-8);camera.lookAt(player.clone().add(new T.Vector3(0,1,0)));
  const points=giantBatEnvelope(player,yaw),frame=frameGiantBat(camera,points,player,fov,p=>{const r=Math.hypot(p.x,p.z);if(r>19){p.x*=19/r;p.z*=19/r;}});
  assert.equal(frame.fov,Math.max(75,fov));camera.fov=frame.fov;camera.position.copy(frame.eye);camera.lookAt(frame.center);camera.updateMatrixWorld();camera.updateProjectionMatrix();
  for(const point of points){const q=point.clone().project(camera);assert.ok(Math.abs(q.x)<=1&&Math.abs(q.y)<=1&&q.z<1);}
 }
});
