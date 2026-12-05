import type { Material, Mesh, MeshPhongMaterial, Object3D } from "three";
import { releaseRenderResource, retainRenderResource } from "./renderResources.ts";

/** Exercise the real composer and lighting layers, including surfaces hidden
 * for the reveal. No clock, pose, material, layer or light setting is changed.
 * CPU frustum culling must be disabled: the initial boss pose is below ground.
 * Caller draws the restored scene before yielding/presenting the canvas. */
export function warmRenderVariants(root: Object3D, draw: () => void) {
  const saved: { object: Object3D; visible: boolean; culled: boolean }[] = [];
  root.traverse(object => {
    if ((object as Object3D & { isLight?: boolean }).isLight) return;
    saved.push({ object, visible: object.visible, culled: object.frustumCulled });
    object.visible = true;
    object.frustumCulled = false;
  });
  try { draw(); }
  finally {
    for (const { object, visible, culled } of saved) {
      object.visible = visible;
      object.frustumCulled = culled;
    }
  }
}

/** The normal arena has a different light-count shader variant from the title
 * and boss arena. Prepare it, including pooled sparks/beams, before readiness.
 * Restores the complete authored visibility/culling state even on render failure. */
export function warmArenaVariants(scene: Object3D, boss: Object3D, draw: () => void) {
  warmRenderVariants(scene, () => {
    const visible = boss.visible;
    boss.visible = false;
    try { draw(); }
    finally { boss.visible = visible; }
  });
}

/** Pin the already-warmed Phong variants after the startup robots are disposed.
 * Three's shared program cache drops entries when its last material is disposed.
 * Retain only materials from the bounded startup roster, not rigs or geometry. */
export class WarmRobotPrograms {
  private readonly materials = new Set<Material>();

  retain(root: Object3D) {
    root.traverse(object => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (!(material as MeshPhongMaterial).isMeshPhongMaterial || this.materials.has(material)) continue;
        retainRenderResource(material);
        this.materials.add(material);
      }
    });
  }

  dispose() {
    for (const material of this.materials) releaseRenderResource(material);
    this.materials.clear();
  }
}
