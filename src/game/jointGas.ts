import * as THREE from "three";
import type { Unit } from "./unit";
import type { LimbId } from "./types";
import { lightOn, tagLight } from "./lightToggles";

export const JOINT_GAS = { duration: 2.5, emitters: 32, particles: 384, rate: 32, puffLife: 0.58 } as const;

export const JOINT_SPUTTER = { particles: 128, lights: 2, maxLife: .18, maxIntensity: .32, maxRange: 1.8 } as const;

type Vent = {
  anchor: THREE.Object3D | null; owner: object | null; open: (() => boolean) | null;
  age: number; credit: number; scale: number; rate: number; flash: number; nextBurst: number; serial: number; renderOpen: boolean; worldOrigin: THREE.Vector3; renderOrigin: THREE.Vector3; offset: THREE.Vector3; direction: THREE.Vector3;
};
type Puff = { position: THREE.Vector3; velocity: THREE.Vector3; life: number; max: number; scale: number; strength: number };

type Spark = { position: THREE.Vector3; renderOffset: THREE.Vector3; velocity: THREE.Vector3; life: number; max: number; scale: number; vent: Vent | null; serial: number; born: number };

/** Two preallocated instanced draws and two fixed shadowless lights. Puffs leave the joint in world space;
 * only new emissions follow the socket. No geometry, material, light or vector
 * allocation on tick/spawn. Saturation replaces the oldest visual, never gameplay. */
export class JointGasEffects {
  readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly sparkMesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly lights: THREE.PointLight[];
  private readonly vents: Vent[] = Array.from({ length: JOINT_GAS.emitters }, () => ({
    anchor: null, owner: null, open: null, age: 0, credit: 0, scale: 1, rate: 1, flash: 0, nextBurst: 0, serial: 0, renderOpen: false,
    worldOrigin: new THREE.Vector3(), renderOrigin: new THREE.Vector3(),
    offset: new THREE.Vector3(), direction: new THREE.Vector3(0, -1, 0),
  }));
  private readonly puffs: Puff[] = Array.from({ length: JOINT_GAS.particles }, () => ({
    position: new THREE.Vector3(), velocity: new THREE.Vector3(), life: 0, max: 1, scale: 1, strength: 1,
  }));
  private readonly sparks: Spark[] = Array.from({ length: JOINT_SPUTTER.particles }, () => ({
    position: new THREE.Vector3(), renderOffset: new THREE.Vector3(), velocity: new THREE.Vector3(), life: 0, max: 1, scale: 1, vent: null, serial: 0, born: 0,
  }));
  private readonly sparkAlpha = new THREE.InstancedBufferAttribute(new Float32Array(JOINT_SPUTTER.particles + JOINT_GAS.emitters), 1).setUsage(THREE.DynamicDrawUsage);
  private readonly sparkGlow = new THREE.InstancedBufferAttribute(new Float32Array(JOINT_SPUTTER.particles + JOINT_GAS.emitters), 1).setUsage(THREE.DynamicDrawUsage);
  private sparkCursor = 0;
  private readonly renderPoint = new THREE.Vector3();
  private readonly alpha = new THREE.InstancedBufferAttribute(new Float32Array(JOINT_GAS.particles), 1).setUsage(THREE.DynamicDrawUsage);
  private readonly matrix = new THREE.Matrix4();
  private readonly origin = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private cursor = 0;
  private disposed = false;

