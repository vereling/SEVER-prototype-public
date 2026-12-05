import * as THREE from "three";
import { EJECT } from "./tuning.ts";

/** Fixed reusable effects. No meshes, materials, lights or GPU buffers created
 * when an explosion fires; saturation replaces the oldest visual only. */
export class EjectEffects {
  readonly root = new THREE.Group();
  readonly slots: { group: THREE.Group; core: THREE.Mesh; shell: THREE.Mesh; ring: THREE.Mesh; streaks: THREE.LineSegments; life: number; slam: boolean; soft: boolean }[] = [];
  private readonly directions = new Float32Array(32 * 3);
  constructor(scene: THREE.Scene, capacity = 8) {
    const sphere = new THREE.SphereGeometry(1, 16, 12), ring = new THREE.TorusGeometry(1, .025, 6, 48);
    for (let i = 0; i < 32; i++) {
      const angle = i * 2.399963, up = .18 + (i % 7) / 8;
      this.directions.set([Math.cos(angle), up, Math.sin(angle)], i * 3);
    }
    for (let i = 0; i < capacity; i++) {
      const group = new THREE.Group(); group.visible = false; this.root.add(group);
      const material = () => new THREE.MeshBasicMaterial({ color: 0xffc476, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
      const core = new THREE.Mesh(sphere, material()), shell = new THREE.Mesh(sphere, material()), wave = new THREE.Mesh(ring, material());
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(32 * 6), 3).setUsage(THREE.DynamicDrawUsage));
      const streaks = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffbb66, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
      streaks.frustumCulled = false; wave.rotation.x = -Math.PI / 2; wave.position.y = .06;
      group.add(core, shell, wave, streaks); this.slots.push({ group, core, shell, ring: wave, streaks, life: 0, slam: false, soft: false });
    }
    scene.add(this.root);
  }
  spawn(x: number, z: number) { this.activate(x, 0, z, false, false); }
  spawnSlam(x: number, y: number, z: number, soft: boolean) { this.activate(x, y, z, true, soft); }
  private activate(x: number, y: number, z: number, slam: boolean, soft: boolean) {
    const slot = this.slots.find(s => s.life <= 0) ?? this.slots.reduce((a, b) => a.life < b.life ? a : b);
    slot.slam = slam; slot.soft = soft;
    slot.life = slam ? .53 : EJECT.boomSec;
    slot.group.position.set(x, y, z); slot.group.visible = true;
    this.pose(slot);
  }
  private pose(s: typeof this.slots[number]) {
    const t = 1 - s.life / (s.slam ? .53 : EJECT.boomSec), fade = Math.max(0, 1 - t);
    const radius = s.slam ? 1.2 + 8.4 * (1 - fade ** 3) : EJECT.splashR * (1 - fade ** 3);
    s.core.position.y = s.slam ? .38 : .9;
    const coreScale = (s.slam ? 1.12 : .3) + (s.slam ? 3 : 2.7) * Math.min(1, t * 5);
    s.core.scale.set(coreScale, coreScale * (s.slam ? .47 : 1), coreScale);
    const core = s.core.material as THREE.MeshBasicMaterial;
    core.color.setRGB(1, .65 + .35 * fade, .18 + .72 * fade);
    core.opacity = Math.max(0, 1 - t * 4) ** 2 * (s.soft ? .32 : 1);
    s.shell.position.y = s.slam ? .33 : .6;
    s.shell.scale.set(Math.max(.03, radius), .35 + radius * (s.slam ? .17 : .45), Math.max(.03, radius));
    const shell = s.shell.material as THREE.MeshBasicMaterial;
    shell.color.setHex(s.slam ? 0xff6a26 : 0xffc476);
    shell.opacity = (s.slam && !s.soft ? .38 : .24) * fade ** 2;
    s.ring.scale.setScalar(Math.max(.1, radius));
    const ring = s.ring.material as THREE.MeshBasicMaterial;
    ring.color.setHex(s.slam ? 0xffd199 : 0xffc476);
    ring.opacity = (s.soft ? .62 : .9) * fade;

    const a = s.streaks.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 32; i++) for (let end = 0; end < 2; end++) {
      const time = Math.max(0, t - end * .04), travel = time * ((s.slam ? 9 : 5) + i % 4);
      a.setXYZ(i * 2 + end, this.directions[i * 3] * travel, .7 + this.directions[i * 3 + 1] * travel * (s.slam ? .55 : 1) - time * time * 3, this.directions[i * 3 + 2] * travel);
    }
    a.needsUpdate = true; (s.streaks.material as THREE.LineBasicMaterial).opacity = fade;
  }
  tick(dt: number) { for (const s of this.slots) if (s.life > 0) { s.life = Math.max(0, s.life - dt); s.group.visible = s.life > 0; if (s.life > 0) this.pose(s); } }
  clear() { for (const s of this.slots) { s.life = 0; s.slam = s.soft = false; s.group.visible = false; } }
  warm(camera: THREE.Camera, draw: () => void) {
    // Use the real composer/depth/output pipeline: an isolated target misses
    // its output-color-space variants and still compiles on the first blast.
    const position = camera.getWorldPosition(new THREE.Vector3()).addScaledVector(camera.getWorldDirection(new THREE.Vector3()), 4);
    for (const s of this.slots) { s.group.position.copy(position); s.group.scale.setScalar(.1); s.life = EJECT.boomSec * .8; s.group.visible = true; this.pose(s); }
    try { draw(); } finally { this.clear(); for (const s of this.slots) { s.group.position.set(0, 0, 0); s.group.scale.setScalar(1); } }
  }
  dispose() {
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    this.root.traverse(o => { const mesh = o as THREE.Mesh; if (mesh.geometry) { geometries.add(mesh.geometry); for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(m); } });
    for (const g of geometries) g.dispose(); for (const m of materials) m.dispose(); this.root.removeFromParent();
  }
}
