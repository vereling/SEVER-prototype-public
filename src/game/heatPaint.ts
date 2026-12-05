import * as THREE from "three";
import { moltenLook } from "./auditMath.ts";
import { trackRenderMesh } from "./renderResources.ts";

interface HeatTarget {
  mesh: THREE.Mesh;
  material: THREE.MeshPhongMaterial;
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
  baseIntensity: number;
  weight: number;
}

interface HeatCache {
  targets: HeatTarget[];
  lastHeat: number;
  lastEven: boolean;
  lastBoost: number;
}

const caches = new WeakMap<THREE.Object3D, HeatCache>();
const nestedLimbRoles = new Set(["arm", "leg", "head", "core"]);
const skipRoles = new Set(["visor", "glyph", "jet", "core", "heatTip"]);
const _ball = new THREE.Vector3();
const _mesh = new THREE.Vector3();
const _glowColor = new THREE.Color();

function isSocketBall(object: THREE.Object3D) {
  return object.userData.role === "socketBall";
}

function roleWeight(role: string) {
  if (role === "socketBall") return 1;
  if (role === "heatMid") return 0.62;
  if (role === "heatTip" || role === "fist") return 0.3;
  return 0.4;
}

function cloneHeatMaterial(material: THREE.Material) {
  const phong = material as THREE.MeshPhongMaterial;
  if (!phong.isMeshPhongMaterial || !phong.emissive) return null;
  if (phong.userData.heatPaintPrepared) return phong;
  const clone = phong.clone();
  const white = clone.emissive.r > 0.8 && clone.emissive.g > 0.8 && clone.emissive.b > 0.8;
  clone.userData.heatPaintPrepared = true;
  clone.userData.heatPaintBaseColor = clone.color.clone();
  clone.userData.heatPaintBaseEmissive = white ? new THREE.Color(0, 0, 0) : clone.emissive.clone();
  clone.userData.heatPaintBaseIntensity = white ? 0 : clone.emissiveIntensity;
  return clone;
}

function restoreTarget(target: HeatTarget) {
  target.material.color.copy(target.baseColor);
  target.material.emissive.copy(target.baseEmissive);
  target.material.emissiveIntensity = target.baseIntensity;
}

function gatherMeshes(root: THREE.Object3D) {
  const meshes: THREE.Mesh[] = [];
  const walk = (object: THREE.Object3D, top: boolean) => {
    if (!top && nestedLimbRoles.has(object.userData.role as string) && object !== root) return;
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && !skipRoles.has(object.userData.role as string)) meshes.push(mesh);
    for (const child of object.children) walk(child, false);
  };
  walk(root, true);
  const parent = root.parent;
  if (parent) {
    for (const child of parent.children) {
      if (isSocketBall(child) || child.userData.role === "heatMid") meshes.push(child as THREE.Mesh);
    }
  }
  return meshes;
}

export function findSocketBall(root: THREE.Object3D | undefined): THREE.Mesh | null {
  return findHeatAnchors(root).socket;
}

export function findHeatAnchors(root: THREE.Object3D | undefined) {
  const anchors: { socket: THREE.Mesh | null; mid: THREE.Mesh | null; tip: THREE.Mesh | null } = {
    socket: null,
    mid: null,
    tip: null,
  };
  if (!root) return anchors;
  const consider = (object: THREE.Object3D) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const role = object.userData.role as string;
    if (role === "socketBall") anchors.socket ??= mesh;
    if (role === "heatMid") anchors.mid ??= mesh;
    if (role === "heatTip" || role === "fist") anchors.tip ??= mesh;
  };
  const walk = (object: THREE.Object3D, top: boolean) => {
    if (!top && nestedLimbRoles.has(object.userData.role as string) && object !== root) return;
    consider(object);
    for (const child of object.children) walk(child, false);
  };
  walk(root, true);
  const parent = root.parent;
  if (parent) {
    for (const child of parent.children) consider(child);
  }
  return anchors;
}

function quenchMesh(mesh: THREE.Mesh) {
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const phong = material as THREE.MeshPhongMaterial;
  if (!phong?.isMeshPhongMaterial || !phong.userData.heatPaintPrepared) return;
  const baseColor = phong.userData.heatPaintBaseColor as THREE.Color | undefined;
  const baseEmissive = phong.userData.heatPaintBaseEmissive as THREE.Color | undefined;
  const baseIntensity = phong.userData.heatPaintBaseIntensity as number | undefined;
  if (baseColor) phong.color.copy(baseColor);
  if (baseEmissive) phong.emissive.copy(baseEmissive);
  if (Number.isFinite(baseIntensity)) phong.emissiveIntensity = baseIntensity as number;
}

