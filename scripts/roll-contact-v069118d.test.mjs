import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {gameModule,engineMethods} from './game-test-support.mjs';
const {buildRobot,KIND_STATS,makePalette,dressArmVerb}=gameModule('robot.ts');
const {MOVE}=gameModule('tuning.ts');
const {RollPresentation}=gameModule('rollPresentation.ts');
const {RollContact}=gameModule('rollContact.ts');
const {applyHangingPose}=gameModule('rig.ts');
const Baseline=engineMethods(['poseDodge'],{MOVE,KIND_STATS,applyHangingPose});
function fixture(kind,kit,dx,dz,scale=1){
 const rig=buildRobot(kind);rig.root.scale.multiplyScalar(scale);
 for(const [sign,fore]of[[-1,rig.leftFore],[1,rig.rightFore]])dressArmVerb(fore,makePalette(kind),sign,kit);
 const u={kind,rig,yaw:0,y:0,alive:true,dodgeT:0,rollDx:dx,rollDz:dz,limbs:Object.fromEntries(['head','torso','leftArm','rightArm','leftLeg','rightLeg'].map(id=>[id,{attached:true,arm:kit}])),slamT:0,downT:0,getupT:0,flipGetup:false,left:{kind:'idle'},right:{kind:'idle'},leftKick:{kind:'idle'},rightKick:{kind:'idle'}};
 return u;
}
function minima(rig){let body=Infinity,arms=Infinity;const p=new THREE.Vector3();rig.root.traverse(mesh=>{if(!mesh.isMesh)return;let arm=false;for(let n=mesh;n;n=n.parent){if(!n.visible)return;if(n===rig.leftArm||n===rig.rightArm)arm=true;}const a=mesh.geometry.attributes.position;for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld);if(arm)arms=Math.min(arms,p.y);else body=Math.min(body,p.y);}});return{body,arms};}
test('actual equipped rigs bear weight on body geometry, not sword/shield tips',()=>{
 const baseline=new Baseline();
 for(const kind of ['zeta','epsilon','delta','gamma','beta','alpha'])for(const kit of ['punch','hammer','shield','sword','laser'])for(const [dx,dz]of[[0,1],[0,-1],[1,0],[Math.SQRT1_2,Math.SQRT1_2]]){
  const u=fixture(kind,kit,dx,dz),r=u.rig,view=new RollPresentation();view.begin(u,dx,dz,.58);
  for(const phase of [.1,.15,.2,.25,.3,.35,.4,.45,.5,.55,.6,.65,.7,.75,.8,.85,.9,.95]){
   u.dodgeT=.58*(1-phase);baseline.poseDodge(u);r.root.position.y=.34+.28*Math.sin(phase*Math.PI);r.root.quaternion.setFromAxisAngle(new THREE.Vector3(dz,0,-dx),phase*2*Math.PI);r.pelvis.position.y=.68;
   view.observe(u);view.apply(u,1,KIND_STATS[kind].hunch);const m=minima(r);
   assert.ok(m.body>=.03699 && m.body<=.077,`${kind}/${kit}/${dx},${dz}/${phase}: body ${m.body}`);
   assert.ok(m.arms>=.0369,`${kind}/${kit}/${phase}: equipment penetrates ${m.arms}`);
   view.restore();
  }
 }
});
test('contact respects active-action arm ownership, hidden/detached meshes and scales',()=>{
 for(const scale of [.7,1,1.8]){
  const u=fixture('zeta','sword',0,1,scale),r=u.rig,contact=new RollContact(r);
  r.root.rotation.x=1.7;r.root.updateWorldMatrix(true,true);
  const a=r.leftArm.quaternion.clone(),b=r.rightArm.quaternion.clone();contact.solve({floorY:.217,allowArms:false});
  assert.ok(r.leftArm.quaternion.angleTo(a)<1e-7);assert.ok(r.rightArm.quaternion.angleTo(b)<1e-7);
  const m=minima(r);assert.ok(Math.min(m.body,m.arms)>=.21699);
  r.leftArm.removeFromParent();r.rightArm.visible=false;contact.solve({floorY:.037,allowArms:true});
  assert.ok(Math.abs(minima(r).body-.037)<1e-7);
 }
});

