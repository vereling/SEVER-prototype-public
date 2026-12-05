import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { gameModule } from "./game-test-support.mjs";
const {Mastermind}=gameModule("mastermind.ts");
const {BossEncounter}=gameModule("bossEncounter.ts");
const {FocusGlobePass}=gameModule("focusGlobePass.ts");
const {FOCUS_DEFAULTS}=gameModule("focusGlobe.ts");
const point=new T.Vector3(),down=new T.Vector3(0,-1,0);

function setup(boss,yaw,sides,across=0,along=8){
 boss.start(yaw,19.1);boss.elapsed=19;
 const e=new BossEncounter(),front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
 const player=front.clone().multiplyScalar(along).addScaledVector(new T.Vector3(front.z,0,-front.x),across);
 e.sides=sides;e.enter("wind");e.tick(.05,player,front,19.1);boss.encounter=e;
 return{e,player};
}
test("single and double strikes articulate the windup then plant a closed fist at every heading",()=>{
 const boss=new Mastermind(new T.Scene());
 for(const yaw of [0,.4,Math.PI/2,Math.PI])for(const sides of [[0],[1],[0,1]])for(const across of [-8,0,8]){
  const {e,player}=setup(boss,yaw,sides,across);
  for(const [phase,u] of [["lock",.5],["slam",.2],["slam",.75],["slam",1],["exposed",0]]){
   e.enter(phase);e.time=e.duration*u;boss.update(0,player);
   for(const i of sides){
    const a=boss.upperArms[i].getWorldPosition(new T.Vector3()),b=boss.forearms[i].getWorldPosition(new T.Vector3()),c=boss.fistWorlds[i];
    const bend=b.clone().sub(a).angleTo(c.clone().sub(b))*180/Math.PI;
    // .90c intentionally folds the elbow in the preparation and early stroke;
    // the planted bug-crushing slap must still extend rather than punch down.
    assert.ok(bend<(phase==="exposed"||u===1?18:145),`${yaw}/${sides}/${across}/${phase}: elbow ${bend}`);
    const palm=new T.Vector3(0,0,1).transformDirection(boss.fists[i].matrixWorld);
    if(phase==="lock"||phase==="slam"&&u<=.2){
     const outward=new T.Vector3(i===0?-1:1,0,0).transformDirection(boss.stage.matrixWorld);
     assert.ok(palm.dot(outward)>.9999,`cocked palm must turn outward: ${palm.toArray()}`);
    }else assert.ok(palm.dot(down)>.9999,`landing palm reversed: ${palm.toArray()}`);
    // .98c owner explicitly supersedes the open-palm release.
    assert.ok(boss.fingers[i].every(f=>f.rotation.x<-1.2));
    assert.ok(boss.fingerTips[i].every(f=>f.rotation.x<-1.4));
    if(phase==="exposed"||u===1){
     assert.ok(c.distanceTo(e.targets[i])<.02,`contact left the mark: ${c.distanceTo(e.targets[i])}`);
     const support=new T.Box3().setFromObject(boss.fists[i],true).min.y;
     assert.ok(Math.abs(support-.035)<.006,`closed fist floats or penetrates: ${support}`);
     boss.upperArms[i].traverse(mesh=>{
      if(!mesh.isMesh)return;
      const positions=mesh.geometry.attributes.position;
      for(let n=0;n<positions.count;n++){
       point.fromBufferAttribute(positions,n).applyMatrix4(mesh.matrixWorld);
       if(Math.hypot(point.x,point.z)<19.42)assert.ok(point.y>=.031,`grounded arm crossed deck: ${point.toArray()}`);
      }
     });
    }
   }
  }
 }
 boss.dispose();
});

test("wind, lock, shoulder arc, floor plant and withdrawal join without pose snaps",()=>{
 const boss=new Mastermind(new T.Scene());
 for(const yaw of [0,.4,Math.PI/2])for(const sides of [[0],[1],[0,1]]){
  const {e,player}=setup(boss,yaw,sides);
  const pose=(phase,u)=>{e.enter(phase);e.time=e.duration*u;boss.update(0,player);return{body:boss.body.position.clone(),hands:boss.fistWorlds.map(p=>p.clone())};};
  for(const [a,b] of [["wind","lock"],["lock","slam"],["slam","exposed"],["exposed","withdraw"],["withdraw","rest"]]){
   const before=pose(a,1),after=pose(b,0);
   assert.ok(before.body.distanceTo(after.body)<.001,`${a}/${b}: body jump`);
   for(const i of sides)assert.ok(before.hands[i].distanceTo(after.hands[i])<.001,`${a}/${b}: hand jump`);
  }
  const wind=pose("lock",0).hands;
  const land=pose("exposed",0).hands;
  for(const i of sides)assert.ok(wind[i].y-land[i].y>14,"overhead telegraph lost height");
 }
 boss.dispose();
});

