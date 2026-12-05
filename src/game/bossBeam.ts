import * as THREE from "three";
import { sphereEntry, cylinderEntry } from "./shotTrace.ts";

// The existing windup, strike animations, and recovery retain their retiming.
export const MASTERMIND_ATTACK_RATE = 2.5;
// Four uninterrupted seconds of fire still cap at 332 torso damage across both eyes.
// 5.2 m/s falls between Roger’s 4.22 m/s walk and 6.24 m/s two-leg sprint.
// Keep the small smoothing lag inside his torso silhouette at walking speed.
export const BOSS_BEAM = { charge: 2.15 / MASTERMIND_ATTACK_RATE, lock: .30 / MASTERMIND_ATTACK_RATE, fire: 4, recover: 1.05 / MASTERMIND_ATTACK_RATE, gap: .46, dmg: 166, headDmg: 68, trackLag: .058, trackSpeed: 5.2 } as const;
export type BossBeamKind = "charge" | "lock" | "fire" | "recover" | "gap";
export const bossCycle = () => BOSS_BEAM.charge + BOSS_BEAM.lock + BOSS_BEAM.fire + BOSS_BEAM.recover + BOSS_BEAM.gap;
export function bossBeamPhase(time: number): { kind: BossBeamKind; u: number; cycle: number } {
  const cycle = Math.floor(Math.max(0, time) / bossCycle());
  let t = Math.max(0, time) - cycle * bossCycle();
  for (const kind of ["charge", "lock", "fire", "recover", "gap"] as const) {
    if (t < BOSS_BEAM[kind] || kind === "gap") return { kind, u: THREE.MathUtils.clamp(t / BOSS_BEAM[kind], 0, 1), cycle };
    t -= BOSS_BEAM[kind];
  }
  return { kind: "gap", u: 1, cycle };
}
export type BossBeamFrame = ReturnType<typeof bossBeamPhase> & { target: THREE.Vector3 };

/** One simulation clock owns aim, damage and presentation. Render calls never advance it. */
export class BossBeamAttack {
  elapsed = 0;
  private started = false;
  readonly target = new THREE.Vector3();
  readonly spent = [0, 0];
  /** Stop one blast from applying a second traced torso hit to the newly loose head. */
  torsoSevered = false;
  get frame(): BossBeamFrame | null { return this.started ? { ...bossBeamPhase(this.elapsed), target: this.target } : null; }
  reset() { this.elapsed = 0; this.started = false; this.spent.fill(0); this.torsoSevered = false; }
  advance(dt: number, target: THREE.Vector3) {
    // The engine supplies a fixed step; cap pathological input rather than skipping whole attacks.
    dt = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, 0.1) : 0;
    const before = this.elapsed;
    const old = bossBeamPhase(before);
    if (!this.started || (dt > 0 && old.kind === "charge")) this.target.copy(target);
    const first = !this.started;
    this.started = true;
    this.elapsed += dt;
    const frame = this.frame!;
    const newCycle = frame.cycle !== old.cycle;
    if (newCycle) { this.spent.fill(0); this.torsoSevered = false; this.target.copy(target); }
    const fireStart = frame.cycle * bossCycle() + BOSS_BEAM.charge + BOSS_BEAM.lock;
    const fireDt = Math.max(0, Math.min(this.elapsed, fireStart + BOSS_BEAM.fire) - Math.max(before, fireStart));
    // The telegraphed lock does not track. From discharge onward the eyes pursue
    // the actual torso: walking falls inside the beam, while a clean lateral
    // sprint can open distance. Reacquisition never jumps. The same target vector
    // drives gaze and both collision rays; no separate render-only aim.
    if (fireDt > 0) {
      const distance = this.target.distanceTo(target);
      if (distance > 1e-6) {
        const fraction = Math.min(-Math.expm1(-fireDt / BOSS_BEAM.trackLag), BOSS_BEAM.trackSpeed * fireDt / distance);
        this.target.lerp(target, fraction);
      }
    }
    return { frame, fireDt, chargeStarted: first || newCycle, fired: before < fireStart && this.elapsed >= fireStart };
  }
  damage(eye: number, fireDt: number, head = false) {
    const limit = head ? BOSS_BEAM.headDmg : BOSS_BEAM.dmg;
    const amount = Math.max(0, Math.min(limit - this.spent[eye], Math.max(0, fireDt) * limit / BOSS_BEAM.fire));
    this.spent[eye] += amount;
    return amount;
  }
}

