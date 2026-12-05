import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gameModule} from './game-test-support.mjs';
const {Mastermind}=gameModule('mastermind.ts');
const {BossEncounter}=gameModule('bossEncounter.ts');
const {ArenaLayerPass,BossLayerPass}=gameModule('bossLayerPass.ts');

test('photo4/5 load holds the elbow wide and the forearm upright on either side and in double slaps',()=>{
 const boss=new Mastermind(new T.Scene());
 for(const yaw of [0,.4,Math.PI/2,Math.PI])for(const sides of [[0],[1],[0,1]]){
  boss.start(yaw,19.1);boss.elapsed=19;const e=new BossEncounter(),player=new T.Vector3(Math.sin(yaw)*10,0,Math.cos(yaw)*10);
  e.sides=sides;e.enter('wind');e.tick(.05,player,player.clone().normalize(),19.1);boss.encounter=e;
  e.enter('lock');boss.update(0,player);
  for(const i of sides){
   const s=boss.upperArms[i].getWorldPosition(new T.Vector3()),elbow=boss.forearms[i].getWorldPosition(new T.Vector3()),wrist=boss.fistWorlds[i];
   const upper=elbow.clone().sub(s),fore=wrist.clone().sub(elbow),out=new T.Vector3(i===0?-1:1,0,0).transformDirection(boss.stage.matrixWorld);
   const bend=T.MathUtils.radToDeg(upper.angleTo(fore));
   assert.ok(bend>55&&bend<100,`loaded arm is a spoke or an overfolded punch: ${bend}`);
   assert.ok(upper.dot(out)>6,'elbow tucked in rather than lifted to the side');
   assert.ok(fore.clone().normalize().y>.85,'forearm did not stand upright');
   assert.ok(elbow.y>s.y+3&&wrist.y>elbow.y+7,'hand did not follow lifted elbow');
  }
 }boss.dispose();
});

test('mist draws once after the boss with combined depth, preserves hidden objects and restores on draw failure',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),root=new T.Group();scene.add(root);
 const geometry=new T.PlaneGeometry(),material=new T.MeshBasicMaterial();
 const actor=new T.Mesh(geometry,material),bossMesh=new T.Mesh(geometry,material),mist=new T.Mesh(geometry,material),off=new T.Mesh(geometry,material);
 bossMesh.layers.set(1);root.add(bossMesh);mist.userData.arenaMist=true;off.userData.arenaMist=true;off.visible=false;scene.add(actor,mist,off);
 const boss=new BossLayerPass(scene,camera),arena=new ArenaLayerPass(scene,camera,boss),buffer=new T.WebGLRenderTarget(16,16);boss.configure(root);
 let draws=[],clears=0,target=null,fail=false;
 const renderer={autoClear:true,autoClearColor:true,autoClearDepth:true,autoClearStencil:true,getRenderTarget:()=>target,setRenderTarget:t=>target=t,clear(){clears++;},render(){
   draws.push([actor.visible,bossMesh.visible,mist.visible,camera.layers.mask]);
   assert.equal(off.visible,false);
   if(fail&&mist.visible)throw Error('mist failure');
 }};
 arena.render(renderer,buffer,buffer);boss.render(renderer,buffer,buffer);
 assert.deepEqual(draws,[[true,true,false,1],[false,true,false,2],[false,false,true,1]]);
 assert.equal(clears,1,'depth cleared between solid layers and mist');
 assert.ok(actor.visible&&bossMesh.visible&&mist.visible);assert.equal(camera.layers.mask,1);assert.equal(renderer.autoClear,true);
 fail=true;arena.render(renderer,buffer,buffer);assert.throws(()=>boss.render(renderer,buffer,buffer),/mist failure/);
 assert.ok(actor.visible&&bossMesh.visible&&mist.visible);assert.equal(camera.layers.mask,1);assert.equal(renderer.autoClear,true);
 fail=false;root.visible=false;draws=[];arena.render(renderer,buffer,buffer);boss.render(renderer,buffer,buffer);
 assert.equal(draws.length,1);assert.equal(draws[0][2],true);
 boss.dispose();buffer.dispose();geometry.dispose();material.dispose();
});
