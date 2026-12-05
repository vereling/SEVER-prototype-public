import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as THREE from "three";
import { GetupPresentation, sampleGetup } from "./getupPresentation.ts";
import type { GetupVisualUnit } from "./getupPresentation.ts";
import type { RobotRig } from "./robot.ts";
const near = (a: number, b: number, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);

/** Real hierarchy and scaled parent matrices, without DOM/renderer dependencies. */
function fixture(yaw = 0, scale = 1) {
  const root = new THREE.Group(), pelvis = new THREE.Group(), hips = new THREE.Group();
  const torso = new THREE.Group(), head = new THREE.Group();
  root.position.set(3, 0.04, -2); root.rotation.y = yaw; root.scale.setScalar(scale);
  root.add(pelvis); pelvis.position.y = 0.9; pelvis.add(hips, torso);
  torso.position.y = 0.3; torso.add(head); head.position.y = 0.5;
  const limb = (parent: THREE.Object3D, x: number, y: number) => {
    const upper = new THREE.Group(), lower = new THREE.Group();
    upper.position.set(x, y, 0); parent.add(upper); upper.add(lower); lower.position.y = -0.45;
    upper.rotation.set(0.11, -0.06, 0.13, "ZYX"); lower.rotation.x = 0.2;
    return [upper, lower];
  };
  const [leftArm, leftFore] = limb(torso, -0.34, 0.2);
  const [rightArm, rightFore] = limb(torso, 0.34, 0.2);
  const [leftLeg, leftShin] = limb(hips, -0.19, 0);
  const [rightLeg, rightShin] = limb(hips, 0.19, 0);
  const rig = { root, pelvis, hips, torso, head, leftArm, leftFore, rightArm, rightFore,
    leftLeg, leftShin, rightLeg, rightShin } as RobotRig;
  const u = {
    rig, yaw, flipDur: 0, getupMax: .9, dodgeT: 0, rollDx: 0, rollDz: 1, alive: true,
    limbs: { head: { attached: true }, torso: { attached: true }, leftArm: { attached: true },
      rightArm: { attached: true }, leftLeg: { attached: true }, rightLeg: { attached: true } },
    slamT: 0, downT: 0, getupT: 0, flipGetup: false,
    left: { kind: "idle" }, right: { kind: "idle" }, leftKick: { kind: "idle" }, rightKick: { kind: "idle" },
  };
  root.updateWorldMatrix(true, true);
  return u as GetupVisualUnit;
}
function snapshots(u: GetupVisualUnit) {
  u.rig.root.updateWorldMatrix(true, true);
  const result: { node: THREE.Object3D; values: number[]; order: THREE.EulerOrder }[] = [];
  u.rig.root.traverse(node => result.push({ node, order: node.rotation.order,
    values: [...node.position.toArray(), ...node.quaternion.toArray(), ...node.scale.toArray(),
      ...node.matrix.elements, ...node.matrixWorld.elements] }));
  return result;
}
function unchanged(before: ReturnType<typeof snapshots>, u: GetupVisualUnit) {
  const after = snapshots(u);
  assert.equal(after.length, before.length);
  for (let i = 0; i < before.length; i++) {
    assert.equal(after[i].node, before[i].node);
    assert.equal(after[i].order, before[i].order);
    after[i].values.forEach((v, j) => near(v, before[i].values[j], 1e-12));
  }
}