test("every body pose keeps real low geometry outside the platform and rim, including collapse and reclaim",()=>{
 const boss=new Mastermind(new T.Scene());
 boss.head.updateWorldMatrix(true,true);
 const headInverse=boss.head.matrixWorld.clone().invert();
 boss.head.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const positions=mesh.geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
   point.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld).applyMatrix4(headInverse);
   assert.ok(point.length()<=3.2,"head geometry escaped the rotation-independent clearance bound");
  }
 });
 for(const yaw of [0,.4,Math.PI/2]){
  const {e,player}=setup(boss,yaw,[0,1],8);
  const meshes=[];
  boss.body.traverse(o=>{
   if(!o.isMesh)return;
   for(let parent=o;parent;parent=parent.parent)if(boss.upperArms.includes(parent))return;
   meshes.push(o);
  });
  for(const phase of ["rest","wind","lock","slam","exposed","withdraw","stagger","pickup","reclaim","consumeOpen","consume","consumeClose","defeat"]){
   e.detached=["stagger","pickup","reclaim","defeat"].includes(phase)?0:-1;
   for(const u of [0,.25,.5,.75,1]){
    e.enter(phase);e.time=e.duration*u;boss.update(0,player);
    for(const mesh of meshes){
     const positions=mesh.geometry.attributes.position;
     for(let i=0;i<positions.count;i++){
      point.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);
      if(point.y<=.55)assert.ok(Math.hypot(point.x,point.z)>=13.1,`${phase}/${u}/${mesh.name}: body in platform at ${point.toArray()}`);
     }
    }
   }
  }
 }
 boss.dispose();
});

test("repeated IK and returned rest cannot inherit an old forearm twist",()=>{
 const boss=new Mastermind(new T.Scene()),{e,player}=setup(boss,.4,[0]);
 e.enter("rest");boss.update(0,player);
 const home=boss.fistWorlds.map(v=>v.clone());
 for(let i=0;i<15;i++){e.enter("slam");e.time=e.duration*i/14;boss.update(0,player);}
 e.enter("rest");boss.update(0,player);
 for(let i=0;i<2;i++)assert.ok(boss.fistWorlds[i].distanceTo(home[i])<1e-8);
 boss.dispose();
});

test("boss depth tags every attached, severed and carried arm while leaving the player and eye beam untagged",()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),boss=new Mastermind(scene);
 const {e,player}=setup(boss,.4,[0]);
 const fighter=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());scene.add(fighter);
 const pass=new FocusGlobePass(scene,camera),buffer=new T.WebGLRenderTarget(16,16);
 pass.configure(FOCUS_DEFAULTS,player,boss.group);
 for(const phase of ["exposed","pickup","armed"]){
  e.enter(phase);e.detached=phase==="exposed"?-1:0;e.carried=phase==="armed";boss.update(0,player);
  const original=[];boss.group.traverse(o=>original.push([o,o.layers.mask]));
  let current=null,tagDraw=false;
  const renderer={autoClear:true,getRenderTarget:()=>null,setRenderTarget:t=>{current=t;},getClearAlpha:()=>1,getClearColor:c=>c.set(0),setClearColor(){},clear(){},render(){
   if(current!==pass.bossDepth)return;tagDraw=true;
   for(const arm of boss.upperArms)arm.traverse(o=>{if(o.isMesh)assert.ok(o.layers.isEnabled(2),`${phase}: missed boss arm`);});
   assert.equal(fighter.layers.isEnabled(2),false);
   for(const core of boss.cores)assert.equal(core.layers.isEnabled(2),false);
  }};
  pass.render(renderer,buffer,buffer);assert.ok(tagDraw);
  for(const [o,mask] of original)assert.equal(o.layers.mask,mask,"temporary tag leaked");
 }
 pass.dispose();buffer.dispose();fighter.geometry.dispose();fighter.material.dispose();boss.dispose();
});
