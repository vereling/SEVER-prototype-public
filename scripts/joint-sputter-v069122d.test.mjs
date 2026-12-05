import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {gameModule} from './game-test-support.mjs';
const {JointGasEffects,JOINT_GAS,JOINT_SPUTTER}=gameModule('jointGas.ts');
const {defaultLightFlags,setLightFlags}=gameModule('lightToggles.ts');
function setup(){const scene=new THREE.Scene(),fx=new JointGasEffects(scene),anchor=new THREE.Object3D();scene.add(anchor);let open=true;fx.start(anchor,anchor,()=>open);return {scene,fx,anchor,close:()=>open=false};}
function spark(fx){for(let i=0;i<10&&!fx.sparks.some(p=>p.life>0);i++)fx.tick(.02);assert.ok(fx.sparks.some(p=>p.life>0));}
function position(mesh,index){const m=new THREE.Matrix4();mesh.getMatrixAt(index,m);return new THREE.Vector3().setFromMatrixPosition(m);}

test('122d dark gas and tiny irregular spark bursts use fixed pools and local shadowless light',()=>{
 const {scene,fx}=setup();try{
  assert.match(fx.mesh.material.fragmentShader,/vec4\(\.12,\.16,\.15,a\)/);
  assert.equal(fx.sparks.length,128);assert.equal(fx.lights.length,2);assert.equal(scene.children.filter(o=>o.isMesh).length,2);
  assert.ok(fx.lights.every(l=>l.visible&&!l.castShadow&&l.intensity===0&&l.userData.lightId==='combat'));
  spark(fx);const live=fx.sparks.filter(p=>p.life>0);assert.ok(live.length>=1&&live.length<=3);
  assert.ok(live.every(p=>p.max>=.07&&p.max<=.18));assert.ok(fx.lights.some(l=>l.intensity>0));
  assert.ok(fx.lights.every(l=>l.intensity<=JOINT_SPUTTER.maxIntensity&&l.distance<=JOINT_SPUTTER.maxRange));
  assert.ok(fx.vents[0].nextBurst>fx.vents[0].age+.099&&fx.vents[0].nextBurst<=fx.vents[0].age+.321);
 }finally{fx.dispose();}
});

test('122d render sync follows a temporarily posed socket without advancing clocks or simulation particles',()=>{
 const {fx,anchor}=setup();try{
  spark(fx);const v=fx.vents[0],s=fx.sparks.find(p=>p.life>0),before=s.position.clone(),age=v.age,life=s.life,flash=v.flash;
  anchor.position.set(4,2,-3);anchor.rotation.z=.4;fx.syncRender();
  assert.equal(v.age,age);assert.equal(s.life,life);assert.equal(v.flash,flash);assert.deepEqual(s.position.toArray(),before.toArray());
  assert.ok(fx.lights[0].position.distanceTo(new THREE.Vector3(4,2,-3))<1e-9);
  const sparkIndex=fx.sparkGlow.array.slice(0,fx.sparkMesh.count).findIndex(x=>x===0);
  assert.ok(position(fx.sparkMesh,sparkIndex).distanceTo(new THREE.Vector3(4,2,-3))<1e-6);
  const rendered=fx.sparkMesh.instanceMatrix.array.slice();fx.syncRender();assert.deepEqual(fx.sparkMesh.instanceMatrix.array,rendered);
  // Next tick releases the old spark from the socket; later pose changes do not drag it.
  const birthOffset=s.renderOffset.clone();
  // Engine restores the rig to its simulation pose before the next fixed tick.
  anchor.position.set(0,0,0);fx.tick(.01);
  assert.deepEqual(s.renderOffset.toArray(),birthOffset.toArray(),"internal upload must not clear the presentation birth displacement");
  anchor.position.x=9;fx.syncRender();assert.ok(s.position.x<1);
  const releasedIndex=fx.sparkGlow.array.slice(0,fx.sparkMesh.count).findIndex(x=>x===0);
  const expected=s.position.clone().add(birthOffset);
  assert.ok(position(fx.sparkMesh,releasedIndex).distanceTo(expected)<1e-6,"released spark must retain its birth displacement, not jump or follow the current socket");
  assert.deepEqual(s.renderOffset.toArray(),birthOffset.toArray());
  fx.tick(0);assert.equal(v.age,age+.01);
 }finally{fx.dispose();}
});

