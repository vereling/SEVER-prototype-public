import { ArenaLayerPass, BossLayerPass } from "./bossLayerPass.ts";
import { keepRenderResource } from "./renderResources.ts";
/**
 * Native pit, bilinear, Phong, bloom. No shadow maps.
 */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { FocusGlobePass } from "./focusGlobePass.ts";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import type { RobotKind } from "./types";
import { renderPixelRatio } from "./renderPerf.ts";
import { installLightRejection } from "./gpuLighting.ts";

export const PS2_H = 0;
/** @deprecated name kept for tests that still say PS1_H */
export const PS1_H = PS2_H;
export const BLOOM_RENDER_SCALE = 0.5;
/** Skate lamps. Arena lamps stay on. */
export const SKATE_LIGHTS = true;
/** Buster beam/impact lamps. */
export const BUSTER_LIGHTS = false;

export function bloomBufferSize(width: number, height: number) {
  return {
    width: Math.max(1, Math.floor(width * BLOOM_RENDER_SCALE)),
    height: Math.max(1, Math.floor(height * BLOOM_RENDER_SCALE)),
  };
}

class ScaledBloomPass extends UnrealBloomPass {
  override setSize(width: number, height: number) {
    const scaled = bloomBufferSize(width, height);
    super.setSize(scaled.width, scaled.height);
  }
}

export function crunchSize(cssW: number, cssH: number) {
  const w = Math.max(1, Math.round(cssW));
  const h = Math.max(1, Math.round(cssH));
  const aspect = Math.max(0.5, w / h);
  return { w, h, aspect };
}

export function dressRenderer(renderer: THREE.WebGLRenderer, canvas: HTMLCanvasElement) {
  if (typeof window === "undefined" || new URLSearchParams(window.location.search).get("gpu") !== "reference") installLightRejection();
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio : 1;
  renderer.setPixelRatio(renderPixelRatio(dpr, 1));
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvas.style.imageRendering = "auto";
}

export function setRenderScale(
  renderer: THREE.WebGLRenderer,
  composer: EffectComposer,
  deviceRatio: number,
  scale: number,
) {
  const ratio = PS2_H > 0 ? Math.max(0.8, scale) : renderPixelRatio(deviceRatio, scale);
  renderer.setPixelRatio(ratio);
  composer.setPixelRatio(ratio);
  return ratio;
}

export function resizeCrunch(
  renderer: THREE.WebGLRenderer,
  camera: THREE.PerspectiveCamera,
  cssW: number,
  cssH: number,
  composer?: EffectComposer,
) {
  const { w, h, aspect } = crunchSize(cssW, cssH);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  composer?.setSize(w, h);
  const el = renderer.domElement;
  el.style.width = "100%";
  el.style.height = "100%";
  el.style.imageRendering = "auto";
  return { w, h };
}

export function makeBloom(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const composer = new EffectComposer(renderer);
  const boss = new BossLayerPass(scene, camera);
  composer.addPass(new ArenaLayerPass(scene, camera, boss));
  composer.addPass(boss);
  const smaa = new SMAAPass();
  smaa.enabled = false;
  composer.addPass(smaa);
  const dof = new FocusGlobePass(scene, camera,
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("gpu") === "reference");
  dof.enabled = true;
  composer.addPass(dof);
  composer.addPass(new ScaledBloomPass(new THREE.Vector2(1, 1), 0.36, 0.32, 0.74));
  return { composer, dof, smaa, boss };
}

export function bilinear(tex: THREE.Texture) {
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  tex.anisotropy = 2;
  return tex;
}

