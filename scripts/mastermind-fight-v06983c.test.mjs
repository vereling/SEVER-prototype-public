import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { gameModule, engineMethods } from "./game-test-support.mjs";
const {BossEncounter,BOSS_FIGHT:B}=gameModule("bossEncounter.ts");
const {BossFeeding}=gameModule("bossFeeding.ts");
const {Mastermind}=gameModule("mastermind.ts");
const {carrierRoute}=gameModule("bossNavigation.ts");
const p=new T.Vector3(0,0,8),front=new T.Vector3(0,0,1);
function advance(e,seconds,food=0,carriers=0,fps=60){for(let i=0;i<Math.ceil(seconds*fps);i++)e.tick(1/fps,p,front,19.1,food,carriers);}
function sever(side=0){const e=new BossEncounter();e.enter("exposed");e.sides=[0,1];e.targets[side].copy(p);assert.ok(e.hitFist(side,999));return e;}

test("only committed exposed fists accept ordinary damage; main health is untouched",()=>{
 const e=new BossEncounter();for(const phase of ["reveal","rest","wind","lock","slam","withdraw","beam","consume","reclaim"]){e.enter(phase);assert.equal(e.hitFist(0,40),false);}
 e.enter("exposed");e.sides=[1];assert.equal(e.hitFist(0,40),false);assert.ok(e.hitFist(1,40));assert.equal(e.arms[1],B.armHealth-40);assert.equal(e.health,B.health);
 e.enter("rest");advance(e,2);assert.equal(e.arms[1],B.armHealth-40);
});
test("both anatomical arms can break, but never together; missed pickup reattaches",()=>{
 for(const side of [0,1]){const e=sever(side);assert.equal(e.detached,side);assert.equal(e.hitFist(1-side,999),false);advance(e,12);assert.equal(e.detached,-1);assert.deepEqual(e.arms,[B.armHealth,B.armHealth]);}
});
test("a damage phase supports four distinct swings with one boss hit each",()=>{
 const e=sever();advance(e,1.9);assert.ok(e.pickup(p));let swings=0,hits=0;
 for(let i=0;i<700;i++){
  if(e.phase==="armed"&&e.swingTime<0&&swings<4){assert.ok(e.swing());swings++;}
  e.tick(1/60,p,front,19.1);
  for(const event of e.drain())if(event==="swing"){assert.ok(e.hitBody(true));assert.equal(e.hitBody(true),false);hits++;}
 }
 assert.equal(hits,4);assert.equal(e.health,B.health-B.swingDamage*4);assert.equal(e.phase,"reclaim");
});
test("misses consume the swing, expired carry refuses new attacks, retrieval waits for committed motion",()=>{
 const e=sever();advance(e,2);e.pickup(p);assert.equal(e.hitBody(true),false);e.swing();advance(e,1.3);assert.equal(e.hitBody(false),false);assert.equal(e.hitBody(true),false);
 advance(e,1.1);e.carryLeft=.05;assert.ok(e.swing());advance(e,.2);assert.equal(e.phase,"armed");assert.equal(e.swing(),false);advance(e,2.3);assert.equal(e.phase,"reclaim");
});
test("dropping and retrieving never refreshes the damage timer; no pickup from across the pit",()=>{
 const e=sever();advance(e,2);assert.equal(e.pickup(new T.Vector3(50,0,0)),false);e.pickup(p);advance(e,2);const left=e.carryLeft;e.dropArm(p);advance(e,1);assert.ok(e.pickup(p));assert.ok(e.carryLeft<left-.9);advance(e,12);assert.equal(e.detached,-1);
});
test("fatal arm hit overrides retrieval and emits victory exactly once",()=>{
 const e=sever(1);advance(e,2);e.pickup(p);e.health=10;e.swing();advance(e,B.swingContact+.04);assert.ok(e.hitBody(true));assert.equal(e.phase,"defeat");assert.equal(e.health,0);e.deposit();assert.equal(e.health,0);e.drain();advance(e,20);assert.deepEqual(e.drain(),["victory"]);
});
test("locked slam locations never follow a subsequent dodge; double fist circles leave a gap",()=>{
 const e=new BossEncounter();e.sides=[0,1];e.enter("wind");advance(e,e.duration/e.attackClockRate+.03);const locked=e.targets.map(t=>t.clone());
 for(let i=0;i<20;i++)e.tick(1/60,new T.Vector3(-15,0,-8),front,19.1);
 assert.ok(e.targets.every((t,i)=>t.equals(locked[i])));assert.ok(locked[0].distanceTo(locked[1])>B.slamRadius*2);
});
test("pause consumes no phase, ownership or swing time",()=>{
 const e=sever();advance(e,2);e.pickup(p);e.swing();const before=JSON.stringify(e);for(let i=0;i<120;i++)e.tick(0,p,front,19.1);assert.equal(JSON.stringify(e),before);
});
test("consume keeps its fixed window without food/carriers, and healing only occurs during deposits",()=>{
 const e=new BossEncounter();e.health=800;e.deposit();assert.equal(e.health,800);
 e.enter("consume");e.deposit();assert.equal(e.health,824);advance(e,1,3,2);assert.equal(e.phase,"consume");advance(e,2,0,2);assert.equal(e.phase,"consume");
 e.enter("consume");advance(e,2,4,0);assert.equal(e.phase,"consume");e.enter("consume");advance(e,e.duration+.05,4,2);assert.equal(e.phase,"consumeClose");
 e.enter("consume");e.health=B.health-1;e.deposit();assert.equal(e.health,B.health);
});
test("encounter sequence schedules beam and consume between slams, not during reward",()=>{
 // .97c no longer exits an empty furnace after1.5s; allow its whole20s sequence.
 for(const fps of [30,60,144]){const e=new BossEncounter(),seen=new Set();for(let i=0;i<140*fps;i++){e.tick(1/fps,p,front,19.1);seen.add(e.phase);}for(const phase of ["beam","exposed","consumeOpen","consumeClose"])assert.ok(seen.has(phase),phase);}
});