test('body-following carry has bounded speed and short-kit release remains smooth',()=>{
 const baseline=new Baseline();
 for(const kit of ['punch','shield','sword'])for(const [dx,dz]of[[0,1],[0,-1],[1,0],[Math.SQRT1_2,Math.SQRT1_2]]){
  const u=fixture('zeta',kit,dx,dz),r=u.rig,view=new RollPresentation();view.begin(u,dx,dz,.58);
  const bones=[r.leftArm,r.rightArm,r.leftFore,r.rightFore],entry=bones.map(b=>b.getWorldQuaternion(new THREE.Quaternion()));
  let previous=null,previousLocal=null;
  for(let ms=0;ms<580;ms++){
   const phase=ms/580;u.dodgeT=.58*(1-phase);baseline.poseDodge(u);r.root.position.y=.34+.28*Math.sin(phase*Math.PI);r.root.quaternion.setFromAxisAngle(new THREE.Vector3(dz,0,-dx),phase*2*Math.PI);r.pelvis.position.y=.68;
   view.observe(u);view.apply(u,1,KIND_STATS.zeta.hunch);
   const q=bones.map(b=>b.getWorldQuaternion(new THREE.Quaternion()));
   if(ms===0)q.forEach((v,i)=>assert.ok(v.angleTo(entry[i])<1e-7,'entry orientation must not snap'));
   if(previous)q.forEach((v,i)=>{const delta=v.angleTo(previous[i]);assert.ok(delta < (ms <= 90 ? .09 : kit === 'shield' ? .055 : .045),`${kit}/${dx},${dz} ${ms}ms bone${i}: ${delta}rad jump`);});
   if(previousLocal && ms>90)bones.forEach((b,i)=>assert.ok(b.quaternion.angleTo(previousLocal[i])<.04,'bounded local articulation speed'));
   previousLocal=bones.map(b=>b.quaternion.clone());previous=q;view.restore();
  }
 }
});

test('transitional detached flags do not change still-parented arm poses',()=>{
 const u=fixture('zeta','sword',0,1),r=u.rig,contact=new RollContact(r);
 const a=r.leftArm.quaternion.clone(),f=r.leftFore.quaternion.clone();
 contact.solve({floorY:.037,allowArms:true,leftAttached:false,phase:.4,rollAxis:{x:1,y:0,z:0}});
 assert.ok(r.leftArm.quaternion.angleTo(a)<1e-7);assert.ok(r.leftFore.quaternion.angleTo(f)<1e-7);
});

test('carry uses a bounded local elbow hinge and is continuous across roll directions',()=>{
 const q=new THREE.Quaternion(),axis=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),yawQ=new THREE.Quaternion();
 for(const kit of ['punch','shield','sword'])for(const yaw of [0,.7,Math.PI])for(const phase of [.15,.3,.4,.5,.65]){
  const u=fixture('zeta',kit,0,1),r=u.rig,c=new RollContact(r),bones=[r.leftArm,r.rightArm,r.leftFore,r.rightFore];
  const initial=bones.map(b=>b.quaternion.clone());let previous=null;
  for(let step=0;step<=360;step++){
   const heading=step*Math.PI/180,dx=Math.sin(heading),dz=Math.cos(heading);
   bones.forEach((b,i)=>b.quaternion.copy(initial[i]));
   r.torso.rotation.set(.7,.12,-.08);r.pelvis.rotation.set(.12,.1,0);
   axis.set(dz,0,-dx);yawQ.setFromAxisAngle(up,yaw);r.root.quaternion.setFromAxisAngle(axis,phase*2*Math.PI).multiply(yawQ);
   c.solve({floorY:.037,allowArms:true,phase,rollAxis:axis,facingYaw:yaw});
   const current=bones.map(b=>b.quaternion.clone());
   current.forEach(v=>assert.ok(Math.abs(v.lengthSq()-1)<1e-9,'orthonormal carry basis'));
   for(const fore of [r.leftFore,r.rightFore]){
    assert.ok(Math.abs(fore.quaternion.y)<1e-9 && Math.abs(fore.quaternion.z)<1e-9,'elbow must not corkscrew');
    assert.ok(Math.abs(fore.quaternion.angleTo(q.identity())-2.4)<1e-8,'fixed forward hinge');
    assert.ok(fore.quaternion.x<0,'forward flexion, not a reversed elbow');
   }
   if(previous)current.forEach((v,i)=>assert.ok(v.angleTo(previous[i])<.18,`${kit}/${yaw}/${phase}/${step}: direction discontinuity`));
   previous=current;
  }
 }
});

