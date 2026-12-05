import assert from "node:assert/strict";
import { describe,it } from "node:test";
import * as THREE from "three";
import { defaultLightFlags, setLightFlags } from "./lightToggles.ts";
import { Mastermind, mastermindPhase, mastermindHeadUnbow, MASTERMIND, bossStandTime } from "./mastermind.ts";
import { traceBossBeam, type BossBeamFrame } from "./bossBeam.ts";

const at=(boss:Mastermind,time:number,p=new THREE.Vector3())=>{boss.elapsed=time;boss.update(0,p);boss.group.updateMatrixWorld(true);};

// 101g deliberately brought the boss closer and allowed a six-metre overhang.
// Test contact with the deck, not an infinite vertical wall above its outer rim.
// Arms are interactive and intentionally enter the arena.
function assertDeckClear(boss: Mastermind, yaw: number) {
  const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const floor = .55, limit = 19.1 - MASTERMIND.deckOverhang;
  let measured = 0;
  boss.body.traverse(n => {
    if (!(n instanceof THREE.Mesh)) return;
    for (let p: THREE.Object3D | null = n; p; p = p.parent)
      if (boss.upperArms.includes(p as THREE.Group)) return;
    const positions = n.geometry.attributes.position, indices = n.geometry.index;
    const count = indices?.count ?? positions.count;
    for (let i = 0; i < count; i += 3) for (let j = 0; j < 3; j++) {
      a.fromBufferAttribute(positions, indices ? indices.getX(i + j) : i + j).applyMatrix4(n.matrixWorld);
      b.fromBufferAttribute(positions, indices ? indices.getX(i + (j + 1) % 3) : i + (j + 1) % 3).applyMatrix4(n.matrixWorld);
      if (a.y >= -.5 && a.y <= floor) { measured++; assert.ok(a.dot(forward) >= limit - 1e-5, "body enters protected deck"); }
      // Buried reveal geometry is allowed below the platform; test both deck
      // surfaces and all intervening vertices, including long crossing triangles.
      for (const height of [-.5, -.08, .035, floor]) if ((a.y < height) !== (b.y < height)) {
        const along = THREE.MathUtils.lerp(a.dot(forward), b.dot(forward), (height - a.y) / (b.y - a.y));
        measured++; assert.ok(along >= limit - 1e-5, `body triangle crosses protected deck: yaw=${yaw}, time=${boss.elapsed}, ${n.geometry.type}, depth=${along}, a=${a.toArray()}, b=${b.toArray()}`);
      }
    }
  });
  return measured;
}
describe("Mastermind isolated introduction",()=>{
  it("waits 3s, swells 5s, holds 3s, then stands for 8s",()=>{
    for(const t of [0,1,2.999,3])assert.deepEqual(mastermindPhase(t),{glow:0,rise:0,eyes:0});
    assert.ok(Math.abs(mastermindPhase(5.5).glow-.5)<1e-8);
    for(const t of [8,9,10.999,11])assert.deepEqual(mastermindPhase(t),{glow:1,rise:0,eyes:0});
    assert.ok(Math.abs(mastermindPhase(15).rise-.5)<1e-8);
    assert.deepEqual(mastermindPhase(19),{glow:1,rise:1,eyes:1});
  });
  it("starts the sit-up one head lower so the crown stays buried",()=>{
    const boss=new Mastermind(new THREE.Scene());boss.start(.4,19.1);
    at(boss,11);assert.equal(boss.body.position.y,MASTERMIND.standY-MASTERMIND.bury);
    at(boss,19);assert.equal(boss.body.position.y,MASTERMIND.standY);
    assert.equal(MASTERMIND.bury,27);boss.dispose();
  });
  it("starts bent further forward with the head further down",()=>{
    const boss=new Mastermind(new THREE.Scene());boss.start(.4,19.1);
    at(boss,11);
    assert.ok(Math.abs(boss.spine.rotation.x-.55)<1e-8);
    assert.ok(Math.abs(boss.knees[0].rotation.x-.69)<1e-8);
    assert.ok(boss.hips[0].rotation.x<-1.1);
    at(boss,19);
    assert.ok(Math.abs(boss.spine.rotation.x)<1e-6);
    assert.ok(Math.abs(boss.knees[0].rotation.x-1.04)<1e-6);
    assert.ok(boss.hips[0].rotation.x<-1.1,"standby is seated");
    boss.dispose();
  });
  it("keeps the head bowed through the first half of the sit-up",()=>{
    assert.equal(mastermindHeadUnbow(0),0);
    assert.equal(mastermindHeadUnbow(.5),0);
    assert.ok(mastermindHeadUnbow(.75)>0 && mastermindHeadUnbow(.75)<1);
    assert.equal(mastermindHeadUnbow(1),1);
    const boss=new Mastermind(new THREE.Scene());boss.start(.4,19.1);
    const bowed=new THREE.Quaternion().setFromEuler(new THREE.Euler(.75,0,0));
    const side=new THREE.Vector3(20,0,0);
    at(boss,15,side);
    assert.ok(boss.head.quaternion.angleTo(bowed)<.08);
    at(boss,19,side);
    assert.ok(boss.head.quaternion.angleTo(bowed)>.2);
    boss.dispose();
  });
  it("runs the same cue sheet at 30, 60 and 144Hz without allocating more lights",()=>{
    for(const fps of [30,60,144]){
      const boss=new Mastermind(new THREE.Scene());boss.start(.4,19.1);
      const ids=boss.spotlights.map(l=>l.id),p=new THREE.Vector3();
      for(let f=0;f<fps*19;f++)boss.update(1/fps,p);
      assert.ok(Math.abs(boss.elapsed-19)<1e-8);assert.ok(mastermindPhase(boss.elapsed).rise>.999999);
      assert.deepEqual(boss.spotlights.map(l=>l.id),ids);boss.dispose();
    }
  });
  it("keeps body geometry clear of the protected deck through the closer reveal at every heading",()=>{
    const boss=new Mastermind(new THREE.Scene());let measured=0;
    for(const yaw of [0,.4,Math.PI/2,Math.PI]){
      boss.start(yaw,19.1);
      for(const t of [11,13,15,17,19]){
        at(boss,t);measured+=assertDeckClear(boss,yaw);
      }
    }assert.ok(measured>0,"inspect actual deck intersections");boss.dispose();
  });
  it("clears the deck throughout the reveal at 144Hz, not just the old two-second samples",()=>{
    const boss=new Mastermind(new THREE.Scene());let measured=0;
    try {
      boss.start(0,19.1);
      for(let frame=0;frame<=8*144;frame++){
        at(boss,11+frame/144);measured+=assertDeckClear(boss,0);
      }
      assert.ok(measured>0,"inspect visible surface crossings, not only buried bounds");
    }finally{boss.dispose();}
  });
  it("settles smoothly into the new standby setback and preserves pause, reset and the stage anchor",()=>{
    const boss=new Mastermind(new THREE.Scene());
    try {
      boss.start(.4,19.1);const anchor=boss.stage.position.clone();
      for(const t of [0,11]){at(boss,t);assert.equal(boss.body.position.z,0);}
      for(const t of [19,23]){at(boss,t);assert.equal(boss.body.position.z,-1.1);}
      at(boss,15);assert.ok(boss.body.position.z < -1.75,"head clearance adds a reveal-only setback");
      const z=boss.body.position.z;
      boss.update(.1,new THREE.Vector3(),false);
      assert.equal(boss.elapsed,15);assert.equal(boss.body.position.z,z);
      for(let frame=0;frame<=8*60;frame++){
        at(boss,11+frame/60);assert.ok(boss.body.position.z>=-16 && boss.body.position.z<=0);
        assert.ok(boss.stage.position.equals(anchor));
      }
      at(boss,11+.001);assert.ok(boss.body.position.z<0,"the head is cleared before its first visible frame");
      at(boss,19-.001);assert.ok(Math.abs(boss.body.position.z+1.1)<1e-10,"no end pose snap");
      boss.start(.4,19.1);assert.equal(boss.body.position.z,0);
      assert.equal(MASTERMIND.outside,7.5);assert.equal(MASTERMIND.deckOverhang,6);
    }finally{boss.dispose();}
  });
  it("tracks the player with a proper head rotation and both light targets on their floor position",()=>{
    const boss=new Mastermind(new THREE.Scene());boss.start(.4,19.1);
    const forward=new THREE.Vector3(),origin=new THREE.Vector3(),q=new THREE.Quaternion();
    for(const x of [-16,0,16])for(const z of [-16,0,16]){
      if(Math.hypot(x,z)>19)continue;
      const p=new THREE.Vector3(x,0,z);at(boss,19,p);
      boss.head.getWorldPosition(origin);boss.head.getWorldQuaternion(q);forward.set(0,0,1).applyQuaternion(q);
      const aim=p.clone().add(new THREE.Vector3(0,1.35,0)).sub(origin).normalize();
      assert.ok(forward.dot(aim)>.999999);assert.ok(boss.head.matrix.determinant()>0);
      assert.deepEqual(boss.eyeTarget.position.toArray(),[x,.045,z]);
      for(let i=0;i<2;i++)assert.ok(boss.spotlights[i].position.distanceTo(boss.eyes[i].getWorldPosition(new THREE.Vector3()))<1e-7);
    }boss.dispose();
  });
  it("keeps both recessed lenses visible through the sculpted face, including oblique views",()=>{
    const boss=new Mastermind(new THREE.Scene());boss.start(.4,19.1);at(boss,19);
    const meshes:THREE.Mesh[]=[];boss.head.traverse(n=>{if(n instanceof THREE.Mesh)meshes.push(n);});
    for(const eye of boss.eyes)for(const side of [-.3,0,.3]){
      const origin=eye.localToWorld(new THREE.Vector3(side,.12,4));
      const target=eye.localToWorld(new THREE.Vector3(0,0,.15));
      const ray=new THREE.Raycaster(origin,target.sub(origin).normalize());
      ray.layers.enable(1);
      const hit=ray.intersectObjects(meshes,false)[0];assert.ok(hit,"missing lens");
      const material=(hit.object as THREE.Mesh).material as THREE.MeshStandardMaterial;
      assert.ok(material.emissiveIntensity>1,"face or socket blocks the optical core");
      const p=boss.head.worldToLocal(hit.point.clone());assert.ok(p.z<1.02,"lens must remain behind the front mask");
    }
    for(const mesh of meshes)for(const name of ['position','normal']){
      const a=mesh.geometry.getAttribute(name);assert.ok(a);
      for(let i=0;i<a.array.length;i++)assert.ok(Number.isFinite(a.array[i]),`${name} contains invalid sculpt data`);
    }
    boss.dispose();
  });
  it("pauses without drifting, resets the full cue sheet, and hides all boss lamps on exit",()=>{
    const scene=new THREE.Scene(),boss=new Mastermind(scene);boss.start(.4,19.1);at(boss,13);
    const y=boss.body.position.y,q=boss.head.quaternion.clone();
    boss.update(.1,new THREE.Vector3(10,0,4),false);
    assert.equal(boss.elapsed,13);assert.equal(boss.body.position.y,y);assert.ok(q.angleTo(boss.head.quaternion)<1e-7);
    const count=boss.group.children.length;
    boss.stop();let lamps=0;scene.traverseVisible(n=>{if(n instanceof THREE.Light)lamps++;});assert.equal(lamps,0);
    boss.start(.4,19.1);assert.equal(boss.elapsed,0);assert.equal(boss.group.children.length,count);assert.equal(boss.body.visible,false);
    assert.ok(boss.spotlights.every(l=>l.intensity===0));boss.dispose();assert.equal(scene.children.length,0);
  });
  it("frames the massive head above the player in the default desktop view",()=>{
    const boss=new Mastermind(new THREE.Scene());boss.start(.4,19.1);at(boss,19);
    const yaw=.4,pitch=-.10,cam=new THREE.PerspectiveCamera(52,16/9,.08,80);
    cam.position.set(-Math.sin(yaw)*Math.cos(pitch)*3.2-Math.cos(yaw)*.72,1.52+.12+Math.sin(pitch)*3.2,-Math.cos(yaw)*Math.cos(pitch)*3.2+Math.sin(yaw)*.72);
    cam.lookAt(Math.sin(yaw)*1.55,1.56,Math.cos(yaw)*1.55);cam.updateMatrixWorld(true);
    for(const eye of boss.eyes){const p=eye.getWorldPosition(new THREE.Vector3()).project(cam);assert.ok(Math.abs(p.x)<.6&&p.y>0&&p.y<.9,JSON.stringify(p));}
    const bounds=new THREE.Box3().setFromObject(boss.body);assert.ok(bounds.max.y-bounds.min.y>35);
    assert.equal(boss.body.scale.x,MASTERMIND.scale);boss.dispose();
  });
  it("puts the figure on the depth layer and the floor pool on the pit",()=>{
    const boss=new Mastermind(new THREE.Scene());
    assert.equal(boss.body.layers.mask,2);
    assert.equal(boss.head.layers.mask,2);
    assert.equal(boss.backdrop.layers.mask,2);
    assert.equal(boss.floor.layers.mask,1);
    assert.equal(boss.spotlights[0].layers.isEnabled(0),true);
    assert.equal(boss.spotlights[0].layers.isEnabled(1),true);
    boss.dispose();
  });
});


