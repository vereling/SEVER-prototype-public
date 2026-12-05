import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { engineMethods, gameModule } from "./game-test-support.mjs";

const tuning = gameModule("tuning.ts"), types = gameModule("types.ts");
const unit = gameModule("unit.ts"), kinds = gameModule("kinds.ts");
const lights = gameModule("lightToggles.ts"), traceMath = gameModule("shotTrace.ts");
const v = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8, a+" != "+b);
const gameAudio = new Proxy({}, {get:()=>()=>{}});

test("one shield swing hits each eligible target once, even after knock wears off; another swing can hit again", () => {
  const C = engineMethods(["startShieldSweep", "advanceShove"], {
    ...tuning, gameAudio, _fwd:v(), setForward:(a,out)=>out.set(Math.sin(a),0,Math.cos(a)),
  });
  const g = new C(), u = {kind:"zeta",shoveT:0,shoveHit:false,shoveHitIds:new Set(),yaw:0,left:{cool:0}};
  const targets = [{id:1,knockT:0},{id:2,knockT:0}];
  g.player=u;g.shieldLimb=()=>"leftArm";g.livingInSweep=()=>targets;
  const hits=[];g.knockShove=(_,t)=>hits.push(t.id);
  const swing=()=>{g.startShieldSweep(u);for(let i=0;i<70;i++)g.advanceShove(u,1/60)};
  swing();assert.deepEqual(hits,[1,2]);swing();assert.deepEqual(hits,[1,2,1,2]);
});

test("held input converts only a Jabber punch to piston; hammer heavy/jab and sword retain their resolver", () => {
  const input={attackDown:true,heavyDown:true};
  const C=engineMethods(["tickArm"], {...types,...tuning,...kinds,input,gameAudio});
  for(const [source,ability,kind,expected] of [["delta","hammer","heavy","normal"],["delta","hammer","jab","normal"],["epsilon","punch","punch","piston"],["alpha","sword","punch","normal"]]) {
    const g=new C(), arm={...unit.idleArm(),kind,t:0.4,cool:0,hitDone:false};
    const u={kind:"zeta",left:arm,right:unit.idleArm(),limbs:{leftArm:{attached:true,source,arm:ability}}};
    g.screen="playing";g.cookArm=()=>{};g.punchDur=g.attackDur=()=>1;g.armIsSword=()=>ability==="sword";
    let resolver;g.resolveHits=()=>{resolver="normal";return true};g.resolvePistonHit=()=>{resolver="piston";return true};
    // Heavy active window ends at .4, all others include .4.
    arm.t=kind==="heavy"?.2:.4;g.tickArm(u,arm,.01,true);
    assert.equal(resolver,expected,source+" "+kind);assert.equal(arm.piston,expected==="piston");
  }
});

test("a stale piston flag is cleared before a non-Jabber action is dispatched",()=>{
  const C=engineMethods(["tickArm"],{...types,...tuning,...kinds,gameAudio});
  const g=new C(), arm={...unit.idleArm(),kind:"punch",piston:true,t:0};
  const u={left:arm,right:unit.idleArm(),limbs:{leftArm:{attached:true,source:"delta",arm:"hammer"}}};
  g.cookArm=()=>{};g.punchDur=()=>1;g.armIsSword=()=>false;
  g.tickPiston=()=>assert.fail("hammer must not dispatch a stale piston");g.tickArm(u,arm,.01,true);assert.equal(arm.piston,false);
});

function traceFixture(){
  const C=engineMethods(["traceAlong","coverAlong"],{...traceMath,...tuning,...types,...gameModule("auditMath.ts"),
    _aimAt:v(),_limb:v(),limbWorldPos:(rig,id,out)=>out.copy(rig.point)});
  const g=new C();g.arena={obstacles:[]};g.absorbShield=(_,id)=>id;
  const target=(x,y,z)=>({alive:true,rig:{point:v(x,y,z),root:{scale:{x:1}}},limbs:Object.fromEntries(types.LIMB_ORDER.map(id=>[id,{attached:id==="torso"}]))});
  return {g,target};
}

test("bolt traces cover every point around 30/60/120/144 Hz segment boundaries, including an endpoint overlap",()=>{
  const {g,target}=traceFixture();
  for(const hz of [30,60,120,144]) for(const offset of [-.02,-.001,0,.001,.01,.02]) {
    const step=tuning.LASER.boltSpeed/hz, t=target(0,1,step+offset);
    const hit=g.traceAlong(v(0,1,0),v(0,0,1),0,step,[t],true);
    assert.equal(hit.target,t,"boundary "+hz+" / "+offset);
    assert.ok(hit.along>=0 && hit.along<=step);
  }
  const inside=target(0,1,-.1);assert.equal(g.traceAlong(v(0,1,0),v(0,0,1),0,1,[inside],true).along,0);
  assert.equal(g.traceAlong(v(0,1,0),v(0,0,1),0,1,[target(2,1,1)],true).target,null);
});

