import * as THREE from "three";
import { pointBoneAt, sideSign, type RigSide } from "./rig.ts";
import type { RobotRig } from "./robot.ts";

type Bind = { node: THREE.Object3D; parent: THREE.Object3D | null; p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 };
type Foot = { parts: Bind[]; anchor: THREE.Vector3; planted: boolean };
type Controls = { binds: Bind[]; feet: Foot[]; wrists: Bind[][]; active: boolean; feetActive: boolean; time: number };
const controls = new WeakMap<RobotRig, Controls>();
const xyz = new THREE.Vector3(), target = new THREE.Vector3(), origin = new THREE.Vector3();
const toward = new THREE.Vector3(), pole = new THREE.Vector3(), joint = new THREE.Vector3(), end = new THREE.Vector3();
const proximalDir = new THREE.Vector3(), distalDir = new THREE.Vector3();
const rootQ = new THREE.Quaternion(), footQ = new THREE.Quaternion(), parentQ = new THREE.Quaternion(), localQ = new THREE.Quaternion();
const baseUpper = new THREE.Quaternion(), baseLower = new THREE.Quaternion(), footEuler = new THREE.Euler();
const bind = (node: THREE.Object3D): Bind => ({ node, parent: node.parent, p: node.position.clone(), q: node.quaternion.clone(), s: node.scale.clone() });
function attached(rig: RobotRig, node: THREE.Object3D) {
  let p: THREE.Object3D | null = node;
  while (p && p !== rig.root) p = p.parent;
  return p === rig.root;
}
function controlRig(rig: RobotRig) {
  let c = controls.get(rig);
  if (c) return c;
  const nodes = [rig.pelvis, rig.torso, rig.head, rig.leftArm, rig.leftFore, rig.rightArm, rig.rightFore,
    rig.leftLeg, rig.leftShin, rig.rightLeg, rig.rightShin].filter(Boolean);
  const feet = [rig.leftShin, rig.rightShin].map(shin => ({
    parts: (shin?.children ?? []).filter(n => /^(boot|toe|heel)[LR]$/.test(n.userData.part ?? "")).map(bind),
    anchor: new THREE.Vector3(), planted: false,
  }));
  const wrists = [rig.leftFore, rig.rightFore].map(fore => (fore?.children ?? []).filter(n => n.userData.role === "fist").map(bind));
  c = { binds: nodes.map(bind), feet, wrists, active: false, feetActive: false, time: -1 };
  controls.set(rig, c);
  return c;
}

/** Undo ONLY this animation's temporary transforms before the next base pose.
 * No reparenting or saved lookbook edits; detached debris is no longer ours. */
export function resetSlapRig(rig: RobotRig) {
  const c = controls.get(rig);
  if (!c?.active) return;
  const restore = (b: Bind) => {
    if (b.node.parent !== b.parent || !attached(rig, b.node)) return;
    b.node.position.copy(b.p); b.node.quaternion.copy(b.q); b.node.scale.copy(b.s);
  };
  c.binds.forEach(restore);
  for (const f of c.feet) f.parts.forEach(restore);
  for (const w of c.wrists) w.forEach(restore);
  c.active = false;
}

export function beginSlapRig(rig: RobotRig, t: number) {
  resetSlapRig(rig);
  const c = controlRig(rig);
  if (t < c.time || t - c.time > .12) for (const f of c.feet) f.planted = false;
  const capture = (b: Bind) => {
    if (!attached(rig, b.node)) return;
    b.parent = b.node.parent; b.p.copy(b.node.position); b.q.copy(b.node.quaternion); b.s.copy(b.node.scale);
  };
  c.binds.forEach(capture);
  for (const f of c.feet) f.parts.forEach(capture);
  for (const w of c.wrists) w.forEach(capture);
  c.active = true; c.feetActive = false; c.time = t;
  return c;
}

/** Allocation-free two-bone solve. The pole is a point in world space; knees
 * bend toward it regardless of hip twist or the character's facing direction. */
function legAt(upper: THREE.Object3D, lower: THREE.Object3D, aim: THREE.Vector3, bend: THREE.Vector3, scale: number, weight: number) {
  upper.getWorldPosition(origin);
  const a = lower.position.length() * scale, b = .5 * scale;
  toward.copy(aim).sub(origin);
  const raw = toward.length();
  if (raw < 1e-6) toward.set(0,-1,0); else toward.divideScalar(raw);
  const distance = THREE.MathUtils.clamp(raw, Math.abs(a-b)+1e-5, a+b-1e-5);
  pole.copy(bend).sub(origin).addScaledVector(toward, -xyz.copy(bend).sub(origin).dot(toward)).normalize();
  const along = (a*a-b*b+distance*distance)/(2*distance);
  const height = Math.sqrt(Math.max(0,a*a-along*along));
  joint.copy(origin).addScaledVector(toward,along).addScaledVector(pole,height);
  end.copy(origin).addScaledVector(toward,distance);
  proximalDir.copy(joint).sub(origin).normalize();
  distalDir.copy(end).sub(joint).normalize();
  baseUpper.copy(upper.quaternion); baseLower.copy(lower.quaternion);
  pointBoneAt(upper,proximalDir); upper.quaternion.slerp(baseUpper,1-weight);
  pointBoneAt(lower,distalDir); lower.quaternion.slerp(baseLower,1-weight);
}

