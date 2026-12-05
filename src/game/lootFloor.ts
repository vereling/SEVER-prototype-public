import { Matrix4, Quaternion, Vector3, type BufferAttribute, type InterleavedBufferAttribute, type Mesh, type Object3D } from "three";

import { SHIELD_REST } from "./robot.ts";

export const LOOT_FLOOR_Y = .05; // 15 mm over the arena's 35 mm grate.

type Shell = {
  matrix: number[];
  positions: BufferAttribute | InterleavedBufferAttribute;
  center: Vector3;
  extent: Vector3;
  a: number;
  b: number;
  c: number;
  base: number;
  bound: number;
};

/** The joint pose is fixed while flying loose. Cache mesh transforms; at
 * contact use the current world-up projection, not the part's pivot or an AABB. */
export class LootFloorSupport {
  private readonly shells: Shell[] = [];
  private readonly radius: number;

  constructor(part: Object3D) {
    part.updateWorldMatrix(true, true);
    const inverse = new Matrix4().copy(part.matrixWorld).invert();
    const local = new Matrix4(), transformed = new Vector3();
    let radius = 0;
    part.traverseVisible(object => {
      const mesh = object as Mesh;
      if (!mesh.isMesh || typeof mesh.userData.baseY === "number") return; // Exhaust FX is not solid.
      const positions = mesh.geometry.getAttribute("position");
      if (!positions?.count) return;
      if (mesh.geometry.boundingBox === null) mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox;
      if (!box || box.isEmpty()) return;
      local.multiplyMatrices(inverse, mesh.matrixWorld);
      const center = box.getCenter(new Vector3()), extent = box.getSize(new Vector3()).multiplyScalar(.5);
      const m = local.elements, {x, y, z} = extent;
      const ex = Math.abs(m[0])*x + Math.abs(m[4])*y + Math.abs(m[8])*z;
      const ey = Math.abs(m[1])*x + Math.abs(m[5])*y + Math.abs(m[9])*z;
      const ez = Math.abs(m[2])*x + Math.abs(m[6])*y + Math.abs(m[10])*z;
      radius = Math.max(radius, transformed.copy(center).applyMatrix4(local).length() + Math.hypot(ex,ey,ez));
      this.shells.push({matrix:m.slice(),positions,center,extent,a:0,b:0,c:0,base:0,bound:0});
    });
    this.radius = radius;
  }

  /** Far enough above the floor: return a conservative lower bound instead. */
  floorY(part: Object3D) {
    part.updateWorldMatrix(true, false);
    const m = part.matrixWorld.elements;
    if (!this.shells.length) return m[13] - .07; // Legacy .12 pivot for a meshless shard.
    const lowerBound = m[13] - this.radius * Math.hypot(m[1], m[5], m[9]);
    return lowerBound > LOOT_FLOOR_Y + .01 ? lowerBound : this.lowestY(part, false);
  }

  lowestY(part: Object3D, update = true) {
    if (update) part.updateWorldMatrix(true, false);
    const m = part.matrixWorld.elements, x = m[1], y = m[5], z = m[9];
    let candidate: Shell | undefined;
    for (const shell of this.shells) {
      const n = shell.matrix, {center,extent} = shell;
      const a = shell.a = x*n[0] + y*n[1] + z*n[2];
      const b = shell.b = x*n[4] + y*n[5] + z*n[6];
      const c = shell.c = x*n[8] + y*n[9] + z*n[10];
      const base = shell.base = x*n[12] + y*n[13] + z*n[14] + m[13];
      shell.bound = base + a*center.x + b*center.y + c*center.z -
        Math.abs(a)*extent.x - Math.abs(b)*extent.y - Math.abs(c)*extent.z;
      if (!candidate || shell.bound < candidate.bound) candidate = shell;
    }
    if (!candidate) return Infinity;
    let low = exactY(candidate);
    // A mesh's transformed box cannot reach lower than its own minimum corner.
    for (const shell of this.shells) {
      if (shell !== candidate && shell.bound < low) low = Math.min(low,exactY(shell));
    }
    return low;
  }
}

function exactY({positions,a,b,c,base}: Shell) {
  let low = Infinity;
  if ("isBufferAttribute" in positions && !positions.normalized && positions.itemSize === 3) {
    const xyz = positions.array;
    for (let i=0; i<xyz.length; i+=3) low=Math.min(low,a*xyz[i]+b*xyz[i+1]+c*xyz[i+2]);
  } else {
    for (let i=0; i<positions.count; i++) low=Math.min(low,a*positions.getX(i)+b*positions.getY(i)+c*positions.getZ(i));
  }
  return base + low;
}

const carryRotation = new Quaternion(), inverseYaw = new Quaternion();

/** Only on the ground: level the marker's frame but keep the physical part's
 * world orientation when the furnace releases spinning cargo. */
export function groundLootPickup(root: Object3D, part: Object3D) {
  if (root.rotation.x !== 0 || root.rotation.z !== 0) {
    carryRotation.copy(root.quaternion);
    const yaw = root.rotation.y;
    root.rotation.set(0, yaw, 0);
    carryRotation.premultiply(inverseYaw.copy(root.quaternion).invert());
    part.quaternion.premultiply(carryRotation);
  }
  root.position.y = 0;
  const low = new LootFloorSupport(part).lowestY(part, false);
  if (Number.isFinite(low)) part.position.y += LOOT_FLOOR_Y - low;
}


/** Modules are built along their local Y axis. Tip the long assemblies onto
 * the deck and use exact mesh support once, never in the sliding solver. */
export function settleHeavyLoot(root: Object3D, part: Object3D, slot: "arm" | "head" | "leg" | "torso") {
  const yaw = root.rotation.y;
  root.rotation.set(0, yaw, 0);
  root.position.y = 0;
  part.rotation.set(slot === "head" ? 0 : Math.PI / 2, 0, 0);
  part.position.y = 0;
  part.traverse(node => {
    const role = node.userData.role;
    // A severed mid-punch elbow or bent shin belongs to the former pose.
    if ((slot === "arm" && role === "fore") || (slot === "leg" && role === "shin")) node.quaternion.identity();
    if (slot === "arm" && role === "shield" && node.userData.part === "shield") {
      node.position.set(SHIELD_REST.x, SHIELD_REST.y, SHIELD_REST.z);
      node.quaternion.identity(); // Local XY face lies against the deck after the root tip.
    }
  });
  const low = new LootFloorSupport(part).lowestY(part);
  if (Number.isFinite(low)) part.position.y = LOOT_FLOOR_Y - low;
}
