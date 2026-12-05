/**
 * Canonical character-space rig contract.
 * Character +Z is forward, +Y is up, +X is the internal right socket.
 * Chase view right is internal -X. UI/input conversion lives in types.ts.
 * Articulated limbs rest down local -Y. Callers describe intent; this module
 * alone converts forward/outward intent to Euler signs or local quaternions.
 */
import * as THREE from "three";

export type RigSide = "left" | "right";
export type KneePole = "forward" | "backward";

export interface HangingPose {
  forward: number;
  outward?: number;
  twist?: number;
}

/** Anatomical leg intent. Positive stride points the thigh toward character +Z;
 * positive knee bends the shin back under a forward knee. */
export interface LegPose {
  stride: number;
  knee: number;
  outward?: number;
}

export interface PlanarChain {
  proximalX: number;
  distalX: number;
  kneePoleZ: 1 | -1;
  knee: { down: number; forward: number };
  end: { down: number; forward: number };
}

export const HANG = new THREE.Vector3(0, -1, 0);
export const CHAR_FWD = new THREE.Vector3(0, 0, 1);
export const CHAR_RIGHT = new THREE.Vector3(1, 0, 0);

export function sideSign(side: RigSide) {
  return side === "right" ? 1 : -1;
}

export function forwardSwingX(radTowardFwd: number) {
  return -radTowardFwd;
}

export function armOutZ(side: RigSide, amount: number) {
  return sideSign(side) * amount;
}

export function hangingEuler(side: RigSide, pose: HangingPose) {
  return {
    x: forwardSwingX(pose.forward),
    y: sideSign(side) * (pose.twist ?? 0),
    z: armOutZ(side, pose.outward ?? 0),
  };
}

export function applyHangingPose(
  bone: THREE.Object3D | undefined,
  side: RigSide,
  pose: HangingPose,
) {
  if (!bone) return;
  const e = hangingEuler(side, pose);
  bone.rotation.order = "XYZ";
  bone.rotation.set(e.x, e.y, e.z);
}

export function legEuler(side: RigSide, pose: LegPose) {
  const hip = hangingEuler(side, {
    forward: pose.stride,
    outward: pose.outward ?? 0,
  });
  return { hip, shinX: Math.max(0, pose.knee) };
}

export function applyLegPose(
  hip: THREE.Object3D | undefined,
  shin: THREE.Object3D | undefined,
  side: RigSide,
  pose: LegPose,
) {
  const e = legEuler(side, pose);
  if (hip) {
    hip.rotation.order = "XYZ";
    hip.rotation.set(e.hip.x, e.hip.y, e.hip.z);
  }
  if (shin) {
    shin.rotation.order = "XYZ";
    shin.rotation.set(e.shinX, 0, 0);
  }
}

/** Contact-aware correction: authored swing remains intact while stance blends
 * toward an exact two-bone floor target. This is the locomotion IK boundary. */
export function applyGroundedLegPose(
  hip: THREE.Object3D | undefined,
  shin: THREE.Object3D | undefined,
  side: RigSide,
  pose: LegPose & { contact: number; lift: number },
  drop = 0.86,
) {
  const authored = legEuler(side, pose);
  const planted = plantFoot(0.52, 0.5, Math.max(0.58, drop - pose.lift), pose.stride);
  const k = THREE.MathUtils.clamp(pose.contact, 0, 1) * 0.82;
  if (hip) {
    hip.rotation.order = "XYZ";
    hip.rotation.set(
      THREE.MathUtils.lerp(authored.hip.x, planted.thighX, k),
      authored.hip.y,
      authored.hip.z,
    );
  }
  if (shin) {
    shin.rotation.order = "XYZ";
    shin.rotation.set(THREE.MathUtils.lerp(authored.shinX, planted.shinX, k), 0, 0);
  }
}

export function addHangingPose(
  bone: THREE.Object3D | undefined,
  side: RigSide,
  pose: Partial<HangingPose>,
) {
  if (!bone) return;
  const e = hangingEuler(side, {
    forward: pose.forward ?? 0,
    outward: pose.outward,
    twist: pose.twist,
  });
  bone.rotation.x += e.x;
  bone.rotation.y += e.y;
  bone.rotation.z += e.z;
}

