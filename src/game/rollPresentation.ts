/** Authored full-body roll, confined to a reversible presentation transaction.
 * Combat deliberately keeps poseDodge/syncRoot's existing simulation pose.
 * No motion, input, immunity, damage or action clock is owned by this module.
 */
import * as THREE from "three";
import type { RobotRig } from "./robot.ts";
import type { LimbId } from "./types.ts";
import { RollContact } from "./rollContact.ts";
import { applyHangingPose } from "./rig.ts";

export interface RollVisualUnit {
  rig: RobotRig;
  yaw: number;
  y?: number;
  dodgeT: number;
  rollDx: number;
  rollDz: number;
  alive: boolean;
  limbs: Record<LimbId, { attached: boolean; arm?: string }>;
  slamT: number;
  downT: number;
  getupT: number;
  flipGetup: boolean;
  rag?: unknown;
  left: { kind: string };
  right: { kind: string };
  leftKick: { kind: string };
  rightKick: { kind: string };
}

const TAU = Math.PI * 2;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
function smooth(a: number, b: number, t: number) {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
}
/** Nearly constant carriage speed, with zero-speed rounded endpoints. Unlike
 * cubic easing this avoids a 1.5x angular-speed spike while folding the arms. */
function carryEnter(t: number) {
  const x=clamp(t/.10), edge=.10;
  if(x<edge)return x*x/(2*edge*(1-edge));
  if(x>1-edge)return 1-(1-x)*(1-x)/(2*edge*(1-edge));
  return (x-edge*.5)/(1-edge);
}
function tuck(t: number) {
  return smooth(0, 0.25, t) * (1 - smooth(0.48, 0.89, t));
}

export interface RollSample {
  turn: number; curl: number; trailingCurl: number; shoulder: number;
  plant: number; settle: number; weight: number;
}
export function makeRollSample(): RollSample {
  return { turn: 0, curl: 0, trailingCurl: 0, shoulder: 0, plant: 0, settle: 0, weight: 0 };
}
/** Continuous angular velocity: gather, accelerate through the tuck, decelerate
 * to a low plant before the existing 400ms chain window. Not per-key easing.
 * The 580ms duration is supplied by the engine, never replaced here.
 */
export function sampleRoll(phase: number, out = makeRollSample()): RollSample {
  const t = clamp(Number.isFinite(phase) ? phase : 0);
  const spin = clamp((t - 0.025) / 0.70);
  out.turn = 0.95 * (spin - Math.sin(TAU * spin) / TAU) + 0.05 * smooth(0.55, 0.94, t);
  out.curl = tuck(t);
  out.trailingCurl = tuck(t - 0.045); // ~26ms of hip/leg follow-through.
  out.shoulder = smooth(0, 0.15, t) * (1 - smooth(0.45, 0.83, t));
  out.plant = smooth(0.54, 0.71, t) * (1 - smooth(0.73, 0.96, t));
  out.settle = smooth(0.72, 0.84, t) * (1 - smooth(0.84, 1, t));
  out.weight = smooth(0, 0.085, t) * (1 - smooth(0.78, 1, t));
  return out;
}

type Snap = { node: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; order: THREE.EulerOrder };
function snap(node: THREE.Object3D): Snap {
  return { node, p: node.position.clone(), q: node.quaternion.clone(), order: node.rotation.order };
}
function capture(s: Snap) {
  s.p.copy(s.node.position); s.q.copy(s.node.quaternion); s.order = s.node.rotation.order;
}
function restore(s: Snap) {
  s.node.position.copy(s.p); s.node.rotation.order = s.order; s.node.quaternion.copy(s.q);
}
function nodes(r: RobotRig) {
  return [r.root, r.pelvis, r.hips, r.torso, r.head, r.leftArm, r.leftFore,
    r.rightArm, r.rightFore, r.leftLeg, r.leftShin, r.rightLeg, r.rightShin];
}
/** Extra shoulder mounts and shield plates belong to their arm, not legs. */
function visualPart(u: RollVisualUnit, i: number, node: THREE.Object3D) {
  if (i === 4) return "head";
  if (i === 5 || i === 6) return "leftArm";
  if (i === 7 || i === 8) return "rightArm";
  if (i === 9 || i === 10) return "leftLeg";
  if (i === 11 || i === 12) return "rightLeg";
  if (i >= 13 && node === u.rig.leftArm.parent) return "leftArm";
  if (i >= 13 && node === u.rig.rightArm.parent) return "rightArm";
  if (i >= 13) for (let n: THREE.Object3D | null = node; n; n = n.parent) {
    if (n === u.rig.leftArm) return "leftArm";
    if (n === u.rig.rightArm) return "rightArm";
  }
  return null;
}
interface Track {
  prev: number; current: number; duration: number; yaw: number; side: number; back: boolean;
  saved: Snap[]; entry: Snap[]; last: Snap[]; hasLast: boolean;
  exitPrev: number; exitNow: number; exiting: boolean; exitRootReady: boolean; rootDelta: THREE.Vector3; exitFrom: Snap[]; contact: RollContact;
  sample: RollSample; axis: THREE.Vector3; q: THREE.Quaternion; facing: THREE.Quaternion;
  pivot: THREE.Vector3; offset: THREE.Vector3; active: boolean;
}