const ease = (n: number) => { const t = THREE.MathUtils.clamp(n, 0, 1); return t * t * (3 - 2 * t); };
export function bossPerformance(frame: BossBeamFrame | null) {
  if (!frame) return { coil: 0, recoil: 0, energy: 0, discharge: 0 };
  const { kind, u } = frame;
  // Discharge snaps on at the combat rate. Only the held beam and slow
  // recoil drift span the full four seconds.
  const launch = u * BOSS_BEAM.fire / (1.90 / MASTERMIND_ATTACK_RATE);
  const coil = kind === "charge" ? ease(u) : kind === "lock" ? 1 : kind === "fire" ? 1 - ease(launch / .16) : 0;
  const recoil = kind === "fire" ? ease(launch / .15) * (1 - .25 * u) : kind === "recover" ? .75 * (1 - ease(u)) : 0;
  const energy = kind === "charge" ? u * u : kind === "lock" ? 1 : kind === "fire" ? 1 : kind === "recover" ? .22 * (1 - u) : 0;
  return { coil, recoil, energy, discharge: kind === "fire" ? 1 - .35 * u : 0 };
}

export type BossBeamHit = {
  from: THREE.Vector3; point: THREE.Vector3; normal: THREE.Vector3;
  kind: "shield" | "body" | "cover" | "floor"; door: THREE.Mesh | null;
};
type BeamBody = { center: THREE.Vector3; radius: number };
type BeamCover = { x: number; z: number; r: number; h: number };

const inverse = new THREE.Matrix4(), localRay = new THREE.Ray(), localHit = new THREE.Vector3();
/** Intersect the rendered plate's oriented box, including its authored scale and parent transforms. */
export function shieldEntry(ray: THREE.Ray, plate: THREE.Mesh, far: number) {
  if (!plate.visible) return null;
  plate.updateWorldMatrix(true, false);
  if (Math.abs(plate.matrixWorld.determinant()) < 1e-10) return null;
  if (!plate.geometry.boundingBox) plate.geometry.computeBoundingBox();
  const box = plate.geometry.boundingBox;
  if (!box) return null;
  inverse.copy(plate.matrixWorld).invert();
  localRay.copy(ray).applyMatrix4(inverse);
  if (!localRay.intersectBox(box, localHit)) return null;
  const point = localHit.clone().applyMatrix4(plate.matrixWorld);
  const distance = point.clone().sub(ray.origin).dot(ray.direction);
  if (distance < 0 || distance > far) return null;
  const normal = new THREE.Vector3();
  const gaps = [Math.abs(localHit.x - box.min.x), Math.abs(localHit.x - box.max.x), Math.abs(localHit.y - box.min.y), Math.abs(localHit.y - box.max.y), Math.abs(localHit.z - box.min.z), Math.abs(localHit.z - box.max.z)];
  const face = gaps.indexOf(Math.min(...gaps));
  normal.setComponent(Math.floor(face / 2), face % 2 === 0 ? -1 : 1);
  normal.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(plate.matrixWorld));
  return { point, distance, normal };
}

/** First visible obstruction wins. A rear/side shield is never a proximity-based force field. */
export function traceBossBeam(from: THREE.Vector3, aim: THREE.Vector3, body: BeamBody, doors: THREE.Mesh[], covers: BeamCover[] = []): BossBeamHit {
  const dir = aim.clone().sub(from).normalize();
  if (dir.lengthSq() < .5) dir.set(0, -1, 0);
  let far = dir.y < -1e-5 ? Math.max(0, (.035 - from.y) / dir.y) : 100;
  far = Math.min(100, far);
  let kind: BossBeamHit["kind"] = "floor";
  let door: THREE.Mesh | null = null;
  const normal = new THREE.Vector3(0, 1, 0);
  for (const cover of covers) {
    const t = cylinderEntry(from, dir, cover, 0, far);
    if (t !== null) { far = t; kind = "cover"; normal.copy(dir).negate(); }
  }
  const bodyAt = sphereEntry(from, dir, body.center, body.radius, 0, far);
  if (bodyAt !== null) { far = bodyAt; kind = "body"; normal.copy(dir).negate(); }
  const ray = new THREE.Ray(from, dir);
  for (const plate of doors) {
    const hit = shieldEntry(ray, plate, far);
    if (hit && hit.distance < far - 1e-5) { far = hit.distance; kind = "shield"; door = plate; normal.copy(hit.normal); }
  }
  return { from: from.clone(), point: from.clone().addScaledVector(dir, far), normal, kind, door };
}