describe("Mastermind lamp controls",()=>{
  it("changes paused illumination immediately, preserves emissive eyes and does not advance the scene",()=>{
    const boss=new Mastermind(new THREE.Scene());
    try {
      setLightFlags(defaultLightFlags());boss.start(0,19.1);at(boss,19);
      const eyeQ=boss.head.quaternion.clone(), elapsed=boss.elapsed;
      const emissives:number[]=[];
      boss.eyes[0].traverse(o=>{if(o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial)emissives.push(o.material.emissiveIntensity)});
      assert.ok(boss.spotlights.every(l=>l.intensity===100));
      const off={...defaultLightFlags(),boss:false};setLightFlags(off);boss.refreshLighting();
      assert.ok(boss.spotlights.every(l=>l.intensity===0));assert.equal(boss.rim.intensity,0);
      assert.equal((boss.floor.material as THREE.ShaderMaterial).uniforms.glow.value,0);
      const after:number[]=[];boss.eyes[0].traverse(o=>{if(o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial)after.push(o.material.emissiveIntensity)});
      assert.deepEqual(after,emissives);assert.ok(emissives.some(n=>n>0));
      setLightFlags(defaultLightFlags());boss.refreshLighting();assert.ok(boss.spotlights.every(l=>l.intensity===100));assert.equal(boss.rim.intensity,.7);
      assert.equal(boss.elapsed,elapsed);assert.ok(boss.head.quaternion.equals(eyeQ));
      // Starting again with the switch off must not light the room during the reveal.
      setLightFlags(off);boss.start(0,19.1);at(boss,19);assert.ok(boss.spotlights.every(l=>l.intensity===0));assert.equal(boss.rim.intensity,0);
    }finally{boss.dispose();setLightFlags(defaultLightFlags())}
  });
});

