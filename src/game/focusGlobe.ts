/** World units for size/softness; blur radius is in pixels at 1080p. */
export interface FocusGlobeSettings {
  size: number;
  softness: number;
  blur: number;
}
export const FOCUS_DEFAULTS: FocusGlobeSettings = { size: 3.5, softness: 18, blur: 18 };
export const FOCUS_LIMITS = { size: [2.5, 14], softness: [5, 40], blur: [4, 28] } as const;
export const FOCUS_STORAGE = "sever-focus-globe-v1";
export function normalizeFocus(value: unknown): FocusGlobeSettings {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const result = { ...FOCUS_DEFAULTS };
  for (const key of Object.keys(result) as (keyof FocusGlobeSettings)[]) {
    const n = source[key],
      [lo, hi] = FOCUS_LIMITS[key];
    if (typeof n === "number" && Number.isFinite(n)) result[key] = Math.min(hi, Math.max(lo, n));
  }
  return result;
}
export function loadFocus(): FocusGlobeSettings {
  try {
    return normalizeFocus(JSON.parse(localStorage.getItem(FOCUS_STORAGE) || "null"));
  } catch {
    return { ...FOCUS_DEFAULTS };
  }
}
export function saveFocus(value: FocusGlobeSettings) {
  const result = normalizeFocus(value);
  try {
    localStorage.setItem(FOCUS_STORAGE, JSON.stringify(result));
  } catch {
    /* storage optional */
  }
  return result;
}
/** C2 continuous onset, then an asymptotic tail: no visible boundary or cap. */
export function focusBlur(distance: number, s: FocusGlobeSettings, boss = false) {
  const t = Math.max(0, distance - s.size) / s.softness;
  const fade = 1 - Math.exp(-3 * t * t * t);
  return Math.max(boss ? Math.max(6, s.blur * 0.75) : 0, s.blur * fade);
}