test("swept trace returns the earliest volume, cover wins ties, and floor blocks targets below it",()=>{
  const {g,target}=traceFixture();const first=target(0,1,2),second=target(0,1,3);
  assert.equal(g.traceAlong(v(0,1),v(0,0,1),0,5,[second,first],true).target,first);
  g.arena.obstacles=[{x:0,z:1.5,r:.5,h:3}];
  const blocked=g.traceAlong(v(0,1),v(0,0,1),0,5,[second],true);assert.equal(blocked.target,null);assert.equal(blocked.blocked,true);near(blocked.along,1);
  // Contact exactly at the segment end is not discarded by an epsilon.
  const endpoint=g.traceAlong(v(0,1),v(0,0,1),0,1,[],true);assert.equal(endpoint.blocked,true);near(endpoint.along,1);
  const inside=g.traceAlong(v(0,1,1.5),v(0,0,1),0,1,[],true);assert.equal(inside.blocked,true);near(inside.along,0);
  const top=g.traceAlong(v(0,4,1.5),v(0,-1,0),0,2,[],true);assert.equal(top.blocked,true);near(top.point.y,3);
  g.arena.obstacles=[];
  const floor=g.traceAlong(v(0,1),v(0,-1,0),0,4,[target(0,-1,0)],true);assert.equal(floor.target,null);assert.equal(floor.blocked,true);near(floor.point.y,.04);
  const radius=tuning.HIT.limbRadius.torso+.16;
  g.arena.obstacles=[{x:0,z:1.5,r:.5,h:3}];
  assert.equal(g.traceAlong(v(0,1),v(0,0,1),0,5,[target(0,1,1+radius)],true).target,null);
});

test("pad and touch look match 60 Hz rates at 15, 30, 60 and 144 Hz; raw mouse movement is unchanged",()=>{
  const {Input}=gameModule("input.ts"),{mouseViewPitch}=gameModule("cameraLook.ts");
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,"navigator");
  let pad=true;Object.defineProperty(globalThis,"navigator",{configurable:true,value:{getGamepads:()=>pad?[{axes:[0,0,1,.2],buttons:[]}]:[]}});
  try {
    for(const source of ["pad","touch"]){pad=source==="pad";const reports=[];
      for(const hz of [15,30,60,144]){const input=new Input();if(!pad){input.touchLookX=1;input.touchLookY=.2}
        let yaw=0,pitch=-.1;for(let n=0;n<hz;n++){const s=input.sample(1/hz);yaw-=(Math.max(-72,Math.min(72,s.lookX-s.rateX))+s.rateX)*.001066;pitch=mouseViewPitch(pitch,s.lookY-s.rateY,.001066,s.rateY)}reports.push([yaw,pitch]);
      }for(const result of reports){near(result[0],reports[2][0]);near(result[1],reports[2][1])}
    }
    pad=false;for(const hz of [15,30,60,144]){const input=new Input();input.mouseDx=41;input.mouseDy=-13;const s=input.sample(1/hz);assert.equal(s.lookX,41);assert.equal(s.lookY,-13);assert.equal(s.rateX,0);assert.equal(s.rateY,0);assert.equal(input.sample(1/hz).lookX,0)}
  }finally{if(descriptor)Object.defineProperty(globalThis,"navigator",descriptor);else delete globalThis.navigator}
});

test("fixed light bank classifies claims, restores them while paused, and never changes lamp visibility/count",()=>{
  const C=engineMethods(["claimBank","flushLightBank","applyBankLights","applyLightFlags"],{THREE,...lights,SKATE_LIGHT_RANGE:2});
  const g=new C();Object.assign(g,{bankClaims:[],lastBankClaims:[],lightBank:[new THREE.PointLight(),new THREE.PointLight(),new THREE.PointLight()],scene:new THREE.Scene(),lightFlags:lights.defaultLightFlags()});
  try {
    for(const [i,light] of ["skate","buster","combat"].entries())g.claimBank(i,1,0,1,0,0,2+i,i,2,light);
    g.flushLightBank();const initial=g.lightBank.map(l=>l.intensity);assert.deepEqual(initial,[4,3,2]);
    for(const key of Object.keys(g.lightFlags))g.lightFlags[key]=false;lights.setLightFlags(g.lightFlags);g.applyLightFlags();assert.deepEqual(g.lightBank.map(l=>l.intensity),[0,0,0]);
    g.lightFlags.buster=true;lights.setLightFlags(g.lightFlags);g.applyLightFlags();assert.deepEqual(g.lightBank.map(l=>l.intensity),[3,0,0]);
    g.lightFlags=lights.defaultLightFlags();lights.setLightFlags(g.lightFlags);g.applyLightFlags();assert.deepEqual(g.lightBank.map(l=>l.intensity),initial);
    assert.equal(g.lightBank.length,3);assert.ok(g.lightBank.every(l=>l.visible));
    g.flushLightBank();assert.deepEqual(g.lightBank.map(l=>l.intensity),[0,0,0],"old requests must not survive a new empty simulation frame");
  }finally{lights.setLightFlags(lights.defaultLightFlags())}
});

