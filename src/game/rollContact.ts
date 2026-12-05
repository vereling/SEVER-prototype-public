/** Render-only body-bearing contact. Caller must restore arm/root transforms. */
import * as THREE from "three";
import type { RobotRig } from "./robot.ts";

type Part = { mesh: THREE.Mesh; geometry: THREE.BufferGeometry; points: Float32Array; arm: number };
const pointCache = new WeakMap<THREE.BufferGeometry, Float32Array>();
function pointsFor(g: THREE.BufferGeometry) {
  let points = pointCache.get(g);
  if (!points) {
    const a = g.getAttribute("position"), seen = new Set<string>(), values: number[] = [];
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i), key = `${x},${y},${z}`;
      if (!seen.has(key)) { seen.add(key); values.push(x, y, z); }
    }
    points = new Float32Array(values); pointCache.set(g, points);
  }
  return points;
}
export interface RollContactOptions {
  floorY: number; allowArms: boolean; weight?: number;
  rollAxis?: { x: number; y: number; z: number }; referenceAxis?: { x: number; y: number; z: number }; phase?: number; facingYaw?: number;
  leftAttached?: boolean; rightAttached?: boolean;
}
export interface RollContactResult { bodyLow: number; equipmentLow: number; rootLift: number; fallbackLift: number }
/** A consistent bent-elbow carriage keeps gear off the body support plane.
 * Elbows gather toward the chest with a bounded floor-aware pole correction.
 * Shield support is eased in during gathering rather than changing carry branch.
 * Forearms use a fixed anatomical hinge and carry equipment along the roll axis;
 * they never counterrotate toward world-up through a full body revolution.
 * Short kits release into the plant; long gear settles with the caller's exit.
 * Cached actual vertices avoid empty AABB corners becoming fictitious support.
 * Geometry edits require rebuilding this object, as does replacing rig bones. */
