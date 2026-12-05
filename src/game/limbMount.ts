import * as THREE from "three";
import { trackRenderMesh } from "./renderResources.ts";

const mirrored = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function mirrorGeometry(source: THREE.BufferGeometry) {
  let result = mirrored.get(source);
  if (result) return result;
  result = source.clone();
  // Reflect geometry and reverse triangle winding, preserving front faces.
  result.scale(-1, 1, 1);
  const index = result.index;
  if (index) {
    for (let n = 0; n < index.count; n += 3) {
      const a = index.getX(n); index.setX(n, index.getX(n + 2)); index.setX(n + 2, a);
    }
  } else {
    for (const attribute of Object.values(result.attributes)) {
      const a = attribute as THREE.BufferAttribute;
      for (let n = 0; n < a.count; n += 3) for (let k = 0; k < a.itemSize; k++) {
        const first = a.array[n * a.itemSize + k];
        a.array[n * a.itemSize + k] = a.array[(n + 2) * a.itemSize + k];
        a.array[(n + 2) * a.itemSize + k] = first;
      }
    }
  }
  mirrored.set(source, result); mirrored.set(result, source);
  return result;
}

/** Reflect the authored shape, never the animated root/bone coordinate system.
 * A negative root scale would reverse subsequent elbow swings and muzzle aim.
 * Applying S*M*S to each local transform and S to geometry preserves +Z/-Y. */
export function fitLimbSide(limb: THREE.Group, sign: -1 | 1) {
  const current = limb.userData.mountSign ?? (String(limb.userData.part).endsWith("L") ? -1 : 1);
  if (current !== sign) limb.traverse(object => {
    if (object === limb) return;
    object.position.x *= -1;
    object.quaternion.y *= -1; object.quaternion.z *= -1;
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh) { mesh.geometry = mirrorGeometry(mesh.geometry); trackRenderMesh(mesh); }
  });
  limb.userData.mountSign = sign;
}
