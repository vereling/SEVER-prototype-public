import type { RobotKind } from "./types";
import type { Object3D } from "three";

/** Owner garage scratch. Save applies parts/hold to new pit spawns. */
export type Xf = {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rx: number;
  ry: number;
  rz: number;
};

export type Euler3 = { rx: number; ry: number; rz: number; x?: number; y?: number; z?: number };
export type Hold = { arm: Euler3; fore: Euler3 };

export type PoseShot = {
  id: string;
  clip: string;
  t: number;
  joints: Record<string, Euler3>;
};

export interface Lookbook {
  version: 1 | 2;
  kind: RobotKind;
  updatedAt: string;
  parts: Record<string, Xf>;
  hold: { shield: Hold; sword: Hold };
  poses?: Record<string, Record<string, Euler3>>;
  shots?: PoseShot[];
}

export const CASTE_LIST: RobotKind[] = ["zeta", "epsilon", "delta", "gamma", "beta", "alpha"];

export const LOOKBOOK_KEY = "sever-lookbook-beta";
export function lookbookKey(kind: RobotKind) {
  return kind === "beta" ? LOOKBOOK_KEY : `sever-lookbook-${kind}`;
}
export const LOOKBOOK_PATH = "/__lookbook";

/** Shield on the right of the back (leftArm socket). */
export const DEFAULT_HOLD: Lookbook["hold"] = {
  shield: { arm: { rx: (-16 * Math.PI) / 180, ry: 0, rz: -0.1 }, fore: { rx: (-79 * Math.PI) / 180, ry: 0, rz: 0 } },
  sword: { arm: { rx: -Math.PI / 180, ry: 0.1, rz: 0.16 }, fore: { rx: -Math.PI / 2, ry: 0, rz: 0 } },
};

export const PART_LABEL: Record<string, string> = {
  chest: "Chest",
  chestPad: "Chest pad",
  core: "Core",
  backplate: "Back plate",
  waist: "Waist",
  head: "Head",
  visor: "Visor",
  antenna: "Antenna",
  shield: "Shield",
  swordBlade: "Sword blade",
  swordGuard: "Sword guard",
  swordHilt: "Sword hilt",
  swordPommel: "Sword pommel",
  shoulderL: "Shoulder L",
  shoulderR: "Shoulder R",
  upperArmL: "Upper arm L",
  upperArmR: "Upper arm R",
  elbowL: "Elbow L",
  elbowR: "Elbow R",
  foreL: "Forearm L",
  foreR: "Forearm R",
  fistL: "Fist L",
  fistR: "Fist R",
  thighL: "Thigh L",
  thighR: "Thigh R",
  shinL: "Shin L",
  shinR: "Shin R",
  bootL: "Boot L",
  bootR: "Boot R",
  pelvis: "Pelvis",
  torso: "Torso",
};

export function emptyLookbook(kind: RobotKind = "beta"): Lookbook {
  return {
    version: 2,
    kind,
    updatedAt: new Date().toISOString(),
    parts: {},
    hold: structuredClone(DEFAULT_HOLD),
    poses: {},
    shots: [],
  };
}

export function readXf(obj: {
  position: { x: number; y: number; z: number };
  scale: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
}): Xf {
  return {
    x: obj.position.x,
    y: obj.position.y,
    z: obj.position.z,
    sx: obj.scale.x,
    sy: obj.scale.y,
    sz: obj.scale.z,
    rx: obj.rotation.x,
    ry: obj.rotation.y,
    rz: obj.rotation.z,
  };
}

export function writeXf(
  obj: {
    position: { set: (x: number, y: number, z: number) => void };
    scale: { set: (x: number, y: number, z: number) => void };
    rotation: { set: (x: number, y: number, z: number) => void };
  },
  xf: Xf,
) {
  obj.position.set(xf.x, xf.y, xf.z);
  obj.scale.set(xf.sx, xf.sy, xf.sz);
  obj.rotation.set(xf.rx, xf.ry, xf.rz);
}

export function isLookbook(v: unknown): v is Lookbook {
  if (!v || typeof v !== "object") return false;
  const o = v as Lookbook;
  if ((o.version !== 1 && o.version !== 2) || !o.kind || !o.parts || typeof o.parts !== "object") return false;
  const hold = o.hold;
  if (!hold || typeof hold !== "object") return false;
  return isHold(hold.shield) && isHold(hold.sword);
}

