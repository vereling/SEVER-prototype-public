import * as THREE from "three";

export const MOTION_SEGMENT_CAP = 320;
export const MOTION_SOURCE_CAP = 128;
type Segment = {
  a: THREE.Vector3;
  b: THREE.Vector3;
  color: THREE.Color;
  width: number;
  born: number;
  life: number;
  strength: number;
  flatHead: boolean;
};
type Source = { point: THREE.Vector3; time: number; frame: number; origin?: THREE.Vector3 };

/** Localized velocity trails, not fullscreen/camera blur. A single reusable
 * geometry and material; no lights, textures, meshes or segments spawn per hit. */
export class MotionTrails {
  readonly geometry = new THREE.BufferGeometry();
  readonly material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  readonly mesh = new THREE.Mesh(this.geometry, this.material);
  private positions = new Float32Array(MOTION_SEGMENT_CAP * 18);
  private colors = new Float32Array(MOTION_SEGMENT_CAP * 24);
  private segments: Segment[] = Array.from({ length: MOTION_SEGMENT_CAP }, () => ({
    a: new THREE.Vector3(),
    b: new THREE.Vector3(),
    color: new THREE.Color(),
    width: 0,
    born: -10,
    life: 0,
    strength: 0,
    flatHead: false,
  }));
  private sources = new Map<string, Source>();
  private index = 0;
  private now = 0;
  private frame = 0;
  private strength = 0;
  private offset = new THREE.Vector3();
  private toward = new THREE.Vector3();
  private direction = new THREE.Vector3();
  constructor() {
    this.geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.geometry.setAttribute(
      "color",
      new THREE.BufferAttribute(this.colors, 4).setUsage(THREE.DynamicDrawUsage),
    );
    this.geometry.setDrawRange(0, 0);
    this.mesh.frustumCulled = false;
    this.mesh.name = "localized-motion-trails";
    this.mesh.renderOrder = 2;
  }
  get sourceCount() {
    return this.sources.size;
  }
  get segmentCount() {
    return this.geometry.drawRange.count / 6;
  }
  begin(dt: number, strength: number) {
    this.now += Math.max(0, Math.min(0.1, dt));
    this.frame++;
    this.strength = Math.max(0, Math.min(1, strength));
    if (!this.strength) this.clear();
  }
  sampleHead(id: string, point: THREE.Vector3, color: number) {
    this.sample(id, point, color, .072, .135, 2.5, undefined, true);
  }
  sample(
    id: string,
    point: THREE.Vector3,
    color: number,
    width = 0.1,
    life = 0.075,
    minSpeed = 1.8,
    reference?: THREE.Vector3,
    flatHead = false,
  ) {
    if (!this.strength || ![point.x, point.y, point.z].every(Number.isFinite)) return;
    let source = this.sources.get(id);
    if (!source) {
      if (this.sources.size >= MOTION_SOURCE_CAP) return;
      source = { point: point.clone(), time: this.now, frame: this.frame, origin: reference?.clone() };
      this.sources.set(id, source);
      return;
    }
    const dt = this.now - source.time;
    const distance = source.point.distanceTo(point);
    // Walking with a held fist must not create an attack streak. Gate limb
    // effects on motion relative to the body, but draw their actual world arc.
    const activeDistance = flatHead ? Math.hypot(point.x-source.point.x, point.z-source.point.z)
      : reference && source.origin
      ? Math.hypot(point.x - source.point.x - reference.x + source.origin.x,
          point.y - source.point.y - reference.y + source.origin.y,
          point.z - source.point.z - reference.z + source.origin.z)
      : distance;
    // A gap means a different action, reattachment or pause. Never connect it.
    if (
      source.frame === this.frame - 1 &&
      dt > 0 &&
      dt < 0.08 &&
      activeDistance > minSpeed * dt &&
      distance < 2
    ) {
      const seg = this.segments[this.index];
      this.index = (this.index + 1) % MOTION_SEGMENT_CAP;
      seg.a.copy(source.point);
      seg.b.copy(point);
      seg.color.setHex(color);
      seg.width = width;
      seg.flatHead = flatHead;
      seg.born = this.now;
      seg.life = Math.min(0.14, life);
      // Opacity scales with sample time, keeping 120Hz from doubling the haze.
      seg.strength = this.strength * Math.min(1, dt * 60) * 0.24;
    }
    source.point.copy(point);
    if (reference) {
      if (!source.origin) source.origin = reference.clone();
      else source.origin.copy(reference);
    }
    source.time = this.now;
    source.frame = this.frame;
  }
  sampleBeam(id: string, origin: THREE.Vector3, end: THREE.Vector3, color: number) {
    if (!this.strength) return;
    let source = this.sources.get(id);
    if (!source) {
      if (this.sources.size >= MOTION_SOURCE_CAP) return;
      this.sources.set(id, {
        point: end.clone(),
        origin: origin.clone(),
        time: this.now,
        frame: this.frame,
      });
      return;
    }
    const dt = this.now - source.time;
    const displacement = source.point.distanceTo(end);
    if (
      source.origin &&
      source.frame === this.frame - 1 &&
      dt > 0 &&
      dt < 0.05 &&
      displacement > dt * 3 &&
      displacement < 1.6
    ) {
      const seg = this.segments[this.index];
      this.index = (this.index + 1) % MOTION_SEGMENT_CAP;
      seg.a.copy(source.origin);
      seg.b.copy(source.point);
      seg.color.setHex(color);
      seg.flatHead = false;
      seg.width = Math.min(0.1, displacement * 0.25);
      seg.born = this.now;
      seg.life = 0.05;
      seg.strength = this.strength * Math.min(1, dt * 60) * 0.11;
    }
    source.origin?.copy(origin);
    source.point.copy(end);
    source.time = this.now;
    source.frame = this.frame;
  }
  paint(camera: THREE.Camera) {
    for (const [key, source] of this.sources)
      if (source.frame !== this.frame) this.sources.delete(key);
    let n = 0;
    for (const s of this.segments) {
      const age = this.now - s.born;
      if (!this.strength || age >= s.life || s.life <= 0) continue;
      this.direction.copy(s.b).sub(s.a);
      if (s.flatHead) this.offset.set(-this.direction.z,0,this.direction.x);
      else {
        this.toward.copy(camera.position).sub(s.b);
        this.offset.crossVectors(this.direction, this.toward);
      }
      if (this.offset.lengthSq() < 1e-9) continue;
      const fade = 1 - age / s.life;
      this.offset.normalize().multiplyScalar(s.width * (0.25 + 0.75 * fade));
      for (let v = 0; v < 6; v++) {
        const end = v === 2 || v === 4 || v === 5;
        const sign = v === 1 || v === 2 || v === 4 ? 1 : -1;
        const p = end ? s.b : s.a;
        const j = n * 18 + v * 3;
        const c = n * 24 + v * 4;
        const edge = s.flatHead && !end ? sign * .55 : sign;
        this.positions[j] = p.x + this.offset.x * edge;
        this.positions[j + 1] = p.y + this.offset.y * edge;
        this.positions[j + 2] = p.z + this.offset.z * edge;
        this.colors[c] = s.color.r;
        this.colors[c + 1] = s.color.g;
        this.colors[c + 2] = s.color.b;
        this.colors[c + 3] = fade * fade * s.strength * (end ? 1 : 0.35);
      }
      n++;
    }
    this.geometry.setDrawRange(0, n * 6);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.mesh.visible = n > 0;
  }
  clear() {
    this.sources.clear();
    for (const seg of this.segments) seg.life = 0;
    this.geometry.setDrawRange(0, 0);
    this.mesh.visible = false;
  }
  dispose() {
    this.clear();
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