for(const hz of [30,60,144])test(`122d sputter/lights stop with 2.5 simulation-second vent at ${hz}Hz`,()=>{
 const {fx}=setup();try{for(let i=0;i<Math.round(JOINT_GAS.duration*hz);i++)fx.tick(1/hz);assert.equal(fx.activeEmitters,0);assert.ok(fx.sparks.every(p=>p.life===0));assert.ok(fx.lights.every(l=>l.intensity===0));assert.equal(fx.sparkMesh.count,0);}finally{fx.dispose();}
});

test('122d graft, removal, stopOwner and reset clean flash/sparks while old gas remains a world-space trail',()=>{
 for(const action of ['graft','remove','owner','reset']){
  const {fx,anchor,close}=setup();try{spark(fx);if(action==='graft'){close();fx.tick(.01);}if(action==='remove'){anchor.removeFromParent();fx.tick(.01);}if(action==='owner')fx.stopOwner(anchor);if(action==='reset')fx.clear();
   assert.equal(fx.activeEmitters,0);assert.ok(fx.sparks.every(p=>p.life===0));assert.ok(fx.lights.every(l=>l.intensity===0));assert.equal(fx.sparkMesh.count,0);
  }finally{fx.dispose();}
 }
});

test('122d render-only graft check extinguishes glow/light without advancing the lifecycle',()=>{
 const {fx,close}=setup();try{spark(fx);const age=fx.vents[0].age;close();fx.syncRender();assert.equal(fx.vents[0].age,age);assert.equal(fx.sparkMesh.count,0);assert.ok(fx.lights.every(l=>l.intensity===0));}finally{fx.dispose();}
});

test('122d existing combat-light switch is respected without re-enabling hidden lamps',()=>{
 const {fx}=setup();try{spark(fx);const flags=defaultLightFlags();flags.combat=false;setLightFlags(flags);fx.lights[0].visible=false;fx.syncRender();assert.ok(fx.lights.every(l=>l.intensity===0));assert.equal(fx.lights[0].visible,false);
  setLightFlags(defaultLightFlags());fx.syncRender();assert.ok(fx.lights.some(l=>l.intensity>0));assert.equal(fx.lights[0].visible,false);
 }finally{setLightFlags(defaultLightFlags());fx.dispose();}
});

test('122d saturation, warm failure and double disposal keep allocation/cleanup bounded',()=>{
 const {fx,scene}=setup();const mesh=fx.sparkMesh,geometry=mesh.geometry,material=mesh.material,buffer=mesh.instanceMatrix;
 for(let i=0;i<90;i++){const a=new THREE.Object3D();scene.add(a);fx.start(a,a,()=>true,3.2);fx.tick(.07);}
 assert.ok(fx.activeEmitters<=32);assert.ok(mesh.count<=JOINT_SPUTTER.particles+JOINT_GAS.emitters);assert.equal(mesh.geometry,geometry);assert.equal(mesh.material,material);assert.equal(mesh.instanceMatrix,buffer);assert.equal(scene.children.filter(o=>o.isLight).length,2);
 assert.throws(()=>fx.warm(new THREE.PerspectiveCamera(),()=>{assert.equal(mesh.count,1);assert.equal(fx.sparkAlpha.getX(0),0);assert.ok(fx.lights.every(l=>l.intensity===0));throw Error('warm render');}));
 assert.equal(mesh.count,0);assert.ok(fx.sparks.every(p=>p.life===0));assert.ok(fx.lights.every(l=>l.intensity===0));
 let freed=0;for(const x of [fx.mesh.geometry,fx.mesh.material,geometry,material])x.addEventListener('dispose',()=>freed++);
 fx.dispose();fx.dispose();assert.equal(freed,4);assert.equal(mesh.parent,null);assert.ok(fx.lights.every(l=>l.parent===null));fx.tick(.1);fx.syncRender();assert.equal(mesh.count,0);
});

test('122d reused spark slots discard prior presentation birth displacement',()=>{
 const {fx,anchor}=setup();try{
  spark(fx);const old=fx.sparks.find(p=>p.life>0),slot=fx.sparks.indexOf(old);
  anchor.position.x=4;fx.syncRender();assert.equal(old.renderOffset.x,4);
  fx.clear();anchor.position.set(0,0,0);fx.sparkCursor=slot;fx.start(anchor,anchor,()=>true);spark(fx);
  assert.ok(old.life>0);assert.deepEqual(old.renderOffset.toArray(),[0,0,0]);
 }finally{fx.dispose();}
});