export function clampMap(tex: THREE.Texture) {
  bilinear(tex);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function hexRgb(n: number) {
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function stubTex() {
  const data = new Uint8Array([160, 160, 168, 255]);
  const tex = new THREE.DataTexture(data, 1, 1);
  tex.needsUpdate = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

export function plateTexture(armor: number, dark: number, accent: number, mark = "") {
  if (typeof document === "undefined") return stubTex();
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const a = hexRgb(armor);
  const d = hexRgb(dark);
  const k = hexRgb(accent);
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, `rgb(${Math.min(255, a.r + 18)},${Math.min(255, a.g + 16)},${Math.min(255, a.b + 14)})`);
  g.addColorStop(0.48, `rgb(${a.r},${a.g},${a.b})`);
  g.addColorStop(1, `rgb(${Math.max(0, a.r - 18)},${Math.max(0, a.g - 18)},${Math.max(0, a.b - 16)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = `rgba(${d.r},${d.g},${d.b},0.45)`;
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, 250, 250);
  ctx.strokeStyle = `rgba(${Math.min(255, a.r + 45)},${Math.min(255, a.g + 45)},${Math.min(255, a.b + 45)},0.25)`;
  ctx.lineWidth = 1;
  ctx.strokeRect(7, 7, 242, 242);
  // Sparse abrasion and soot give the plate scale without turning it into noise.
  for (let i = 0; i < 46; i++) {
    const x = (i * 73 + 19) % 248;
    const y = (i * 41 + 31) % 248;
    const len = 2 + ((i * 7) % 13);
    ctx.strokeStyle = i % 4 === 0 ? "rgba(230,235,238,0.12)" : "rgba(8,10,12,0.13)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(Math.min(252, x + len), y + (i % 3) - 1);
    ctx.stroke();
  }
  ctx.fillStyle = `rgba(${d.r},${d.g},${d.b},0.4)`;
  for (const [x, y] of [
    [8, 8],
    [244, 8],
    [8, 244],
    [244, 244],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (mark) {
    ctx.fillStyle = `rgba(${k.r},${k.g},${k.b},0.28)`;
    ctx.font = "bold 26px monospace";
    ctx.fillText(mark, 176, 42);
  }
  return clampMap(new THREE.CanvasTexture(c));
}

export function hazardTexture() {
  if (typeof document === "undefined") return stubTex();
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#24180e";
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = "#b05028";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-8, 64);
  ctx.lineTo(40, 0);
  ctx.moveTo(24, 64);
  ctx.lineTo(72, 0);
  ctx.stroke();
  return bilinear(new THREE.CanvasTexture(c));
}

export function grateTexture() {
  if (typeof document === "undefined") return stubTex();
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#0a0c0e";
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = "#6a727a";
  for (let i = 0; i < 64; i += 8) {
    ctx.fillRect(i, 0, 2, 64);
    ctx.fillRect(0, i, 64, 2);
  }
  return bilinear(new THREE.CanvasTexture(c));
}

export function grateAlpha() {
  if (typeof document === "undefined") return stubTex();
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 64; i += 8) {
    ctx.fillRect(i, 0, 2, 64);
    ctx.fillRect(0, i, 64, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function floorTexture() {
  if (typeof document === "undefined") return stubTex();
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#3a424a";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "rgba(12,14,16,0.3)";
  ctx.lineWidth = 1;
  ctx.strokeRect(1, 1, 254, 254);
  return clampMap(new THREE.CanvasTexture(c));
}

export function hangarEnv() {
  if (typeof document === "undefined") return stubTex();
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 16);
  g.addColorStop(0, "#344d60");
  g.addColorStop(0.38, "#15232d");
  g.addColorStop(0.72, "#090d11");
  g.addColorStop(1, "#030405");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 16);
  ctx.fillStyle = "rgba(190,225,238,0.55)";
  ctx.fillRect(10, 2, 5, 3);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const ENV = keepRenderResource(hangarEnv());

const MARK: Record<RobotKind, string> = {
  zeta: "01",
  epsilon: "E",
  delta: "D",
  gamma: "G",
  beta: "B",
  alpha: "A",
};

const plates = new Map<RobotKind, THREE.Texture>();

export function castePlate(kind: RobotKind, armor: number, dark: number, accent: number) {
  const hit = plates.get(kind);
  if (hit) return hit;
  const tex = keepRenderResource(plateTexture(armor, dark, accent, MARK[kind]));
  plates.set(kind, tex);
  return tex;
}

function basePhong(
  color: number,
  extras: Partial<THREE.MeshPhongMaterialParameters> = {},
): THREE.MeshPhongMaterial {
  const tint = extras.map ? 0xffffff : color;
  return new THREE.MeshPhongMaterial({
    color: tint,
    specular: 0x8a9098,
    shininess: 34,
    envMap: ENV,
    reflectivity: 0.16,
    ...extras,
  });
}

export function phong(
  color: number,
  extras: Partial<THREE.MeshPhongMaterialParameters> = {},
): THREE.MeshPhongMaterial {
  return basePhong(color, extras);
}

export function cel(
  color: number,
  extras: Partial<THREE.MeshPhongMaterialParameters> = {},
): THREE.MeshPhongMaterial {
  return basePhong(color, extras);
}

export function industrialMaterial(
  color: number,
  finish: "paint" | "steel" | "rubber" | "soot" = "steel",
) {
  const settings: Record<typeof finish, Partial<THREE.MeshPhongMaterialParameters>> = {
    paint: { specular: 0x707880, shininess: 42, reflectivity: 0.14 },
    steel: { specular: 0xb8c0c8, shininess: 68, reflectivity: 0.28 },
    rubber: { specular: 0x202428, shininess: 7, reflectivity: 0.01 },
    soot: { specular: 0x141414, shininess: 2, reflectivity: 0 },
  };
  return phong(color, settings[finish]);
}

/** PS1 name kept so callers can switch in one replace. */
export const lambert = phong;

export function basic(color: number, extras: Partial<THREE.MeshBasicMaterialParameters> = {}) {
  return new THREE.MeshBasicMaterial({ color, ...extras });
}