export class RollPresentation {
  private tracks = new WeakMap<object, Track>();
  private applied: Track[] = [];

  private track(u: RollVisualUnit, checkGeometry = false) {
    let s = this.tracks.get(u);
    const r = u.rig;
    // Compare identities directly: a graft can replace an arm without changing
    // the number of bones. No whole-rig traversal or allocation in steady state.
    if (s && s.saved[0].node === r.root && s.saved[1].node === r.pelvis &&
        s.saved[2].node === r.hips && s.saved[3].node === r.torso && s.saved[4].node === r.head &&
        s.saved[5].node === r.leftArm && s.saved[6].node === r.leftFore &&
        s.saved[7].node === r.rightArm && s.saved[8].node === r.rightFore &&
        s.saved[9].node === r.leftLeg && s.saved[10].node === r.leftShin &&
        s.saved[11].node === r.rightLeg && s.saved[12].node === r.rightShin &&
        (!checkGeometry || s.contact.geometryMatches())) return s;
    const contact = new RollContact(r);
    const list = [...nodes(r), ...contact.presentationNodes];
    s = { prev: 0, current: 0, duration: 1, yaw: u.yaw, side: 1, back: false,
      saved: list.map(snap), entry: list.map(snap), last: list.map(snap), hasLast: false,
      exitPrev: 0, exitNow: 0, exiting: false, exitRootReady: false, rootDelta: new THREE.Vector3(), exitFrom: list.map(snap), contact,
      sample: makeRollSample(), axis: new THREE.Vector3(), q: new THREE.Quaternion(),
      facing: new THREE.Quaternion(), pivot: new THREE.Vector3(), offset: new THREE.Vector3(), active: false };
    this.tracks.set(u, s);
    return s;
  }

  /** Called once from the existing roll start, before it changes the clock.
   * Only private visual state changes; camera turns cannot reselect this family.
   */
  begin(u: RollVisualUnit, dx: number, dz: number, duration: number) {
    const s = this.track(u, true);
    const chaining = s.active && (u.dodgeT > 0 || s.exiting) && s.hasLast;
    for (let i = 0; i < s.entry.length; i++) {
      const entry = s.entry[i];
      if (chaining) { entry.p.copy(s.last[i].p); entry.q.copy(s.last[i].q); }
      else capture(entry);
    }
    // Carry entry orientations are captured once, including a chained roll's
    // last displayed pose; never chase a moving baseline across a half-turn.
    if (chaining) {
      for (const b of s.saved) capture(b);
      try {
        for (let i = 0; i < s.entry.length; i++) s.entry[i].node.quaternion.copy(s.entry[i].q);
        u.rig.root.updateWorldMatrix(true, true);
        s.contact.begin();
      } finally {
        for (const b of s.saved) restore(b);
        u.rig.root.updateWorldMatrix(true, true);
      }
    } else s.contact.begin();
    s.prev = s.current = 0; s.duration = duration; s.yaw = u.yaw;
    s.exiting = false; s.exitRootReady = false; s.exitPrev = s.exitNow = 0;
    const right = dx * Math.cos(u.yaw) - dz * Math.sin(u.yaw);
    const forward = dx * Math.sin(u.yaw) + dz * Math.cos(u.yaw);
    s.side = Math.abs(right) > 0.2 ? Math.sign(right) : 1;
    s.back = forward < -0.35;
    s.axis.set(dz, 0, -dx);
    if (s.axis.lengthSq() < 1e-8) s.axis.set(1, 0, 0);
    s.axis.normalize(); s.active = true; s.hasLast = false;
  }

