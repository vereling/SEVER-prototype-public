import * as THREE from "three";
import { applyHangingPose, sideSign, type RigSide } from "./rig.ts";
import type { RobotRig } from "./robot.ts";
import { beginSlapRig, slapFeet, slapWrist } from "./slapRig.ts";

export const SLAP_TIMING = { left: 0.4, right: 0.44, contact: .54, activeEnd: .68 } as const;
type Track = readonly (readonly [number,number])[];
const smooth = (v:number) => { const t=THREE.MathUtils.clamp(v,0,1); return t*t*t*(10+t*(-15+6*t)); };
function curve(keys:Track,t:number) {
  let i=0; while(i<keys.length-2 && t>keys[i+1][0])i++;
  const slope=(j:number) => {
    if(j===0||j===keys.length-1)return 0;
    const a=keys[j-1],b=keys[j],c=keys[j+1];
    const h0=b[0]-a[0],h1=c[0]-b[0],d0=(b[1]-a[1])/h0,d1=(c[1]-b[1])/h1;
    if(d0*d1<=0)return 0;
    const w0=2*h1+h0,w1=h1+2*h0;return(w0+w1)/(w0/d0+w1/d1);
  };
  const a=keys[i],b=keys[i+1],h=b[0]-a[0],u=(t-a[0])/h,u2=u*u,u3=u2*u;
  return(2*u3-3*u2+1)*a[1]+(u3-2*u2+u)*h*slope(i)+(-2*u3+3*u2)*b[1]+(u3-u2)*h*slope(i+1);
}
const HIPS:Track=[[0,0],[.12,-.18],[.28,-.55],[.36,-.58],[.44,.25],[.54,.68],[.64,.98],[.74,1.03],[.88,.15],[.95,-.05],[1,0]];
const CHEST:Track=[[0,0],[.14,-.2],[.36,-.72],[.44,-.65],[.52,.18],[.66,.92],[.76,.70],[.88,.3],[.95,-.10],[1,0]];
const LEAN:Track=[[0,0],[.14,-.12],[.32,-.24],[.44,-.12],[.54,.14],[.68,.36],[.8,.40],[.90,-.10],[1,0]];
const SHIFT:Track=[[0,0],[.16,.12],[.34,.20],[.48,.04],[.58,-.18],[.72,-.24],[.86,-.10],[.95,.035],[1,0]];
const DROP:Track=[[0,0],[.18,-.10],[.34,-.18],[.48,.035],[.55,.07],[.66,-.08],[.78,-.14],[.9,-.03],[1,0]];
const FORWARD:Track=[[0,0],[.16,-.05],[.34,-.13],[.5,.08],[.62,.18],[.76,.15],[.9,.03],[1,0]];
const WRIST:Track=[[0,0],[.20,-.5],[.44,-.65],[.54,.18],[.64,.45],[.78,.75],[.9,-.28],[1,0]];
const HAND_ROLL:Track=[[0,0],[.32,-.45],[.48,-.25],[.6,.65],[.76,.95],[.9,-.2],[1,0]];
const OFF_AZ:Track=[[0,2.5],[.18,.3],[.38,.65],[.54,2.15],[.7,2.65],[.88,1.5],[1,2.5]];
const OFF_EL:Track=[[0,-.52],[.2,-.08],[.38,.12],[.58,-.18],[.74,-.48],[.90,-.7],[1,-.52]];

const REST_AZ = 1.9, REST_EL = 0.05, REST_ELBOW = 1.22;
const PHYS_SEC = 0.42;
const STEPS = 96;

/** Two-bone arm flung from the shoulder. Forearm lags, then snaps — a muppet whip. */
function simulateArm(t01: number) {
  const tEnd = THREE.MathUtils.clamp(t01, 0, 1);
  let az = REST_AZ, azV = 0, el = REST_EL, elV = 0, elbow = REST_ELBOW, elbowV = 0;
  if (tEnd <= 1e-5) return { azimuth: az, elevation: el, elbow };
  const h = PHYS_SEC / STEPS;
  const n = Math.max(1, Math.round(tEnd * STEPS));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / STEPS;
    if (t > tEnd + 1e-6) break;
    const wind = t < 0.36;
    const whip = t >= 0.36 && t < 0.54;
    const follow = t >= 0.54 && t < 0.84;
    const lagging = t < 0.36;
    if (t >= 0.36 && t < 0.41) azV -= 800 * h;
    const azWant = t < 0.13 ? 2.15 : wind ? 1.42 : whip ? 0.0 : follow ? -1.85 : REST_AZ;
    const elWant = wind ? 0.48 : whip ? 0.08 : follow ? 0.04 : REST_EL;
    const elbowWant = lagging ? 0.82 : whip || follow ? 0.05 : REST_ELBOW;
    const azK = wind ? 520 : whip ? 24 : follow ? 36 : 200;
    const elK = wind ? 380 : whip ? 90 : 90;
    const elbowK = lagging ? 70 : 420;
    const azDamp = wind ? 38 : whip ? 2.2 : follow ? 3.4 : 22;
    const elDamp = wind ? 36 : 16;
    const elbowDamp = lagging ? 10 : 28;
    const azAcc = (azWant - az) * azK - azV * azDamp;
    const elAcc = (elWant - el) * elK - elV * elDamp;
    const elbowAcc = (elbowWant - elbow) * elbowK - elbowV * elbowDamp;
    azV += azAcc * h; elV += elAcc * h; elbowV += elbowAcc * h;
    az += azV * h; el += elV * h; elbow += elbowV * h;
  }
  return { azimuth: az, elevation: el, elbow: Math.max(-0.1, elbow) };
}

