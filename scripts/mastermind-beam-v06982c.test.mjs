import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const { BossBeamAttack, BOSS_BEAM, bossCycle, bossBeamPhase, traceBossBeam, shieldEntry } = gameModule("bossBeam.ts");
const aim = new THREE.Vector3(0, 1.05, 0);
const eye = new THREE.Vector3(-2, 8, 30);
const body = { center: aim, radius: .46 };
function door(x = 0, z = 1) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
  mesh.position.set(x, 1.15, z); mesh.scale.set(1.2, 1.9, .18); mesh.updateMatrixWorld(true);
  return mesh;
}

test("the attack has a readable aim lock between charge and immediate discharge", () => {
  assert.equal(bossBeamPhase(0).kind, "charge");
  assert.equal(bossBeamPhase(BOSS_BEAM.charge + .01).kind, "lock");
  assert.equal(bossBeamPhase(BOSS_BEAM.charge + BOSS_BEAM.lock + .01).kind, "fire");
  assert.equal(bossBeamPhase(BOSS_BEAM.charge + BOSS_BEAM.lock + BOSS_BEAM.fire + .01).kind, "recover");
  assert.equal(bossBeamPhase(bossCycle() - .01).kind, "gap");
});

test("charge follows, lock commits, and fire pursues at a bounded speed", () => {
  const a = new BossBeamAttack();
  const moving = new THREE.Vector3();
  while (a.elapsed < BOSS_BEAM.charge) { moving.x += .02; a.advance(1/60, moving); }
  const locked = a.target.clone();
  const far = moving.set(8, 1, 5);
  a.advance(BOSS_BEAM.charge + BOSS_BEAM.lock - a.elapsed - .004, far);
  assert.ok(a.target.equals(locked));
  const crossing = a.advance(1/60, far);
  assert.ok(crossing.fired && crossing.fireDt > 0);
  assert.ok(a.target.distanceTo(locked) <= BOSS_BEAM.trackSpeed * crossing.fireDt + 1e-10);
  assert.ok(a.target.distanceTo(far) < locked.distanceTo(far));
  assert.ok(a.target.distanceTo(far) > 5);
  for (let i=0;i<20;i++) {
    const before=a.target.clone();
    const tick=a.advance(1/60,far);
    assert.ok(a.target.distanceTo(before)<=BOSS_BEAM.trackSpeed*tick.fireDt+1e-10);
  }
  assert.ok(a.target.distanceTo(far) < locked.distanceTo(far) - 1.5);
  while (a.elapsed < bossCycle() + .02) a.advance(1/60, far);
  assert.ok(a.target.equals(far));
});

test("the encounter duration is the sum of the authored times", () => {
  const encounter = new (gameModule("bossEncounter.ts").BossEncounter)();
  encounter.enter("beam");
  assert.equal(BOSS_BEAM.fire, 4);
  assert.ok(Math.abs(bossCycle() - (4 + (2.15 + .30 + 1.05) / 2.5 + .46)) < 1e-10);
  assert.equal(encounter.duration, bossCycle());
  const front = new THREE.Vector3(0,0,1);
  const tick = dt => encounter.tick(dt, aim, front, 27, 0, 0);
  while (encounter.time+.05 < bossCycle()-.0001) tick(.05);
  tick(bossCycle()-.0001-encounter.time);
  assert.equal(encounter.phase, "beam");
  tick(.001);
  assert.equal(encounter.phase, "rest");
});

test("active exposure integrates to the same bounded damage at 30, 60 and 144Hz", () => {
  for (const fps of [30,60,144]) {
    const a = new BossBeamAttack(); let damage = 0, exposure = 0, fires = 0;
    while (a.elapsed < bossCycle() - .1) {
      const s = a.advance(1/fps, aim); if (s.fired) fires++;
      exposure += s.fireDt;
      damage += a.damage(0, s.fireDt);
    }
    assert.ok(Math.abs(exposure - 4) < 1e-8, `${fps}: ${exposure}s`);
    assert.ok(Math.abs(damage - BOSS_BEAM.dmg) < 1e-8, `${fps}: ${damage}`);
    assert.equal(fires, 1); assert.ok(Math.abs(a.damage(0, 9)) < 1e-8);
  }
});

