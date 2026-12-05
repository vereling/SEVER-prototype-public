import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { gameModule } from "./game-test-support.mjs";

const { BossChunks } = gameModule("bossChunks.ts");
const v = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const disabledHead = v(0,90);
const origin = v(0,1.2,0);
const arena = 19.1;
const dt = 1/60;
const make = () => {
  const scene = new THREE.Scene(), chunks = new BossChunks(scene);
  return {chunks, scene, root: scene.children[0]};
};
function settle(chunks, seconds = 2.5) {
  for (let i=0;i<seconds/dt;i++) {
    assert.equal(chunks.tick(dt,origin,disabledHead,0,arena),null,"unthrown floor scrap can never damage the boss");
  }
}
function stock(chunks, tier=1) {
  chunks.spawn(v(), 0, tier);
  settle(chunks);
  assert.ok(chunks.pickup(v(),5));
}
function flight(chunks, head, radius=1, seconds=3) {
  const hit = [];
  for (let i=0;i<seconds/dt;i++) {
    const p = chunks.tick(dt,origin,head,radius,arena);
    if (p) hit.push([p,chunks.impactTier]);
  }
  return hit;
}

test("each sever scatters three distinct bounded arm shards that settle and offer the actual nearest", () => {
  const {chunks, root} = make();
  chunks.spawn(v(0,1.8,0),0,1);
  assert.equal(root.children.length,3);
  assert.equal(chunks.offer(v(),5),null,"airborne shards aren't floor loot");
  settle(chunks);
  const pieces = root.children.map(c=>c.position.clone());
  assert.equal(new Set(pieces.map(p=>p.z.toFixed(1))).size,3);
  const shouldBeNearest=pieces.sort((a,b)=>a.length()-b.length())[0];
  const offer=chunks.offer(v(),10);
  assert.ok(offer.point.distanceTo(shouldBeNearest)<1e-8);
  assert.ok(Math.abs(offer.distance-shouldBeNearest.length())<1e-8);
  assert.equal(chunks.offer(v(),.01),null);
  assert.ok(chunks.pickup(v(),10));
  assert.equal(chunks.carriedTier,1);
  for(let i=0;i<7;i++)chunks.spawn(v(4,1,2),1,2);
  assert.equal(root.children.length,6);
  assert.equal(chunks.carriedTier,1,"oldest does not mean the object in Roger's hands");
  assert.ok(root.children.some(c=>c.name.includes("heavy forearm")));
  assert.ok(root.children.some(c=>c.name.includes("elbow armor")));
  chunks.dispose();
});

test("Roger carries exactly one scrap at the hand anchor; a drop makes it recoverable and a reset removes it", () => {
  const {chunks, scene, root}=make();
  stock(chunks,2);
  assert.ok(chunks.carrying);
  assert.equal(chunks.carriedTier,2);
  assert.equal(chunks.pickup(v(),5),false);
  const hand=v(4,2,2);
  chunks.tick(0,hand,disabledHead,0,arena);
  assert.ok(root.children.some(c=>c.position.equals(hand)));
  chunks.drop(hand);
  assert.ok(!chunks.carrying);
  settle(chunks);
  assert.ok(chunks.pickup(v(4,0,2),1));
  chunks.clear();
  assert.ok(!chunks.carrying);
  assert.equal(chunks.carriedTier,null);
  assert.equal(chunks.impactTier,null);
  assert.equal(root.children.length,0);
  chunks.dispose(); chunks.dispose();
  assert.equal(scene.children.length,0);
  chunks.spawn(v(),0,1);
  assert.equal(root.children.length,0);
});

test("aiming near the real elevated head clears the rim, then hits once for that piece's tier", () => {
  const {chunks, root}=make();
  stock(chunks,2);
  const head=v(0,14,32);
  const aim=head.clone().sub(origin).normalize().applyAxisAngle(v(0,1,0),.22);
  assert.ok(chunks.throwAt(origin,aim,head));
  assert.equal(chunks.carrying,false);
  const hit=flight(chunks,head,1,3.5);
  assert.equal(hit.length,1);
  assert.ok(hit[0][0].distanceTo(head)<=1.39);
  assert.equal(hit[0][1],2);
  assert.equal(chunks.impactTier,null,"impact channel resets after one fixed step");
  assert.equal(root.children.length,2);
  chunks.dispose();
});

