import * as THREE from "three";
import { aimTwoBoneAt, sideSign, type RigSide } from "./rig";
import { SHIELD_REST, type RobotRig } from "./robot";
import { visibleMinY } from "./crawlHammer";

const GRATE=.035;
const hold = new WeakMap<THREE.Object3D, number>();
const center=new THREE.Vector3(), hand=new THREE.Vector3(), pole=new THREE.Vector3();
const frame=new THREE.Quaternion(), target=new THREE.Quaternion(), spin=new THREE.Quaternion();
const xAxis=new THREE.Vector3(1,0,0), scale=new THREE.Vector3();
const localA=new THREE.Vector3(),localB=new THREE.Vector3(),delta=new THREE.Vector3();
const plane=new THREE.Box3(new THREE.Vector3(-.54,-.54,-.5),new THREE.Vector3(.54,.54,.64));

export function crawlShieldPlate(r: RobotRig, side: RigSide): THREE.Mesh | undefined {
  const fore=side==="left"?r.leftFore:r.rightFore;
  const arm=side==="left"?r.leftArm:r.rightArm;
  if (!arm?.parent || arm.parent !== r.sockets[side==="left"?"leftArm":"rightArm"] || fore?.parent !== arm) return undefined;
  return fore.children.find(o=>o.userData.role==="shield" && o.userData.part==="shield") as THREE.Mesh|undefined;
}

export function resetCrawlShield(r: RobotRig, side: RigSide) {
  const plate=crawlShieldPlate(r,side);
  if(plate && hold.delete(plate)) {
    plate.position.set(SHIELD_REST.x,SHIELD_REST.y,SHIELD_REST.z);
    plate.rotation.set(SHIELD_REST.rx,SHIELD_REST.ry,SHIELD_REST.rz);
  }
}

/** The plate is carried like a small roof, not swept through vertical.
 * The stowed plate rests beside its forearm and the held plate rises above the spine. */
export function poseCrawlShield(r: RobotRig, side: RigSide, up: boolean, dt: number) {
  const plate=crawlShieldPlate(r,side);
  const arm=side==="left"?r.leftArm:r.rightArm;
  const fore=side==="left"?r.leftFore:r.rightFore;
  if(!plate||!arm?.parent||!fore?.parent)return;
  const before=hold.get(plate)??0;
  const raise=THREE.MathUtils.clamp(before+(up?1:-1)*dt/(up?.18:.20),0,1);
  hold.set(plate,raise);
  const t=raise*raise*(3-2*raise), sign=sideSign(side);
  r.root.getWorldQuaternion(frame);
  // Keep the long edge along his spine. Positive front lip; outward face points up.
  spin.setFromAxisAngle(xAxis,-Math.PI/2-.24*t);
  target.copy(frame).multiply(spin);
  fore.updateWorldMatrix(true,false);
  hand.set(0,-.49,0).applyMatrix4(fore.matrixWorld);
  center.copy(hand);
  center.x+=sign*.19*Math.cos(r.root.rotation.y);
  center.z-=sign*.19*Math.sin(r.root.rotation.y);
  center.y=Math.max(GRATE+.12,center.y+.055);
  if(t>.001) {
    localA.set(sign*.075,.74,.42);
    r.root.localToWorld(localA);
    center.lerp(localA,t);
    hand.copy(center);
    hand.y-=.105;
    arm.parent.getWorldPosition(pole);
    localB.set(sign*.48,.35,-.08).applyQuaternion(frame);
    pole.add(localB);
    arm.getWorldScale(scale);
    aimTwoBoneAt(arm,fore,hand,pole,fore.position.length()*scale.y,.49*scale.y);
  }
  // Keep the handplate aligned with its carrier even though the forearm is
  // articulating. Checking real child geometry also accounts for the outer rim.
  fore.updateWorldMatrix(true,false);
  plate.position.copy(fore.worldToLocal(center.clone()));
  fore.getWorldQuaternion(frame);
  plate.quaternion.copy(frame.invert()).multiply(target);
  const lift=GRATE+.012-visibleMinY(plate);
  if(lift>0) {
    center.y+=lift;
    plate.position.copy(fore.worldToLocal(center));
  }
}

/** Intersect contact against the actual raised plate's world transform.
 * Small rim allowance; no omnidirectional melee shield or repulse. */
export function hitsCrawlShield(r: RobotRig, side: RigSide, origin: THREE.Vector3, destination: THREE.Vector3) {
  const plate=crawlShieldPlate(r,side);
  if(!plate || (hold.get(plate)??0)<.48)return false;
  plate.updateWorldMatrix(true,false);
  localA.copy(origin); localB.copy(destination);
  plate.worldToLocal(localA);plate.worldToLocal(localB);
  if(localA.z<=localB.z || localA.z<.25)return false;
  delta.copy(localB).sub(localA);
  // finite segment slab intersection, from the exterior face only
  let a=0,b=1;
  for(const k of ["x","y","z"] as const){
    if(Math.abs(delta[k])<1e-8){if(localA[k]<plane.min[k]||localA[k]>plane.max[k])return false;continue;}
    const p=(plane.min[k]-localA[k])/delta[k],q=(plane.max[k]-localA[k])/delta[k];
    a=Math.max(a,Math.min(p,q));b=Math.min(b,Math.max(p,q));
    if(a>b)return false;
  }
  return true;
}
