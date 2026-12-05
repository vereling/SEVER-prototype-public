import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {engineMethods,gameModule} from './game-test-support.mjs';
const {buildRobot,KIND_STATS,limbWorldPos,makePalette,dressArmVerb}=gameModule('robot.ts');
const {applyHangingPose}=gameModule('rig.ts');
const {GetupPresentation}=gameModule('getupPresentation.ts');
const {MOVE}=gameModule('tuning.ts');
const Knock=engineMethods(['poseKnock','tickKnockdown','syncRoot'],{THREE,KIND_STATS,MOVE,applyHangingPose,_aimAt:new THREE.Vector3(),_rollQ:new THREE.Quaternion(),isHero:k=>k==='zeta',clearDumpPose:u=>{u.cleared=true;u.flipGetup=false;u.flipDur=0;u.flipAng=0;u.flopX=0;u.flopZ=0;}});
function unit(kind='zeta') { return {kind,rig:buildRobot(kind),alive:true,x:0,z:0,yaw:0,flopX:0,flopZ:0,flipRx:1,flipRz:0,getupT:.9,getupMax:.9,downT:0,y:0,flatKnock:true,flipGetup:false,flipDur:0,dodgeT:0,slamT:0,ringer:0,limbs:Object.fromEntries(['head','torso','leftArm','rightArm','leftLeg','rightLeg'].map(n=>[n,{attached:true}]))}; }
function low(root,ignore=[]) {let result=Infinity;const p=new THREE.Vector3();root.updateWorldMatrix(true,true);root.traverse(m=>{if(!m.isMesh)return;for(let a=m;a;a=a.parent)if(ignore.includes(a))return;let n=m;while(n&&n.visible)n=n.parent;if(n)return;const a=m.geometry.attributes.position;for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);result=Math.min(result,p.y);}});return result;}
test('player and enemies share fixed-step get-up timing across ordinary, flat and flip recoveries',()=>{
 const sim=new Knock();sim.legs=u=>Object.values(u.limbs).filter(x=>x.attached).length?2:0;
 for(const [flat,flip,duration] of [[false,false,.46],[true,false,.9],[false,true,.92]]) {
  const p=unit(),e=unit('epsilon');sim.player=p;
  for(const u of [p,e])Object.assign(u,{downT:.3,getupT:0,getupMax:.55,flatKnock:flat,flipGetup:flip});
  let frames=0,recovery=0;
  while(p.downT>0||p.getupT>0){
   if(p.getupT>0)recovery++;
   for(const u of [p,e])sim.tickKnockdown(u,1/60);
   assert.equal(p.downT,e.downT);
   assert.equal(p.getupT,e.getupT);
   assert.equal(p.getupMax,e.getupMax);
   if(p.getupT>0&&recovery===0)assert.equal(p.getupT,duration);
   assert.ok(++frames<70);
  }
  assert.equal(recovery,Math.ceil(duration/(4/60)));
  for(const u of [p,e]){assert.equal(u.cleared,true);assert.equal(u.flatKnock,false);}
 }
});
test('real down-to-getup curves stay aligned at entry across headings, equipment and retained flip duration',()=>{
 const sim=new Knock();sim.legs=u=>['leftLeg','rightLeg'].filter(x=>u.limbs[x].attached).length;sim.form=()=>"stand";sim.uppercutYaw=()=>0;
 for(const mode of ['flat','flip','normal'])for(const yaw of [0,Math.PI/2,Math.PI,2.6])for(const kit of ['punch','shield','sword']) {
  const u=unit();u.yaw=yaw;u.flatKnock=mode==='flat';u.flipGetup=mode==='flip';u.flipDur=mode==='flip'?.62:0;u.flipRx=Math.cos(yaw);u.flipRz=-Math.sin(yaw);
  for(const side of ['left','right'])dressArmVerb(u.rig[side+'Fore'],makePalette('zeta'),side==='left'?-1:1,kit);
  const view=new GetupPresentation();u.getupT=0;u.downT=.1;sim.poseKnock(u);u.rig.root.position.y=.34;sim.syncRoot(u);u.rig.root.updateWorldMatrix(true,true);view.observe(u);
  const entry=Object.keys(u.limbs).map(id=>limbWorldPos(u.rig,id,new THREE.Vector3()).toArray());
  u.downT=0;u.getupT=.9;sim.poseKnock(u);sim.syncRoot(u);view.observe(u);
  const before=Object.keys(u.limbs).map(id=>limbWorldPos(u.rig,id,new THREE.Vector3()).toArray());
  try{view.apply(u,1,KIND_STATS.zeta.hunch);const rendered=Object.keys(u.limbs).map(id=>limbWorldPos(u.rig,id,new THREE.Vector3()).toArray());
   rendered.forEach((p,i)=>p.forEach((v,j)=>assert.ok(Math.abs(v-entry[i][j])<1e-7,`${mode} ${yaw} ${kit} entry ${i}/${j}`)));
  }finally{view.restore();}
  assert.deepEqual(Object.keys(u.limbs).map(id=>limbWorldPos(u.rig,id,new THREE.Vector3()).toArray()),before);
  for(const phase of [.18,.3,.43,.57,.72,.82,.99]) {
   u.getupT=.9*(1-phase);sim.poseKnock(u);u.rig.root.position.y=.34;sim.syncRoot(u);u.rig.root.updateWorldMatrix(true,true);
   const baseline=Object.keys(u.limbs).map(id=>limbWorldPos(u.rig,id,new THREE.Vector3()).toArray());
   view.observe(u);view.observe(u);try{
    view.apply(u,1,KIND_STATS.zeta.hunch);const minimum=low(u.rig.root);const bodyMinimum=low(u.rig.root,[u.rig.leftArm,u.rig.rightArm]);assert.ok(Math.abs(bodyMinimum-minimum)<1e-7,`${mode} ${kit} ${phase}: equipment must not prop up body ${bodyMinimum-minimum}`);assert.ok(minimum>=.024999,`${mode} ${kit} ${phase}: penetrates ${minimum}`);assert.ok(minimum<=.111,`${mode} ${kit} ${phase}: unsupported hover ${minimum}`);
    if(mode==='flat'&&phase===.43)assert.ok(u.rig.pelvis.rotation.x> -1.05,'flat recovery must not double the crouch angle to -1.84');
    assert.equal(u.flipDur,mode==='flip'?.62:0,'presentation does not change retained flip state');
   }finally{view.restore();}
   assert.deepEqual(Object.keys(u.limbs).map(id=>limbWorldPos(u.rig,id,new THREE.Vector3()).toArray()),baseline);
  }
  // The real timer completion clears flip/down state before the next render.
  // Preserve the last rendered recovery root and pose across that handoff.
  view.apply(u,1,KIND_STATS.zeta.hunch);const endY=u.rig.root.position.y;const endPelvis=u.rig.pelvis.quaternion.clone();view.restore();
  sim.player=u;sim.tickKnockdown(u,.01);u.rig.root.position.y=.18;u.rig.pelvis.rotation.x=.04;sim.syncRoot(u);view.observe(u,.01);
  view.apply(u,1,KIND_STATS.zeta.hunch);assert.ok(Math.abs(u.rig.root.position.y-endY)<1e-8,`${mode} ${kit}: cleared timer root jump`);assert.ok(u.rig.pelvis.quaternion.angleTo(endPelvis)<1e-7);view.restore();
 }
});
test('real missing-arm and one-leg getups keep contact without touching detached branches',()=>{
 const sim=new Knock();sim.legs=u=>['leftLeg','rightLeg'].filter(x=>u.limbs[x].attached).length;sim.form=()=>"stand";sim.uppercutYaw=()=>0;
 for(const missing of [['leftArm'],['leftArm','rightArm'],['rightLeg'],['leftArm','rightLeg']]){
  const u=unit();for(const id of missing){u.limbs[id].attached=false;u.rig[id].removeFromParent();}
  const view=new GetupPresentation();view.observe(u);
  for(const phase of [.2,.5,.8]){u.getupT=.9*(1-phase);sim.poseKnock(u);sim.syncRoot(u);view.observe(u);view.observe(u);const baseline=Object.keys(u.limbs).filter(id=>u.limbs[id].attached).map(id=>limbWorldPos(u.rig,id,new THREE.Vector3()).toArray());
   const before=missing.map(id=>u.rig[id].quaternion.clone());view.apply(u,1,KIND_STATS.zeta.hunch);assert.ok(low(u.rig.root)>=.024999);missing.forEach((id,i)=>assert.ok(u.rig[id].quaternion.angleTo(before[i])<1e-7));view.restore();assert.deepEqual(Object.keys(u.limbs).filter(id=>u.limbs[id].attached).map(id=>limbWorldPos(u.rig,id,new THREE.Vector3()).toArray()),baseline);
  }
 }
});
test('equipment grafts on unchanged bones rebuild the getup contact cache and restore new plates',()=>{
 const sim=new Knock();sim.legs=()=>2;sim.form=()=>"stand";sim.uppercutYaw=()=>0;
 const u=unit(),view=new GetupPresentation();view.observe(u);u.getupT=.5;sim.poseKnock(u);sim.syncRoot(u);view.observe(u);view.apply(u,1);view.restore();
 dressArmVerb(u.rig.leftFore,makePalette('zeta'),-1,'shield');dressArmVerb(u.rig.rightFore,makePalette('zeta'),1,'sword');
 u.getupT=.3;sim.poseKnock(u);sim.syncRoot(u);view.observe(u);view.observe(u);const before=[];u.rig.root.traverse(n=>before.push([n,n.position.clone(),n.quaternion.clone()]));const clock=u.getupT;
 view.apply(u,1,KIND_STATS.zeta.hunch);assert.ok(low(u.rig.root)>=.024999);assert.ok(Math.abs(low(u.rig.root,[u.rig.leftArm,u.rig.rightArm])-low(u.rig.root))<1e-7);view.restore();
 for(const [n,p,q] of before){assert.ok(n.position.distanceTo(p)<1e-12);assert.ok(n.quaternion.angleTo(q)<1e-7);}assert.equal(u.getupT,clock);
});
test('every body caste carries mixed shield and sword clear during flat and flip recovery',()=>{
 const sim=new Knock();sim.legs=()=>2;sim.form=()=>"stand";sim.uppercutYaw=()=>0;
 for(const kind of Object.keys(KIND_STATS))for(const mode of ['flat','flip']){
  const u=unit(kind);u.yaw=1.1;u.flatKnock=mode==='flat';u.flipGetup=mode==='flip';u.flipDur=mode==='flip'?.62:0;u.flipRx=Math.cos(u.yaw);u.flipRz=-Math.sin(u.yaw);
  dressArmVerb(u.rig.leftFore,makePalette(kind),-1,'shield');dressArmVerb(u.rig.rightFore,makePalette(kind),1,'sword');
  const view=new GetupPresentation();view.observe(u);
  for(const phase of [.2,.45,.8,.99]){u.getupT=.9*(1-phase);sim.poseKnock(u);sim.syncRoot(u);view.observe(u);view.observe(u);const before=[];u.rig.root.traverse(n=>before.push([n,n.position.clone(),n.quaternion.clone()]));
   view.apply(u,1,KIND_STATS[kind].hunch);const min=low(u.rig.root),body=low(u.rig.root,[u.rig.leftArm,u.rig.rightArm]);assert.ok(min>=.024999,`${kind} ${mode} ${phase} floor ${min}`);assert.ok(Math.abs(body-min)<1e-7,`${kind} ${mode} ${phase} gear props body ${body-min}`);view.restore();
   for(const [n,p,q] of before){assert.ok(n.position.distanceTo(p)<1e-12);assert.ok(n.quaternion.angleTo(q)<1e-7);}
  }
 }
});

