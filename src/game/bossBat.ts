import * as THREE from "three";
import { BOSS_FIGHT } from "./bossEncounter.ts";
import { slapCurve } from "./bossSlapMotion.ts";
import { aimTwoBoneAt } from "./rig.ts";
import type { RobotRig } from "./robot";

/** Grip the closed hand's knuckle bar; the shoulder is the heavy end. Keeping
 * the grip below the wrist prevents the giant fist from dragging through the deck. */
export const BAT_GRIP = new THREE.Vector3(0,-7.02,.35);
export function giantBatRotation(axis:THREE.Vector3) {
  const y=axis.clone(),z=new THREE.Vector3(0,1,0).addScaledVector(y,-y.y).normalize();
  const x=new THREE.Vector3().crossVectors(y,z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
}
export function giantBatPose(player:THREE.Vector3,yaw:number,swingTime:number) {
  const t=THREE.MathUtils.clamp(swingTime,0,BOSS_FIGHT.swing);
  // Start the load immediately, drive through contact, then let the
  // giant shoulder pull the player around before they can reset.
  const times=[0,.12,.26,.69,.92,1.28,BOSS_FIGHT.swing];
  const angle=slapCurve(t,times,[-1.25,-1.48,-1.8,1.44,1.79,1.46,-1.25]);
  const elevation=slapCurve(t,times,[1.05,1.01,.68,.33,.34,.54,1.05]);
  const turn=slapCurve(t,times,[-.32,-.52,-.82,.70,.92,.61,-.32]);
  const x=slapCurve(t,times,[.06,.08,.06,-.035,-.09,-.05,.06]),y=slapCurve(t,times,[1.52,1.56,1.52,1.55,1.55,1.52,1.52]);
  const chestYaw=yaw+turn*1.38;
  const grip=player.clone().add(new THREE.Vector3(Math.cos(chestYaw)*x+Math.sin(chestYaw)*.42,y,-Math.sin(chestYaw)*x+Math.cos(chestYaw)*.42));
  const axis=new THREE.Vector3(Math.sin(yaw+angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(yaw+angle)*Math.cos(elevation));
  return {grip,axis,turn};
}

export function gripGiantBat(rig:RobotRig,grip:THREE.Vector3,axis:THREE.Vector3) {
  rig.root.updateWorldMatrix(true,true);
  for(const [arm,fore,sign] of [[rig.leftArm,rig.leftFore,-1],[rig.rightArm,rig.rightFore,1]] as const){
    if(!arm.visible||!arm.parent||arm.parent!==rig.sockets[sign<0?"leftArm":"rightArm"]||fore.parent!==arm)continue;
    const target=grip.clone().addScaledVector(axis,sign*.15);
    const shoulder=arm.getWorldPosition(new THREE.Vector3());
    const pole=new THREE.Vector3(sign,-.4,-.2).transformDirection(rig.root.matrixWorld).add(shoulder);
    const scale=arm.getWorldScale(new THREE.Vector3()).x;
    aimTwoBoneAt(arm,fore,target,pole,Math.abs(fore.position.y)*scale,.44*scale);
  }
}

/** Oriented bounds keep one steady lens across the swing without inflated
 * world-axis cubes. Include the closed fist below the knuckle grip. */
export function giantBatEnvelope(player:THREE.Vector3,yaw:number) {
  const points:THREE.Vector3[]=[];
  for(let i=0;i<=40;i++){
    const p=giantBatPose(player,yaw,BOSS_FIGHT.swing*i/40);
    const q=giantBatRotation(p.axis);
    for(let j=0;j<8;j++)points.push(new THREE.Vector3(j&1?.86:-.86,j&2?.45:-7.3,j&4?1.05:-.50)
      .sub(BAT_GRIP).multiplyScalar(3.2).applyQuaternion(q).add(p.grip));
  }
  return points;
}

/** Fit the actual rigid arm bounds and player. Legal eye first, then perspective
 * fit; if a wall prevents backing away, crane up instead of clipping through it. */
export function frameGiantBat(camera:THREE.PerspectiveCamera,points:readonly THREE.Vector3[],player:THREE.Vector3,baseFov:number,contain:(p:THREE.Vector3)=>void) {
  const subjects=[...points];
  for(let j=0;j<8;j++)subjects.push(player.clone().add(new THREE.Vector3(j&1?.7:-.7,j&2?2.2:0,j&4?.7:-.7)));
  const bounds=new THREE.Box3();
  for(const point of subjects)bounds.expandByPoint(point);
  const center=bounds.getCenter(new THREE.Vector3());
  const direction=camera.getWorldDirection(new THREE.Vector3());
  direction.y=Math.min(-.28,direction.y);direction.normalize();
  const probe=camera.clone(),p=new THREE.Vector3(),fov=Math.max(75,baseFov);
  const right=new THREE.Vector3().crossVectors(direction,camera.up).normalize(),up=new THREE.Vector3().crossVectors(right,direction).normalize();
  const tangent=Math.tan(THREE.MathUtils.degToRad(fov/2));
  let distance=0;
  for(const point of subjects){
    p.copy(point).sub(center);
    distance=Math.max(distance,1.045*Math.abs(p.dot(up))/tangent-p.dot(direction),
      1.045*Math.abs(p.dot(right))/(tangent*camera.aspect)-p.dot(direction),.1-p.dot(direction));
  }
  // Fit the oriented frustum directly. A bounding sphere pushed the lens much
  // farther back than the visible silhouette required, even beside the rim.
  const eye=center.clone().addScaledVector(direction,-distance);
  const height=eye.y;contain(eye);eye.y=Math.max(height,eye.y);
  const fits=()=>{
    probe.position.copy(eye);probe.lookAt(center);probe.updateMatrixWorld();
    let tangent=0;
    for(const point of subjects){p.copy(point).applyMatrix4(probe.matrixWorldInverse);const depth=-p.z;tangent=Math.max(tangent,depth<=.1?1e6:Math.abs(p.y)/depth,depth<=.1?1e6:Math.abs(p.x)/(depth*probe.aspect));}
    return tangent*1.045<=Math.tan(THREE.MathUtils.degToRad(fov/2));
  };
  let lo=Math.max(3,center.y),hi=Math.max(lo,eye.y);
  eye.y=hi;while(!fits()&&hi<150){lo=hi;hi+=5;eye.y=hi;}
  for(let i=0;i<12;i++){eye.y=(lo+hi)/2;if(fits())hi=eye.y;else lo=eye.y;}
  eye.y=hi;return {eye,center,fov};
}
