import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gameModule} from './game-test-support.mjs';
const {Mastermind}=gameModule('mastermind.ts');
const {BossEncounter,BOSS_FIGHT}=gameModule('bossEncounter.ts');
const {bossArmReaction}=gameModule('bossReaction.ts');
const {giantBatEnvelope,frameGiantBat}=gameModule('bossBat.ts');

function setup(side=0){
 const b=new Mastermind(new T.Scene());b.start(.4,19.1);b.elapsed=19;
 const e=new BossEncounter(),p=new T.Vector3(3,0,10);b.encounter=e;e.sides=[side];
 e.enter('wind');e.tick(.01,p,new T.Vector3(Math.sin(.4),0,Math.cos(.4)),19.1);
 const pose=(phase,u=0)=>{e.enter(phase);e.time=u*e.duration;b.update(0,p);};
 return {b,e,p,pose};
}
function snapshot(b){return [b.spine,b.head,...b.upperArms,...b.forearms,...b.fists].map(o=>({p:o.getWorldPosition(new T.Vector3()),q:o.getWorldQuaternion(new T.Quaternion())}));}
function near(a,b,label,tolerance=.01){
 for(let i=0;i<a.length;i++){
  assert.ok(a[i].p.distanceTo(b[i].p)<tolerance,label+' position '+i+': '+a[i].p.distanceTo(b[i].p));
  assert.ok(a[i].q.angleTo(b[i].q)<tolerance,label+' rotation '+i+': '+a[i].q.angleTo(b[i].q));
 }
}
test('consume joins keep the head, eyes and body continuous, including the first and last frame',()=>{
 const {b,e,pose}=setup();e.attack=4; // this rest actually precedes the scheduled consume
 for(const [a,z] of [['rest','consumeOpen'],['consumeOpen','consume'],['consume','consumeClose'],['consumeClose','rest']]){
  pose(a,1);const before=snapshot(b),eye=b.eyeTarget.position.clone();pose(z);
  near(before,snapshot(b),a+'/'+z);assert.ok(eye.distanceTo(b.eyeTarget.position)<1e-6);
 }
 b.dispose();
});
test('the last reveal frame settles continuously into the fight stance',()=>{
 const {b,e,p}=setup();e.enter('reveal');b.elapsed=19-1e-4;b.update(0,p);const before=snapshot(b);
 b.elapsed=19;b.update(0,p);near(before,snapshot(b),'reveal');
 b.dispose();
});
test('arm reclaim retains wrist roll at lift-off and returns both arms without a last-frame snap',()=>{
 for(const side of [0,1]){
  const {b,e,p,pose}=setup(side);pose('exposed');e.hitFist(side,999);b.update(0,p);pose('stagger',1);pose('pickup');
  e.pickup(p,e.drop.clone().copy(p));b.update(0,p);pose('reclaim',0);
  for(const join of [.42,.70]){pose('reclaim',join);const a=snapshot(b);pose('reclaim',join+1e-6);near(a,snapshot(b),'reclaim '+join);}
  pose('reclaim',1);const end=snapshot(b);e.tick(.01,p,p.clone().normalize(),19.1);b.update(0,p);near(end,snapshot(b),'reattach');
  b.dispose();
 }
});
test('breaking either arm preserves the loose segment while the body retracts on the first frame',()=>{
 for(const side of [0,1])for(const sides of [[side],[0,1]]){
  const {b,e,p,pose}=setup(side);e.sides=sides;pose('exposed',.3);const before=snapshot(b);
  e.hitFist(side,999);b.update(0,p);
  const after=snapshot(b),loose=[2+side,4+side,6+side];
  near(loose.map(i=>before[i]),loose.map(i=>after[i]),'severed arm');
  assert.ok(after[0].p.distanceTo(before[0].p)>3,'attached body did not pull off the deck');
  let last=snapshot(b);
  for(let f=1;f<=216;f++){
   e.time=f/120;b.update(0,p);const next=snapshot(b);
   for(const i of [0,1,3-side,5-side,7-side])assert.ok(next[i].q.angleTo(last[i].q)<.30,'surviving joint flipped during stagger '+i+'/'+f);
   last=next;
  }
  b.dispose();
 }
});
test('stolen-arm recoil requires real damage, overlaps body and head, and freezes with simulation',()=>{
 for(const side of [-1,1]){
  const {b,e,p,pose}=setup();e.detached=0;e.carried=true;pose('armed');e.swingTime=BOSS_FIGHT.swingContact;
  assert.equal(e.hitBody(false),false);assert.equal(e.impactTime,-1);e.swingSpent=false;
  assert.ok(e.hitBody(true,side));assert.equal(e.impactTime,0);const hp=e.health;
  assert.equal(e.hitBody(true,side),false);assert.equal(e.health,hp);
  b.update(0,p);const home=snapshot(b);e.tick(0,p,p,19.1);assert.equal(e.impactTime,0);
  e.impactTime=.13;b.update(0,p);const hit=snapshot(b);
  assert.ok(hit[0].q.angleTo(home[0].q)>.30,'no chest recoil');
  e.impactTime=.21;b.update(0,p);assert.ok(b.head.getWorldQuaternion(new T.Quaternion()).angleTo(home[1].q)>.35,'no neck follow-through');
  assert.ok(bossArmReaction(.13).chest>bossArmReaction(.13).head);
  assert.ok(bossArmReaction(.27).arm>bossArmReaction(.13).arm);
  for(let t=0;t<=1.45;t+=1/60){
   e.impactTime=t;b.update(0,p);
   b.body.traverse(o=>{
    if(!o.isMesh)return;
    for(let parent=o;parent;parent=parent.parent)if(b.upperArms.includes(parent))return;
    const vertices=o.geometry.attributes.position,v=new T.Vector3();
    for(let i=0;i<vertices.count;i++){
     v.fromBufferAttribute(vertices,i).applyMatrix4(o.matrixWorld);
     if(v.y<=.55)assert.ok(Math.hypot(v.x,v.z)>=13.1,'hit recoil pushed the torso into the platform');
    }
   });
  }
  e.impactTime=1.45;b.update(0,p);near(home,snapshot(b),'recoil settled');
  b.dispose();
 }
});
test('closer bat framing holds the whole weapon without the old extreme crane',()=>{
 const camera=new T.PerspectiveCamera(55,16/9,.1,250),p=new T.Vector3();camera.position.set(0,2.5,-4);camera.lookAt(0,1.5,0);
 const frame=frameGiantBat(camera,giantBatEnvelope(p,0),p,55,v=>{const d=Math.hypot(v.x,v.z);if(d>18.65){v.x*=18.65/d;v.z*=18.65/d;}});
 assert.ok(frame.eye.y<35,'excessive crane '+frame.eye.y);
});