test("bad vectors don't spend the chunk, and facing away or firing at the rail cannot auto-hit",()=>{
  const {chunks, root}=make();
  stock(chunks);
  const head=v(0,7,24);
  assert.equal(chunks.throwAt(origin,v(),head),false);
  assert.equal(chunks.throwAt(v(NaN),v(1),head),false);
  assert.equal(chunks.throwAt(origin,v(1),v(Infinity)),false);
  assert.equal(chunks.throwAt(v(),v(1),head),false);
  assert.equal(chunks.carrying,true);
  assert.ok(chunks.throwAt(origin,v(0,0,-1),head));
  assert.deepEqual(flight(chunks,head),[]);
  assert.equal(chunks.carrying,false);
  assert.ok(root.children.every(c=>Number.isFinite(c.position.lengthSq())));
  assert.ok(chunks.pickup(v(),6));
  const rail=v(18.6,0.6,0), lowHead=v(20.5,0.6,0);
  assert.ok(chunks.throwAt(rail,v(1,0,0),lowHead));
  assert.deepEqual(flight(chunks,lowHead,.05),[]);
  chunks.dispose();
});

test("a moving head can cross a ballistic segment between fixed endpoints",()=>{
  const {chunks}=make();
  stock(chunks);
  const from=v(0,1.2,0), h0=v(-4,1.22,.22), h1=v(4,1.22,.22);
  chunks.tick(dt,origin,h0,.15,arena);
  assert.ok(chunks.throwAt(from,v(0,0,1),h0));
  const hit=chunks.tick(dt,origin,h1,.15,arena);
  assert.ok(hit,"relative-motion sweep would miss if it tested only the current head endpoint");
  assert.ok(hit.z > 0 && hit.z < .5);
  assert.equal(chunks.impactTier,1);
  assert.equal(chunks.tick(dt,origin,h1,.15,arena),null);
  chunks.dispose();
});

test("missed high throws expire beyond the deck instead of being recovered through the rim",()=>{
  const {chunks, root}=make();
  stock(chunks,2);
  assert.ok(chunks.throwAt(v(18.5,6,0),v(1,0,0),v(0,18,31)));
  assert.deepEqual(flight(chunks,v(0,18,31),1,4),[]);
  assert.equal(root.children.length,2);
  chunks.dispose();
});

test("the strongest aim assistance spans the actual seated head from the far side of the deck",()=>{
  const {chunks,scene}=make();
  const {Mastermind}=gameModule("mastermind.ts");
  const boss=new Mastermind(scene);
  boss.start(0,arena);
  boss.elapsed=19;
  const from=v(0,1.2,-18);
  boss.update(0,from);
  const head=boss.head.getWorldPosition(v());
  assert.ok(head.distanceTo(from)>43,"integration needs the actual arena-wide throw, not the short-range fixture");
  stock(chunks,2);
  assert.ok(chunks.throwAt(from,head.clone().sub(from),head));
  assert.equal(flight(chunks,head,1).length,1);
  chunks.dispose(); boss.dispose();
});

test("ground markers sit under settled scrap, follow its pickup lifecycle and stay pooled",()=>{
  const {chunks,scene,root}=make();
  const markers=scene.getObjectByName("Mastermind scrap ground markers");
  assert.equal(markers.children.length,6);
  assert.equal(new Set(markers.children.map(m=>m.geometry)).size,1);
  assert.equal(new Set(markers.children.map(m=>m.material)).size,1);
  const visible=()=>markers.children.filter(m=>m.visible);
  chunks.spawn(v(0,1.8,0),0,2,1);
  assert.equal(visible().length,0);
  settle(chunks);
  assert.equal(visible().length,1);
  const [marker]=visible(), [piece]=root.children;
  assert.deepEqual([marker.position.x,marker.position.z],[piece.position.x,piece.position.z]);
  assert.ok(marker.position.y>0.035&&marker.position.y<.08);
  assert.equal(marker.rotation.x,-Math.PI/2);
  assert.ok(chunks.pickup(v(),5));
  assert.equal(visible().length,0);
  chunks.drop(v(1,1,2));
  settle(chunks);
  assert.equal(visible()[0],marker);
  assert.deepEqual([marker.position.x,marker.position.z],[1,2]);
  for(let i=0;i<8;i++)chunks.spawn(v(4,1,2),1,1,1);
  settle(chunks);
  assert.equal(visible().length,6);
  chunks.clear();
  assert.equal(visible().length,0);
  chunks.dispose();
  assert.equal(scene.children.length,0);
});