  constructor(private readonly scene: THREE.Scene) {
    const geometry = new THREE.PlaneGeometry(1, 1);
    geometry.setAttribute("gasAlpha", this.alpha);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, toneMapped: false,
      vertexShader: `
        attribute float gasAlpha;
        varying vec2 vUv; varying float vAlpha;
        void main() {
          vUv=uv; vAlpha=gasAlpha;
          vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
          center.xy+=position.xy*length(instanceMatrix[0].xyz);
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader: `
        varying vec2 vUv; varying float vAlpha;
        void main() {
          vec2 p=(vUv-.5)*2.;
          float r=dot(p,p);
          float wisps=.82+.18*sin(p.x*10.+sin(p.y*8.))*cos(p.y*9.);
          float a=exp(-r*3.4)*(1.-smoothstep(.45,1.,r))*wisps*vAlpha;
          if(a<.003)discard;
          gl_FragColor=vec4(.12,.16,.15,a);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, JOINT_GAS.particles);
    this.mesh.name = "broken-joint-gas";
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    scene.add(this.mesh);
    const sparkGeometry = new THREE.PlaneGeometry(1, 1);
    sparkGeometry.setAttribute("sparkAlpha", this.sparkAlpha);
    sparkGeometry.setAttribute("sparkGlow", this.sparkGlow);
    const sparkMaterial = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, toneMapped: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float sparkAlpha; attribute float sparkGlow;
        varying vec2 vUv; varying float vAlpha; varying float vGlow;
        void main() {
          vUv=uv; vAlpha=sparkAlpha; vGlow=sparkGlow;
          vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
          center.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader: `
        varying vec2 vUv; varying float vAlpha; varying float vGlow;
        void main() {
          vec2 p=(vUv-.5)*2.; float r=dot(p,p);
          float a=exp(-r*mix(2.8,4.5,vGlow))*(1.-smoothstep(.4,1.,r))*vAlpha;
          if(a<.003)discard;
          gl_FragColor=vec4(mix(vec3(1.,.53,.12),vec3(1.,.25,.055),vGlow),a);
          #include <colorspace_fragment>
        }`,
    });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeometry, sparkMaterial, JOINT_SPUTTER.particles + JOINT_GAS.emitters);
    this.sparkMesh.name = "broken-joint-sputter";
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparkMesh.frustumCulled = false; this.sparkMesh.count = 0; this.sparkMesh.visible = false;
    scene.add(this.sparkMesh);
    // Keep both light slots present/visible from boot: changing light count
    // during a break would compile a new lighting program at the worst moment.
    this.lights = Array.from({length: JOINT_SPUTTER.lights}, () => {
      const light = new THREE.PointLight(0xff9b52, 0, JOINT_SPUTTER.maxRange, 2);
      light.name = "broken-joint-flicker"; tagLight(light, "combat"); light.castShadow = false; scene.add(light); return light;
    });
  }

  get activeEmitters() { let n = 0; for (const v of this.vents) if (v.anchor) n++; return n; }

  start(anchor: THREE.Object3D, owner: object, open: () => boolean, scale = 1,
    x = 0, y = 0, z = 0, dx = 0, dy = -1, dz = 0, rate = 1) {
    if (this.disposed || !open()) return;
    let vent = this.vents.find(v => v.anchor === anchor && v.owner === owner) ?? this.vents.find(v => !v.anchor);
    if (!vent) vent = this.vents.reduce((a, b) => a.age > b.age ? a : b);
    this.release(vent);
    vent.anchor = anchor; vent.owner = owner; vent.open = open;
    vent.age = 0; vent.credit = 1; vent.scale = scale; vent.rate = rate; vent.nextBurst = .025 + Math.random() * .045;
    vent.offset.set(x, y, z); vent.direction.set(dx, dy, dz).normalize();
  }

  /** A lighter share of the same smoke, on the broken end of a flying piece. */
  startPiece(group: THREE.Object3D, scale = 1) {
    this.start(group, group, () => group.parent === this.scene, Math.max(0.2, scale) * 0.7,
      0, 0, 0, 0, 1, 0, 0.4);
  }

  /** Call only after an actual break, never for swapping/gifting/test presets. */
  startLimb(u: Pick<Unit, "rig" | "limbs">, id: LimbId) {
    // Chest grafts replace shoulder sockets, while the original rig's stump
    // references may still point into the discarded chest.
    const socket = () => id === "torso" ? u.rig.pelvis : u.rig.sockets[id];
    const anchor = socket();
    if (!anchor) return;
    this.start(anchor, u, () => !u.limbs[id].attached && socket() === anchor, u.rig.root.scale.x,
      0, id === "torso" ? 0.18 : id === "head" ? 0.4 : -0.06, 0,
      0, id === "head" || id === "torso" ? 1 : -1, 0);
  }

  private release(v: Vent) {
    for (const s of this.sparks) if (s.vent === v) { s.life = 0; s.vent = null; }
    v.anchor = null; v.owner = null; v.open = null; v.credit = 0; v.flash = 0; v.renderOpen = false; v.serial++;
  }

  private connected(anchor: THREE.Object3D) {
    let node: THREE.Object3D | null = anchor;
    while (node && node !== this.scene) { if (!node.visible) return false; node = node.parent; }
    return node === this.scene;
  }

  tick(dt: number) {
    if (this.disposed || dt <= 0) return;
    for (const p of this.puffs) {
      if (p.life <= 0) continue;
      p.life = Math.max(0, p.life - dt);
      p.position.addScaledVector(p.velocity, dt);
      p.velocity.multiplyScalar(Math.exp(-2.8 * dt));
      p.velocity.y += 1.25 * dt * p.scale;
    }
    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      s.life = Math.max(0, s.life - dt);
      s.position.addScaledVector(s.velocity, dt);
      s.velocity.y -= 5 * dt * s.scale;
    }
    for (const v of this.vents) {
      if (!v.anchor) continue;
      v.flash = Math.max(0, v.flash - dt * 9);
      if (!v.open!() || !this.connected(v.anchor)) { this.release(v); continue; }
      const activeDt = Math.min(dt, Math.max(0, JOINT_GAS.duration - v.age));
      v.age += activeDt;
      const pressure = 1 - THREE.MathUtils.smoothstep(v.age, 1.65, JOINT_GAS.duration);
      v.credit += activeDt * JOINT_GAS.rate * v.rate;
      v.anchor.updateWorldMatrix(true, false);
      this.origin.copy(v.offset).applyMatrix4(v.anchor.matrixWorld);
      v.worldOrigin.copy(this.origin);
      this.direction.copy(v.direction).transformDirection(v.anchor.matrixWorld);
      while (v.credit >= 1 && pressure > 0) {
        v.credit--;
        const p = this.puffs[this.cursor++ % this.puffs.length];
        p.position.copy(this.origin);
        p.scale = v.scale; p.strength = pressure;
        p.max = p.life = JOINT_GAS.puffLife * (.85 + Math.random() * .3);
        p.velocity.copy(this.direction).multiplyScalar((2.4 + Math.random() * 1.5) * v.scale * (.5 + pressure * .5));
        p.velocity.x += (Math.random() - .5) * .8 * v.scale;
        p.velocity.y += (Math.random() - .5) * .8 * v.scale;
        p.velocity.z += (Math.random() - .5) * .8 * v.scale;
      }
      // A skipped/long simulation step never causes a catch-up fireworks burst.
      if (v.age >= v.nextBurst && pressure > 0 && v.age < JOINT_GAS.duration - 1e-8) {
        v.nextBurst = v.age + .10 + Math.random() * .22;
        v.flash = (.45 + Math.random() * .55) * pressure;
        const count = 1 + Math.floor(Math.random() * 3), scale = Math.min(v.scale, 2);
        for (let i = 0; i < count; i++) {
          const spark = this.sparks[this.sparkCursor++ % this.sparks.length];
          spark.position.copy(this.origin); spark.renderOffset.set(0, 0, 0); spark.vent = v; spark.serial = v.serial; spark.born = v.age;
          spark.scale = scale; spark.max = spark.life = .07 + Math.random() * (JOINT_SPUTTER.maxLife - .07);
          spark.velocity.copy(this.direction).multiplyScalar((.7 + Math.random() * 1.1) * scale);
          spark.velocity.x += (Math.random() - .5) * 1.7 * scale;
          spark.velocity.y += (Math.random() - .35) * 1.7 * scale;
          spark.velocity.z += (Math.random() - .5) * 1.7 * scale;
        }
      }
      if (v.age >= JOINT_GAS.duration - 1e-8) this.release(v);
    }
    this.syncRender(false);
  }

  /** Align light/glow and newborn spark buffers after temporary render poses.
   * No clock, trajectory or rig transform is changed by this method. */
  syncRender(renderPose = true) {
    if (this.disposed) return;
    let count = 0;
    for (const p of this.puffs) {
      if (p.life <= 0) continue;
      const age = 1 - p.life / p.max;
      const size = (.14 + age * .68) * p.scale;
      this.matrix.makeScale(size, size, size).setPosition(p.position);
      this.mesh.setMatrixAt(count, this.matrix);
      this.alpha.setX(count, p.strength * .64 * (1 - age) ** 1.4);
      count++;
    }
    this.mesh.count = count; this.mesh.visible = count > 0;
    if (count) { this.mesh.instanceMatrix.needsUpdate = true; this.alpha.needsUpdate = true; }
    let first: Vent | null = null, second: Vent | null = null;
    count = 0;
    for (const v of this.vents) {
      v.renderOpen = !!v.anchor && !!v.open?.() && this.connected(v.anchor);
      if (!v.renderOpen) continue;
      v.anchor!.updateWorldMatrix(true, false);
      v.renderOrigin.copy(v.offset).applyMatrix4(v.anchor!.matrixWorld);
      if (v.flash <= 0) continue;
      if (!first || v.flash > first.flash) { second = first; first = v; }
      else if (!second || v.flash > second.flash) second = v;
      const scale = Math.min(v.scale, 2), size = (.07 + v.flash * .055) * scale;
      this.matrix.makeScale(size, size, size).setPosition(v.renderOrigin);
      this.sparkMesh.setMatrixAt(count, this.matrix);
      this.sparkAlpha.setX(count, v.flash * .42); this.sparkGlow.setX(count, 1); count++;
    }
    for (const s of this.sparks) {
      if (s.life <= 0 || !s.vent?.renderOpen || s.serial !== s.vent.serial) continue;
      this.renderPoint.copy(s.position);
      // Capture the presentation-space birth displacement, then keep it for
      // the spark's lifetime. Returning to the simulation pose must not snap a
      // released spark back by the roll/get-up offset on the next fixed tick.
      // Internal simulation uploads never overwrite that presentation offset.
      if (renderPose && s.born === s.vent.age) s.renderOffset.copy(s.vent.renderOrigin).sub(s.vent.worldOrigin);
      this.renderPoint.add(s.renderOffset);
      const size = .018 * s.scale;
      this.matrix.makeScale(size, size * (1.5 + s.life / s.max), size).setPosition(this.renderPoint);
      this.sparkMesh.setMatrixAt(count, this.matrix);
      this.sparkAlpha.setX(count, Math.min(1, s.life / s.max * 1.4)); this.sparkGlow.setX(count, 0); count++;
    }
    this.sparkMesh.count = count; this.sparkMesh.visible = count > 0;
    if (count) { this.sparkMesh.instanceMatrix.needsUpdate = true; this.sparkAlpha.needsUpdate = true; this.sparkGlow.needsUpdate = true; }
    for (let i = 0; i < this.lights.length; i++) {
      const v = i === 0 ? first : second, light = this.lights[i];
      light.intensity = v && lightOn("combat") ? JOINT_SPUTTER.maxIntensity * v.flash * (.72 + .28 * Math.sin(v.age * 113) ** 2) : 0;
      if (v) { light.position.copy(v.renderOrigin); light.distance = Math.min(JOINT_SPUTTER.maxRange, .9 * v.scale); }
    }
  }

  stopOwner(owner: object) { for (const v of this.vents) if (v.owner === owner) this.release(v); this.syncRender(false); }
  clear() {
    for (const v of this.vents) this.release(v);
    for (const p of this.puffs) p.life = 0;
    this.mesh.count = 0; this.mesh.visible = false;
    for (const s of this.sparks) { s.life = 0; s.vent = null; }
    this.sparkMesh.count = 0; this.sparkMesh.visible = false;
    for (const light of this.lights) light.intensity = 0;
  }
  warm(camera: THREE.Camera, render: () => void) {
    // Compile/upload the instanced shader before the first break. Alpha zero
    // makes this warm-up draw invisible, including to bloom and DOF.
    camera.getWorldPosition(this.origin);
    camera.getWorldDirection(this.direction);
    this.origin.addScaledVector(this.direction, 2);
    this.matrix.makeTranslation(this.origin.x, this.origin.y, this.origin.z);
    this.mesh.setMatrixAt(0, this.matrix); this.alpha.setX(0, 0);
    this.mesh.instanceMatrix.needsUpdate = this.alpha.needsUpdate = true;
    this.mesh.visible = true; this.mesh.count = 1;
    this.sparkMesh.setMatrixAt(0, this.matrix); this.sparkAlpha.setX(0, 0); this.sparkGlow.setX(0, 0);
    this.sparkMesh.instanceMatrix.needsUpdate = this.sparkAlpha.needsUpdate = this.sparkGlow.needsUpdate = true;
    this.sparkMesh.visible = true; this.sparkMesh.count = 1;
    for (const light of this.lights) light.intensity = 0;
    try { render(); } finally { this.clear(); }
  }
  dispose() {
    if (this.disposed) return;
    this.clear(); this.disposed = true; this.mesh.removeFromParent();
    this.mesh.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose();
    this.sparkMesh.removeFromParent(); this.sparkMesh.dispose(); this.sparkMesh.geometry.dispose(); this.sparkMesh.material.dispose();
    for (const light of this.lights) { light.removeFromParent(); light.dispose(); }
  }
}
