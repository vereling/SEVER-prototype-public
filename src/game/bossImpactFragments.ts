import * as THREE from "three";

const LIMIT = 18;

/** Local to the boss render layer, included in its scene-depth/DoF path.
 * One pool and one draw; no global pickup, rigid-body or per-hit allocation. */
export class BossImpactFragments {
  readonly mesh: THREE.InstancedMesh;
  private readonly chips = Array.from({length: LIMIT}, () => ({
    position: new THREE.Vector3(), velocity: new THREE.Vector3(),
    spin: new THREE.Vector3(), angle: new THREE.Euler(), size: 1, life: 0, duration: 1,
  }));
  private readonly pose = new THREE.Object3D();
  private readonly point = new THREE.Vector3();
  private readonly across = new THREE.Vector3();
  private readonly away = new THREE.Vector3();
  private generation = 0;
  constructor() {
    const material = new THREE.MeshStandardMaterial({
      color: 0x08090c, metalness: .35, roughness: .77, fog: false, flatShading: true,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), material, LIMIT);
    this.mesh.name = "Mastermind dark strike fragments";
    this.mesh.layers.set(1);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.clear();
  }
  emit(world: THREE.Vector3, worldAcross: THREE.Vector3, worldAway: THREE.Vector3, direction: number) {
    const parent = this.mesh.parent;
    this.point.copy(world);
    this.across.copy(worldAcross).normalize().multiplyScalar(direction < 0 ? -1 : 1);
    this.away.copy(worldAway).normalize();
    if (parent) {
      parent.worldToLocal(this.point);
      this.across.transformDirection(parent.matrixWorld.clone().invert());
      this.away.transformDirection(parent.matrixWorld.clone().invert());
    }
    const phase = ++this.generation * .727;
    for (let i = 0; i < LIMIT; i++) {
      const f = this.chips[i]!, t = (i + .5) / LIMIT, a = i * 2.399963 + phase;
      f.position.copy(this.point).addScaledVector(this.across, (Math.cos(a) - .2) * .45);
      f.position.y += Math.sin(a) * .30;
      f.velocity.copy(this.across).multiplyScalar(4.4 + t * 8.4 + Math.cos(a) * 4);
      f.velocity.addScaledVector(this.away, (2.4 + t * 5) * Math.sin(a));
      f.velocity.y += 1.2 + (Math.sin(a * .82) + 1) * 3.4;
      f.spin.set(3 + 5*t, 8*Math.cos(a), 5*Math.sin(a));
      f.angle.set(a, a * .83, a * .46);
      f.size = .07 + .30 * (1-t) * (1-t);
      f.life = f.duration = .46 + .53 * t;
    }
    this.write();
  }
  tick(dt: number) {
    if (!this.mesh.visible || dt <= 0) return;
    dt = Math.min(dt, .1);
    for (const f of this.chips) {
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) continue;
      f.position.addScaledVector(f.velocity, dt);
      f.velocity.y -= 13 * dt;
      if (f.position.y < .06 && f.velocity.y < 0) {
        f.position.y = .06;
        f.velocity.y *= -.29;
        f.velocity.x *= .6;
        f.velocity.z *= .6;
      }
      f.angle.x += f.spin.x * dt;
      f.angle.y += f.spin.y * dt;
      f.angle.z += f.spin.z * dt;
    }
    this.write();
  }
  private write() {
    let count = 0;
    for (const f of this.chips) {
      if (f.life <= 0) continue;
      const s = f.size * Math.min(1, 4 * f.life / f.duration);
      this.pose.position.copy(f.position);
      this.pose.rotation.copy(f.angle);
      this.pose.scale.set(s * .65, s, s * .46);
      this.pose.updateMatrix();
      this.mesh.setMatrixAt(count++, this.pose.matrix);
    }
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() {
    for (const f of this.chips) f.life = 0;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
