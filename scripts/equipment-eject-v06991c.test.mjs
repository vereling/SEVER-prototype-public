import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gameModule,engineMethods} from './game-test-support.mjs';
const robot=gameModule('robot.ts'),types=gameModule('types.ts'),unit=gameModule('unit.ts');
const {EJECT}=gameModule('tuning.ts'),{EjectEffects}=gameModule('ejectEffects.ts');
const {Input}=gameModule('input.ts'),binds=gameModule('binds.ts');
const {paintHeatMaterials}=gameModule('heatPaint.ts');
const makeUnit=()=>({rig:robot.buildRobot('zeta'),limbs:unit.copyLimbs(robot.KIND_STATS.zeta.hp,'zeta'),kind:'zeta',alive:true,x:0,y:0,z:0,left:unit.idleArm(false),right:unit.idleArm(false)});

test('each eject key is independent; Q/E choose sides, bumpers swap and triggers attack',()=>{
 const input=new Input(); input.binds=binds.cloneBinds(binds.FACTORY);
 for(const key of ['KeyR','KeyF','KeyC','KeyX','KeyZ','ControlLeft']){
  input.setOverride([key]);input.sample();assert.equal(input.laserDown,true,key);assert.equal(input.useDown,false);
 }
 for(const [key,side] of [['KeyQ','left'],['KeyE','right']]){
  input.setOverride([key]);input.sample();assert.equal(input.laserDown,false);assert.equal(input.useSide,side);
 }
 input.setOverride(['KeyQ','KeyE']);input.sample();assert.equal(input.useSide,null);
 input.setOverride(null);
 const saved=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 try{
  let button=4;Object.defineProperty(globalThis,'navigator',{configurable:true,value:{getGamepads:()=>[{axes:[],buttons:Array.from({length:12},(_,i)=>({pressed:i===button,value:i===button?1:0}))}]}});
  input.sample();assert.equal(input.useSide,'left');assert.equal(input.attackDown,false);
  button=5;input.sample();assert.equal(input.useSide,'right');assert.equal(input.heavyDown,false);
  button=6;input.sample();assert.equal(input.attackDown,true);assert.equal(input.useDown,false);
  button=7;input.sample();assert.equal(input.heavyDown,true);assert.equal(input.useDown,false);
 }finally{if(saved)Object.defineProperty(globalThis,'navigator',saved);else delete globalThis.navigator;}
});

test('old custom controls migrate once, retain unrelated keys and resolve new eject collisions',()=>{
 const memory=new Map(),store={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
 Object.defineProperty(globalThis,'localStorage',{value:store,configurable:true});
 try{
  const old=binds.cloneBinds(binds.FACTORY);delete old.swapLeft;
  old.eject=[{kind:'key',code:'KeyQ'}];old.swap=[{kind:'key',code:'KeyE'},{kind:'pad',button:2}];
  old.roll=[{kind:'key',code:'KeyC'}];old.forward=[{kind:'key',code:'KeyI'}];
  memory.set('sever-binds',JSON.stringify(old));const next=binds.loadBinds();
  assert.deepEqual(next.forward,old.forward);assert.deepEqual(next.eject,binds.FACTORY.eject);
  assert.deepEqual(next.roll,binds.FACTORY.roll);assert.deepEqual(next.swapLeft,binds.FACTORY.swapLeft);
  assert.deepEqual(binds.loadBinds(),next);
 }finally{delete globalThis.localStorage;binds.saveBinds(binds.FACTORY);}
});

test('limb reflection is reversible without negative bone scale or reversed forward axis',()=>{
 const rig=robot.buildRobot('beta'),arm=rig.leftArm;arm.removeFromParent();arm.position.set(0,0,0);arm.quaternion.identity();
 robot.dressArmVerb(rig.leftFore,rig.palette,-1,'laser');
 const before=new Map();arm.updateWorldMatrix(true,true);
 arm.traverse(o=>{if(o.isMesh){const p=new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,0).applyMatrix4(o.matrixWorld);before.set(o,{p,g:o.geometry});}});
 robot.fitLimbSide(arm,1);arm.updateWorldMatrix(true,true);
 for(const [o,{p}] of before){const after=new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,o.geometry.index?0:2).applyMatrix4(o.matrixWorld);assert.ok(after.distanceTo(new T.Vector3(-p.x,p.y,p.z))<1e-6);}
 assert.equal(arm.scale.x,1);assert.equal(rig.leftFore.scale.x,1);
 robot.fitLimbSide(arm,-1);arm.updateWorldMatrix(true,true);
 for(const [o,{p,g}] of before){assert.equal(o.geometry,g);assert.ok(new T.Vector3().fromBufferAttribute(o.geometry.attributes.position,0).applyMatrix4(o.matrixWorld).distanceTo(p)<1e-6);}
 robot.attachLimb(rig.sockets.leftArm,arm);robot.disposeRobot(rig);
});