test("pause consumes no charge or exposure, and restart resets aim/damage", () => {
  const a = new BossBeamAttack(); for(let i=0;i<151;i++)a.advance(1/60,aim);
  const t=a.elapsed, target=a.target.clone();
  for(let i=0;i<30;i++)assert.equal(a.advance(0,new THREE.Vector3(5,0,5)).fireDt,0);
  assert.equal(a.elapsed,t);assert.ok(a.target.equals(target));
  a.damage(0,.1);a.reset();assert.equal(a.frame,null);assert.deepEqual(a.spent,[0,0]);
});

test("a front plate clips the beam; a rear or merely nearby plate cannot protect the body", () => {
  const front=door(), rear=door(0,-.6), beside=door(1.5,.1);
  const hit=traceBossBeam(eye,aim,body,[front]);
  assert.equal(hit.kind,"shield");assert.equal(hit.door,front);assert.ok(hit.point.z>.9);
  assert.equal(traceBossBeam(eye,aim,body,[rear]).kind,"body");
  assert.equal(traceBossBeam(eye,aim,body,[beside]).kind,"body");
});

test("shield intersections respect rotation, scale, hierarchy and nearest surface", () => {
  const parent=new THREE.Group();parent.position.set(3,.2,-1);parent.rotation.y=.7;parent.scale.set(1.4,.8,.7);
  const plate=door();parent.add(plate);parent.updateMatrixWorld(true);
  const center=plate.localToWorld(new THREE.Vector3());
  const from=plate.localToWorld(new THREE.Vector3(0,0,8));
  const ray=new THREE.Ray(from,center.clone().sub(from).normalize());
  const hit=shieldEntry(ray,plate,100);assert.ok(hit);
  const local=plate.worldToLocal(hit.point.clone());assert.ok(Math.abs(local.z-.5)<1e-8);
  assert.ok(Math.abs(hit.normal.length()-1)<1e-8);
  assert.equal(shieldEntry(ray,plate,hit.distance-.01),null);
  const edgeFrom=plate.localToWorld(new THREE.Vector3(.6,0,8));
  const edgeTo=plate.localToWorld(new THREE.Vector3(.6,0,0));
  assert.equal(shieldEntry(new THREE.Ray(edgeFrom,edgeTo.sub(edgeFrom).normalize()),plate,100),null);
});

test("a dodge misses the locked ray; cover and the floor stop it at their actual distance", () => {
  const dodged={center:aim.clone().add(new THREE.Vector3(3,0,0)),radius:.46};
  const floor=traceBossBeam(eye,aim,dodged,[]);assert.equal(floor.kind,"floor");assert.ok(Math.abs(floor.point.y-.035)<1e-8);
  const cover=traceBossBeam(eye,aim,body,[],[{x:-.3,z:5,r:1,h:3}]);assert.equal(cover.kind,"cover");
  assert.ok(cover.point.distanceTo(eye)<aim.distanceTo(eye));
});

function engineFixture() {
  const cues={frames:[],discharge:0,stop:0,block:0};
  const bindings = { THREE, BossBeamAttack, traceBossBeam, bossStandTime:()=>19,
    HIT:gameModule("tuning.ts").HIT, _limb:new THREE.Vector3(),
    isHero:kind=>kind==="zeta", findRole:fore=>fore.children[0],
    limbWorldPos:(rig,id,out)=>rig.groups[id].getWorldPosition(out),
    gameAudio:{syncBossBeam(stage,u,at){cues.frames.push({stage,u,at});},stopBossBeam(){cues.stop++;},bossDischarge(){cues.discharge++;},bossBlock(){cues.block++;},hit(){}},
  };
  const C=engineMethods(["tickBossBeams","hurtBossBeam","shieldUp"],bindings),g=new C();
  const root=new THREE.Group(),torso=new THREE.Group(),head=new THREE.Group(),fore=new THREE.Group();
  root.add(torso,head,fore);torso.position.copy(aim);head.position.set(0,1.9,0);fore.add(door());root.updateMatrixWorld(true);
  const p={kind:"zeta",alive:true,rig:{root,groups:{torso,head},leftFore:fore},
    limbs:{torso:{attached:true,hp:gameModule("kinds.ts").KINDS.zeta.hp.torso,heat:0},head:{attached:true,hp:100,heat:0},leftArm:{attached:true},rightArm:{attached:false}},left:{planted:true},right:{planted:false}};
  Object.assign(g,{bossEncounter:{phase:"beam",time:0},bossMode:true,screen:"playing",player:p,arena:{obstacles:[]},bossAttack:new BossBeamAttack(),bossImpactT:0,bossDamage:0,trauma:0,
    mastermind:{elapsed:19,active:true,eyeWorlds:[eye, new THREE.Vector3(2,8,30)],update(_dt,_position,_playing,frame){this.poseFrame=frame;},setBeamHits(h){this.hits=h;}},
    limbVerb:()=>"shield",burst(){},paintHeat(){},addFloater(){},killUnit:p=>{p.alive=false;},severTorso:p=>{p.limbs.torso.attached=false;},
  });
  const tick=(dt=1/60)=>{if(g.screen==="playing" && g.bossMode && p.alive && g.mastermind.elapsed>=19)g.bossEncounter.time+=dt;g.tickBossBeams(dt);};
  return {g,p,root,tick,cues};
}

