/** Reversible grounded recovery for player and AI: coherent down-to-rise curves,
 * a small kick/hop and a short visual handoff to the live pose. The engine
 * still owns recovery timing and every baseline combat transform. */
import * as THREE from "three";
import type { RobotRig } from "./robot.ts";
import type { LimbId } from "./types.ts";
import { addHangingPose } from "./rig.ts";
import { RollContact } from "./rollContact.ts";

export interface GetupVisualUnit {
  rig: RobotRig; alive: boolean; getupT: number; downT: number;
  dodgeT: number; slamT: number; flipDur: number; rag?: unknown;
  yaw?: number; y?: number; getupMax?: number; flatKnock?: boolean; flipGetup?: boolean;
  left?: {kind:string}; right?: {kind:string}; leftKick?: {kind:string}; rightKick?: {kind:string};
  limbs: Record<LimbId, { attached: boolean }>;
}
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x-a)/(b-a)); return t*t*(3-2*t); };
const pulse = (a: number, b: number, c: number, t: number) => smooth(a,b,t)*(1-smooth(b,c,t));
export function sampleGetup(t: number) {
  t = clamp(t);
  return {
    gather: pulse(0, .20, .48, t),
    kick: pulse(.18, .43, .72, t),
    hop: .085 * pulse(.30, .57, .86, t),
    land: pulse(.65, .82, 1, t),
  };
}
type Saved = { node: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; order: THREE.EulerOrder };
type Track = { contact:RollContact; entry: Saved[]; last: Saved[]; exit: Saved[]; hasDown:boolean; downLow:number; entryYaw:number; lastYaw:number; exitYaw:number; hasLast:boolean; exiting:boolean; exitRootReady:boolean; exitPrev:number; exitNow:number; rootDelta:THREE.Vector3; nodes: THREE.Object3D[]; saved: Saved[]; prev:number; current:number; start:number; remaining:number; active:boolean };
function capture(b:Saved) {b.p.copy(b.node.position);b.q.copy(b.node.quaternion);b.order=b.node.rotation.order;}
function copy(a:Saved,b:Saved) {a.p.copy(b.p);a.q.copy(b.q);a.order=b.order;}
function nodes(r: RobotRig) { return [r.root,r.pelvis,r.hips,r.torso,r.head,r.leftArm,r.leftFore,r.rightArm,r.rightFore,r.leftLeg,r.leftShin,r.rightLeg,r.rightShin]; }
function owner(u:GetupVisualUnit,i:number,node?:THREE.Object3D){
  if(i>=13&&node===u.rig.leftArm.parent)return "leftArm";
  if(i>=13&&node===u.rig.rightArm.parent)return "rightArm";
  if(i>=13){for(let n=node;n;n=n.parent??undefined){if(n===u.rig.leftArm)return "leftArm";if(n===u.rig.rightArm)return "rightArm";}return null;}
  return i===4?"head":i===5||i===6?"leftArm":i===7||i===8?"rightArm":i===9||i===10?"leftLeg":i===11||i===12?"rightLeg":null;
}
function attached(u:GetupVisualUnit,i:number,node?:THREE.Object3D){
  const id=owner(u,i,node);
  return !id||u.limbs[id].attached;
}
export class GetupPresentation {
  private tracks = new WeakMap<GetupVisualUnit,Track>();
  private applied: Track[] = [];
  private yawDelta = new THREE.Quaternion();
  private rootTarget = new THREE.Quaternion();
  private up = new THREE.Vector3(0,1,0);
  private create(u:GetupVisualUnit): Track {
    const contact=new RollContact(u.rig),list=[...nodes(u.rig),...contact.presentationNodes];
    const snaps=()=>list.map(node=>({node,p:node.position.clone(),q:node.quaternion.clone(),order:node.rotation.order}));
    const s={contact,nodes:list,saved:snaps(),entry:snaps(),last:snaps(),exit:snaps(),hasDown:false,downLow:.025,entryYaw:u.yaw??0,lastYaw:0,exitYaw:0,hasLast:false,exiting:false,exitRootReady:false,exitPrev:0,exitNow:0,rootDelta:new THREE.Vector3(),
      prev:0,current:0,start:u.getupT,remaining:u.getupT,active:false};
    this.tracks.set(u,s); return s;
  }
  observe(u:GetupVisualUnit,dt=1/60) {
    let s=this.tracks.get(u);
    if(!u.alive||u.rag||!u.limbs.torso.attached) {if(s){s.active=false;s.hasDown=false;}return;}
    if(u.getupT<=0&&u.downT<=0&&!s?.active){if(s)s.hasDown=false;return;}
    const list=nodes(u.rig);
    if(!s||list.some((n,i)=>n!==s!.nodes[i])||!s.contact.geometryMatches()){
      const old=s;s=this.create(u);
      // Grafts may keep the bones while replacing equipment/plate children.
      // Keep progress, never replay the clock or restore stale graft nodes.
      if(old?.active&&!old.exiting){s.active=true;s.start=old.start;s.remaining=old.remaining;s.prev=old.prev;s.current=old.current;}
    }
    if(u.downT>0) {u.rig.root.updateWorldMatrix(true,true);for(const b of s.entry)capture(b);s.downLow=s.contact.measureLowest();s.contact.begin();s.hasDown=true;s.entryYaw=u.yaw??0;s.active=false;s.hasLast=false;s.exiting=false;return;}
    if(u.getupT<=0) {
      if(!s.active||!s.hasLast){s.active=false;s.hasDown=false;return;}
      if(!s.exiting){s.exiting=true;s.exitYaw=s.lastYaw;s.exitRootReady=false;s.hasDown=false;s.exitPrev=s.exitNow=0;for(let i=0;i<s.last.length;i++)copy(s.exit[i],s.last[i]);}
      else{s.exitPrev=s.exitNow;s.exitNow+=Math.max(0,dt);}
      if(s.exitPrev>=.06)s.active=false;
      return;
    }
    if(!s.active||s.exiting||u.getupT>s.remaining+1e-6){if(s.active)s.hasDown=false;s.start=u.getupT;s.prev=s.current=0;s.exiting=false;s.hasLast=false;if(!s.hasDown){s.entryYaw=u.yaw??0;for(const b of s.entry)capture(b);s.contact.begin();}}
    else{s.prev=s.current;s.current=clamp(1-u.getupT/Math.max(.001,s.start));}
    s.remaining=u.getupT;s.active=true;
  }
  apply(u:GetupVisualUnit,alpha:number,hunch=0) {
    const s=this.tracks.get(u),r=u.rig;
    if(!s?.active || (!s.exiting&&u.getupT<=0) || u.downT>0 || !u.alive || u.rag || u.dodgeT>0 || u.slamT>0 || (u.flipDur>0&&(u.y??0)>.06) ||
      !u.limbs.torso.attached || (!u.limbs.leftLeg.attached&&!u.limbs.rightLeg.attached) || nodes(r).some((n,i)=>n!==s.nodes[i])) return;
    for(const b of s.saved) { b.p.copy(b.node.position);b.q.copy(b.node.quaternion);b.order=b.node.rotation.order; }
    this.applied.push(s);
    if(s.exiting){
      // Seed against the first live rendered root, which may change when the
      // simulation clears its dump flags. Never retain the old baseline bob.
      if(!s.exitRootReady){s.rootDelta.set(0,s.exit[0].p.y-r.root.position.y,0);s.exitRootReady=true;}
      const blend=smooth(0,.06,s.exitPrev+(s.exitNow-s.exitPrev)*clamp(alpha));
      for(let i=0;i<s.saved.length;i++){
        const b=s.saved[i];if((i>0&&!b.node.parent)||!attached(u,i,b.node))continue;
        const own=owner(u,i,b.node);
        if(((i>=3&&i<=8)||own==='leftArm'||own==='rightArm')&&((u.left?.kind??'idle')!=='idle'||(u.right?.kind??'idle')!=='idle'))continue;
        if((own==='leftLeg'||own==='rightLeg')&&((u.leftKick?.kind??'idle')!=='idle'||(u.rightKick?.kind??'idle')!=='idle'))continue;
        if(i===0){this.yawDelta.setFromAxisAngle(this.up,(u.yaw??0)-s.exitYaw);this.rootTarget.copy(s.exit[i].q).premultiply(this.yawDelta);b.node.quaternion.copy(this.rootTarget).slerp(b.q,blend);}
        else b.node.quaternion.copy(s.exit[i].q).slerp(b.q,blend);
        if(i>0)b.node.position.copy(s.exit[i].p).lerp(b.p,blend);
      }
      r.root.position.addScaledVector(s.rootDelta,1-blend);r.root.updateWorldMatrix(true,true);return;
    }
    const t=s.prev+(s.current-s.prev)*clamp(alpha),p=sampleGetup(t);
    r.root.updateWorldMatrix(true,true);
    // Correct only the rendered double-added two-stage pelvis/torso curves.
    // Simulation poseKnock remains untouched for hit selection.
    const g=clamp(1-s.start*(1-t)/Math.max(.05,u.getupMax??s.start));
    if(u.flatKnock){
      const sit=smooth(0,.45,g),stand=smooth(.45,1,g);
      r.pelvis.rotation.x=THREE.MathUtils.lerp(THREE.MathUtils.lerp(Math.PI*.5,-.92,sit),.04,stand);
      r.torso.rotation.x=THREE.MathUtils.lerp(THREE.MathUtils.lerp(.02,.42,sit),hunch,stand);
      // Use the actual downed .58 height, not .2+.58 from the old sum.
      r.pelvis.position.y=THREE.MathUtils.lerp(.58,u.limbs.leftLeg.attached&&u.limbs.rightLeg.attached?.95:.86,stand);
    }else if(u.flipGetup){
      const press=smooth(0,.46,g),stand=smooth(.46,1,g);
      r.pelvis.rotation.x=THREE.MathUtils.lerp(THREE.MathUtils.lerp(.02,-.28,press),.04,stand);
      r.torso.rotation.x=THREE.MathUtils.lerp(THREE.MathUtils.lerp(.04,.18,press),hunch,stand);
      r.pelvis.position.y=THREE.MathUtils.lerp(THREE.MathUtils.lerp(.42,.48,press),u.limbs.leftLeg.attached&&u.limbs.rightLeg.attached?.95:.86,stand);
    }
    const oneLeg=!(u.limbs.leftLeg.attached&&u.limbs.rightLeg.attached),strength=oneLeg?.65:1;
    r.pelvis.rotation.x += .14*p.gather-.10*p.kick+.07*p.land;
    r.torso.rotation.x += .16*p.gather-.10*p.kick+.08*p.land;
    // Avoid an arbitrary leftward roll during a recovery facing any heading.
    if(u.limbs.head.attached&&r.head.parent) r.head.rotation.x += .09*p.gather-.06*p.kick;
    for(const side of ['left','right'] as const) {
      const trailing=side==='right'?.86:1;
      if(u.limbs[`${side}Leg`].attached) {
        addHangingPose(side==='left'?r.leftLeg:r.rightLeg,side,{forward:strength*(.38*p.gather-.18*p.kick+.18*p.land)*trailing});
        addHangingPose(side==='left'?r.leftShin:r.rightShin,side,{forward:strength*(-.46*p.gather+.15*p.kick-.22*p.land)*trailing});
      }
      if(u.limbs[`${side}Arm`].attached) {
        addHangingPose(side==='left'?r.leftArm:r.rightArm,side,{forward:.16*p.gather-.22*p.kick,outward:.10*p.kick});
        addHangingPose(side==='left'?r.leftFore:r.rightFore,side,{forward:.12*p.gather});
      }
    }
    // Seed the complete local pose from the actual down pose to avoid snapping
    // when getupMax and the current timer do not start at the same value.
    if(s.hasDown){const enter=smooth(0,.18,t);for(let i=0;i<s.saved.length;i++){
      const b=s.saved[i];if((i>0&&!b.node.parent)||!attached(u,i,b.node))continue;
      if(i===0){this.yawDelta.setFromAxisAngle(this.up,(u.yaw??0)-s.entryYaw);this.rootTarget.copy(s.entry[i].q).premultiply(this.yawDelta);b.node.quaternion.slerp(this.rootTarget,1-enter);}
      else b.node.quaternion.slerp(s.entry[i].q,1-enter);
      if(i>0)b.node.position.lerp(s.entry[i].p,1-enter);
    }}
    r.root.updateWorldMatrix(true,true);

    // Preserve the actual down support at entry, then let the body bear
    // weight while the shared carriage keeps equipment off the floor.
    const ground=(u.y??0)+.025;
    const support=s.hasDown&&Number.isFinite(s.downLow)?THREE.MathUtils.lerp(s.downLow,ground,smooth(0,.18,t)):ground;
    if(!Number.isFinite(s.contact.measureLowest()))r.root.position.y+=strength*p.hop;
    else s.contact.solve({floorY:support+strength*p.hop,allowArms:true,weight:smooth(0,.18,t),phase:.4,
      rollAxis:{x:Math.cos(u.yaw??0),y:0,z:-Math.sin(u.yaw??0)},referenceAxis:{x:Math.cos(s.entryYaw),y:0,z:-Math.sin(s.entryYaw)},facingYaw:u.yaw??0,
      leftAttached:u.limbs.leftArm.attached,rightAttached:u.limbs.rightArm.attached});
    r.root.updateWorldMatrix(true,true);
    s.rootDelta.copy(r.root.position).sub(s.saved[0].p);for(const b of s.last)capture(b);s.hasLast=true;s.lastYaw=u.yaw??0;
  }
  restore() {
    for(let i=this.applied.length-1;i>=0;i--) { const s=this.applied[i];for(const b of s.saved){b.node.position.copy(b.p);b.node.rotation.order=b.order;b.node.quaternion.copy(b.q);}s.nodes[0].updateWorldMatrix(true,true); }
    this.applied.length=0;
  }
}