function isHold(v: unknown): v is Hold {
  if (!v || typeof v !== "object") return false;
  const h = v as Hold;
  return isEuler(h.arm) && isEuler(h.fore);
}

function isEuler(v: unknown): v is Euler3 {
  if (!v || typeof v !== "object") return false;
  const e = v as Euler3;
  return Number.isFinite(e.rx) && Number.isFinite(e.ry) && Number.isFinite(e.rz);
}

export function preferLookbook(local: Lookbook | null, baked: Lookbook | null): Lookbook | null {
  if (!local) return baked;
  if (!baked) return local;
  return local.updatedAt >= baked.updatedAt ? local : baked;
}

export function loadLocal(kind: RobotKind = "beta"): Lookbook | null {
  try {
    const raw = localStorage.getItem(lookbookKey(kind));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return isLookbook(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

// Gameplay only reads these snapshots. Garage deliberately keeps loadLocal's
// fresh, mutable ownership: an unsaved edit must never mutate a live pose cache.
const localSnapshots = new Map<RobotKind, Lookbook | null>();
let localRevision = 0;

export function loadLocalCached(kind: RobotKind = "beta"): Lookbook | null {
  if (!localSnapshots.has(kind)) localSnapshots.set(kind, loadLocal(kind));
  return localSnapshots.get(kind) ?? null;
}

/** Also invalidate derived clip caches when a missing book becomes available. */
export function localLookbookRevision() { return localRevision; }

export function invalidateLocalLookbooks(kind?: RobotKind) {
  if (kind) localSnapshots.delete(kind);
  else localSnapshots.clear();
  localRevision += 1;
}

let localWatchers = 0;
let stopLocalWatch: (() => void) | null = null;

/** One browser subscription, shared by engines; the final owner removes it. */
export function watchLocalLookbooks(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {};
  if (localWatchers++ === 0) {
    invalidateLocalLookbooks();
    const onStorage = (event: StorageEvent) => {
      try {
        if (event.storageArea && event.storageArea !== window.localStorage) return;
      } catch { /* Blocked storage is already represented by an empty snapshot. */ }
      if (event.key === null) invalidateLocalLookbooks();
      else {
        const kind = CASTE_LIST.find(candidate => lookbookKey(candidate) === event.key);
        if (kind) invalidateLocalLookbooks(kind);
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") invalidateLocalLookbooks();
    };
    const onPageShow = () => invalidateLocalLookbooks();
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisible);
    stopLocalWatch = () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    if (--localWatchers === 0) {
      stopLocalWatch?.();
      stopLocalWatch = null;
      invalidateLocalLookbooks();
    }
  };
}

export function saveLocal(book: Lookbook) {
  try {
    localStorage.setItem(lookbookKey(book.kind), JSON.stringify(book));
  } catch {
    /* ignore */
  } finally {
    // Read back persisted bytes next time, rather than sharing Garage's mutable
    // book or publishing an unsaved edit after a quota/security failure.
    invalidateLocalLookbooks(book.kind);
  }
}

export async function loadProject(kind: RobotKind = "beta"): Promise<Lookbook | null> {
  try {
    const res = await fetch(`${LOOKBOOK_PATH}?kind=${kind}`, { cache: "no-store" });
    if (!res.ok) return null;
    const parsed = (await res.json()) as unknown;
    return isLookbook(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveProject(book: Lookbook): Promise<boolean> {
  try {
    const res = await fetch(LOOKBOOK_PATH, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(book),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function radToDeg(n: number) {
  return (n * 180) / Math.PI;
}

export function degToRad(n: number) {
  return (n * Math.PI) / 180;
}

export function applyLookbookParts(root: Object3D, book: Lookbook, skip: ReadonlySet<string> = new Set()) {
  const parts = new Map<string, Object3D>();
  root.traverse((o) => {
    const id = o.userData.part;
    if (typeof id !== "string" || o.visible === false) return;
    const prev = parts.get(id);
    if (!prev || ("isMesh" in o && (o as { isMesh?: boolean }).isMesh)) parts.set(id, o);
  });
  for (const [id, xf] of Object.entries(book.parts)) {
    if (skip.has(id)) continue;
    const obj = parts.get(id);
    if (obj) writeXf(obj, xf);
  }
}

export function applyLookbookHold(arm: Object3D, fore: Object3D, hold: Hold) {
  arm.rotation.set(hold.arm.rx, hold.arm.ry, hold.arm.rz);
  fore.rotation.set(hold.fore.rx, hold.fore.ry, hold.fore.rz);
}