test('all arm abilities and legs graft over filled sockets on either requested side',()=>{
 const C=engineMethods(['graftPickup','unitHasLaser'],{...robot,...unit,...types,...gameModule('tuning.ts'),...gameModule('carry.ts'),gameAudio:{limbBreak(){}},noteVerb(){}});
 for(const slot of ['arm','leg'])for(const verb of slot==='arm'?['punch','hammer','laser','sword','shield']:[undefined])for(const donor of ['left','right'])for(const side of ['left','right']){
  const g=new C(),p=g.player=makeUnit(),source=robot.buildRobot('beta'),id=side+(slot==='arm'?'Arm':'Leg'),sourceId=donor+(slot==='arm'?'Arm':'Leg');
  const limb=robot.detachLimb(source,sourceId,new T.Scene()),root=new T.Group(),scene=new T.Scene();root.add(limb);scene.add(root);
  if(slot==='arm')robot.dressArmVerb(robot.findRole(limb,'fore'),source.palette,donor==='left'?-1:1,verb);
  g.scene=scene;const loot={slot,source:'beta',side:types.viewSideOf(sourceId),arm:verb,limb,root};g.pickups=[loot];
  const other=id.startsWith('left')?'right':'left',otherGroup=p.rig.groups[other+(slot==='arm'?'Arm':'Leg')];
  const dropped=[];g.tossDropped=(part)=>dropped.push(part);g.finishGraft=()=>{g.pickups=[];root.removeFromParent();};
  g.graftPickup(loot,true,p,side);
  assert.equal(p.rig.groups[id],limb);assert.equal(limb.parent,p.rig.sockets[id]);assert.equal(limb.userData.mountSign,side==='left'?-1:1);
  assert.equal(p.rig.groups[other+(slot==='arm'?'Arm':'Leg')],otherGroup);assert.equal(dropped.length,1);
  if(slot==='arm'){assert.equal(p.limbs[id].arm,verb);assert.equal(p[side].laser,verb==='laser');assert.equal(p[side].hammer,verb==='hammer');}
  for(const d of dropped)gameModule('renderResources.ts').disposeRenderTree(d);robot.disposeRobot(p.rig);robot.disposeRobot(source);
 }
});

test('both use 2x grounded down and 4x get-up without speeding up airborne down',()=>{
 const C=engineMethods(['tickKnockdown','legs'],{...gameModule('kinds.ts'),clearDumpPose(){}}),g=new C(),p=g.player=makeUnit(),enemy=makeUnit();
 for(const u of [p,enemy]){u.downT=.3;u.getupT=0;u.getupMax=.55;u.ringer=0;u.vx=4;u.vy=5;}
 g.tickKnockdown(p,.1);g.tickKnockdown(enemy,.1);assert.ok(Math.abs(p.downT-.1)<1e-9);assert.ok(Math.abs(enemy.downT-.1)<1e-9);
 p.y=2;p.downT=.3;g.tickKnockdown(p,.1);assert.ok(Math.abs(p.downT-.2)<1e-9);assert.equal(p.vy,5);assert.equal(p.vx,4);
 for(const u of [p,enemy]){u.downT=0;u.getupT=.5;}g.tickKnockdown(p,.1);g.tickKnockdown(enemy,.1);assert.ok(Math.abs(p.getupT-.1)<1e-9);assert.ok(Math.abs(enemy.getupT-.1)<1e-9);
 robot.disposeRobot(p.rig);robot.disposeRobot(enemy.rig);
});

test('eject heat boosts whole armor, survives repeat paint and restores on cancellation',()=>{
 const rig=robot.buildRobot('zeta'),root=rig.leftArm;let plate;root.traverse(o=>{if(o.isMesh&&o.userData.part==='upperArmL')plate=o;});
 const original=plate.material.color.clone();paintHeatMaterials(root,.8,true,1);const normal=plate.material.emissiveIntensity;
 paintHeatMaterials(root,.8,true,3);assert.ok(plate.material.emissiveIntensity>normal*2.9);
 assert.equal(paintHeatMaterials(root,.8,true,3).updated,0);
 paintHeatMaterials(root,0);assert.ok(plate.material.color.equals(original));robot.disposeRobot(rig);
});

test('ejection splash reaches new boundary and deals exactly 128',()=>{
 const C=engineMethods(['splashEject'],{EJECT,isHero:()=>false}),g=new C();g.player={alive:false};
 const target=x=>({alive:true,x,z:0,rig:{radius:.25},limbs:{torso:{attached:true}},vx:0,vy:0,vz:0});
 g.enemies=[target(5.9),target(6.3)];const hits=[];g.damageLimb=(u,id,dmg)=>hits.push({u,dmg});g.knockdown=()=>{};
 g.splashEject(0,0);assert.deepEqual(hits,[{u:g.enemies[0],dmg:128}]);
});

test('repeated and saturated explosions keep fixed objects/buffers and clear without disposal',()=>{
 const scene=new T.Scene(),fx=new EjectEffects(scene,3),objects=[],geometries=[];fx.root.traverse(o=>{objects.push(o);if(o.geometry)geometries.push(o.geometry);});
 for(let i=0;i<100;i++){fx.spawn(i,0);fx.tick(.03);}
 assert.equal(fx.slots.length,3);assert.ok(fx.slots.every(s=>s.life>0));fx.tick(2);assert.ok(fx.slots.every(s=>!s.group.visible));
 const after=[];fx.root.traverse(o=>after.push(o));assert.deepEqual(after,objects);assert.deepEqual(after.filter(o=>o.geometry).map(o=>o.geometry),geometries);
 fx.spawn(1,2);fx.clear();assert.ok(fx.slots.every(s=>s.life===0&&!s.group.visible));fx.dispose();assert.equal(scene.children.length,0);
});
