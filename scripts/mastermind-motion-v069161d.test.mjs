import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { gameModule } from "./game-test-support.mjs";
const { Mastermind, bossStandTime } = gameModule("mastermind.ts");
const { BossEncounter, BOSS_SLAP_TIMING:B } = gameModule("bossEncounter.ts");
const { bossArmLossPose } = gameModule("bossReaction.ts");
const xz = v => Math.hypot(v.x,v.z);
function fixture(yaw,sides,across=0,along=9,m=new Mastermind(new T.Scene())) {
  m.start(yaw,19.1);m.elapsed=bossStandTime();
  const e=new BossEncounter();
  const front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
  const p=front.clone().multiplyScalar(along).addScaledVector(new T.Vector3(front.z,0,-front.x),across);
  m.encounter=e;e.sides=sides;e.enter("wind");e.tick(.03,p,front,19.1);
  const pose=(phase,t)=>{e.enter(phase);e.time=t;m.update(0,p);};
  return {m,e,p,pose,front};
}
test("above-head hold moves into a narrow downward strike, then stays planted",()=>{
  for(const [yaw,sides,across] of [[0,[0],-7],[.4,[1],7],[Math.PI/2,[0,1],0]]){
    const {m,e,pose}=fixture(yaw,sides,across);
    pose("rest",0);assert.ok(m.body.position.z<-1);
    for(const t of [2.15,(2.15+B.wind-.56)/2,B.wind-.56]){
      pose("wind",t);
      for(const i of sides)assert.ok(m.fistWorlds[i].y>m.head.getWorldPosition(new T.Vector3()).y+4);
    }
    pose("slam",B.slam*.67);
    for(const i of sides){
      const d=m.fistWorlds[i].clone().sub(e.targets[i]);
      assert.ok(d.y>4 && xz(d)<1.0,`not a downward path: ${d.toArray()}`);
    }
    pose("exposed",0);const y=m.body.position.y;
    pose("exposed",.11);assert.ok(m.body.position.y<y-.1);
    for(const t of [0,.4,2,B.exposed]){
      pose("exposed",t);
      for(const i of sides)assert.ok(m.fistWorlds[i].distanceTo(e.targets[i])<.02);
    }
    m.dispose();
  }
});

test("sever clears the entire attached silhouette immediately and locks sight above the arena",()=>{
  for(const yaw of [0,.4,Math.PI/2,Math.PI])for(const side of [0,1]){
    const {m,e,p,pose,front}=fixture(yaw,[side],0,4.6);
    pose("exposed",.2);
    const before=m.body.position.z,wrist=m.fistWorlds[side].clone();
    assert.ok(e.hitFist(side,999));
    for(const [phase,time] of [["stagger",0],["stagger",.15],["stagger",.8],["stagger",1.8],["pickup",0],["pickup",.8],["pickup",6]]){
      pose(phase,time);
      assert.ok(m.body.position.z<before,`${phase} ${time}: ${m.body.position.z} vs ${before}`);
      if(phase==="stagger"&&time===0)assert.ok(m.fistWorlds[side].distanceTo(wrist)<1e-8,"loose arm snapped with the body");
      let inside=0;
      m.body.traverse(o=>{
        if(!o.isMesh||!o.visible||o.userData.noBossCollision)return;
        const a=o.geometry.attributes.position,v=new T.Vector3();
        for(let i=0;i<a.count;i++)if(v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).dot(front)<19.1+.10)inside++;
      });
      assert.equal(inside,0,"attached mesh crossed vertical tangent of arena rim");
      assert.ok(m.head.getWorldDirection(new T.Vector3()).y>.1,"head failed to look up");
      const q=m.head.quaternion.clone(),target=m.eyeTarget.position.clone(),player=p.clone();
      p.set(30,2,-15);m.update(0,p);
      assert.ok(q.angleTo(m.head.quaternion)<1e-6,"head continued to track the player");
      assert.ok(target.distanceTo(m.eyeTarget.position)<1e-8,"spotlight continued to track the player");
      p.copy(player);
    }
    assert.notDeepEqual(bossArmLossPose("pickup",.15,20,1),bossArmLossPose("pickup",.3,20.15,1));
    m.dispose();
  }
});

