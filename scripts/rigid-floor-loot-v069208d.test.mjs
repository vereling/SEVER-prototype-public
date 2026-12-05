import test from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import * as T from "three";
import { gameModule } from "./game-test-support.mjs";
const {prepareRigidFloorLoot}=gameModule("rigidFloorLoot.ts");
const dt=1/60;
function part(x,z,w=.22,h=.18,d=.47) {
 const scene=new T.Scene(),root=new T.Group(),limb=new T.Group();
 const mesh=new T.Mesh(new T.BoxGeometry(w*2,h*2,d*2),new T.MeshBasicMaterial());
 root.position.set(x,0,z);mesh.position.y=h+.05;limb.add(mesh);root.add(limb);scene.add(root);
 return {root,limb,vx:0,vz:0,slot:"arm"};
}
const robot=(id,x,z)=>({id,alive:true,x,y:0,z,vx:0,vz:0,rig:{radius:.5}});
const lowest=p=>new T.Box3().setFromObject(p.limb).min.y;
test("real rigid contacts rotate around horizontal axes, push back, pass motion through a pile and respect the floor",async()=>{
 const physics=await prepareRigidFloorLoot({radius:19.1,obstacles:[]});
 try{
  const a=part(0,0), b=part(1.3,0), u=robot(1,-2,-.18);
  let tilt=0,pushback=0,min=Infinity,maxX=0;
  for(let i=0;i<480;i++) {
   u.x=Math.min(2,-2+i*.105);u.vx=i<39?6.3:0;
   physics.step(dt,[a,b],u,[]);
   tilt=Math.max(tilt,Math.hypot(a.root.quaternion.x,a.root.quaternion.z));
   if(i<38)pushback=Math.max(pushback,6.3-u.vx);
   min=Math.min(min,lowest(a),lowest(b));
   maxX=Math.max(maxX,b.root.position.x);
  }
  assert.ok(tilt>.05,`max roll quaternion ${tilt}`);
  assert.ok(pushback>.01,`no reciprocal response: ${pushback}`);
  assert.ok(maxX>1.5,`neighbor did not move: ${maxX}`);
  assert.ok(min>-.035,`penetrated floor: ${min}`);
  assert.ok(physics.isSleeping(b),"settled parts go to sleep");
 }finally{physics.dispose();}
});
test("furnace cargo leaves and re-enters the rigid world, with no stale body",async()=>{
 const physics=await prepareRigidFloorLoot({radius:19.1,obstacles:[]}),a=part(2,2);
 try{
  physics.step(dt,[a],undefined,[]);assert.equal(physics.has(a),true);
  a.carrier=5;physics.step(dt,[a],undefined,[]);assert.equal(physics.has(a),false);
  delete a.carrier;
  physics.step(dt,[a],undefined,[],{isAirborne:()=>true});assert.equal(physics.has(a),false);
  a.root.position.y=0;a.root.rotation.set(0,0,0);
  physics.step(dt,[a],undefined,[]);assert.equal(physics.has(a),true);
  physics.remove(a);assert.equal(physics.count(),0);
 }finally{physics.dispose();}
});
test("full 20-piece pile and ten moving robots stay bounded over repeated contacts",async t=>{
 const physics=await prepareRigidFloorLoot({radius:19.1,obstacles:[{x:4,z:1,r:.9}]});
 const p=Array.from({length:20},(_,i)=>part((i%5-2)*.72,(Math.floor(i/5)-2)*.85));
 const actors=Array.from({length:10},(_,i)=>robot(i,-4,(i-5)*.8));
 try{
  const start=performance.now();
  for(let j=0;j<900;j++){
   for(let i=0;i<actors.length;i++)actors[i].x=5*Math.sin(j*.018+i*.75);
   physics.step(dt,p,undefined,actors);
  }
  const elapsed=performance.now()-start;
  assert.equal(physics.count(),20);
  for(const a of p){
   const {x,y,z}=a.root.position;
   assert.ok(Number.isFinite(x+y+z)&&Math.hypot(x,z)<19.5&&lowest(a)>-.08);
   physics.remove(a);
  }
  assert.equal(physics.count(),0);
  t.diagnostic(`Rapier, 20 pieces / 10 movers, ${(elapsed/900).toFixed(3)} ms per fixed step on executor (solver only)`);
 }finally{physics.dispose();}
});
