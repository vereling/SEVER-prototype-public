import { loadFocus } from "./focusGlobe.ts";
import { create } from "zustand";
import type { Floater, GameScreen, HudSnapshot, LimbHud, LimbId } from "./types";
import { readCrash } from "./session";
import { defaultLightFlags } from "./lightToggles";

const EMPTY_LIMB: LimbHud = { hp: 1, max: 1, attached: true, heat: 0 };

function emptyLimbs(): Record<LimbId, LimbHud> {
  return {
    head: { ...EMPTY_LIMB },
    torso: { ...EMPTY_LIMB },
    leftArm: { ...EMPTY_LIMB },
    rightArm: { ...EMPTY_LIMB },
    leftLeg: { ...EMPTY_LIMB },
    rightLeg: { ...EMPTY_LIMB },
  };
}

function readBest() {
  try {
    return Number(localStorage.getItem("sever-best") ?? "0") || 0;
  } catch {
    return 0;
  }
}

function readLook() {
  try {
    const n = Number(localStorage.getItem("sever-look") ?? "1");
    if (!Number.isFinite(n)) return 1;
    return Math.min(1.5, Math.max(0.5, n));
  } catch {
    return 1;
  }
}

function readFlag(key: string, fallback: boolean) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === "0") return false;
    if (raw === "1") return true;
  } catch {
    /* ignore */
  }
  return fallback;
}

function readTen(key: string, fallback: number) {
  try {
    const n = Number(localStorage.getItem(key));
    if (!Number.isFinite(n)) return fallback;
    if (n > 10) return fallback;
    return Math.min(10, Math.max(0, Math.round(n)));
  } catch {
    /* ignore */
  }
  return fallback;
}

export function persistTen(key: string, n: number) {
  const v = Math.min(10, Math.max(0, Math.round(n)));
  try {
    localStorage.setItem(key, String(v));
  } catch {
    /* ignore */
  }
  return v;
}

export function persistDof(on: boolean) {
  try {
    localStorage.setItem("sever-dof", on ? "1" : "0");
  } catch {
    /* ignore */
  }
  return on;
}

export function persistSmaa(on: boolean) {
  try {
    localStorage.setItem("sever-smaa", on ? "1" : "0");
  } catch {
    /* ignore */
  }
  return on;
}

export function persistComic(on: boolean) {
  try {
    localStorage.setItem("sever-comic", on ? "1" : "0");
  } catch {
    /* ignore */
  }
  return on;
}

export function persistLook(scale: number) {
  const v = Math.min(1.5, Math.max(0.5, scale));
  try {
    localStorage.setItem("sever-look", String(v));
  } catch {
    /* ignore */
  }
  return v;
}

function formatCrash(c: ReturnType<typeof readCrash>) {
  if (!c) return null;
  return `LAST CRASH · WAVE ${c.wave || "—"} · ${c.verb.toUpperCase()} · ${c.where}`;
}

export interface GameStore extends HudSnapshot {
  floaters: Floater[];
  setHud: (patch: Partial<HudSnapshot>) => void;
  setFloaters: (floaters: Floater[]) => void;
}

export const useGameStore = create<GameStore>((set) => ({
  screen: "title",
  wave: 0,
  kills: 0,
  severs: 0,
  combo: 0,
  score: 0,
  best: readBest(),
  playerLimbs: emptyLimbs(),
  message: null,
  muted: false,
  shake: true,
  pointerLocked: false,
  hint: "WASD move · Drag look · Click strike",
  hasLaser: false,
  laserReady: false,
  canSwap: false,
  promptX: null,
  promptY: null,
  promptName: null,
  overheat: false,
  overheatParts: [] as LimbId[],
  look: readLook(),
  crashLine: formatCrash(readCrash()),
  test: false,
  boss: false,
  bossFight: null,
  invincible: false,
  fps: 0,
  lightFlags: defaultLightFlags(),
  dof: readFlag("sever-dof", true),
  motionAmount: (() => { try { return localStorage.getItem("sever-motion-amount") == null ? 6 : readTen("sever-motion-amount", 6); } catch { return 6; } })(),
  focusGlobe: loadFocus(),
  smaa: readFlag("sever-smaa", false),
  comic: readFlag("sever-comic", true),
  bootBlack: true,
  bootLoad: 0,
  bootStage: "Preparing game",
  floaters: [],
  setHud: (patch) => set(patch),
  setFloaters: (floaters) => set({ floaters }),
}));

export function persistBest(score: number) {
  const best = Math.max(readBest(), score);
  try {
    localStorage.setItem("sever-best", String(best));
  } catch {
    /* ignore */
  }
  return best;
}
