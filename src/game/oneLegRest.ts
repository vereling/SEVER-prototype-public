import {Vector3} from "three";
import {applyHangingPose,sideSign,type RigSide} from "./rig";
import type {RobotRig} from "./robot";

const boot = new Vector3();

/** Asymmetric idle with a planted boot, not a weightless two-leg stance.
 * The engine's sole plant supplies floor height; pin the boot in rig space
 * so breathing articulates the knee/pelvis without creeping across the floor. */
export function poseOneLegRest(r: RobotRig, support: RigSide, now: number, guardLeft: boolean, guardRight: boolean) {
  const s=sideSign(support);
  const breath=Math.sin(now*1.65);
  const settle=Math.sin(now*1.17+.7);
  const thigh=support==="left"?r.leftLeg:r.rightLeg;
  const shin=support==="left"?r.leftShin:r.rightShin;
  r.pelvis.position.set(0,.835-.008*breath,0);
  r.pelvis.scale.y*=1+.007*breath;
  r.pelvis.rotation.set(.055,s*.035,s*(.071+.010*settle));
  r.torso.rotation.x+=.055+.014*breath;
  r.torso.rotation.z=-s*(.055-.012*settle);
  r.torso.rotation.y-=s*.075;

  // Pull the surviving leg in under the pelvis without crossing the midline.
  // Keep the shin nearly vertical so the broad boot stays square to the deck.
  const stride=.205+.027*breath;
  const hipWidth=Math.abs(thigh.parent?.position.x ?? .12);
  applyHangingPose(thigh,support,{forward:stride,outward:-(.235+hipWidth-.12)});
  shin.rotation.set(stride-.035,0,s*.044);
  shin.updateWorldMatrix(true,false);
  r.root.worldToLocal(shin.localToWorld(boot.set(0,-.5,.08)));
  r.pelvis.position.x=s*.115-boot.x;
  r.pelvis.position.z=.055-boot.z;

  for(const side of ["left","right"] as const){
    if (!(side==="left"?guardLeft:guardRight)) continue;
    const same=side===support;
    const arm=side==="left"?r.leftArm:r.rightArm;
    const fore=side==="left"?r.leftFore:r.rightFore;
    applyHangingPose(arm,side,{forward:(same?.43:.53)+.012*breath,outward:same?.20:.15,twist:.07});
    applyHangingPose(fore,side,{forward:(same?1.28:1.33)-.019*breath,outward:-.11});
  }
  if(r.head?.parent){
    r.head.rotation.z+=s*.09;
    r.head.rotation.x-=.043+.012*breath;
  }
}