describe("Boss eye beams",()=>{
  it("keeps charge at the eyes, then draws the entire resolved beam on its first firing frame",()=>{
    const boss=new Mastermind(new THREE.Scene());
    assert.equal(bossStandTime(),19);boss.start(.4,19.1);at(boss,19);
    const aim=new THREE.Vector3(0,1.05,0), player=new THREE.Vector3();
    const charge:BossBeamFrame={kind:"charge",u:.95,cycle:0,target:aim};
    boss.update(0,player,true,charge);
    assert.ok(boss.beams.every(b=>!b.visible));assert.ok(boss.chargeRings.every(r=>r.visible));
    const fire:BossBeamFrame={kind:"fire",u:0,cycle:0,target:aim};
    boss.update(0,player,true,fire);
    const hits=boss.eyeWorlds.map(eye=>traceBossBeam(eye,aim,{center:aim,radius:.4},[]));
    boss.setBeamHits(hits);boss.update(0,player,true,fire);
    for(let i=0;i<2;i++) {
      assert.ok(boss.beams[i].visible);
      assert.ok(boss.tips[i].position.distanceTo(hits[i].point)<1e-8);
      assert.ok(Math.abs(boss.beams[i].scale.y-hits[i].from.distanceTo(hits[i].point))<1e-8);
      assert.equal(boss.beams[i].layers.mask,2,"draw with the boss, after his distant backdrop");
      assert.equal((boss.cores[i].material as THREE.Material).depthWrite,true,"near beam core supplies its own focus depth");
      assert.equal(boss.cores[i].parent,boss.group,"core must not inherit the body's forced defocus tag");
    }
    boss.update(0,player,true,null);assert.ok(boss.beams.every(b=>!b.visible));
    boss.dispose();
  });
  it("recoils and recovers without entering the protected deck, drifting the clock or adding lights",()=>{
    const boss=new Mastermind(new THREE.Scene());boss.start(.4,19.1);at(boss,19);
    const ids=boss.spotlights.map(l=>l.id);
    const target=new THREE.Vector3(0,1.05,0);
    const poses:number[]=[];
    for(const [kind,u] of [["charge",.95],["lock",.5],["fire",.2],["recover",.2],["recover",.99],["gap",.5]] as const) {
      boss.update(0,new THREE.Vector3(),true,{kind,u,cycle:0,target});
      poses.push(boss.spine.rotation.x);assert.equal(boss.elapsed,19);
      boss.body.updateWorldMatrix(true,true);
      assertDeckClear(boss,.4);
    }
    assert.ok(poses[0]>0 && poses[2]<0 && Math.abs(poses.at(-1)!)<1e-8);
    assert.deepEqual(boss.spotlights.map(l=>l.id),ids);boss.dispose();
  });
});