  /** Observe fixed simulation samples, not wall/render time. Pause and hitstop
   * therefore cannot run ahead, including multiple fixed steps in one frame. */
  observe(u: RollVisualUnit, dt = 1 / 60) {
    const s = this.tracks.get(u);
    if (!s?.active) return;
    if (u.dodgeT <= 0) {
      if (!s.hasLast) { s.active = false; return; }
      if (!s.exiting) {
        s.exiting = true; s.exitRootReady = false; s.exitPrev = s.exitNow = 0;
        for (let i = 0; i < s.last.length; i++) { s.exitFrom[i].p.copy(s.last[i].p); s.exitFrom[i].q.copy(s.last[i].q); }
      }
      else { s.exitPrev = s.exitNow; s.exitNow += Math.max(0, dt); }
      if (s.exitPrev >= 0.08) { s.active = false; s.exiting = false; s.hasLast = false; }
      return;
    }
    s.prev = s.current;
    s.current = clamp(1 - u.dodgeT / s.duration);
  }

  apply(u: RollVisualUnit, alpha: number, hunch: number, groundedPlayer = false) {
    const s = this.tracks.get(u);
    if (!s?.active || (!s.exiting && u.dodgeT <= 0) || !u.alive || u.rag || u.flipGetup ||
        u.slamT > 0 || u.downT > 0 || u.getupT > 0 || !u.limbs.torso.attached ||
        !u.limbs.leftLeg.attached || !u.limbs.rightLeg.attached) return;
    // A replaced rig is not the original roll's entry pose. Safely defer until
    // the next roll rather than manipulating a detached/replaced limb.
    if (this.track(u) !== s) return;
    for (const b of s.saved) capture(b);
    this.applied.push(s); // register restoration BEFORE any transform write.
    if (s.exiting) {
      // No action/clock delay: only settle the previous displayed local pose
      // into whatever walking, guard or attack pose the simulation now supplies.
      // The live simulation root bob may change when dodge ends. Seed the
      // visual height delta against that first live root, not the old roll bob.
      if (!s.exitRootReady) {
        s.rootDelta.y = s.exitFrom[0].p.y - u.rig.root.position.y;
        s.exitRootReady = true;
      }
      const elapsed = s.exitPrev + (s.exitNow - s.exitPrev) * clamp(alpha);
      const blend = smooth(0, 0.08, elapsed);
      for (let i = 0; i < s.saved.length; i++) {
        const b = s.saved[i];
        if (i > 0 && !b.node.parent) continue;
        const part = visualPart(u, i, b.node);
        if (part && !u.limbs[part].attached) continue;
        if (((i >= 3 && i <= 8 || part === "leftArm" || part === "rightArm") && (u.left.kind !== "idle" || u.right.kind !== "idle")) ||
            ((part === "leftLeg" || part === "rightLeg") && (u.leftKick.kind !== "idle" || u.rightKick.kind !== "idle"))) continue;
        b.node.quaternion.copy(s.exitFrom[i].q).slerp(b.q, blend);
        if (i > 0) b.node.position.copy(s.exitFrom[i].p).lerp(b.p, blend);
      }
      u.rig.root.position.addScaledVector(s.rootDelta, 1 - blend);
      u.rig.root.updateWorldMatrix(true, true);
      for (const b of s.last) capture(b);
      return;
    }
    const phase = s.prev + (s.current - s.prev) * clamp(alpha);
    const p = sampleRoll(phase, s.sample);
    const r = u.rig;
    const enter = smooth(0, 0.085, phase);
    const leave = 1 - smooth(0.78, 1, phase);
    const attackExit = u.dodgeT <= 0.12 && (u.left.kind !== "idle" || u.right.kind !== "idle");
    const kickExit = u.dodgeT <= 0.06 && (u.leftKick.kind !== "idle" || u.rightKick.kind !== "idle");

    // Rotate about the gathered pelvis, not the feet. Root translation remains
    // a render-only pivot correction; world path/velocities stay untouched.
    const yawDelta = Math.atan2(Math.sin(u.yaw - s.yaw), Math.cos(u.yaw - s.yaw));
    s.facing.setFromAxisAngle(THREE.Object3D.DEFAULT_UP,
      s.yaw + yawDelta * smooth(0.70, 1, phase));
    s.q.setFromAxisAngle(s.axis, p.turn * TAU).multiply(s.facing);
    r.root.quaternion.copy(s.entry[0].q).slerp(s.q, enter);
    r.pelvis.position.y = THREE.MathUtils.lerp(s.saved[1].p.y,
      0.90 - 0.24 * p.curl - 0.20 * p.plant - 0.055 * p.settle, p.weight);
    s.pivot.set(0, r.pelvis.position.y * r.root.scale.y, 0);
    s.offset.copy(s.pivot).applyQuaternion(s.facing);
    s.pivot.applyQuaternion(r.root.quaternion);
    r.root.position.add(s.offset.sub(s.pivot).multiplyScalar(enter));
    r.pelvis.rotation.set(0.22 * p.trailingCurl, s.side * 0.13 * p.curl, s.side * 0.10 * p.shoulder);
    r.hips.rotation.y = -s.side * 0.16 * p.trailingCurl;
    if (!attackExit) {
      r.torso.rotation.set(hunch + 0.62 * p.curl + 0.12 * p.plant,
        s.side * 0.19 * p.shoulder, -s.side * 0.15 * p.shoulder);
      if (u.limbs.head.attached && r.head.parent) r.head.rotation.set(0.46 * p.curl, -s.side * 0.08 * p.shoulder, 0);
    }
    for (const side of ["left", "right"] as const) {
      const sign = side === "right" ? 1 : -1;
      const lead = sign === s.side;
      const curl = lead ? p.curl : p.trailingCurl;
      const leg = side === "left" ? r.leftLeg : r.rightLeg;
      const shin = side === "left" ? r.leftShin : r.rightShin;
      const arm = side === "left" ? r.leftArm : r.rightArm;
      const fore = side === "left" ? r.leftFore : r.rightFore;
      if (!kickExit && leg.parent && shin.parent) {
        applyHangingPose(leg, side, { forward: 0.10 + 1.75 * curl + (lead ? 0.42 : -0.22) * p.plant,
          outward: 0.08 + 0.10 * curl });
        applyHangingPose(shin, side, { forward: -(0.14 + 2.12 * curl + (lead ? 0.38 : 0.08) * p.plant) });
      }
      const armId = side === "left" ? "leftArm" : "rightArm";
      if (!attackExit && u.limbs[armId].attached && arm.parent && fore.parent) {
        const bulky = u.limbs[armId].arm === "hammer" || u.limbs[armId].arm === "shield";
        applyHangingPose(arm, side, { forward: -0.45 + (bulky ? 1.35 : 1.90) * curl +
          (lead ? 0.25 : -0.18) * p.shoulder * (s.back ? -1 : 1),
          outward: bulky ? 0.43 : 0.23 - 0.05 * curl, twist: sign * s.side * 0.12 * p.shoulder });
        applyHangingPose(fore, side, { forward: (bulky ? 0.85 : 1.30) - 0.28 * curl });
      }
    }
    // Blend local articulation from the actual entry (or last displayed chain
    // pose), then return it to the live current pose. Do not delay input/actions.
    for (let i = 1; i < s.saved.length; i++) {
      const b = s.saved[i];
      if (!b.node.parent) continue;
      const part = visualPart(u, i, b.node);
      if (attackExit && (i >= 3 && i <= 8 || part === "leftArm" || part === "rightArm")) continue;
      if (kickExit && (part === "leftLeg" || part === "rightLeg")) continue;
      if (part && !u.limbs[part].attached) continue;
      b.node.quaternion.slerp(b.q, 1 - leave);
      b.node.quaternion.slerp(s.entry[i].q, 1 - enter);
    }
    r.root.updateWorldMatrix(true, true);
    // The body bears weight; equipment is carried clear rather than used as
    // a long prop that lifts the torso. Active attacks retain their own pose.
    s.contact.solve({ floorY: (u.y ?? 0) + (groundedPlayer ? 0.004 : 0.037), weight: carryEnter(phase), allowArms: !attackExit, phase, rollAxis: s.axis, facingYaw: s.yaw, leftAttached: u.limbs.leftArm.attached, rightAttached: u.limbs.rightArm.attached });
    s.rootDelta.copy(r.root.position).sub(s.saved[0].p);
    for (const b of s.last) capture(b);
    s.hasLast = true;
  }

  /** Always in finally, including a failed render. Cached world transforms are
   * restored too, so raycasts and event handlers cannot observe the visual rig. */
  restore() {
    for (let i = this.applied.length - 1; i >= 0; i--) {
      const s = this.applied[i];
      for (const b of s.saved) restore(b);
      s.saved[0].node.updateWorldMatrix(true, true);
    }
    this.applied.length = 0;
  }
}