test('same-bone equipment changes invalidate cached geometry, transforms do not',()=>{
 const u=fixture('zeta','punch',0,1),r=u.rig,c=new RollContact(r);
 assert.equal(c.geometryMatches(),true);r.leftArm.rotation.x=.4;r.root.position.y=.5;assert.equal(c.geometryMatches(),true);
 dressArmVerb(r.leftFore,makePalette('zeta'),-1,'shield');assert.equal(c.geometryMatches(),false);
 const refreshed=new RollContact(r);assert.equal(refreshed.presentationNodes.filter(n=>n.userData.role==='shield').length,1);assert.equal(refreshed.geometryMatches(),true);
 refreshed.presentationNodes.find(n=>n.userData.role==='shield').removeFromParent();assert.equal(refreshed.geometryMatches(),false);
});

test('degenerate custom mount/axis references never produce a non-unit carry basis',()=>{
 const u=fixture('zeta','sword',0,1),r=u.rig,c=new RollContact(r);
 r.leftArm.parent.position.set(1,-.12,0);
 for(const axis of [{x:0,y:0,z:0},{x:1,y:0,z:0}]){
  c.solve({floorY:.037,allowArms:true,phase:.4,rollAxis:axis});
  for(const b of [r.leftArm,r.rightArm,r.leftFore,r.rightFore])assert.ok(Math.abs(b.quaternion.lengthSq()-1)<1e-9);
 }
});

// The old world-frozen solver was slow in world space because it counterrotated
// joints through the tumble. Keep its entry/non-shield ceilings, explicitly
// bound the new shield peak, and additionally prove anatomy and dt refinement.
test('shield peak motion converges under timestep refinement instead of hiding a branch flip',()=>{
 const baseline=new Baseline();
 function maxima(step){
  let entry=0,world=0,local=0;
  for(const [dx,dz]of[[0,1],[0,-1],[1,0],[Math.SQRT1_2,Math.SQRT1_2]]){
   const u=fixture('zeta','shield',dx,dz),r=u.rig,view=new RollPresentation();view.begin(u,dx,dz,.58);
   const bones=[r.leftArm,r.rightArm,r.leftFore,r.rightFore];let prev=null,prevLocal=null;
   for(let ms=0;ms<580;ms+=step){
    const phase=ms/580;u.dodgeT=.58*(1-phase);baseline.poseDodge(u);r.root.position.y=.34+.28*Math.sin(phase*Math.PI);r.root.quaternion.setFromAxisAngle(new THREE.Vector3(dz,0,-dx),phase*2*Math.PI);r.pelvis.position.y=.68;
    view.observe(u);view.apply(u,1,KIND_STATS.zeta.hunch);
    const q=bones.map(b=>b.getWorldQuaternion(new THREE.Quaternion()));
    if(prev)q.forEach((v,i)=>{const d=v.angleTo(prev[i]);if(ms<=90)entry=Math.max(entry,d);else world=Math.max(world,d);});
    if(prevLocal&&ms>90)bones.forEach((b,i)=>{local=Math.max(local,b.quaternion.angleTo(prevLocal[i]));});
    prev=q;prevLocal=bones.map(b=>b.quaternion.clone());view.restore();
   }
  }
  return{entry,world,local};
 }
 const coarse=maxima(1),half=maxima(.5),quarter=maxima(.25);
 for(const key of ['entry','world','local']){
  assert.ok(half[key]/coarse[key]>.49&&half[key]/coarse[key]<.51,`${key}: half-step does not halve rotation`);
  assert.ok(quarter[key]/half[key]>.49&&quarter[key]/half[key]<.51,`${key}: quarter-step does not halve rotation`);
 }
 assert.ok(coarse.entry<.09 && coarse.world<.055 && coarse.local<.04);
});

