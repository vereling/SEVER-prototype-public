import * as THREE from "three";
import type { RobotKind } from "./types";
import { KINDS } from "./kinds";

export const TRAIL_MAX = 48;
export const TRAIL_STEP = 0.045;
/** Just under the sole, above the grate. */
export const SKATE_Y = 0.09;
export const SKATE_LIGHT_RANGE = 1.5;
/** Frozen PointLight budget. Skates, hot sockets, and buster bolts share these. */
export const LIGHT_BANK_CAP = 64;
export const EDGE_CAP = 16;
export const EDGE_COLOR = 0x6a38c8;
const CORE_W = 0.03;
const GLOW_W = 0.11;

const _col = new THREE.Color();
const _tan = new THREE.Vector3();
const _side = new THREE.Vector3();
let beamTex: THREE.Texture | null | undefined;

export function visorTrailColor(kind: RobotKind) {
  return KINDS[kind].colors.visor;
}

/** Plate color of that limb's caste. Gamma legs stay green. */
export function limbLightColor(kind: RobotKind) {
  return KINDS[kind].colors.accent;
}

export function makeBankLamp() {
  const light = new THREE.PointLight(0xffffff, 0, SKATE_LIGHT_RANGE, 2);
  light.visible = true;
  light.intensity = 0;
  return light;
}

export function fillLightBank(scene: THREE.Scene, n = LIGHT_BANK_CAP) {
  const lamps: THREE.PointLight[] = [];
  for (let i = 0; i < n; i++) {
    const light = makeBankLamp();
    scene.add(light);
    lamps.push(light);
  }
  return lamps;
}

export function fillEdgeBank(scene: THREE.Scene, n = EDGE_CAP) {
  const lamps: THREE.PointLight[] = [];
  for (let i = 0; i < n; i++) {
    const light = new THREE.PointLight(EDGE_COLOR, 0, 2.4, 2);
    light.visible = true;
    light.intensity = 0;
    light.layers.set(1);
    scene.add(light);
    lamps.push(light);
  }
  return lamps;
}

function beamMap() {
  if (beamTex !== undefined) return beamTex;
  if (typeof document === "undefined") {
    beamTex = null;
    return null;
  }
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, "rgba(255,255,255,0)");
  grd.addColorStop(0.4, "rgba(255,255,255,0.12)");
  grd.addColorStop(0.5, "rgba(255,255,255,1)");
  grd.addColorStop(0.6, "rgba(255,255,255,0.12)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 16, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  beamTex = tex;
  return tex;
}

function beamMat(hex: number, opacity: number) {
  return new THREE.MeshBasicMaterial({
    map: beamMap(),
    color: hex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    toneMapped: false,
    fog: true,
  });
}

function makeStrip() {
  const geo = new THREE.BufferGeometry();
  const verts = TRAIL_MAX * 2;
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(verts * 2), 2));
  const idx = new Uint16Array((TRAIL_MAX - 1) * 6);
  let k = 0;
  for (let i = 0; i < TRAIL_MAX - 1; i++) {
    const a = i * 2;
    idx[k++] = a;
    idx[k++] = a + 1;
    idx[k++] = a + 2;
    idx[k++] = a + 1;
    idx[k++] = a + 3;
    idx[k++] = a + 2;
  }
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.setDrawRange(0, 0);
  return geo;
}

export class FootTrail {
  readonly group = new THREE.Group();
  private core: THREE.Mesh;
  private glow: THREE.Mesh;
  private xs = new Float32Array(TRAIL_MAX);
  private zs = new Float32Array(TRAIL_MAX);
  private life = new Float32Array(TRAIL_MAX);
  private n = 0;
  private hex: number;
  private last = new THREE.Vector3();
  private have = false;

  constructor(scene: THREE.Scene, hex: number) {
    this.hex = hex;
    this.core = new THREE.Mesh(makeStrip(), beamMat(hex, 0.42));
    this.glow = new THREE.Mesh(makeStrip(), beamMat(hex, 0.14));
    this.core.frustumCulled = false;
    this.glow.frustumCulled = false;
    this.core.renderOrder = 5;
    this.glow.renderOrder = 4;
    this.group.add(this.glow, this.core);
    this.group.visible = false;
    scene.add(this.group);
  }

