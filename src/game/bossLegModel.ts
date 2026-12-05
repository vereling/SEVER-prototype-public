import * as THREE from "three";
import { BOSS_DECK_Y } from "./bossEncounter.ts";
import { bossHull, type BossHullRow } from "./bossHull.ts";

export const BOSS_SHIN = 2.05;
export const BOSS_SOLE_DEPTH = .34;
type Palette = { black: THREE.Material; armor: THREE.Material; rubber: THREE.Material };
type Part = (group:THREE.Group,geometry:THREE.BufferGeometry,material:THREE.Material,position:number[])=>THREE.Mesh;

/** Slim shell, open dark shock damper, articulated ankle, split contact pads. */
export function buildBossLowerLeg(knee:THREE.Group, out:number, mat:Palette, part:Part) {
  const piece = (p:THREE.Group, name:string, rows:readonly BossHullRow[], m:THREE.Material, position:number[])=>{
    const mesh=part(p,bossHull(rows,.23),m,position);mesh.name=name;return mesh;
  };
  const shin=new THREE.Group();shin.name="Mastermind articulated shin";knee.add(shin);
  piece(shin,"Mastermind tapered load-bearing calf",[
    [-1.93,.16,.13,.18],[-1.71,.25,.22,.24],[-1.13,.32,.22,.36],
    [-.51,.33,.21,.30],[-.30,.27,.19,.24],[-.21,.19,.14,.17]
  ],mat.rubber,[0,0,-.02]);
  piece(shin,"Mastermind beveled shin guard",[
    [-1.82,.14,.11,.10],[-1.60,.24,.19,.16],[-1.19,.34,.21,.19],
    [-.66,.37,.21,.17],[-.32,.29,.14,.16],[-.24,.17,.07,.08]
  ],mat.black,[0,0,.19]);
  piece(shin,"Mastermind rear calf plates",[
    [-1.46,.16,.10,.20],[-1.11,.31,.14,.26],[-.58,.34,.12,.26],[-.38,.19,.05,.12]
  ],mat.armor,[0,0,-.17]);
  for(const edge of [-1,1]){
    const damper=part(shin,new THREE.CylinderGeometry(.072,.108,.68,12),
      mat.armor,[edge*.18,-1.64,-.15]);damper.name="Exposed ankle shock rod";
  }
  const ankle=new THREE.Group();ankle.name="Mastermind independent ankle";ankle.position.y=-BOSS_SHIN;shin.add(ankle);
  const pin=new THREE.CylinderGeometry(.19,.19,.67,16);pin.rotateZ(Math.PI/2);
  part(ankle,pin,mat.rubber,[0,.045,-.02]).name="Mastermind ankle pin";
  piece(ankle,"Mastermind fitted heel frame",[
    [-.28,.29,.35,.30],[-.20,.33,.39,.33],[-.04,.30,.27,.30],[.12,.20,.15,.22]
  ],mat.armor,[0,0,.03]);
  piece(ankle,"Mastermind broad tapered toe",[
    [-.29,.37,.55,.25],[-.21,.39,.61,.27],[-.12,.37,.55,.24],[-.015,.25,.30,.19]
  ],mat.black,[out*.025,0,.36]);
  for(const edge of [-1,1])piece(ankle,"Mastermind split sole pad",[
    [-BOSS_SOLE_DEPTH,.15,.49,.39],[-.30,.17,.53,.42],[-.245,.18,.51,.41]
  ],mat.rubber,[edge*.188,0,.21]);
  return {shin,ankle};
}

const smooth=(x:number)=>{const t=THREE.MathUtils.clamp(x,0,1);return t*t*t*(10+t*(-15+6*t));};
function directionFrame(direction:THREE.Vector3, side:number){
  const y=direction.clone().normalize().negate();
  const x=new THREE.Vector3(1,0,0).addScaledVector(y,-y.x);
  if(x.lengthSq()<.0001)x.set(0,0,side).addScaledVector(y,-side*y.z);
  x.normalize();
  const z=new THREE.Vector3().crossVectors(x,y).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
}

/** Parent stage coordinates in world units. While one foot transfers weight the
 * other remains on its last fixed point. The same path reverses on withdrawal. */