export function sampleSlap(t01:number) {
  const t=THREE.MathUtils.clamp(t01,0,1);
  const arm=simulateArm(t);
  return { azimuth:arm.azimuth,elevation:arm.elevation,elbow:arm.elbow,
    hip:curve(HIPS,t),chest:curve(CHEST,t),turn:curve(HIPS,t)+curve(CHEST,t),lean:curve(LEAN,t),
    shift:curve(SHIFT,t),drop:curve(DROP,t),forward:curve(FORWARD,t),wrist:curve(WRIST,t),roll:curve(HAND_ROLL,t),
    offAz:curve(OFF_AZ,t),offEl:curve(OFF_EL,t),
    weight:smooth(t/.08)*(1-smooth((t-.88)/.12)) };
}

/** Smooth physical step, capped at .92m regardless of clip duration.
 * Ends at hand contact; ordinary locomotion and other attack lunges are separate. */
export function slapLunge(t:number,duration:number,fx:number,fz:number) {
  const u=(t-.40)/.14;
  if(u<=0||u>=1)return {vx:0,vz:0,lunging:false};
  const speed=.92*30*u*u*(1-u)*(1-u)/(.14*Math.max(.1,duration));
  return {vx:fx*speed,vz:fz*speed,lunging:true};
}

const direction = new THREE.Vector3(), yAxis = new THREE.Vector3(), zAxis = new THREE.Vector3();
const xAxis = new THREE.Vector3(), basis = new THREE.Matrix4();
const rootQ = new THREE.Quaternion(), parentQ = new THREE.Quaternion(), targetQ = new THREE.Quaternion();

function pointSlapArm(rig: RobotRig, arm: THREE.Object3D, fore: THREE.Object3D,
  side: RigSide, azimuth: number, elevation: number, elbow: number, weight: number) {
  const cos = Math.cos(elevation);
  direction.set(sideSign(side) * Math.sin(azimuth) * cos, Math.sin(elevation), Math.cos(azimuth) * cos);
  yAxis.copy(direction).negate();
  zAxis.set(0, 1, 0).addScaledVector(direction, -direction.y).normalize();
  xAxis.crossVectors(yAxis, zAxis).normalize();
  basis.makeBasis(xAxis, yAxis, zAxis);
  targetQ.setFromRotationMatrix(basis).premultiply(rootQ);
  arm.parent!.getWorldQuaternion(parentQ);
  targetQ.premultiply(parentQ.invert());
  arm.quaternion.slerp(targetQ, weight);
  targetQ.setFromAxisAngle(xAxis.set(1, 0, 0), -elbow);
  fore.quaternion.slerp(targetQ, weight);
}

/** A temporary character animation control rig over the owner's existing model.
 * Reset it before the next base pose. No bone geometry or saved part transforms change. */
export function applySlapPose(rig:RobotRig,side:RigSide,t01:number,offHand=true,feet=true) {
  const arm=side==="left"?rig.leftArm:rig.rightArm,fore=side==="left"?rig.leftFore:rig.rightFore;
  if(!arm?.parent||!fore?.parent)return;
  const t=THREE.MathUtils.clamp(t01,0,1),p=sampleSlap(t),out=sideSign(side);
  beginSlapRig(rig,t);
  rig.pelvis.rotation.y-=out*p.hip;
  rig.torso.rotation.y-=out*p.chest;
  rig.pelvis.rotation.x+=p.lean*.20;
  rig.torso.rotation.x+=p.lean*.80;
  rig.pelvis.rotation.z+=out*p.lean*.30;
  rig.torso.rotation.z+=out*p.lean*.62;
  if(feet) {
    rig.pelvis.position.x+=out*p.shift;
    rig.pelvis.position.y+=p.drop;
    rig.pelvis.position.z+=p.forward;
  }
  if(rig.head?.parent) {
    rig.head.rotation.y+=out*p.turn*.78;
    rig.head.rotation.x-=p.lean*.38;
    rig.head.rotation.z-=out*p.lean*.28;
  }
  applyHangingPose(arm,side,{forward:-.34,outward:.22,twist:.05});
  applyHangingPose(fore,side,{forward:1.22});
  rig.root.updateWorldMatrix(true,false);rig.root.getWorldQuaternion(rootQ);
  pointSlapArm(rig,arm,fore,side,p.azimuth,p.elevation,p.elbow,p.weight);
  slapWrist(rig,side,p.wrist,p.roll,p.weight);
  const other=side==="left"?rig.rightArm:rig.leftArm,otherFore=side==="left"?rig.rightFore:rig.leftFore;
  const otherSide=side==="left"?"right":"left";
  if(offHand&&other?.parent&&otherFore?.parent) {
    pointSlapArm(rig,other,otherFore,otherSide,p.offAz,p.offEl,.35+.3*(1-p.weight),p.weight);
    slapWrist(rig,otherSide,-p.wrist*.45,-p.roll*.4,p.weight);
  }
  if(feet)slapFeet(rig,side,t,p.weight);
}