test("frozen skate lighting reads held contacts without creating or advancing a trail",()=>{
  const C=engineMethods(["paintSkate"],{SKATE_LIGHTS:true,SKATE_Y:.03,SKATE_LIGHT_RANGE:2,_skateL:v(),_skateR:v(),limbLightColor:()=>0xffffff});
  const g=new C();g.form=()=>"walk";g.footContactWorld=(_,side,out)=>{out.set(side==="left"?-1:1,.02,0);return true};
  g.skatePair=()=>assert.fail("frozen contacts must not tick trails");const claims=[];g.claimBank=(...args)=>claims.push(args);
  g.paintSkate({alive:true,kind:"zeta",dodgeT:0,slamT:0,limbs:{leftLeg:{attached:true},rightLeg:{attached:true}}},0,false,3,false);
  assert.equal(claims.length,2);assert.ok(claims.every(c=>c.at(-1)==="skate"));
  claims.length=0;
  g.paintSkate({alive:true,kind:"zeta",dodgeT:0,slamT:0,limbs:{leftLeg:{attached:true},rightLeg:{attached:true}}},0,false,0,false);
  assert.equal(claims.length,2,"a stopped robot keeps both skate lamps");
});

function frozenStepFixture({ air = false, receivedLock = true } = {}) {
  const C = engineMethods([
    "fixed", "tickPairStops", "holdsAirDive", "froze", "airborne", "coastAir", "tickGravity", "moveClipped",
    "tickAttacks", "tryBeginRoll",
  ], {
    THREE, ...tuning, ...gameModule("motion.ts"), ...gameModule("motor.ts"),
    juggleFull: false, juggleOn: false, JUGGLE_MODE: "off",
  });
  const p = {
    alive: true, id: 1, x: 0, z: 0, y: air ? 2 : 0, lastY: air ? 2 : 0,
    vx: 3, vz: -2, vy: 0, spinX: 0, spinZ: 0, flopX: 0, flopZ: 0,
    flipDur: 0, dodgeT: 0, hitStop: .4, stunLock: receivedLock ? .4 : 0,
    skating: true, rig: { radius: .5 },
    left: { ...unit.idleArm(), kind: "punch", piston: true }, right: unit.idleArm(),
    leftKick: unit.idleKick(), rightKick: unit.idleKick(),
  };
  const calls = { control: 0, input: 0, arm: 0, kick: 0, cook: 0, animate: 0, sync: 0 };
  const g = Object.assign(new C(), {
    player: p, enemies: [], screen: "playing", bankClaims: [], testArena: true,
    arena: { radius: 40, obstacles: [] }, comboT: 0, bannerT: 0, huntSlow: 0,
    rollBuf: 0, punchComboT: 0, hasBody: () => true,
    controlPlayer() { calls.control++; }, tryPlayerAttack() { calls.input++; },
    tickArm() { calls.arm++; }, tickKick() { calls.kick++; }, cookLegs() { calls.cook++; },
    animateUnit() { calls.animate++; }, syncRoot() { calls.sync++; },
  });
  // Isolate rendering, world contacts and unrelated subsystems; execute the real
  // fixed-step decisions, attack gating, gravity and clipped movement above.
  for (const name of ["restoreSimPoses", "tickBossEncounter", "tickHusks", "resolveWorld",
    "separateUnits", "separateBossFists", "tickGammaAim", "poseBossCarry", "stashPose",
    "tickLaser", "tickBossBeams", "tickPickups", "tickFx", "tickImpactFlashes",
    "flushLightBank", "flushEdgeLights"]) g[name] = () => {};
  return { g, p, calls };
}

test("grounded received jabber lock stops sprint/control and attacks but keeps reaction animation", () => {
  const { g, p, calls } = frozenStepFixture();
  g.fixed(1 / 60, 1, 1);
  assert.equal(p.skating, false, "grounded lock clears the sprint heat source");
  assert.deepEqual([p.x, p.y, p.z], [0, 0, 0], "grounded lock does not move the body");
  assert.deepEqual(calls, { control: 0, input: 0, arm: 0, kick: 0, cook: 0, animate: 1, sync: 0 });
  near(p.stunLock, .4 - 1 / 60);
});

test("airborne received jabber lock preserves horizontal speed and gravity without permitting attacks", () => {
  const { g, p, calls } = frozenStepFixture({ air: true });
  g.fixed(1 / 60, 1, 1);
  near(p.x, 3 / 60); near(p.z, -2 / 60);
  assert.deepEqual([p.vx, p.vz], [3, -2]);
  assert.ok(p.y < 2 && p.vy < 0, "hit-stop must not suspend an airborne body");
  assert.deepEqual(calls, { control: 0, input: 0, arm: 0, kick: 0, cook: 0, animate: 1, sync: 1 });
});

test("outgoing contact hit-stop still permits a held piston, unlike received jabber lock", () => {
  const { g, calls } = frozenStepFixture({ receivedLock: false });
  g.fixed(1 / 60, 0, 0);
  assert.equal(calls.control, 0);
  assert.equal(calls.input, 1, "115g contact-stop exemption still polls the other arm");
  assert.equal(calls.arm, 2, "both arm state machines continue for the held stream");
  assert.equal(calls.kick, 2);
  assert.equal(calls.animate, 1);
});