test("actual fists plant at the newly extended legal target for either or both arms",()=>{
  const model=new Mastermind(new T.Scene());
  for(const yaw of [0,.4,Math.PI/2,Math.PI])for(const sides of [[0],[1],[0,1]])for(const across of [-8,0,8])for(const along of [0,5,8,14]){
    const {m,e,pose,front}=fixture(yaw,sides,across,along,model);
    if(along===0)assert.ok(Math.abs(e.targets[sides[0]].dot(front))<.01,"the play area did not extend");
    pose("exposed",0);
    for(const side of sides)assert.ok(m.fistWorlds[side].distanceTo(e.targets[side])<.025,
      `${yaw}/${sides}/${across}/${along}: fist missed actual target by ${m.fistWorlds[side].distanceTo(e.targets[side])}`);
  }
  model.dispose();
});

test("shallower feed retains the old delivery height and holds the actual aperture vertical",()=>{
  for(const yaw of [0,.4,Math.PI/2,Math.PI]){
    const {m,pose}=fixture(yaw,[0]);
    pose("consume",0);
    const first=m.furnaceWorld.clone();
    assert.ok(m.spine.rotation.x<.31);
    assert.ok(new T.Vector3(0,1,0).transformDirection(m.furnace.matrixWorld).y>.999999);
    assert.ok(first.y>1&&first.y<2.1&&xz(first)<20);
    for(const t of [2,6,14]){
      pose("consume",t);
      assert.ok(first.distanceTo(m.furnaceWorld)<1e-6);
    }
    m.dispose();
  }
});


test("24 fps playback lifts the actual hip and hand before the planted frame-211 hit after the extended telegraph",()=>{
  const {m,e,p,front}=fixture(0,[1],0,4.6);
  e.enter("rest");
  const capture=()=>({
    wrist:m.fistWorlds[1].y,
    hip:m.hips[1].rotation.x,
    hipHeight:m.hips[1].getWorldPosition(new T.Vector3()).y,
    chest:m.spine.rotation.x
  });
  const frames=new Map();
  let contact;
  for(let f=0;f<=211;f++){
    e.tick(f?1/(24*e.attackClockRate):0,p,front,19.1);m.update(0,p);
    if(e.drain().includes("slam"))contact=f;
    if([0,30,48,67,127,201,211].includes(f))frames.set(f,capture());
  }
  assert.ok(frames.get(30).wrist>frames.get(0).wrist+2,"arm did not lift during anticipation");
  assert.ok(frames.get(127).hipHeight>frames.get(48).hipHeight+7,"pelvis did not extend visibly");
  assert.ok(Math.abs(frames.get(211).hip)<Math.abs(frames.get(48).hip)-.3,"articulated hip did not straighten");
  assert.ok(Math.abs(frames.get(127).chest)<.14&&frames.get(201).chest>.35,"chest preceded the upright rise");
  assert.equal(contact,211);
  m.dispose();
});

