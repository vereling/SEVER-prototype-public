import * as THREE from "three";
import { locomotionRadiansPerMeter, sampleLocomotion, type LocomotionLegPose, type LocomotionPose } from "./locomotion.ts";
import { applyGroundedLegPose, solveTwoBoneVectors, type RigSide } from "./rig.ts";

const wrap = (x: number) => ((x % 1) + 1) % 1;
const angle = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
// Match the accepted run's ground covered per cycle; actual walking speed
// supplies the slower playback. Direction projection belongs to the run track.
export const walkCycleMeters = (_heading: number) => 2 * Math.PI / locomotionRadiansPerMeter(1);
export interface WalkLeg extends LocomotionLegPose {
  side: RigSide; footX: number; footZ: number; drop: number;
  runWeight: number; runPose?: LocomotionLegPose;
}
export interface WalkPose extends LocomotionPose { left: WalkLeg; right: WalkLeg }

/** Tracks distance only. No world foot anchors, rig writes, or run/action clock changes. */
export class WalkCycle {
  phase = 0;
  heading = 0;
  weight = 0;
  private ready = false;
  private x = 0;
  private z = 0;
  update(x: number, z: number, yaw: number, dt: number, moving: boolean) {
    if (dt <= 0) return;
    const dx = x - this.x, dz = z - this.z;
    const distance = Math.hypot(dx, dz);
    const advancing = moving && distance > dt * 0.03 && distance <= 1;
    if (!this.ready || distance > 1) {
      this.ready = true;
      this.phase = 0;
      this.weight = 0;
      this.heading = 0;
    } else if (advancing) {
      const target = angle(Math.atan2(dx, dz) - yaw);
      this.heading = this.weight < 0.01 ? target : angle(this.heading + angle(target - this.heading) * (1 - Math.exp(-18 * dt)));
      this.phase = wrap(this.phase + distance / walkCycleMeters(this.heading));
    }
    this.weight += ((advancing ? 1 : 0) - this.weight) * (1 - Math.exp(-18 * dt));
    this.x = x; this.z = z;
  }
}

export function sampleWalkPose(phase: number, heading: number, speed01 = 1, player = true): WalkPose {
  const lateral = Math.sin(heading), forward = Math.cos(heading);
  const run = sampleLocomotion("run", phase, heading, speed01);
  const support = Math.sin(phase * Math.PI * 2);
  const base = sampleNeutralPose(player);
  const leg = (side: RigSide): WalkLeg => ({
    ...base[side], ...run[side], runWeight: 1, runPose: run[side],
  });
  // Reuse the run's legs and body motion, preserving role-specific arm carriage.
  // Neutral foot targets are only for the rest endpoint, never a moving path.
  return {
    ...run, left: leg("left"), right: leg("right"),
    leftArm: player ? { ...base.leftArm, forward: base.leftArm.forward - support * 0.035 * forward * speed01 } :
      enemyArmCarriage(run.left.drive * (1 - Math.abs(lateral) * 0.7)),
    rightArm: player ? { ...base.rightArm, forward: base.rightArm.forward + support * 0.035 * forward * speed01 } :
      enemyArmCarriage(run.right.drive * (1 - Math.abs(lateral) * 0.7)),
  };
}

/** v0.52.2 / dbc6bafe ordinary poseArm carriage, in the unchanged rig convention. */
export function enemyArmCarriage(gait = 0) {
  return { forward: -(0.34 + gait * 0.18), outward: 0.22 + Math.abs(gait) * 0.06,
    twist: 0.05 + gait * 0.04, foreForward: 1.22 - gait * 0.12, foreOutward: 0 };
}