export function shoulderDownZ(side: RigSide, amount: number) {
  return side === "right" ? -amount : amount;
}

export function leanIntoMove(fwdLocal: number, sideLocal: number) {
  return {
    pitch: THREE.MathUtils.clamp(fwdLocal * 0.12, -0.35, 0.45),
    roll: THREE.MathUtils.clamp(-sideLocal * 0.1, -0.28, 0.28),
  };
}

export function rotateHangByX(x: number) {
  const c = Math.cos(x);
  const s = Math.sin(x);
  return { x: 0, y: -c, z: -s };
}

export function chainEndpoint(
  proximalLen: number,
  distalLen: number,
  proximalX: number,
  distalX: number,
) {
  const kneeDown = Math.cos(proximalX) * proximalLen;
  const kneeForward = -Math.sin(proximalX) * proximalLen;
  const totalX = proximalX + distalX;
  return {
    knee: { down: kneeDown, forward: kneeForward },
    end: {
      down: kneeDown + Math.cos(totalX) * distalLen,
      forward: kneeForward - Math.sin(totalX) * distalLen,
    },
  };
}

/** Exact two-bone solution in character Y/Z. Inputs use positive down and +Z forward. */
export function solvePlanarTwoBone(
  proximalLen: number,
  distalLen: number,
  drop: number,
  forward: number,
  pole: KneePole = "forward",
): PlanarChain {
  const rawDistance = Math.hypot(drop, forward);
  const minDistance = Math.abs(proximalLen - distalLen) + 1e-5;
  const maxDistance = proximalLen + distalLen - 1e-5;
  const distance = THREE.MathUtils.clamp(rawDistance, minDistance, maxDistance);
  const targetAngle = Math.atan2(forward, drop);
  const hipOffset = Math.acos(
    THREE.MathUtils.clamp(
      (proximalLen * proximalLen + distance * distance - distalLen * distalLen) /
        (2 * proximalLen * distance),
      -1,
      1,
    ),
  );
  const proximalForwardAngle = targetAngle + (pole === "forward" ? hipOffset : -hipOffset);
  const kneeForward = Math.sin(proximalForwardAngle) * proximalLen;
  const kneeDown = Math.cos(proximalForwardAngle) * proximalLen;
  const distalForwardAngle = Math.atan2(forward - kneeForward, drop - kneeDown);
  const proximalX = forwardSwingX(proximalForwardAngle);
  const distalX = forwardSwingX(distalForwardAngle) - proximalX;
  const solved = chainEndpoint(proximalLen, distalLen, proximalX, distalX);
  return {
    proximalX,
    distalX,
    kneePoleZ: pole === "forward" ? 1 : -1,
    ...solved,
  };
}

export function plantFoot(thighLen: number, shinLen: number, drop: number, reachZ: number) {
  const solved = solvePlanarTwoBone(thighLen, shinLen, drop, reachZ, "forward");
  return {
    thighX: solved.proximalX,
    shinX: solved.distalX,
    kneePoleZ: solved.kneePoleZ,
    end: solved.end,
  };
}

export function applyPlanarChain(
  proximal: THREE.Object3D | undefined,
  distal: THREE.Object3D | undefined,
  side: RigSide,
  chain: Pick<PlanarChain, "proximalX" | "distalX">,
  outward = 0,
) {
  if (proximal) proximal.rotation.set(chain.proximalX, 0, armOutZ(side, outward));
  if (distal) distal.rotation.set(chain.distalX, 0, 0);
}

export interface TwoBoneVectors {
  joint: THREE.Vector3;
  end: THREE.Vector3;
  proximalDir: THREE.Vector3;
  distalDir: THREE.Vector3;
  reachable: boolean;
}

