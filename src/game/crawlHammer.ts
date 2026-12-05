import type { Mesh, Object3D } from "three";
import type { RobotRig } from "./robot";
import { applyHangingPose, sideSign } from "./rig";

export type CrawlHammerSide = "left" | "right";

/** The side face of the torso-only roll collision shape. */
export function torsoSideSpan(kind: string) {
  return kind === "delta" ? 0.86 : 0.5;
}
type HammerPhase = { kind: string; hammer: boolean; t: number };

function priority(attached: boolean, arm: HammerPhase) {
  if (!attached || !arm.hammer) return 0;
  return arm.kind === "press" ? 1 : arm.kind === "wind" || arm.kind === "heavy" ? 2 : 0;
}

export function crawlHammerSide(leftOn: boolean, left: HammerPhase, rightOn: boolean, right: HammerPhase): CrawlHammerSide | null {
  const l = priority(leftOn, left);
  const r = priority(rightOn, right);
  if (!(l || r)) return null;
  if (l === r) return left.t >= right.t ? "left" : "right";
  return l > r ? "left" : "right";
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (value: number) => {
  const x = Math.max(0, Math.min(1, value));
  return x * x * (3 - 2 * x);
};

const GRATE = 0.035;
export function visibleMinY(root: Object3D) {
  root.updateWorldMatrix(true, true);
  let lowest = Infinity;
  root.traverseVisible(node => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bounds = geo.boundingBox;
    if (!bounds) return;
    const m = node.matrixWorld.elements;
    const y = m[13] + m[1] * (m[1] < 0 ? bounds.max.x : bounds.min.x) +
      m[5] * (m[5] < 0 ? bounds.max.y : bounds.min.y) +
      m[9] * (m[9] < 0 ? bounds.max.z : bounds.min.z);
    lowest = Math.min(lowest, y);
  });
  return lowest;
}

/** Put the hammer's existing shoulder-X spin on a horizontal plane.
 * +Z roll raises the right shoulder, leaving the left arm below to brace.
 * The heavy pose still uses the normal arm keys and contact socket. */
export function poseCrawlHammer(
  rig: RobotRig, side: CrawlHammerSide, kind: string, t: number, dumpDur: number,
  canBrace: boolean, lonePelvisHeight?: number,
) {
  const bank = kind === "press" ? ease(t / 0.14)
    : kind === "heavy" ? 1 - ease((t / dumpDur - 0.58) / 0.42)
    : 1;
  if (bank <= 0 && kind !== "heavy") return;
  const sign = sideSign(side);
  const { pelvis, torso, hips } = rig;
  pelvis.rotation.order = "XYZ";
  pelvis.rotation.set(
    mix(pelvis.rotation.x, 0, bank),
    mix(pelvis.rotation.y, 0, bank),
    mix(pelvis.rotation.z, sign * Math.PI * 0.5, bank),
  );
  torso.rotation.set(
    mix(torso.rotation.x, 0, bank),
    mix(torso.rotation.y, 0, bank),
    mix(torso.rotation.z, 0, bank),
  );

  const hammer = side === "left" ? rig.leftArm : rig.rightArm;
  const hammerFore = side === "left" ? rig.leftFore : rig.rightFore;
  if (kind === "wind") {
    // Cant away from wide donor chest plating. Keep the same spin channel and rate.
    hammer.rotation.z = sign * 0.20;
  } else if (kind === "heavy") {
    // After impact fold the hammer up before rolling back onto the belly.
    // The active contact window still uses the original dump keys.
    const tuck = ease((t / dumpDur - 0.45) / 0.27);
    applyHangingPose(hammer, side, {
      forward: mix(-hammer.rotation.x, 2.45, tuck),
      outward: mix(sign * hammer.rotation.z, 0.13, tuck),
      twist: mix(sign * hammer.rotation.y, 0.05, tuck),
    });
    applyHangingPose(hammerFore, side, {
      forward: mix(-hammerFore.rotation.x, 0.55, tuck),
      outward: mix(sign * hammerFore.rotation.z, 0, tuck),
    });
  }
  const lowerSide = side === "left" ? "right" : "left";
  const lower = lowerSide === "left" ? rig.leftArm : rig.rightArm;
  const fore = lowerSide === "left" ? rig.leftFore : rig.rightFore;
  const shoulderWidth = Math.abs(rig.sockets[lowerSide === "left" ? "leftArm" : "rightArm"]?.position.x ?? 0);
  const upperWidth = Math.abs(rig.sockets[side === "left" ? "leftArm" : "rightArm"]?.position.x ?? 0);
  const support = Math.max(shoulderWidth, upperWidth, 0.3) * pelvis.scale.x;
  // Chassis rides on its lower shoulder, rather than translating with the blade.
  // A lone hammer banks on the same low torso face as the armless roll.
  // The exposed shoulder can sink into the grate; the overhead arm remains high.
  pelvis.position.y = mix(pelvis.position.y, lonePelvisHeight ?? support + 0.075, bank);
  pelvis.position.x *= 1 - bank;
  if (hips) hips.rotation.y = 0;
  if (canBrace) {
    const reach = 0.28;
    // Plant the lower arm without a pulling cycle, even during knockback.
    applyHangingPose(lower, lowerSide, {
      forward: mix(-lower.rotation.x, 0.62, bank),
      outward: mix(sideSign(lowerSide) * lower.rotation.z, 0.02 + 0.11 * reach, bank),
      twist: mix(sideSign(lowerSide) * lower.rotation.y, 0, bank),
    });
    applyHangingPose(fore, lowerSide, {
      forward: mix(-fore.rotation.x, 0.46 - reach * 0.34, bank),
      outward: mix(sideSign(lowerSide) * fore.rotation.z, 0.03, bank),
      twist: mix(sideSign(lowerSide) * fore.rotation.y, 0, bank),
    });
    if (bank >= 0.96) {
      const ground = GRATE + 0.015;
      // Fit the actual graft geometry: a Delta fist and a Jabber hand
      // need different clearance. This runs only for the bracing forearm.
      const armSign = sideSign(lowerSide);
      const authored = armSign * lower.rotation.z;
      for (let n = 0; n < 3; n++) {
        const delta = visibleMinY(fore) - ground;
        if (Math.abs(delta) < 0.002 || !Number.isFinite(delta)) break;
        lower.rotation.z = armSign * Math.max(authored - 0.48, Math.min(authored + 0.42,
          armSign * lower.rotation.z + delta / (0.78 * rig.root.scale.x)));
      }
    }
  }
}