test("picking up, dropping and regripping the arm keep the retreat continuous despite a moving Roger",()=>{
 for(const side of [0,1]) {
  const {b,e,p,pose}=setup(side);
  const wholeBoss=()=>snapshot(b).filter((_,i)=>![2+side,4+side,6+side].includes(i));
  const direction=()=>b.head.getWorldDirection(new T.Vector3());
  pose("exposed",.2);assert.ok(e.hitFist(side,999));b.update(0,p);
  pose("stagger",1);pose("pickup",.32);
  p.copy(e.drop).setY(0);b.update(0,p);
  const pickup=wholeBoss(),light=b.eyeTarget.position.clone();
  p.x+=.6;p.z-=.3;
  assert.ok(e.pickup(p,b.armPickupPoint(p)));b.update(0,p);
  near(pickup,wholeBoss(),"pickup/armed",1e-6);
  assert.ok(light.distanceTo(b.eyeTarget.position)<1e-8&&direction().y>0);
  e.tick(.1,p,new T.Vector3(0,0,1),19.1);b.update(.1,p);
  const held=wholeBoss(),lighting=b.eyeTarget.position.clone(),remaining=e.carryLeft;
  p.x-=.2;p.z+=.4;e.dropArm(p);b.update(0,p);
  near(held,wholeBoss(),"armed/drop",1e-6);
  assert.ok(lighting.distanceTo(b.eyeTarget.position)<1e-8);
  assert.ok(e.pickup(p,b.armPickupPoint(p)));b.update(0,p);
  near(held,wholeBoss(),"armed/regrip",1e-6);
  assert.equal(e.carryLeft,remaining);
  e.enter("reclaim");b.update(0,p);
  near(held,wholeBoss(),"armed/reclaim",1e-6);
  b.dispose();
 }
});

test("Mastermind's surviving arm eases down and stays beside the body throughout the reward",()=>{
 for(const side of [0,1]){
  const {b,e,p,pose}=setup(side),good=1-side;
  e.sides=[0,1];pose("exposed",.2);
  const arm=b.upperArms[good],fore=b.forearms[good],hand=b.fists[good];
  const before=[arm,fore,hand].map(o=>o.quaternion.clone());
  assert.ok(e.hitFist(side,999));b.update(0,p);
  assert.ok([arm,fore,hand].every((o,i)=>o.quaternion.angleTo(before[i])<1e-6));
  const assertSide=()=>{
   const s=b.spine.worldToLocal(arm.getWorldPosition(new T.Vector3()));
   const w=b.spine.worldToLocal(hand.getWorldPosition(new T.Vector3()));
   assert.ok(s.y-w.y>5.6,"surviving wrist didn't drop below its shoulder");
   assert.ok(Math.abs(w.x-s.x)<2.4&&Math.abs(w.z-s.z)<1.35,"surviving arm left his side");
  };
  for(const u of [.34,.6,1]){pose("stagger",u);assertSide();}
  for(const u of [0,.4,.94]){pose("pickup",u);assertSide();}
  p.copy(e.drop).setY(0);assert.ok(e.pickup(p,b.armPickupPoint(p)));b.update(0,p);assertSide();
  e.tick(.08,p,new T.Vector3(0,0,1),19.1);b.update(.08,p);assertSide();
  e.dropArm(p);b.update(0,p);assertSide();
  b.dispose();
 }
});