test("withdrawal pulls the wrist back into its resting lane without a lateral backhand loop",()=>{
  for(const [sides,across] of [[[0],0],[[1],0],[[0,1],0],[[0,1],-8],[[0,1],8]]){
    const {m,e,pose}=fixture(.4,sides,across);
    const lateral=i=>m.stage.worldToLocal(m.fistWorlds[i].clone()).x;
    pose("rest",0);const rest=sides.map(lateral);
    pose("exposed",0);const planted=sides.map(lateral);
    const bones=sides.flatMap(i=>[m.upperArms[i],m.forearms[i],m.fists[i]]);
    let previous=bones.map(o=>o.quaternion.clone());
    for(let f=0;f<=336;f++){
      pose("withdraw",f*B.withdraw/336);
      const local=bones.map(o=>o.quaternion.clone());
      assert.ok(local.every((q,i)=>q.angleTo(previous[i])<.23),"withdrawal flipped an elbow or wrist");
      previous=local;
      for(let j=0;j<sides.length;j++){
        const x=lateral(sides[j]);
        assert.ok(x>Math.min(rest[j],planted[j])-2.1&&x<Math.max(rest[j],planted[j])+2.1,
          `retreat swept wider than the resting lane: ${sides}/${across}/${x}`);
      }
    }
    m.dispose();
  }
});

test("surviving shoulder, elbow and wrist retain their local pose at sever and on lethal contact",()=>{
  for(const side of [0,1]){
    const {m,e,p,pose,front}=fixture(.4,[0,1],0);
    const arms=()=>[m.upperArms[1-side],m.forearms[1-side],m.fists[1-side]].map(o=>o.quaternion.clone());
    const same=(a,b)=>assert.ok(a.every((q,i)=>q.angleTo(b[i])<1e-6),"remaining arm snapped");
    pose("exposed",.2);const planted=arms();
    assert.ok(e.hitFist(side,999));m.update(0,p);same(planted,arms());
    pose("stagger",1.8);pose("pickup",1.2);p.copy(e.drop).setY(0);
    assert.ok(e.pickup(p,m.armPickupPoint(p)));p.addScaledVector(front,2);
    m.carryYaw=.4;m.update(0,p);e.health=1;
    assert.ok(e.swing());
    let contacted=false;
    for(let f=0;f<120;f++){
      e.tick(1/120,p,front,19.1);m.update(1/120,p);
      if(!m.stolenArmContact(e.striking&&!e.swingSpent))continue;
      const before=arms(),spine=m.spine.getWorldPosition(new T.Vector3());
      const bat=m.fistWorlds[side].clone(),time=e.swingTime;
      assert.ok(e.hitBody(true));assert.equal(e.phase,"defeat");
      m.update(0,p);same(before,arms());
      assert.ok(spine.distanceTo(m.spine.getWorldPosition(new T.Vector3()))<1e-6);
      assert.ok(bat.distanceTo(m.fistWorlds[side])<1e-6,"lethal hit reset the carried wrist");
      assert.equal(e.swingTime,time);assert.equal(e.striking,false);
      e.tick(1/120,p,front,19.1);assert.ok(e.swingTime>time);
      contacted=true;break;
    }
    assert.ok(contacted,"no physical lethal contact");
    m.dispose();
  }
});

test("attacks run at 2.5× while the between-attack gap stays fixed while retaining their relative windows",()=>{
  const e=new BossEncounter(),p=new T.Vector3(0,0,9),front=new T.Vector3(0,0,1);
  e.enter("rest");
  const join={};let before=e.phase;
  for(let f=1;f<=1800;f++){
    e.tick(1/120,p,front,19.1);
    if(e.phase!==before){
      join[before+"→"+e.phase]??=f/120;
      before=e.phase;
    }
    if(join["withdraw→rest"])break;
  }
  const span=(a,b)=>join[b]-join[a],tick=1/120+1e-7;
  assert.ok(Math.abs(join["rest→wind"]-1.50/5)<tick);
  assert.ok(Math.abs(span("rest→wind","wind→lock")-3.83/2.5)<tick);
  assert.ok(Math.abs(span("wind→lock","lock→slam")-(.375/2.5+1))<tick);
  assert.ok(Math.abs(span("lock→slam","slam→exposed")-7/30)<tick);
  assert.ok(Math.abs(span("slam→exposed","exposed→withdraw")-19/7.5)<tick);
  assert.ok(Math.abs(span("exposed→withdraw","withdraw→rest")-2.15/2.5)<tick);
});