/** Restore socket/limb glow even when this node never owned a heat cache. */
export function quenchHeat(root: THREE.Object3D | undefined) {
  if (!root) return;
  disableLegacyHeatLight(root);
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh) quenchMesh(mesh);
  });
  const parent = root.parent;
  if (!parent) return;
  for (const child of parent.children) {
    if (isSocketBall(child) || child.userData.role === "heatMid") quenchMesh(child as THREE.Mesh);
  }
}

function disableLegacyHeatLight(root: THREE.Object3D) {
  const leftover = root.userData.heatLight as THREE.PointLight | undefined;
  if (!leftover || (!leftover.visible && leftover.intensity === 0)) return;
  leftover.intensity = 0;
  leftover.visible = false;
}

function buildCache(root: THREE.Object3D): HeatCache {
  const targets: HeatTarget[] = [];
  for (const mesh of gatherMeshes(root)) {
    const original = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const heatMaterial = cloneHeatMaterial(original);
    if (!heatMaterial) continue;
    if (heatMaterial !== original) {
      mesh.material = heatMaterial;
      trackRenderMesh(mesh);
    }
    targets.push({
      mesh,
      material: heatMaterial,
      baseColor: (heatMaterial.userData.heatPaintBaseColor as THREE.Color).clone(),
      baseEmissive: (heatMaterial.userData.heatPaintBaseEmissive as THREE.Color).clone(),
      baseIntensity: heatMaterial.userData.heatPaintBaseIntensity as number,
      weight: roleWeight((mesh.userData.role as string) ?? ""),
    });
  }
  const cache = { targets, lastHeat: Number.NaN, lastEven: false, lastBoost: 1 };
  caches.set(root, cache);
  return cache;
}

/** Mark a limb after runtime dressing so newly added meshes join its heat cache. */
export function invalidateHeatPaint(root: THREE.Object3D | undefined) {
  if (!root) return;
  caches.delete(root);
}

/**
 * Socket hottest, plates charcoal, molten bleeds down the limb.
 * even=true paints the whole limb as one divine mass (hammer spin).
 */
export function paintHeatMaterials(root: THREE.Object3D | undefined, heat: number, even = false, boost = 1) {
  if (!root) return { prepared: false, updated: 0 };
  disableLegacyHeatLight(root);
  const normalized = Number.isFinite(heat) ? THREE.MathUtils.clamp(heat, 0, 1) : 0;
  let cache = caches.get(root);
  if (normalized <= 0.02) {
    if (cache) {
      for (const target of cache.targets) restoreTarget(target);
      cache.lastHeat = 0;
      cache.lastEven = false;
      cache.lastBoost = 1;
    }
    quenchHeat(root);
    return { prepared: !!cache, updated: cache?.targets.length ?? 0 };
  }
  if (!cache) cache = buildCache(root);
  if (cache.lastHeat === normalized && cache.lastEven === even && cache.lastBoost === boost) return { prepared: true, updated: 0 };

  const ball = findSocketBall(root);
  if (ball) ball.getWorldPosition(_ball);

  for (const target of cache.targets) {
    if (normalized <= 0.01) {
      restoreTarget(target);
      continue;
    }
    let along = even ? 1 : target.weight;
    if (!even && ball && target.mesh !== ball) {
      target.mesh.getWorldPosition(_mesh);
      along *= Math.exp(-_mesh.distanceTo(_ball) * 1.15);
    }
    const local = even ? normalized : normalized * Math.pow(Math.max(0.05, along), 1.2 - normalized * 0.45);
    if (local < 0.02) {
      restoreTarget(target);
      continue;
    }
    const glow = moltenLook(local);
    if (even) {
      target.material.color.copy(target.baseColor).lerp(_glowColor.setRGB(glow.r, glow.g, glow.b), local * 0.88);
      target.material.emissive.setRGB(glow.r, glow.g, glow.b);
      target.material.emissiveIntensity = (0.85 + glow.i * 1.2) * 0.25 * boost;
    } else {
      target.material.color.copy(target.baseColor).multiplyScalar(1 - local * 0.72);
      target.material.emissive.setRGB(glow.r, glow.g, glow.b);
      const socket = isSocketBall(target.mesh);
      target.material.emissiveIntensity = (socket ? 0.35 : 0.08) + glow.i * (socket ? 0.55 : 0.18);
    }
  }
  cache.lastHeat = normalized;
  cache.lastEven = even;
  cache.lastBoost = boost;
  return { prepared: true, updated: cache.targets.length };
}
