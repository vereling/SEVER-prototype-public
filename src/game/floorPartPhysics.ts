export const FLOOR_PART_CAP = 20;

const CELL = 2;
const SIDE = 32;
const MAX_SPEED = 2.8;
const SLEEP_SQ = .065 ** 2;

export interface FloorPart {
  root: { parent: unknown; position: { x:number; y:number; z:number } };
  slot?: "arm" | "head" | "leg" | "torso";
  carrier?: number;
  vx: number;
  vz: number;
  turn?: number;
}
interface FloorMover {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  rig: {radius:number};
}

function cell(v: number) {
  return Math.max(0, Math.min(SIDE - 1, Math.floor(v / CELL) + SIDE / 2));
}
function radius(part: FloorPart) {
  return part.slot === "torso" ? .62 : part.slot === "head" ? .28 : part.slot === "leg" ? .45 : .39;
}
function awake(part: FloorPart) {
  return part.vx * part.vx + part.vz * part.vz > SLEEP_SQ;
}
function cap(part: FloorPart) {
  const speed2 = part.vx * part.vx + part.vz * part.vz;
  if (speed2 > MAX_SPEED * MAX_SPEED) {
    const k = MAX_SPEED / Math.sqrt(speed2);
    part.vx *= k;
    part.vz *= k;
  }
}

/** Planar, bounded, and allocation-free during the fixed step. Only moving
 * bodies wake contacts; sleepers never check each other. */
export class FloorPartPhysics {
  private readonly bucket = new Int16Array(SIDE * SIDE);
  private readonly next = new Int16Array(FLOOR_PART_CAP);
  private readonly eligible = new Uint8Array(FLOOR_PART_CAP);
  private readonly moving = new Uint8Array(FLOOR_PART_CAP);
  // Small diagnostics for bench/test probes; not used in gameplay.
  checks = 0;

  step<P extends FloorPart>(parts: readonly P[], player: FloorMover | undefined,
    enemies: readonly FloorMover[], cargo?: {isAirborne(part:P):boolean}) {
    this.checks = 0;
    if (!parts.length) return;
    const count = Math.min(parts.length, FLOOR_PART_CAP);
    this.bucket.fill(-1);
    let anyAwake = false;
    for (let i = 0; i < count; i++) {
      const p = parts[i]!;
      this.eligible[i] = Number(!!p.root.parent && p.carrier === undefined &&
        p.root.position.y <= .03 && !cargo?.isAirborne(p));
      if (!this.eligible[i]) continue;
      anyAwake ||= awake(p);
      const at = p.root.position;
      const key = cell(at.z) * SIDE + cell(at.x);
      this.next[i] = this.bucket[key]!;
      this.bucket[key] = i;
    }
    this.bump(parts, player, anyAwake);
    for (const enemy of enemies) this.bump(parts, enemy, anyAwake);
    for (let i = 0; i < count; i++) this.moving[i] = Number(!!this.eligible[i] && awake(parts[i]!));
    for (let i = 0; i < count; i++) {
      if (!this.moving[i]) continue;
      const a = parts[i]!, p = a.root.position, r = radius(a);
      const reach = r + .62;
      const minX = cell(p.x - reach), maxX = cell(p.x + reach);
      const minZ = cell(p.z - reach), maxZ = cell(p.z + reach);
      for (let z = minZ; z <= maxZ; z++) for (let x = minX; x <= maxX; x++) {
        for (let j = this.bucket[z * SIDE + x]!; j >= 0; j = this.next[j]!) {
          if (i === j || (j < i && this.moving[j])) continue;
          this.checks++;
          const b = parts[j]!, q = b.root.position;
          const dx = q.x - p.x, dz = q.z - p.z, d2 = dx * dx + dz * dz;
          const gap = r + radius(b);
          if (d2 >= gap * gap || d2 < 1e-8) continue;
          const d = Math.sqrt(d2), nx = dx / d, nz = dz / d;
          const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
          if (closing <= .02) continue;
          // Very low restitution: a shove transfers momentum instead of bouncing.
          const impulse = closing * .52;
          const separate = Math.min(.07, (gap - d) * .38);
          p.x -= nx * separate; p.z -= nz * separate;
          q.x += nx * separate; q.z += nz * separate;
          a.vx -= nx * impulse; a.vz -= nz * impulse;
          b.vx += nx * impulse; b.vz += nz * impulse;
          cap(a); cap(b);
        }
      }
    }
  }

  private bump(parts: readonly FloorPart[], unit: FloorMover | undefined, anyAwake: boolean) {
    if (!unit?.alive || !unit.rig || unit.y > .45) return;
    const { x, z, vx, vz } = unit;
    const speed2 = vx * vx + vz * vz;
    if (!anyAwake && !(speed2 > .04)) return;
    const body = unit.rig.radius + .12, reach = body + .62;
    const minX = cell(x - reach), maxX = cell(x + reach);
    const minZ = cell(z - reach), maxZ = cell(z + reach);
    for (let j = minZ; j <= maxZ; j++) for (let i = minX; i <= maxX; i++) {
      for (let k = this.bucket[j * SIDE + i]!; k >= 0; k = this.next[k]!) {
        const part = parts[k]!;
        if (speed2 <= .04 && !awake(part)) continue;
        this.checks++;
        const p = part.root.position, contact = body + radius(part);
        const dx = p.x - unit.x, dz = p.z - unit.z, d2 = dx * dx + dz * dz;
        if (d2 >= contact * contact) continue;
        const rvx = unit.vx - part.vx, rvz = unit.vz - part.vz;
        const d = Math.sqrt(d2);
        const relSpeed = Math.hypot(rvx, rvz) || 1;
        const nx = d > 1e-4 ? dx / d : rvx / relSpeed, nz = d > 1e-4 ? dz / d : rvz / relSpeed;
        const closing = rvx * nx + rvz * nz;
        if (closing <= .05) continue;
        // The body gives up some speed and ground. The part gives more ground,
        // but its low speed ceiling and high friction make it feel dense.
        const push = Math.min(MAX_SPEED, closing * .54);
        const resist = Math.min(2.5, closing * .39);
        const separation = Math.min(.16, (contact - d) * .62);
        unit.x -= nx * separation * .38; unit.z -= nz * separation * .38;
        p.x += nx * separation * .62; p.z += nz * separation * .62;
        unit.vx -= nx * resist; unit.vz -= nz * resist;
        part.vx += nx * push; part.vz += nz * push;
        part.turn = Math.max(-2.1, Math.min(2.1, (rvx * nz - rvz * nx) * .24));
        cap(part);
      }
    }
  }
}

export function floorDrag(dt: number) { return Math.exp(-7.6 * dt); }
