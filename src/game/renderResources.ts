import * as THREE from "three";

// Mesh ownership survives reparenting: a severed/grafted part keeps its leases.
// Only permanent removal releases them. Fixed module caches live for the session.
type Resource = THREE.BufferGeometry | THREE.Material | THREE.Texture;
const persistent = new WeakSet<Resource>();
const counts = new WeakMap<Resource, number>();
const materialTextures = new WeakMap<THREE.Material, THREE.Texture[]>();
const meshes = new WeakMap<THREE.Mesh, Resource[]>();

export function keepRenderResource<T extends Resource>(resource: T): T {
  persistent.add(resource);
  return resource;
}

export function retainRenderResource(resource: Resource) {
  if (persistent.has(resource)) return;
  const count = counts.get(resource) ?? 0;
  counts.set(resource, count + 1);
  if (count === 0 && (resource as THREE.Material).isMaterial) {
    const textures = [...new Set(Object.values(resource).filter(
      (value): value is THREE.Texture => Boolean(value?.isTexture),
    ))];
    materialTextures.set(resource as THREE.Material, textures);
    for (const texture of textures) retainRenderResource(texture);
  }
}

export function releaseRenderResource(resource: Resource) {
  const count = counts.get(resource);
  if (persistent.has(resource) || count === undefined) return;
  if (count > 1) { counts.set(resource, count - 1); return; }
  counts.delete(resource);
  const textures = materialTextures.get(resource as THREE.Material);
  materialTextures.delete(resource as THREE.Material);
  resource.dispose();
  for (const texture of textures ?? []) releaseRenderResource(texture);
}

/** Register a new mesh or reconcile a deliberate material replacement. */
export function trackRenderMesh(mesh: THREE.Mesh) {
  const next: Resource[] = [mesh.geometry, ...(Array.isArray(mesh.material) ? mesh.material : [mesh.material])];
  const previous = meshes.get(mesh) ?? [];
  // Acquire first: old and new materials can reference the same texture.
  for (const resource of next) retainRenderResource(resource);
  for (const resource of previous) releaseRenderResource(resource);
  meshes.set(mesh, next);
}

export function trackRenderTree(root: THREE.Object3D) {
  root.traverse(object => {
    if ((object as THREE.Mesh).isMesh) trackRenderMesh(object as THREE.Mesh);
  });
}

/** Untracked scenery/markers remain under their existing owner's disposal. */
export function disposeRenderTree(root: THREE.Object3D) {
  root.removeFromParent();
  root.traverse(object => {
    const mesh = object as THREE.Mesh;
    const resources = meshes.get(mesh);
    if (!resources) return;
    meshes.delete(mesh);
    for (const resource of resources) releaseRenderResource(resource);
  });
}