function food(x=0,z=0){const root=new T.Group(),marker=new T.Object3D();root.add(marker);new T.Scene().add(root);root.position.set(x,0,z);return{root,marker,enemyFood:true,vx:0,vz:0};}
const agent=(id,x=0,z=0)=>({id,x,y:0,z,yaw:0,ready:true});
test("carriers exclusively claim nearest limbs; holding is visible and does not heal",()=>{
 const f=new BossFeeding(),pieces=[food(),food(5,0)],agents=[agent(1),agent(2,5,0)];let heals=0;
 f.tick(.1,agents,pieces,new T.Vector3(0,0,10),()=>heals++);
 assert.equal(f.claims.size,2);assert.notEqual(f.claims.get(1).food,f.claims.get(2).food);assert.equal(pieces[0].carrier,1);assert.equal(pieces[0].marker.visible,false);assert.equal(heals,0);
 f.interrupt(1);assert.equal(pieces[0].carrier,undefined);assert.equal(pieces[0].root.position.y,0);assert.ok(pieces[0].marker.visible);
});
test("a toss from range lands inside the furnace; interruption before release does not heal",()=>{
 const f=new BossFeeding(),piece=food(),other=food();other.enemyFood=false;const pieces=[piece,other],a=agent(1);let heals=0;const mouth=new T.Vector3(0,0,10);
 const deposit=loot=>{heals++;pieces.splice(pieces.indexOf(loot),1);loot.root.removeFromParent();};
 f.tick(.1,[a],pieces,mouth,deposit);assert.equal(heals,0);assert.equal(f.flights.length,0);
 a.z=3;f.tick(.1,[a],pieces,mouth,deposit);f.tick(.1,[a],pieces,mouth,deposit);assert.equal(heals,0);assert.equal(f.flights.length,0);
 a.ready=false;f.tick(.1,[a],pieces,mouth,deposit);assert.equal(piece.carrier,undefined);assert.equal(heals,0);
 a.ready=true;a.z=3;piece.root.position.set(0,0,3);for(let i=0;i<16;i++)f.tick(.1,[a],pieces,mouth,deposit);assert.equal(heals,1);assert.equal(f.claims.size,0);assert.equal(f.pending,0);f.reset();
});
test("unreachable food releases its claim instead of blocking the furnace forever",()=>{
 const f=new BossFeeding(),piece=food(10,0),a=agent(1);for(let i=0;i<90;i++)f.tick(.1,[a],[piece],p,()=>assert.fail());assert.ok(f.ignored.has(piece));assert.equal(f.pending,0);assert.equal(f.claims.size,0);
});
test("real sculpted fists land on the committed mark at four headings and both sides",()=>{
 const boss=new Mastermind(new T.Scene());
 for(const yaw of [0,.4,Math.PI/2,Math.PI])for(const side of [0,1])for(const x of [-8,0,8]){
  boss.start(yaw,19.1);boss.elapsed=19;const e=new BossEncounter();e.sides=[side];e.enter("wind");const front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
  const player=front.clone().multiplyScalar(8).add(new T.Vector3(front.z,0,-front.x).multiplyScalar(x));e.tick(.05,player,front,19.1);e.enter("exposed");boss.encounter=e;boss.update(0,player);
  assert.ok(boss.fistWorlds[side].distanceTo(e.targets[side])<.02,`${yaw}/${side}/${x}: ${boss.fistWorlds[side].distanceTo(e.targets[side])}`);
 }boss.dispose();
});
test("presentation cannot change encounter ownership; reset returns the same arm to its socket",()=>{
 const boss=new Mastermind(new T.Scene());boss.start(.4,19.1);boss.elapsed=19;const e=sever();e.enter("reclaim");e.carried=true;e.time=2;boss.encounter=e;const before=JSON.stringify(e);boss.update(0,p);assert.equal(JSON.stringify(e),before);assert.equal(boss.upperArms[0].parent,boss.group);boss.start(.4,19.1);assert.equal(boss.upperArms[0].parent,boss.spine);assert.equal(boss.upperArms[0].scale.x,1);boss.dispose();
});
test("furnace is a flush, vertically opening surface",()=>{
 const boss=new Mastermind(new T.Scene());boss.start(.4,19.1);boss.elapsed=19;const e=new BossEncounter();e.enter("consumeOpen");boss.encounter=e;e.time=1.8;boss.update(0,p);const early=boss.furnace.scale.y;e.time=3.2;boss.update(0,p);assert.ok(boss.furnace.scale.y>early);assert.equal(boss.furnace.parent,boss.spine);assert.equal(boss.furnace.geometry.type,"PlaneGeometry");
 boss.dispose();
});