test('turning recovery has identical poses whether an intermediate render is skipped',()=>{
 const sim=new Knock();sim.legs=()=>2;sim.form=()=> 'stand';sim.uppercutYaw=()=>0;
 const pose=(u,phase,yaw)=>{u.getupT=.9*(1-phase);u.yaw=yaw;sim.poseKnock(u);u.rig.root.position.y=.34;sim.syncRoot(u);u.rig.root.updateWorldMatrix(true,true);};
 const capture=r=>{const rows=[];r.root.traverse(n=>rows.push([...n.position.toArray(),...n.quaternion.toArray(),...n.matrixWorld.elements]));return rows;};
 for(const kit of ['punch','shield','sword'])for(const yaw of [0,1,Math.PI/2,Math.PI])for(const phase of [.05,.08,.15,.3]){
  const pair=[unit(),unit()],views=[new GetupPresentation(),new GetupPresentation()];
  pair.forEach((u,i)=>{
   for(const side of ['left','right'])dressArmVerb(u.rig[side+'Fore'],makePalette('zeta'),side==='left'?-1:1,kit);
   u.getupT=0;u.downT=.1;sim.poseKnock(u);u.rig.root.position.y=.34;sim.syncRoot(u);views[i].observe(u);
   u.downT=0;pose(u,0,0);views[i].observe(u);pose(u,.02,0);views[i].observe(u);views[i].observe(u);
  });
  views[0].apply(pair[0],1,KIND_STATS.zeta.hunch);views[0].restore();
  const shown=pair.map((u,i)=>{pose(u,phase,yaw);views[i].observe(u);views[i].observe(u);const before=capture(u.rig);views[i].apply(u,1,KIND_STATS.zeta.hunch);const rendered=capture(u.rig);views[i].restore();assert.deepEqual(capture(u.rig),before);return rendered;});
  assert.equal(shown[0].length,shown[1].length);
  shown[0].forEach((row,i)=>row.forEach((v,j)=>assert.ok(Math.abs(v-shown[1][i][j])<1e-8,`${kit}/${yaw}/${phase} node${i}/${j}: first-render-dependent pose`)));
 }
});

test('live pose stashing records get-up transitions for every unit, respecting hitstop',()=>{
 const poseBlend=gameModule('poseBlend.ts');
 const Stash=engineMethods(['stashPose'],poseBlend),sim=new Stash();
 const p=unit(),e=unit('epsilon');p.poseBones=[];e.poseBones=[];
 sim.player=p;sim.syncRoot=()=>{};sim.froze=u=>u===e;
 sim.rollPresentation={observe(){}};
 const observed=[];
 sim.getupPresentation={observe(u,dt){observed.push([u.kind,dt]);}};
 sim.stashPose(p,1/60);sim.stashPose(e,1/60);
 assert.deepEqual(observed,[['zeta',1/60],['epsilon',0]]);
 assert.equal(e.poseReady,true);
});
