type Vec3 = { x: number; y: number; z: number };

/** First overlap of the CLOSED travel segment with a limb sphere, including starting inside. */
export function sphereEntry(origin: Vec3, dir: Vec3, center: Vec3, radius: number, near: number, far: number): number | null {
  const x = origin.x - center.x, y = origin.y - center.y, z = origin.z - center.z;
  const a = dir.x * dir.x + dir.y * dir.y + dir.z * dir.z;
  if (a < 1e-12 || far < near) return null;
  const b = x * dir.x + y * dir.y + z * dir.z;
  const disc = b * b - a * (x * x + y * y + z * z - radius * radius);
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const enter = Math.max(near, (-b - root) / a);
  return enter <= Math.min(far, (-b + root) / a) ? enter : null;
}

/** Closed solid cylinder: intersect the radial and height intervals, including its caps. */
export function cylinderEntry(origin: Vec3, dir: Vec3, cylinder: { x: number; z: number; r: number; h: number }, near: number, far: number): number | null {
  let lo = near, hi = far;
  const x = origin.x - cylinder.x, z = origin.z - cylinder.z;
  const a = dir.x * dir.x + dir.z * dir.z;
  const c = x * x + z * z - cylinder.r * cylinder.r;
  if (a < 1e-12) { if (c > 0) return null; }
  else {
    const b = x * dir.x + z * dir.z;
    const disc = b * b - a * c;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    lo = Math.max(lo, (-b - root) / a); hi = Math.min(hi, (-b + root) / a);
  }
  if (Math.abs(dir.y) < 1e-12) { if (origin.y < 0.04 || origin.y > cylinder.h) return null; }
  else {
    const bottom = (0.04 - origin.y) / dir.y, top = (cylinder.h - origin.y) / dir.y;
    lo = Math.max(lo, Math.min(bottom, top)); hi = Math.min(hi, Math.max(bottom, top));
  }
  return lo <= hi ? lo : null;
}