test("actual engine: lowering a block during the pulse takes damage and extends the same visible ray", () => {
  const {g,p,tick}=engineFixture();
  while(g.bossAttack.elapsed<BOSS_BEAM.charge+BOSS_BEAM.lock+.05)tick();
  assert.equal(p.limbs.torso.hp,203);assert.ok(g.mastermind.hits.every(h=>h.kind==="shield"));
  p.left.planted=false;tick();
  assert.ok(p.limbs.torso.hp<203);assert.ok(g.mastermind.hits.every(h=>h.kind==="body"));
  const hp=p.limbs.torso.hp;p.left.planted=true;tick();assert.equal(p.limbs.torso.hp,hp);
});

test("actual engine: only Boss mode after the reveal advances the attack; no attack after death", () => {
  const {g,p,tick}=engineFixture();
  for(const screen of ["title","paused","dead"]){g.screen=screen;tick(.05);assert.equal(g.bossAttack.frame,null);}
  g.screen="playing";g.bossMode=false;tick(.05);assert.equal(g.bossAttack.frame,null);
  g.bossMode=true;g.mastermind.elapsed=18.9;tick(.05);assert.equal(g.bossAttack.frame,null);
  g.mastermind.elapsed=19;tick(.05);const time=g.bossAttack.elapsed;
  p.alive=false;tick(.05);assert.equal(g.bossAttack.elapsed,time);
});

test("actual engine: both eyes cap at 332 damage, with one onset and no sustain after fire", () => {
  const {g,p,tick,cues}=engineFixture();p.left.planted=false;p.limbs.torso.hp=600;
  g.tickBossBeams(1/60); // encounter-entry tick is at time zero
  assert.equal(g.bossAttack.elapsed,0);
  while(g.bossAttack.elapsed<BOSS_BEAM.charge+BOSS_BEAM.lock+BOSS_BEAM.fire+.03)tick();
  assert.ok(Math.abs(p.limbs.torso.hp-268)<1e-7,p.limbs.torso.hp);
  assert.equal(cues.discharge,1);
  assert.deepEqual([...new Set(cues.frames.map(f=>f.stage))],["charge","lock","fire"]);
  assert.ok(cues.frames.every(f=>f.at===g.mastermind.eyeWorlds[0]));
  const fired=cues.frames.filter(f=>f.stage==="fire");
  assert.equal(fired.length,240);
  assert.ok(fired[0].u<.01 && fired.at(-1).u>.99);
  assert.ok(cues.stop>0);
  const activeFrames=cues.frames.length;
  while(g.bossAttack.elapsed<bossCycle()-.1)tick();
  assert.equal(cues.frames.length,activeFrames);
  assert.equal(g.bossEncounter.time,g.bossAttack.elapsed);
  assert.ok(Math.abs(p.limbs.torso.hp-268)<1e-7,p.limbs.torso.hp);
});

test("actual engine: fast lateral movement partially outruns damage and one aim drives gaze/rays", () => {
  const {g,p,tick}=engineFixture();p.left.planted=false;p.limbs.torso.hp=600;
  const first=BOSS_BEAM.charge+BOSS_BEAM.lock;
  while(g.bossAttack.elapsed<first+.03)tick();
  const standing=p.limbs.torso.hp;
  assert.ok(Math.abs(standing-(600-332*(g.bossAttack.elapsed-first)/BOSS_BEAM.fire))<1e-7, standing);
  let sawMiss=false;
  for(let i=0;i<18;i++) {
    p.rig.groups.torso.position.x+=8/60;
    tick();
    const frame=g.mastermind.poseFrame;
    assert.equal(frame.target,g.bossAttack.target);
    for(let eyeIndex=0;eyeIndex<g.mastermind.hits.length;eyeIndex++) {
      const hit=g.mastermind.hits[eyeIndex],from=g.mastermind.eyeWorlds[eyeIndex];
      assert.ok(hit.from.equals(from));
      assert.ok(hit.point.clone().sub(from).normalize().distanceTo(frame.target.clone().sub(from).normalize())<1e-8);
      if(hit.kind!=="body")sawMiss=true;
    }
  }
  assert.ok(sawMiss);
  assert.ok(p.limbs.torso.hp>268 && p.limbs.torso.hp<standing);
  while(g.bossAttack.elapsed<bossCycle()-.1)tick();
  assert.ok(p.limbs.torso.hp>268 && p.limbs.torso.hp<standing);
});