test('tiny direction changes across the former .1 threshold do not reverse an arm',()=>{
 const u=fixture('zeta','sword',0,1),r=u.rig,c=new RollContact(r),bones=[r.leftArm,r.rightArm,r.leftFore,r.rightFore];
 let prev=null;
 for(const x of [.0999,.1001]){
  bones.forEach(b=>b.quaternion.identity());r.root.rotation.set(2.8,0,0);
  c.solve({floorY:.037,allowArms:true,phase:.4,rollAxis:{x,y:0,z:Math.sqrt(1-x*x)}});
  const q=bones.map(b=>b.quaternion.clone());
  if(prev)q.forEach((v,i)=>assert.ok(v.angleTo(prev[i])<.002,'no discontinuous heading-sign selection'));
  prev=q;
 }
});

test('actual idle and released shield-guard entries keep mount/world continuity without a hemisphere flip',()=>{
 const {SHIELD_REST,SHIELD_BRACE,SHOULDER_L_BRACE,standShieldTower}=gameModule('robot.ts');
 const {DEFAULT_HOLD,applyLookbookHold}=gameModule('lookbook.ts');const {isHero}=gameModule('kinds.ts');
 // Execute the real engine entry poses, with the documented default lookbook
 // (not a claim about the owner's browser-local lookbook overrides).
 const Entry=engineMethods(['poseArm','applyShieldPlant','applyShieldDoor','standUnitShields'],{applyHangingPose,DEFAULT_HOLD,applyLookbookHold,isHero,SHIELD_REST,SHIELD_BRACE,SHOULDER_L_BRACE,standShieldTower,loadLocalCached:()=>null});
 Entry.prototype.form=()=> 'body';Entry.prototype.limbVerb=(u,id)=>u.limbs[id].arm;Entry.prototype.shieldPlanted=u=>u.left.planted||u.right.planted;Entry.prototype.shieldUp=(u,id)=>u[id==='leftArm'?'left':'right'].planted;
 const engine=new Entry(),baseline=new Baseline();
 for(const kit of ['punch','shield','sword'])for(const [guard,release]of [[false,false],[true,false],[true,true]])for(const [dx,dz]of[[0,1],[0,-1],[1,0],[Math.SQRT1_2,Math.SQRT1_2]]){
  const u=fixture('zeta',kit,dx,dz),r=u.rig,view=new RollPresentation();u.skate=0;u.left.planted=u.right.planted=guard;
  engine.poseArm(u,'left',u.left,0,true,0);engine.poseArm(u,'right',u.right,0,true,0);engine.standUnitShields(u);
  const bones=[r.leftArm,r.rightArm,r.leftFore,r.rightFore],entry=bones.map(b=>b.getWorldQuaternion(new THREE.Quaternion()));
  view.begin(u,dx,dz,.58);if(release){u.left.planted=u.right.planted=false;engine.applyShieldDoor(u,false);}
  const releasedMount=[r.leftArm.parent.quaternion.clone(),r.rightArm.parent.quaternion.clone()];let previous=null;
  for(let ms=0;ms<580;ms+=.5){
   const phase=ms/580;u.dodgeT=.58*(1-phase);baseline.poseDodge(u);r.root.quaternion.setFromAxisAngle(new THREE.Vector3(dz,0,-dx),phase*2*Math.PI);r.pelvis.position.y=.68;
   view.observe(u);view.apply(u,1,KIND_STATS.zeta.hunch);const q=bones.map(b=>b.getWorldQuaternion(new THREE.Quaternion()));
   if(ms===0)q.forEach((v,i)=>assert.ok(v.angleTo(entry[i])<1e-7,'released brace mount must preserve actual entry orientation'));
   if(previous)q.forEach((v,i)=>assert.ok(v.angleTo(previous[i])<(ms<=90?.045:kit==='shield'?.0275:.0225),`${kit}/${guard}/${release}/${dx},${dz}/${ms}: guard/carry/plant hemisphere flip`));
   previous=q;view.restore();
   assert.ok(r.leftArm.parent.quaternion.angleTo(releasedMount[0])<1e-7);
   assert.ok(r.rightArm.parent.quaternion.angleTo(releasedMount[1])<1e-7);
  }
 }
});