/** Pure world-space two-bone solve with an explicit bend pole. */
export function solveTwoBoneVectors(
  origin: THREE.Vector3,
  target: THREE.Vector3,
  pole: THREE.Vector3,
  proximalLen: number,
  distalLen: number,
): TwoBoneVectors {
  const toward = target.clone().sub(origin);
  const rawDistance = toward.length();
  if (rawDistance < 1e-7) toward.copy(CHAR_FWD);
  else toward.multiplyScalar(1 / rawDistance);
  const minDistance = Math.abs(proximalLen - distalLen) + 1e-5;
  const maxDistance = proximalLen + distalLen - 1e-5;
  const distance = THREE.MathUtils.clamp(rawDistance || minDistance, minDistance, maxDistance);
  const projectedEnd = origin.clone().addScaledVector(toward, distance);
  const poleDir = pole.clone().sub(origin);
  poleDir.addScaledVector(toward, -poleDir.dot(toward));
  if (poleDir.lengthSq() < 1e-8) {
    poleDir.crossVectors(
      toward,
      Math.abs(toward.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : CHAR_RIGHT,
    );
  }
  poleDir.normalize();
  const along =
    (proximalLen * proximalLen - distalLen * distalLen + distance * distance) / (2 * distance);
  const height = Math.sqrt(Math.max(0, proximalLen * proximalLen - along * along));
  const joint = origin.clone().addScaledVector(toward, along).addScaledVector(poleDir, height);
  return {
    joint,
    end: projectedEnd,
    proximalDir: joint.clone().sub(origin).normalize(),
    distalDir: projectedEnd.clone().sub(joint).normalize(),
    reachable: rawDistance >= minDistance && rawDistance <= maxDistance,
  };
}

const _dir = new THREE.Vector3();
const _inv = new THREE.Quaternion();
const _q = new THREE.Quaternion();
const _origin = new THREE.Vector3();
const _target = new THREE.Vector3();

export function pointBoneAt(bone: THREE.Object3D, worldDir: THREE.Vector3) {
  if (!bone.parent || worldDir.lengthSq() < 1e-8) return;
  bone.parent.updateWorldMatrix(true, false);
  bone.parent.getWorldQuaternion(_q);
  _inv.copy(_q).invert();
  _dir.copy(worldDir).normalize().applyQuaternion(_inv).normalize();
  bone.quaternion.setFromUnitVectors(HANG, _dir);
}

export function pointArmAt(arm: THREE.Object3D, worldDir: THREE.Vector3) {
  pointBoneAt(arm, worldDir);
}

export function aimTwoBoneAt(
  proximal: THREE.Object3D,
  distal: THREE.Object3D,
  targetWorld: THREE.Vector3,
  poleWorld: THREE.Vector3,
  proximalLen: number,
  distalLen: number,
) {
  if (!proximal.parent) return false;
  proximal.parent.updateWorldMatrix(true, false);
  proximal.parent.getWorldPosition(_origin);
  const solved = solveTwoBoneVectors(_origin, targetWorld, poleWorld, proximalLen, distalLen);
  pointBoneAt(proximal, solved.proximalDir);
  proximal.updateWorldMatrix(true, true);
  _target.copy(solved.distalDir);
  pointBoneAt(distal, _target);
  return solved.reachable;
}

/** Developer calibration pose. It is opt-in and never runs in normal play. */
export function applyCalibPose(rig: {
  pelvis: THREE.Object3D;
  torso: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  leftFore?: THREE.Object3D;
  rightFore?: THREE.Object3D;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  leftShin?: THREE.Object3D;
  rightShin?: THREE.Object3D;
  head?: THREE.Object3D;
}) {
  const lean = leanIntoMove(1, 0);
  rig.pelvis.rotation.set(lean.pitch, 0, 0);
  rig.torso.rotation.set(0.08, 0, 0);
  if (rig.head) rig.head.rotation.set(-0.06, 0, 0);
  applyHangingPose(rig.leftArm, "left", { forward: 0.15, outward: 1.15 });
  applyHangingPose(rig.leftFore, "left", { forward: 0.2 });
  applyHangingPose(rig.rightArm, "right", { forward: 1.35, outward: 0.08 });
  applyHangingPose(rig.rightFore, "right", { forward: 0.15 });
  const plant = plantFoot(0.52, 0.5, 0.9, 0.12);
  if (rig.leftLeg) rig.leftLeg.rotation.set(plant.thighX, 0, armOutZ("left", 0.08));
  if (rig.leftShin) rig.leftShin.rotation.set(plant.shinX, 0, 0);
  applyHangingPose(rig.rightLeg, "right", { forward: 0.55, outward: 0.08 });
  applyHangingPose(rig.rightShin, "right", { forward: 0.7 });
}

export const CALIB_BANNER = "CALIB  VIEW-L / VIEW-R  +Z FORWARD  KNEES +Z";