export function bossFootRail(out:number, lead:boolean, stand:number, stepBeat:number,
  root:THREE.Vector3, long:number, platformRadius:number, scale:number,withdraw?:number){
  const supportZ=root.z+(lead?2.4:-1.9);
  const supportX=root.x+out*(lead?3.5:4.15);
  const ankleY=BOSS_DECK_Y+BOSS_SOLE_DEPTH*scale;
  const seat=new THREE.Vector3(out*3.50,-17.75,5.38);
  const below=new THREE.Vector3(out*3.65,-11.70,3.35);
  const land=new THREE.Vector3(supportX,-11.70,supportZ);
  const rise=smooth((stand-(lead?.13:.25))/(lead?.29:.31));
  // A step follows a separate clock on the way out. Driving it backwards
  // from the heavily eased torso put the entire leg behind the rim in one
  // frame. Transfer the rear foot first, then the leading foot.
  const fromTravel=THREE.MathUtils.clamp((stepBeat-(lead?.18:.34))/(lead?.70:.66),0,1);
  const transfer=withdraw===undefined?fromTravel:
    1-THREE.MathUtils.clamp((withdraw-(lead?.15:.04))/(lead?.60:.59),0,1);
  const stride=transfer*long;
  const foot=seat.lerp(below,rise);
  const lift=smooth((stride-.025)/.19);
  // Retraction starts before the pelvis has backed away. Keep the sole plane
  // until the shortened reach clears the lip, then lower it into the seat.
  const clearLip=withdraw===undefined?0:smooth(long/.25)*(1-smooth((withdraw-.64)/.12));
  const heightHold=Math.max(clearLip,lift);
  // Bring the sole above the near lip before shifting forward. The shin,
  // foot, and pin then move together instead of slicing into the grate.
  const step=smooth((stride-.16)/.84);
  foot.x=THREE.MathUtils.lerp(foot.x,land.x,step);
  foot.z=THREE.MathUtils.lerp(foot.z,land.z,step);
  const radius=Math.hypot(foot.x,platformRadius+7.5-foot.z);
  const deck=Math.max(clearLip,lift*smooth((platformRadius+5.7-radius)/2.5),lift*step);
  const gait=2.3*Math.sin(Math.PI*step);
  foot.y=THREE.MathUtils.lerp(foot.y+1.25*Math.sin(Math.PI*rise),ankleY,heightHold)+gait;
  const pitch=(-.22*Math.sin(Math.PI*rise)-.24*Math.sin(Math.PI*step))*(1-heightHold);
  return {foot,pitch,deck};
}

/** Keep the endpoint of the actual two-link chain on its support. */
export function poseBossLeg(hip:THREE.Group,knee:THREE.Group,shin:THREE.Group,ankle:THREE.Group,
  body:THREE.Group,stage:THREE.Group,foot:THREE.Vector3,pitch:number,out:number,scale:number,weight:number,deck=0){
  if(weight<=1e-5)return;
  const origin=body.position.clone().addScaledVector(hip.position,scale);
  const delta=foot.clone().sub(origin);
  // As the pelvis settles it can pass the nominal airborne ankle height.
  // An ankle never crosses its own hip; crossing that singularity flips the
  // two-bone bend plane even with a perfectly smooth world-space rail.
  delta.y=Math.min(delta.y,-2.65);
  const a=knee.position.length()*scale,b=BOSS_SHIN*scale;
  const maxReach=a+b-.07;
  if(deck>0&&Math.abs(delta.y)<maxReach){
    // Keep the sole height when a step reaches the limit of the two bones;
    // trim horizontal reach instead of dragging the sole off its plane.
    const span=Math.hypot(delta.x,delta.z),spanMax=Math.sqrt(maxReach*maxReach-delta.y*delta.y);
    if(span>spanMax){const fit=THREE.MathUtils.lerp(1,spanMax/span,deck);delta.x*=fit;delta.z*=fit;}
  }
  const reach=THREE.MathUtils.clamp(delta.length(),.08,maxReach);
  if(delta.lengthSq()<1e-6)delta.set(0,-1,0);
  delta.normalize();
  const pole=new THREE.Vector3(out*.24,0,1).addScaledVector(delta,-(delta.x*out*.24+delta.z));
  if(pole.lengthSq()<.00001)pole.set(out,0,0).addScaledVector(delta,-out*delta.x);
  pole.normalize();
  const along=(reach*reach+a*a-b*b)/(2*reach);
  const bend=delta.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
  const thigh=directionFrame(bend,out);
  // Preserve the small built-in knee-socket offset as well as its length.
  thigh.multiply(new THREE.Quaternion().setFromUnitVectors(knee.position.clone().normalize(),new THREE.Vector3(0,-1,0)));
  const calf=directionFrame(delta.multiplyScalar(reach).sub(bend),out);
  hip.quaternion.slerp(thigh,weight);
  knee.quaternion.slerp(hip.quaternion.clone().invert().multiply(calf),weight);
  shin.quaternion.identity();
  const footQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,out*.095,0));
  ankle.quaternion.slerp(hip.quaternion.clone().multiply(knee.quaternion).invert().multiply(footQ),weight);
}
