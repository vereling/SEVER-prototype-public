import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {gameModule} from "./game-test-support.mjs";
const {buildArena}=gameModule("arena.ts");
test("actual arena no longer renders or collides with the three exterior blocks",()=>{
 const scene=new THREE.Scene(), arena=buildArena(scene);
 const deleted=[[18.2,9.4],[-17.8,-10.2],[10.4,-18]];
 assert.equal(arena.radius,19.1);
 assert.deepEqual(arena.obstacles.map(({x,z})=>[x,z]),[[7.4,7.4],[-7.4,7.4],[7.4,-7.4],[-7.4,-7.4],[0,11.2],[0,-11.2]]);
 const m=new THREE.Matrix4(), t=new THREE.Vector3();
 arena.group.traverse(o=>{
  if(!o.isInstancedMesh||o.geometry.type!=="BoxGeometry")return;
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m);t.setFromMatrixPosition(m);
   assert.equal(deleted.some(([x,z])=>Math.hypot(x-t.x,z-t.z)<.0001),false);
  }
 });
 assert.ok(arena.group.children.some(o=>o.geometry?.type==="CircleGeometry" && o.geometry.parameters.radius===19.1 && o.position.y===.035));
 assert.ok(arena.group.children.some(o=>o.geometry?.type==="TorusGeometry" && o.geometry.parameters.radius===19.2));
 assert.ok(arena.steam.length>=20);
});