const smooth = (v: number) => { const t=THREE.MathUtils.clamp(v,0,1); return t*t*t*(10+t*(-15+6*t)); };
const arcLift = (v: number) => { const t=THREE.MathUtils.clamp(v,0,1); return 16*t*t*(1-t)*(1-t); };

export function slapFeet(rig: RobotRig, side: RigSide, t: number, weight: number) {
  const c=controlRig(rig), out=sideSign(side), scale=rig.root.scale.x;
  c.feetActive = true;
  rig.root.updateWorldMatrix(true,false); rig.root.getWorldQuaternion(rootQ);
  for (let i=0;i<2;i++) {
    const legSide: RigSide=i===0?"left":"right", rear=legSide===side;
    const upper=i===0?rig.leftLeg:rig.rightLeg, lower=i===0?rig.leftShin:rig.rightShin;
    if (!upper || !lower || !attached(rig,upper)) continue;
    const f=c.feet[i];
    const step=rear ? (t-.40)/.34 : (t-.16)/.25;
    const recover=(t-.80)/.20, k=smooth(step), back=smooth(recover);
    const x=sideSign(legSide)*(rear ? .25+.14*arcLift(step) : .25+.10*k*(1-back));
    const z=rear ? -.16+.40*k-.24*back : .12+.54*k*(1-back);
    const lift=(rear ? .34 : .23)*arcLift(step) + (!rear ? .13*arcLift(recover) : 0);
    const heel=rear ? .62*smooth((t-.32)/.14)*(1-smooth((t-.62)/.14)) : -.18*arcLift(step);
    const turn=-out*(rear ? 1.05 : .48)*smooth((t-.30)/.38)*(1-back);
    footQ.setFromEuler(footEuler.set(heel,turn,0,"YXZ")).premultiply(rootQ);
    // Anchor the toe when planted; articulate the heel about that toe. During
    // the game's real lunge the stance toe stays in world space, not on a treadmill.
    target.set(x,lift,z+.28).applyMatrix4(rig.root.matrixWorld);
    const planted=lift<1e-5 && weight>.98;
    if (planted && f.planted) target.copy(f.anchor);
    else f.anchor.copy(target);
    f.planted=planted;
    xyz.set(0,0,.28*scale).applyQuaternion(footQ);
    target.sub(xyz);
    const px=sideSign(legSide)*.50;
    xyz.set(px,.2,1.2).applyMatrix4(rig.root.matrixWorld);
    legAt(upper,lower,target,xyz,scale,weight);
    lower.updateWorldMatrix(true,false); lower.getWorldQuaternion(parentQ); parentQ.invert();
    localQ.copy(parentQ).multiply(footQ);
    for (const b of f.parts) {
      // Foot parts keep their authored local geometry and return exactly on exit.
      xyz.copy(b.p).add(offset.set(0,.5,0)).applyQuaternion(localQ);
      b.node.position.set(0,-.5,0).add(xyz).lerp(b.p,1-weight);
      b.node.quaternion.copy(localQ).multiply(b.q).slerp(b.q,1-weight);
    }
  }
}
const offset = new THREE.Vector3();

/** Actual articulated foot support, rather than the old fixed shin endpoint. */
export function slapSoleWorldY(rig: RobotRig): number | null {
  const c=controls.get(rig);
  if (!c?.active || !c.feetActive) return null;
  let lowest=Infinity;
  for (const f of c.feet) for (const b of f.parts) {
    const mesh=b.node as THREE.Mesh;
    if (!attached(rig,mesh) || !mesh.geometry) continue;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const box=mesh.geometry.boundingBox;
    if (!box) continue;
    mesh.updateWorldMatrix(true,false);
    const m=mesh.matrixWorld.elements;
    const y=m[13]+Math.min(m[1]*box.min.x,m[1]*box.max.x)+
      Math.min(m[5]*box.min.y,m[5]*box.max.y)+Math.min(m[9]*box.min.z,m[9]*box.max.z);
    lowest=Math.min(lowest,y);
  }
  return Number.isFinite(lowest)?lowest:null;
}

export function slapWrist(rig: RobotRig, side: RigSide, bend: number, roll: number, weight: number) {
  const c=controlRig(rig), list=c.wrists[side==="left"?0:1];
  localQ.setFromEuler(footEuler.set(bend,sideSign(side)*roll,0,"XYZ"));
  for (const b of list) {
    if (!attached(rig,b.node)) continue;
    xyz.copy(b.p).add(offset.set(0,.36,-.04)).applyQuaternion(localQ);
    b.node.position.set(0,-.36,.04).add(xyz).lerp(b.p,1-weight);
    b.node.quaternion.copy(localQ).multiply(b.q).slerp(b.q,1-weight);
  }
}