function at(p:GetupPresentation,u:GetupVisualUnit,t:number) { u.getupT=.9*(1-t);p.observe(u);p.observe(u); }
describe('player get-up presentation',()=>{
 it('gathers, kicks, briefly hops and lands with zero endpoint accents',()=>{
  assert.deepEqual(sampleGetup(0),{gather:0,kick:0,hop:0,land:0});
  assert.deepEqual(sampleGetup(1),{gather:0,kick:0,hop:0,land:0});
  assert.ok(sampleGetup(.2).gather>.9);assert.ok(sampleGetup(.43).kick>.9);
  near(sampleGetup(.57).hop,.085);assert.ok(sampleGetup(.82).land>.9);
  for(let i=1;i<1000;i++){const a=sampleGetup((i-1)/1000),b=sampleGetup(i/1000);for(const key of Object.keys(a) as (keyof typeof a)[])assert.ok(Math.abs(a[key]-b[key])<.025);}
 });
 it('restores every local/world transform and never changes gameplay timers',()=>{
  const u=fixture(),p=new GetupPresentation();u.getupT=.9;p.observe(u);at(p,u,.5);
  const before=snapshots(u),clock=u.getupT;try{p.apply(u,1);assert.notEqual(u.rig.root.position.y,before[0].values[1]);}finally{p.restore();}
  unchanged(before,u);assert.equal(u.getupT,clock);assert.equal(u.downT,0);
 });
 it('is deterministic across repeated frames and frozen fixed samples',()=>{
  const u=fixture(),p=new GetupPresentation();u.getupT=.9;p.observe(u);at(p,u,.43);
  p.apply(u,.6);const first=snapshots(u);p.restore();p.apply(u,.6);const second=snapshots(u);p.restore();
  for(let i=0;i<first.length;i++)first[i].values.forEach((v,j)=>near(v,second[i].values[j],1e-12));
 });
 it('interpolates fixed samples consistently at 30/60/144Hz without advancing the timer',()=>{
  for(const hz of [30,60,144]) {
   const u=fixture(),p=new GetupPresentation();u.getupT=.9;p.observe(u);
   for(let frame=0;frame<Math.floor(hz*.2);frame++) {
    const elapsed=frame/hz, tick=Math.floor(elapsed*60), phase=Math.min(.99,(tick/60)/.225);
    u.getupT=.9*(1-phase);p.observe(u);const timer=u.getupT,before=snapshots(u);
    p.apply(u,(elapsed*60)%1);p.restore();assert.equal(u.getupT,timer);unchanged(before,u);
   }
  }
 });
 it('does not assume two feet or any usable hands',()=>{
  const u=fixture(),p=new GetupPresentation();u.limbs.leftArm.attached=u.limbs.rightArm.attached=u.limbs.rightLeg.attached=false;
  u.rig.leftArm.removeFromParent();u.rig.rightArm.removeFromParent();u.rig.rightLeg.removeFromParent();u.getupT=.9;p.observe(u);at(p,u,.5);
  const before=snapshots(u);try{p.apply(u,1);assert.ok(u.rig.root.position.y>before[0].values[1]);}finally{p.restore();}unchanged(before,u);
 });
 it('defers interrupted/dead/airborne/legless recovery instead of adding a second flip',()=>{
  for(const change of [(u:GetupVisualUnit)=>u.downT=.2,(u:GetupVisualUnit)=>u.alive=false,(u:GetupVisualUnit)=>u.limbs.torso.attached=false,(u:GetupVisualUnit)=>{u.rag={};},(u:GetupVisualUnit)=>{u.flipDur=.2;u.y=.3;},(u:GetupVisualUnit)=>u.dodgeT=.2,(u:GetupVisualUnit)=>{u.limbs.leftLeg.attached=u.limbs.rightLeg.attached=false;}]){
   const u=fixture(),p=new GetupPresentation();u.getupT=.9;p.observe(u);at(p,u,.5);change(u);const before=snapshots(u);p.apply(u,1);unchanged(before,u);p.restore();unchanged(before,u);
  }
 });
 it('restores after render errors and preserves simulation through the visual handoff',()=>{
  const u=fixture(),p=new GetupPresentation();u.getupT=.9;p.observe(u);at(p,u,.5);const before=snapshots(u);
  assert.throws(()=>{try{p.apply(u,1);throw Error('renderer');}finally{p.restore();}});unchanged(before,u);
  u.getupT=0;p.observe(u);p.apply(u,1);p.restore();unchanged(before,u);
 });
 it('renders grounded flip recovery even while its historical flip duration remains set',()=>{
  const u=fixture(),p=new GetupPresentation();u.flipGetup=true;u.flipDur=.62;u.y=0;u.getupT=.92;p.observe(u);u.getupT=.46;p.observe(u);p.observe(u);
  const before=snapshots(u);p.apply(u,1);assert.notEqual(u.rig.pelvis.rotation.x,0);assert.ok(u.rig.root.position.y>before[0].values[1]);p.restore();unchanged(before,u);
 });
 it('hands the last rendered pose into the current pose without delaying a newly active arm',()=>{
  const u=fixture(),p=new GetupPresentation();u.getupT=.9;p.observe(u);at(p,u,.96);p.apply(u,1);const last=u.rig.pelvis.quaternion.clone(),lastRootY=u.rig.root.position.y;p.restore();
  u.getupT=0;u.rig.pelvis.rotation.x=.7;u.rig.root.position.y+=.18;u.left!.kind="punch";u.rig.leftArm.rotation.x=.8;const action=u.rig.leftArm.quaternion.clone();p.observe(u);const current=snapshots(u);p.apply(u,1);near(1-Math.abs(u.rig.pelvis.quaternion.dot(last)),0,1e-12);near(u.rig.root.position.y,lastRootY,1e-12);near(1-Math.abs(u.rig.leftArm.quaternion.dot(action)),0,1e-12);p.restore();unchanged(current,u);
  p.observe(u,.03);p.apply(u,1);assert.ok(u.rig.pelvis.quaternion.angleTo(last)>0);p.restore();
  p.observe(u,.03);p.observe(u,.03);p.apply(u,1);unchanged(current,u);p.restore();
 });
 it('does not reuse an ancient down pose for a later direct get-up episode',()=>{
  const u=fixture(),p=new GetupPresentation();u.downT=.2;u.rig.pelvis.rotation.x=1.4;p.observe(u);u.downT=0;u.getupT=.9;p.observe(u);at(p,u,.98);p.apply(u,1);p.restore();u.getupT=0;p.observe(u);p.observe(u,.1);p.observe(u,.1);
  u.rig.pelvis.rotation.x=.25;u.getupT=.46;p.observe(u);p.apply(u,1);near(u.rig.pelvis.rotation.x,.25,1e-12);p.restore();
 });
 it('discards down seeds when a recovery completes without any rendered frames',()=>{
  const u=fixture(),p=new GetupPresentation();u.downT=.2;u.rig.pelvis.rotation.x=1.4;p.observe(u);u.downT=0;u.getupT=.9;p.observe(u);u.getupT=0;p.observe(u);
  u.rig.pelvis.rotation.x=.25;u.getupT=.46;p.observe(u);p.apply(u,1);near(u.rig.pelvis.rotation.x,.25,1e-12);p.restore();
 });
 it('keeps captured entry and exit lean aligned with a changed player heading',()=>{
  const u=fixture(),p=new GetupPresentation();u.yaw=0;u.downT=.2;p.observe(u);u.downT=0;u.getupT=.9;u.yaw=Math.PI/2;u.rig.root.rotation.y=u.yaw;p.observe(u);p.apply(u,1);
  near(u.rig.root.quaternion.angleTo(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),u.yaw)),0,1e-7);p.restore();at(p,u,.96);p.apply(u,1);p.restore();
  u.getupT=0;u.yaw=Math.PI;u.rig.root.rotation.y=u.yaw;p.observe(u);p.apply(u,1);near(u.rig.root.quaternion.angleTo(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),u.yaw)),0,1e-7);p.restore();
 });
 it('freezes the visual handoff under zero simulation time and rejects replaced rig bones',()=>{
  const u=fixture(),p=new GetupPresentation();u.getupT=.9;p.observe(u);at(p,u,.96);p.apply(u,1);p.restore();u.getupT=0;p.observe(u);p.apply(u,1);const first=snapshots(u);p.restore();
  for(let i=0;i<8;i++){p.observe(u,0);p.apply(u,1);unchanged(first,u);p.restore();}
  const next=new THREE.Group();u.rig.torso.add(next);u.rig.leftArm=next;const changed=snapshots(u);p.apply(u,1);unchanged(changed,u);p.restore();
 });
 it('normalizes each episode to its real timer, including shorter normal recoveries',()=>{
  const u=fixture(),p=new GetupPresentation();u.getupT=.46;p.observe(u);u.getupT=.23;p.observe(u);p.observe(u);
  const before=snapshots(u);p.apply(u,1);assert.ok(u.rig.root.position.y>before[0].values[1]);p.restore();unchanged(before,u);
 });
 it('preserves downed shoulder-mount alignment while restoring the live released guard',()=>{
  const u=fixture(),mount=new THREE.Group();mount.userData.role='shoulderL';u.rig.torso.add(mount);mount.add(u.rig.leftArm);mount.rotation.set(-.43,.05,.35);
  const p=new GetupPresentation(),entry=mount.quaternion.clone();u.getupT=0;u.downT=.2;p.observe(u);u.downT=0;u.getupT=.9;mount.rotation.set(0,0,0);p.observe(u);
  const before=snapshots(u);p.apply(u,1);near(mount.quaternion.angleTo(entry),0,1e-7);p.restore();unchanged(before,u);
 });

});