test("fixed-step live motor: walking is caught, clean sprinting outruns, and stopping loses the lead", () => {
  const dt = 1/60, charge = BOSS_BEAM.charge + BOSS_BEAM.lock;
  const MOVE = gameModule("tuning.ts").MOVE;
  const C = engineMethods(["driveSteps","moveSpeed","moveClipped","form","legs","arms"], {
    MOVE, ...gameModule("motor.ts"),
  });

  function simulate({sprint=false,path="straight",legs=2,reverse=false,stock=false}) {
    const f=engineFixture(),{g,p}=f,motor=new C();
    Object.assign(motor,{player:p,screen:"playing",arena:{radius:19.1,obstacles:[]}});
    motor.shieldPlanted=()=>false;
    Object.assign(p,{x:path==="straight"?-14:18.67,z:path==="straight"?-6:0,
      y:0,vx:0,vz:0,stun:0,dodgeT:0,slamT:0,getupT:0,downT:0,knockT:0,skating:false,
      leftKick:{kind:"idle"},rightKick:{kind:"idle"}});
    p.rig.radius=.42;
    p.left.kind=p.right.kind="idle";
    p.left.planted=false;
    p.limbs.leftLeg={attached:legs>0};
    p.limbs.rightLeg={attached:legs===2};
    if(!stock)p.limbs.torso.hp=800;
    const torso=p.rig.groups.torso;
    const canSprint=sprint&&motor.legs(p)===2;
    const setAt=()=>torso.position.set(p.x,motor.form(p)==="hop"?.82:motor.form(p)==="crawl"?.42:aim.y,p.z);
    setAt();
    let wallFrames=0, total=0, hits=0, misses=0, maxSpeed=0;
    for(let i=0;i<300;i++){
      let vx=1,vz=0;
      if(path==="rim"){
        const r=Math.hypot(p.x,p.z);
        vx=(-p.z+.08*p.x)/r; vz=(p.x+.08*p.z)/r;
        if(r>18.67)wallFrames++;
      }
      const move=!(reverse&&g.bossAttack.elapsed>charge+1.35);
      const want=motor.moveSpeed(p)*(canSprint?1.85:1);
      p.skating=canSprint && move;
      motor.driveSteps(p,vx*want,vz*want,move,canSprint,dt,false);
      motor.moveClipped(p,dt);
      setAt();f.tick(dt);
      if(g.bossAttack.frame.kind!=="fire"||g.bossAttack.elapsed<charge+.8)continue;
      total++;
      maxSpeed=Math.max(maxSpeed,Math.hypot(p.vx,p.vz));
      if(g.mastermind.hits.every(h=>h.kind==="body"))hits++;
      if(g.mastermind.hits.every(h=>h.kind!=="body"))misses++;
    }
    return {p,g,total,hits,misses,maxSpeed,wallFrames};
  }
  for (const path of ["straight","rim"]) {
    const walk=simulate({path});
    assert.ok(walk.hits/walk.total>.96,`${path} walk: ${walk.hits}/${walk.total} hits`);
    assert.ok(Math.abs(walk.maxSpeed-4.21875)<.04,walk.maxSpeed);
    const sprint=simulate({path,sprint:true});
    assert.ok(sprint.misses/sprint.total>.85,`${path} sprint: ${sprint.misses}/${sprint.total} misses`);
    assert.ok(Math.abs(sprint.maxSpeed-6.24375)<.06,sprint.maxSpeed);
    if(path==="rim")assert.ok(sprint.wallFrames>50,"sprint actually uses the circular wall collision");
  }
  for (const legs of [1,0]) {
    const slowed=simulate({sprint:true,legs});
    assert.ok(slowed.hits/slowed.total>.96,`${legs} legs: ${slowed.hits}/${slowed.total} hits`);
  }
  const intoWall=simulate({sprint:true,path:"wall"});
  assert.ok(intoWall.hits/intoWall.total>.96,"sprint held into the wall does not grant immunity");
  const stop=simulate({sprint:true,reverse:true});
  assert.ok(stop.hits/stop.total>.50 && stop.misses>15,"sprint before letting off; caught after slowing");
  assert.equal(simulate({stock:true}).p.limbs.torso.attached,false,"the ordinary walking route loses a stock torso");
});