/** Relaxed readiness, selected by player identity, not the grafted body/caste. */
export function sampleNeutralPose(player = true): WalkPose {
  const base = sampleLocomotion("walk", 0, 0, 0);
  const leg = (right: boolean): WalkLeg => ({
    side: right ? "right" : "left", runWeight: 0,
    stride: 0, knee: 0.1, outward: 0, lift: 0, contact: 1, drive: 0,
    moment: "contact", footX: (right ? 1 : -1) * (player ? 0.08 : 0.02),
    footZ: (right ? -1 : 1) * (player ? 0.07 : 0.025), drop: 0.975,
  });
  const arm = () => enemyArmCarriage();
  return { ...base, left: leg(false), right: leg(true), leftArm: arm(), rightArm: arm(),
    rootY: 0, compression: 0, lateralWeight: 0, pelvisPitch: 0, pelvisYaw: 0, pelvisRoll: 0,
    torsoPitch: player ? 0.015 : 0, torsoYaw: 0, torsoRoll: 0,
    headPitch: 0, headYaw: 0, headRoll: 0 };
}

/** The entire walk settles into its role's stance, including reach and knee height. */
export function settleWalkPose(pose: WalkPose, weight: number, player = true): WalkPose {
  const rest = sampleNeutralPose(player), w = THREE.MathUtils.clamp(weight, 0, 1);
  const mix = <T extends object>(a: T, b: T): T => Object.fromEntries(
    Object.entries(a).map(([key, value]) => [key, typeof value === "number"
      ? THREE.MathUtils.lerp(value, (b as Record<string, number>)[key], w)
      : (b as Record<string, unknown>)[key]]),
  ) as T;
  return { ...mix(rest, pose),
    left: { ...mix(rest.left, pose.left), runPose: pose.left.runPose },
    right: { ...mix(rest.right, pose.right), runPose: pose.right.runPose },
    leftArm: mix(rest.leftArm, pose.leftArm), rightArm: mix(rest.rightArm, pose.rightArm) };
}

const origin = new THREE.Vector3();
const pole = new THREE.Vector3(0, 0, 1);
const hang = new THREE.Vector3(0, -1, 0);
const sole = new THREE.Vector3(0, -0.5, 0.02);
/** Walking's only leg writer; caller excludes sprint/combat. Moving legs use
 * the accepted run application. Only the rest endpoint uses neutral stance IK. */
export function applyWalkLegPose(hip: THREE.Object3D, shin: THREE.Object3D, pose: WalkLeg, weight = 1, root?: THREE.Object3D) {
  const running = pose.runPose;
  const w = THREE.MathUtils.clamp(pose.runWeight * weight, 0, 1);
  if (running && w >= 1 - 1e-6) {
    applyGroundedLegPose(hip, shin, pose.side, running, 0.82);
    return;
  }
  const upper = shin.position.length(), lower = sole.length();
  const drop = THREE.MathUtils.lerp(upper + lower - 0.002, pose.drop, weight);
  const target = new THREE.Vector3(pose.footX * weight, -drop, pose.footZ * weight);
  const bend = pole.clone();
  if (root && hip.parent) {
    root.updateWorldMatrix(true, true);
    const hipInRoot = root.worldToLocal(hip.getWorldPosition(new THREE.Vector3()));
    target.set(hip.parent.position.x + pose.footX * weight,
      hipInRoot.y - drop, pose.footZ * weight);
    root.localToWorld(target);
    hip.parent.worldToLocal(target).sub(hip.position);
    // The bend pole follows character forward, not the pelvis's counter-twist.
    bend.set(hipInRoot.x, hipInRoot.y, hipInRoot.z + 1);
    root.localToWorld(bend);
    hip.parent.worldToLocal(bend).sub(hip.position);
  }
  const solved = solveTwoBoneVectors(origin, target, bend, upper, lower);
  hip.quaternion.setFromUnitVectors(hang, solved.proximalDir);
  const distal = solved.distalDir.clone().applyQuaternion(hip.quaternion.clone().invert());
  shin.quaternion.setFromUnitVectors(sole.clone().normalize(), distal);
  if (running && w > 0) {
    const restHip = hip.quaternion.clone(), restShin = shin.quaternion.clone();
    applyGroundedLegPose(hip, shin, pose.side, running, 0.82);
    hip.quaternion.slerpQuaternions(restHip, hip.quaternion.clone(), w);
    shin.quaternion.slerpQuaternions(restShin, shin.quaternion.clone(), w);
  }
}