export class RollContact {
  private readonly parts: Part[] = [];
  readonly presentationNodes: THREE.Object3D[] = [];
  private readonly plates: {node: THREE.Object3D; arm: number; entry: THREE.Quaternion}[] = [];
  private readonly entryArm = [new THREE.Quaternion(), new THREE.Quaternion()];
  private readonly entryParentInverse = [new THREE.Quaternion(), new THREE.Quaternion()];
  private readonly entryPole = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly carryReference = [new THREE.Quaternion(), new THREE.Quaternion()];
  private readonly referenceReady = [false, false];
  private readonly signedTarget = new THREE.Quaternion();
  private readonly signedFrom = new THREE.Quaternion();
  private readonly mountPole = new THREE.Vector3();
  private readonly worldAxis = new THREE.Vector3();
  private readonly entryFore = [new THREE.Quaternion(), new THREE.Quaternion()];
  private readonly longArm = [false, false];
  private readonly shieldArm = [false, false];
  private readonly from = new THREE.Quaternion();
  private readonly target = new THREE.Quaternion();
  private readonly foreTarget = new THREE.Quaternion();
  private readonly parentQ = new THREE.Quaternion();
  private readonly parentInverse = new THREE.Quaternion();
  private readonly worldQ = new THREE.Quaternion();
  private readonly direction = new THREE.Vector3();
  private readonly worldUp = new THREE.Vector3(0, 1, 0);
  private readonly identity = new THREE.Quaternion();
  private readonly plateAxis = new THREE.Vector3(0,1,0);
  private readonly basis = new THREE.Matrix4();
  private readonly poleUp = new THREE.Vector3();
  private readonly hinge = new THREE.Vector3(1, 0, 0);
  private readonly axis = new THREE.Vector3();
  private readonly result: RollContactResult = { bodyLow: 0, equipmentLow: 0, rootLift: 0, fallbackLift: 0 };
  private readonly rig: RobotRig;
  constructor(rig: RobotRig) {
    this.rig = rig;
    for (const arm of [rig.leftArm, rig.rightArm]) {
      if (arm.parent && ["shoulderL", "shoulderR"].includes(arm.parent.userData.role)) this.presentationNodes.push(arm.parent);
    }
    rig.root.traverse(o => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry?.getAttribute("position")) return;
      let arm = 0;
      for (let n: THREE.Object3D | null = mesh; n; n = n.parent) {
        if (n === rig.leftArm) arm = 1;
        if (n === rig.rightArm) arm = 2;
      }
      this.parts.push({ mesh, geometry: mesh.geometry, points: pointsFor(mesh.geometry), arm });
      if (arm && mesh.userData.role === "shield" && mesh.userData.part === "shield") {
        this.presentationNodes.push(mesh);
        this.plates.push({node:mesh,arm,entry:mesh.quaternion.clone()});
      }
      if (arm) for (let n: THREE.Object3D | null = mesh; n; n = n.parent) {
        if (n.userData.role === "shield") this.shieldArm[arm - 1] = true;
        if (["sword", "shield", "buster"].includes(n.userData.role)) this.longArm[arm - 1] = true;
        if (n === rig.root) break;
      }
    });
    this.begin();
  }
  /** Check at lifecycle/graft boundaries, not per rendered frame. */
  geometryMatches(): boolean {
    let count = 0, matches = true;
    this.rig.root.traverse(o => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry?.getAttribute("position")) return;
      const p = this.parts[count++];
      if (!p || p.mesh !== mesh || p.geometry !== mesh.geometry) matches = false;
    });
    return matches && count === this.parts.length;
  }
  /** Actual geometry minimum; matrices are refreshed by the caller. */
  measureLowest(): number { return this.low(-1); }
  private projectPole(v: THREE.Vector3) {
    v.addScaledVector(this.axis, -v.dot(this.axis));
    if (v.lengthSq() < 1e-10) {
      // A malformed/custom mount can align with the axis. Choose a deterministic
      // least-aligned cardinal reference instead of constructing a zero basis.
      if (Math.abs(this.axis.y) < .8) v.set(0, 1, 0);
      else v.set(1, 0, 0);
      v.addScaledVector(this.axis, -v.dot(this.axis));
    }
    v.normalize();
  }
  begin() {
    for (const p of this.plates) p.entry.copy(p.node.quaternion);
    for (let i = 0; i < 2; i++) {
      const arm = i === 0 ? this.rig.leftArm : this.rig.rightArm;
      this.referenceReady[i] = false;
      if (arm.parent) {
        arm.parent.getWorldQuaternion(this.entryParentInverse[i]).invert();
        this.mountPole.copy(arm.parent.position).negate(); this.mountPole.y -= .12;
        this.entryPole[i].copy(this.mountPole).applyQuaternion(this.worldQ.copy(arm.parent.quaternion).invert()).normalize();
      }
    }
    this.rig.root.updateWorldMatrix(true, true);
    this.entryArm[0].copy(this.rig.leftArm.quaternion);
    this.entryArm[1].copy(this.rig.rightArm.quaternion);
    this.entryFore[0].copy(this.rig.leftFore.quaternion);
    this.entryFore[1].copy(this.rig.rightFore.quaternion);
  }
  private low(arm: number) {
    let low = Infinity;
    for (const p of this.parts) {
      if (arm >= 0 && p.arm !== arm) continue;
      let visible = true, attached = false;
      for (let n: THREE.Object3D | null = p.mesh; n; n = n.parent) {
        if (!n.visible) { visible = false; break; }
        if (n === this.rig.root) { attached = true; break; }
      }
      if (!visible || !attached) continue;
      const e = p.mesh.matrixWorld.elements, a = p.points;
      for (let i = 0; i < a.length; i += 3) {
        const y = e[1] * a[i] + e[5] * a[i + 1] + e[9] * a[i + 2] + e[13];
        if (y < low) low = y;
      }
    }
    return low;
  }
  private makeTarget(side: number, inverse: THREE.Quaternion, inward: THREE.Vector3, poleSwing: number) {
    this.axis.copy(this.worldAxis).multiplyScalar(side === 1 ? -1 : 1).applyQuaternion(inverse);
    this.worldUp.copy(inward); this.projectPole(this.worldUp);
    this.poleUp.set(0,1,0).applyQuaternion(inverse); this.projectPole(this.poleUp);
    this.direction.crossVectors(this.worldUp,this.poleUp);
    // Bounded sinusoidal pole swing: no world-up lock or atan2 branch.
    this.worldUp.applyAxisAngle(this.axis, poleSwing*this.axis.dot(this.direction));
    this.worldUp.multiplyScalar(Math.sin(2.4)).addScaledVector(this.axis, Math.cos(2.4));
    this.direction.copy(this.axis).addScaledVector(this.worldUp, -Math.cos(2.4)).normalize();
    this.worldUp.negate();
    this.axis.crossVectors(this.worldUp, this.direction).normalize();
    this.target.setFromRotationMatrix(this.basis.makeBasis(this.axis, this.worldUp, this.direction));
  }
  private interpolateArm(out: THREE.Quaternion, from: THREE.Quaternion, target: THREE.Quaternion, t: number, side: number) {
    this.signedFrom.copy(from); this.signedTarget.copy(target);
    const a = this.signedFrom, b = this.signedTarget;
    if (a.dot(this.entryArm[side]) < 0) a.set(-a.x,-a.y,-a.z,-a.w);
    if (b.dot(this.carryReference[side]) < 0) b.set(-b.x,-b.y,-b.z,-b.w);
    // Keep the entry-selected hemisphere even when a moving carry target crosses
    // 180 degrees from the start. Ordinary shortest slerp flips halfway through
    // a raised-shield gather, despite both endpoint poses being continuous.
    const dot = THREE.MathUtils.clamp(a.dot(b), -1, 1);
    if (dot > .999999) { out.copy(a).slerp(b,t); return; }
    const angle = Math.acos(dot), sin = Math.sin(angle);
    if (Math.abs(sin) < 1e-8) { out.copy(t < 1 ? a : b); return; }
    const wa = Math.sin((1-t)*angle)/sin, wb = Math.sin(t*angle)/sin;
    out.set(a.x*wa+b.x*wb,a.y*wa+b.y*wb,a.z*wa+b.z*wb,a.w*wa+b.w*wb).normalize();
  }
  solve(options: RollContactOptions): RollContactResult {
    const r = this.rig;
    r.root.updateWorldMatrix(true, true);
    const bodyLow = this.low(0), weight = THREE.MathUtils.clamp(options.weight ?? 1, 0, 1);
    if (options.allowArms && Number.isFinite(bodyLow) && weight > 0) {
      for (let side = 1; side <= 2; side++) {
        if ((side === 1 && options.leftAttached === false) || (side === 2 && options.rightAttached === false)) continue;
        const arm = side === 1 ? r.leftArm : r.rightArm, fore = side === 1 ? r.leftFore : r.rightFore;
        if (!arm.parent || !fore.parent) continue;
        this.from.copy(arm.quaternion);
        arm.parent.getWorldQuaternion(this.parentQ);
        this.parentInverse.copy(this.parentQ).invert();
        this.worldAxis.set(options.rollAxis?.x ?? 1, 0, options.rollAxis?.z ?? 0);
        if (this.worldAxis.lengthSq() < 1e-10) this.worldAxis.set(1, 0, 0);
        this.worldAxis.normalize();
        if (!this.referenceReady[side-1]) {
          // Recovery may turn after begin; reference selection must depend on
          // its captured start axis, never on which frame happens to render first.
          if (options.referenceAxis) {
            this.worldAxis.set(options.referenceAxis.x, 0, options.referenceAxis.z);
            if (this.worldAxis.lengthSq() < 1e-10) this.worldAxis.set(1,0,0);
            this.worldAxis.normalize();
          }
          this.makeTarget(side, this.entryParentInverse[side-1], this.entryPole[side-1], .6);
          this.carryReference[side-1].copy(this.target);
          if (this.carryReference[side-1].dot(this.entryArm[side-1]) < 0) {
            const q = this.carryReference[side-1]; q.set(-q.x,-q.y,-q.z,-q.w);
          }
          this.referenceReady[side-1] = true;
          this.worldAxis.set(options.rollAxis?.x ?? 1, 0, options.rollAxis?.z ?? 0);
          if (this.worldAxis.lengthSq() < 1e-10) this.worldAxis.set(1,0,0);
          this.worldAxis.normalize();
        }
        this.mountPole.copy(arm.parent.position).negate(); this.mountPole.y -= .12;
        this.mountPole.applyQuaternion(this.worldQ.copy(arm.parent.quaternion).invert()).normalize();
        const liftPhase = THREE.MathUtils.clamp(((options.phase ?? .4) - .15) / .35, 0, 1);
        const poleSwing = this.shieldArm[side-1] ? .6 + .9*liftPhase*liftPhase*(3-2*liftPhase) : .6;
        this.makeTarget(side, this.parentInverse, this.mountPole, poleSwing);
        // 137.5-degree forward elbow flexion, no local Y/Z elbow twist.
        this.foreTarget.setFromAxisAngle(this.hinge, -2.4);
        const t = THREE.MathUtils.clamp(((options.phase ?? .4) - .65) / .30, 0, 1);
        const carry = this.longArm[side - 1] ? 1 : 1 - t*t*(3-2*t);
        this.interpolateArm(arm.quaternion, weight < 1 ? this.entryArm[side-1] : this.from, this.target, carry * weight, side-1);
        fore.quaternion.slerpQuaternions(weight < 1 ? this.entryFore[side-1] : fore.quaternion, this.foreTarget, carry * weight);
        for (const p of this.plates) if (p.arm === side) {
          if (weight < 1) p.node.quaternion.copy(p.entry);
          fore.getWorldQuaternion(this.worldQ);
          this.poleUp.set(0,1,0).applyQuaternion(this.worldQ.invert());
          // Fold the tower length along the forearm and allow only bounded
          // wrist pronation (+/-69 degrees), not world-upright cancellation.
          this.identity.setFromAxisAngle(this.plateAxis, 1.2 * 2 * this.poleUp.x*this.poleUp.z);
          p.node.quaternion.slerp(this.identity, carry * weight);
        }
        arm.updateWorldMatrix(true, true);
      }
    }
    const low = this.low(-1);
    const lift = Number.isFinite(low) ? options.floorY - low : 0;
    r.root.position.y += lift;
    r.root.updateWorldMatrix(true, true);
    this.result.bodyLow = this.low(0);
    this.result.equipmentLow = Math.min(this.low(1), this.low(2));
    this.result.rootLift = lift;
    this.result.fallbackLift = Number.isFinite(bodyLow) && Number.isFinite(low) ? Math.max(0, bodyLow - low) : 0;
    return this.result;
  }
}