test("carrier routes go around pillars without crossing their collision circles",()=>{
 const covers=[{x:0,z:0,r:.55},{x:3,z:4,r:.55}],from=new T.Vector3(0,0,-6),to=new T.Vector3(0,0,8),r=.65;
 const route=carrierRoute(from,to,covers,r,19.1);assert.ok(route.length>1);let last=from;
 for(const node of route){for(let i=0;i<=100;i++){const point=last.clone().lerp(node,i/100);for(const o of covers)assert.ok(Math.hypot(point.x-o.x,point.z-o.z)>o.r+r);}last=node;}
 assert.ok(last.equals(to));
});
test("actual engine: a lethal hit-stop cannot freeze the defeat clock or victory transition",()=>{
 const C=engineMethods(["tickBossEncounter"],{THREE:T,BOSS_FIGHT:B,input:{},gameAudio:{},_up:new T.Vector3(0,1,0)});
 const e=new BossEncounter();e.enter("defeat");e.health=0;e.carried=true;
 const player={alive:true,limbs:{torso:{attached:true}},rig:{root:new T.Group()},yaw:0,downT:0,dodgeT:0,slamT:0};
 const g=Object.assign(new C(),{bossMode:true,runBossBefore:null,screen:"playing",player,bossEncounter:e,bossFeeding:new BossFeeding(),bossRoutes:new Map(),mastermind:{stage:{position:new T.Vector3(0,0,34)},update(){}},arena:{radius:19.1},enemies:[],pickups:[],debris:[],arms:()=>2,froze:()=>true,claimBank(){},pushHud(){}});
 for(let i=0;i<65;i++)g.tickBossEncounter(.1);assert.equal(g.screen,"victory");assert.equal(e.health,0);
});

test("actual Buster segments damage a fist once, including a muzzle inside it; nearer cover wins",()=>{
 const LASER=gameModule("tuning.ts").LASER;
 const C=engineMethods(["tickBolts"],{THREE:T,BOSS_FIGHT:B,LASER,_hit:new T.Vector3(),_aimDir:new T.Vector3(),_look:new T.Vector3()});
 for(const [z,cover,expected] of [[0,Infinity,true],[3,Infinity,true],[0,.1,false]]) {
  const e=new BossEncounter();e.enter("exposed");e.sides=[0];const player={},bolt={live:true,from:player,x:0,y:2.4,z,dx:0,dy:0,dz:1,left:50};let stopped=0;
  const g=Object.assign(new C(),{bossMode:true,bossEncounter:e,mastermind:{fistWorlds:[new T.Vector3(0,2.4,3)]},player,bolts:[bolt],beams:[{userData:{sizzle:new T.Group()}}],
   hitTargets:()=>[],traceAlong:()=>({along:cover,blocked:Number.isFinite(cover),point:new T.Vector3(0,2.4,cover)}),popBolt(){},burst(){},resolveLaserHits(){},placeBoltMesh(){},killBolt(){bolt.live=false;stopped++;}});
  g.tickBolts(.1);assert.equal(e.arms[0],B.armHealth-(expected?LASER.playerDmg*.5:0));assert.equal(stopped,1);
 }
});