test("production Mastermind: rendered eyes and beam tips stay on the resolved moving rays", () => {
  const { Mastermind } = gameModule("mastermind.ts");
  const {g,p,tick}=engineFixture();
  p.left.planted=false;p.limbs.torso.hp=600;
  const scene=new THREE.Scene(),boss=new Mastermind(scene);
  g.mastermind=boss;boss.start(.4,19.1);boss.elapsed=19;
  boss.encounter=g.bossEncounter=new (gameModule("bossEncounter.ts").BossEncounter)();
  boss.encounter.enter("beam");
  try {
    const begin=BOSS_BEAM.charge+BOSS_BEAM.lock;
    while(g.bossAttack.elapsed<begin+.05)tick();
    let misses=0;
    for(let i=0;i<17;i++) {
      p.rig.groups.torso.position.x+=8/60;
      tick();
      // Production final presentation pass consumes exactly the trace snapshot.
      boss.update(1/60,p.rig.root.position,true,g.bossAttack.frame);
      for(let j=0;j<2;j++){
        assert.ok(boss.beams[j].visible);
        const hit=boss.beamHits[j],length=boss.beams[j].scale.y;
        assert.ok(hit.from.distanceTo(boss.eyeWorlds[j])<1e-8);
        assert.ok(Math.abs(length-hit.point.distanceTo(hit.from))<1e-8);
        assert.ok(boss.tips[j].position.distanceTo(hit.point)<1e-8);
        if(hit.kind!=="body")misses++;
      }
    }
    assert.ok(misses>2);
    const elapsed=g.bossAttack.elapsed;
    g.screen="paused";
    for(let i=0;i<20;i++)tick();
    assert.equal(g.bossAttack.elapsed,elapsed);
    g.screen="playing";
    while(g.bossAttack.elapsed<begin+BOSS_BEAM.fire+.07)tick();
    boss.update(0,p.rig.root.position,true,g.bossAttack.frame);
    assert.ok(boss.beams.every(beam=>!beam.visible));
  } finally {boss.dispose();}
});

test("doubling the beam preserves separate torso and head exposure caps",()=>{
 const {g,p,tick}=engineFixture();
 p.limbs.torso.attached=false;p.left.planted=false;p.limbs.head.hp=240;
 while(g.bossEncounter.time<bossCycle()-.03)tick();
 assert.ok(Math.abs(240-p.limbs.head.hp-136)<1e-9);
});

test("stock 203 HP: an unblocked blast severs the torso without damaging the surviving head in that blast",()=>{
 for(const shield of [false,true]){
  const {g,p,tick}=engineFixture();
  p.left.planted=shield;
  while(g.bossAttack.elapsed<bossCycle()-.03&&p.alive)tick();
  assert.equal(p.alive,true);
  assert.equal(p.limbs.torso.attached,shield);
  assert.equal(p.limbs.torso.hp,shield?203:0);
  assert.equal(p.limbs.head.hp,100,"stale second-eye or later hit damaged the head");
  assert.equal(g.bossAttack.torsoSevered,!shield);
  g.bossAttack.reset();assert.equal(g.bossAttack.torsoSevered,false);
 }
});
test("the precise two-eye threshold frame cannot retarget the newly detached head",()=>{
 const {g,p,tick}=engineFixture();p.left.planted=false;
 const fireStart=BOSS_BEAM.charge+BOSS_BEAM.lock;
 g.bossEncounter.time=fireStart+.001;g.bossAttack.advance(.1,new THREE.Vector3());
 while(g.bossAttack.elapsed<fireStart+.001)g.bossAttack.advance(.05,aim);
 g.bossEncounter.time=g.bossAttack.elapsed;
 p.limbs.torso.hp=.01;
 tick();
 assert.equal(p.limbs.torso.attached,false);
 assert.equal(p.limbs.head.hp,100);
 assert.ok(g.mastermind.hits.every(hit=>hit.kind==="body"));
 assert.ok(g.bossAttack.torsoSevered);
});