  setColor(hex: number) {
    if (hex === this.hex) return;
    this.hex = hex;
    (this.core.material as THREE.MeshBasicMaterial).color.setHex(hex);
    (this.glow.material as THREE.MeshBasicMaterial).color.setHex(hex);
  }

  push(p: THREE.Vector3 | null, moving: boolean, dt: number) {
    this.age(dt, moving);
    if (!moving || !p) {
      this.rebuild(false);
      return;
    }
    p.y = SKATE_Y;
    if (this.have && this.last.distanceToSquared(p) < TRAIL_STEP * TRAIL_STEP) {
      if (this.n > 0) {
        this.xs[this.n - 1] = p.x;
        this.zs[this.n - 1] = p.z;
        this.life[this.n - 1] = 1;
        this.last.copy(p);
      }
      this.rebuild(true);
      return;
    }
    this.append(p.x, p.z);
    this.have = true;
    this.last.copy(p);
    this.rebuild(true);
  }

  dispose() {
    this.group.removeFromParent();
    this.core.geometry.dispose();
    this.glow.geometry.dispose();
    (this.core.material as THREE.Material).dispose();
    (this.glow.material as THREE.Material).dispose();
  }

  private age(dt: number, moving: boolean) {
    const rate = moving ? 1.15 : 1.85;
    for (let i = 0; i < this.n; i++) this.life[i] -= dt * rate;
    while (this.n > 0 && this.life[0] <= 0.02) this.drop();
  }

  private drop() {
    if (this.n <= 0) return;
    this.xs.copyWithin(0, 1, this.n);
    this.zs.copyWithin(0, 1, this.n);
    this.life.copyWithin(0, 1, this.n);
    this.n -= 1;
    if (this.n <= 0) this.have = false;
  }

  private append(x: number, z: number) {
    if (this.n === TRAIL_MAX) this.drop();
    this.xs[this.n] = x;
    this.zs[this.n] = z;
    this.life[this.n] = 1;
    this.n += 1;
  }

  private rebuild(lit: boolean) {
    const n = this.n;
    if (n < 2) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    this.writeStrip(this.core.geometry, CORE_W, 0.55);
    this.writeStrip(this.glow.geometry, GLOW_W, 0.16);
    if (!lit) return;
  }

  private writeStrip(geo: THREE.BufferGeometry, width: number, gain: number) {
    const n = this.n;
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const col = geo.getAttribute("color") as THREE.BufferAttribute;
    const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
    _col.setHex(this.hex);
    for (let i = 0; i < n; i++) {
      const i0 = Math.max(0, i - 1);
      const i1 = Math.min(n - 1, i + 1);
      _tan.set(this.xs[i1] - this.xs[i0], 0, this.zs[i1] - this.zs[i0]);
      if (_tan.lengthSq() < 1e-8) _side.set(1, 0, 0);
      else _side.set(-_tan.z, 0, _tan.x).normalize();
      const along = n < 2 ? 1 : i / (n - 1);
      const fade = Math.max(0, this.life[i]);
      const a = along * fade * gain;
      const w = width;
      const hx = _side.x * w;
      const hz = _side.z * w;
      const o = i * 6;
      const uo = i * 4;
      pos.array[o] = this.xs[i] - hx;
      pos.array[o + 1] = SKATE_Y;
      pos.array[o + 2] = this.zs[i] - hz;
      pos.array[o + 3] = this.xs[i] + hx;
      pos.array[o + 4] = SKATE_Y;
      pos.array[o + 5] = this.zs[i] + hz;
      col.array[o] = _col.r * a;
      col.array[o + 1] = _col.g * a;
      col.array[o + 2] = _col.b * a;
      col.array[o + 3] = _col.r * a;
      col.array[o + 4] = _col.g * a;
      col.array[o + 5] = _col.b * a;
      uv.array[uo] = along;
      uv.array[uo + 1] = 0;
      uv.array[uo + 2] = along;
      uv.array[uo + 3] = 1;
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    uv.needsUpdate = true;
    geo.setDrawRange(0, (n - 1) * 6);
    // Both strips intentionally bypass frustum culling, so rebuilding a
    // bounding sphere here every frame cannot affect what is drawn.
  }
}
