import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {engineMethods,gameModule} from "./game-test-support.mjs";
const {MotionTrails}=gameModule("motionTrails.ts");
const {KINDS}=gameModule("kinds.ts");
const Probe=engineMethods(["updateMotionTrails"],{
 THREE,KINDS,_wp:new THREE.Vector3(),useGameStore:{getState:()=>({motionAmount:10})}
});
test("only head travel drives its trail: interpolate world center, not roll axis or hidden joints",()=>{
 const head={id:8,kind:"zeta",alive:true,x:1,y:.05,z:3,poseReady:true,
  posePrev:{x:-2,y:.1,z:2},poseSim:{x:1,y:.3,z:3},
  limbs:{torso:{attached:false},head:{attached:true}},rig:{torso:{getWorldPosition(){assert.fail("hidden torso sampled");}}}};
 const points=[];
 const g=Object.assign(new Probe(),{player:head,enemies:[],debris:[],beams:[],screen:"playing",hasBody:()=>true,froze:()=>false,
  motionTrails:{begin(){},paint(){},sampleHead:(id,v)=>points.push([id,v.clone()])}});
 g.updateMotionTrails(.5);
 assert.equal(points.length,1);assert.equal(points[0][0],"8:head");
 assert.ok(points[0][1].distanceTo(new THREE.Vector3(-.5,.39,2.5))<1e-10);
});
test("head trail has flat, narrow travel-normal width and a tapered tail independent of camera",()=>{
 const fx=new MotionTrails(),camera=new THREE.PerspectiveCamera();
 camera.position.set(-1,7,3);
 const p=new THREE.Vector3(0,.19,0);
 fx.begin(1/60,1);fx.sampleHead("h",p,0xffffff);
 fx.begin(1/60,1);p.set(.2,.22,.15);fx.sampleHead("h",p,0xffffff);
 fx.paint(camera);assert.equal(fx.segmentCount,1);
 const a=fx.geometry.attributes.position;
 const read=i=>new THREE.Vector3().fromBufferAttribute(a,i);
 const tail=read(1).sub(read(0)),nose=read(2).sub(read(5));
 assert.equal(tail.y,0);assert.equal(nose.y,0);
 assert.ok(Math.abs(tail.dot(new THREE.Vector3(.2,0,.15)))<1e-7);
 assert.ok(tail.length()<.09&&nose.length()<.15&&tail.length()<nose.length());
 const before=Array.from(a.array.slice(0,18));camera.position.set(9,1,-4);fx.paint(camera);
 assert.deepEqual(Array.from(a.array.slice(0,18)),before);
 fx.clear();fx.begin(1/60,1);fx.sampleHead("h",p,0xffffff);
 fx.begin(1/60,1);p.y+=.4;fx.sampleHead("h",p,0xffffff);fx.paint(camera);
 assert.equal(fx.segmentCount,0,"a stationary bounce does not smear");
 fx.dispose();
});

test("head trail stays visible longer without extending the other ribbons",()=>{
 const fx=new MotionTrails(),camera=new THREE.PerspectiveCamera();
 const p=new THREE.Vector3(0,.19,0);
 fx.begin(1/60,1);fx.sampleHead("h",p,0xffffff);fx.sample("arm",p,0xffffff);
 fx.begin(1/60,1);p.x+=.2;fx.sampleHead("h",p,0xffffff);fx.sample("arm",p,0xffffff);
 fx.paint(camera);assert.equal(fx.segmentCount,2);
 fx.begin(.1,1);fx.paint(camera);assert.equal(fx.segmentCount,1,"only the head tail survives 100ms");
 fx.begin(.04,1);fx.paint(camera);assert.equal(fx.segmentCount,0,"head tail still expires");
 fx.dispose();
});
