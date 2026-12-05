export type ActionId =
  | "forward"
  | "back"
  | "left"
  | "right"
  | "leftArm"
  | "rightArm"
  | "roll"
  | "sprint"
  | "swap"
  | "swapLeft"
  | "eject"
  | "pause";

export type Bind =
  | { kind: "key"; code: string }
  | { kind: "mouse"; button: 0 | 1 | 2 }
  | { kind: "pad"; button: number };

export const ACTION_ROWS: { id: ActionId; label: string }[] = [
  { id: "forward", label: "Forward" },
  { id: "back", label: "Back" },
  { id: "left", label: "Left" },
  { id: "right", label: "Right" },
  { id: "leftArm", label: "Left arm" },
  { id: "rightArm", label: "Right arm" },
  { id: "roll", label: "Roll" },
  { id: "sprint", label: "Sprint" },
  { id: "swap", label: "Swap right" },
  { id: "swapLeft", label: "Swap left" },
  { id: "eject", label: "Eject" },
  { id: "pause", label: "Pause" },
];

export const FACTORY: Record<ActionId, Bind[]> = {
  forward: [
    { kind: "key", code: "KeyW" },
    { kind: "key", code: "ArrowUp" },
  ],
  back: [
    { kind: "key", code: "KeyS" },
    { kind: "key", code: "ArrowDown" },
  ],
  left: [
    { kind: "key", code: "KeyA" },
    { kind: "key", code: "ArrowLeft" },
  ],
  right: [
    { kind: "key", code: "KeyD" },
    { kind: "key", code: "ArrowRight" },
  ],
  leftArm: [
    { kind: "mouse", button: 0 },
    { kind: "pad", button: 6 },
  ],
  rightArm: [
    { kind: "mouse", button: 2 },
    { kind: "pad", button: 7 },
  ],
  roll: [
    { kind: "key", code: "Space" },
    { kind: "pad", button: 0 },
  ],
  sprint: [
    { kind: "key", code: "ShiftLeft" },
    { kind: "key", code: "ShiftRight" },
    { kind: "pad", button: 10 },
  ],
  swap: [
    { kind: "key", code: "KeyE" },
    { kind: "pad", button: 5 },
  ],
  swapLeft: [
    { kind: "key", code: "KeyQ" },
    { kind: "pad", button: 4 },
  ],
  eject: [
    { kind: "key", code: "KeyR" },
    { kind: "key", code: "KeyF" },
    { kind: "key", code: "KeyC" },
    { kind: "key", code: "KeyX" },
    { kind: "key", code: "KeyZ" },
    { kind: "key", code: "ControlLeft" },
    { kind: "pad", button: 11 },
  ],
  pause: [
    { kind: "key", code: "Escape" },
    { kind: "key", code: "KeyP" },
    { kind: "pad", button: 9 },
  ],
};

/** The factory before v0.69.88g. An untouched save of this set upgrades once. */
const PREVIOUS_FACTORY: Record<ActionId, Bind[]> = {
  swapLeft: [],
  forward: [
    { kind: "key", code: "KeyW" },
    { kind: "key", code: "ArrowUp" },
  ],
  back: [
    { kind: "key", code: "KeyS" },
    { kind: "key", code: "ArrowDown" },
  ],
  left: [
    { kind: "key", code: "KeyA" },
    { kind: "key", code: "ArrowLeft" },
  ],
  right: [
    { kind: "key", code: "KeyD" },
    { kind: "key", code: "ArrowRight" },
  ],
  leftArm: [
    { kind: "mouse", button: 0 },
    { kind: "pad", button: 0 },
  ],
  rightArm: [
    { kind: "mouse", button: 2 },
    { kind: "pad", button: 2 },
    { kind: "pad", button: 7 },
  ],
  roll: [
    { kind: "key", code: "Space" },
    { kind: "pad", button: 1 },
  ],
  sprint: [
    { kind: "key", code: "ShiftLeft" },
    { kind: "key", code: "ShiftRight" },
  ],
  swap: [
    { kind: "key", code: "KeyE" },
    { kind: "pad", button: 4 },
  ],
  eject: [
    { kind: "key", code: "KeyQ" },
    { kind: "pad", button: 5 },
  ],
  pause: [
    { kind: "key", code: "Escape" },
    { kind: "key", code: "KeyP" },
    { kind: "pad", button: 9 },
  ],
};

export const BINDS_KEY = "sever-binds";
export const DEFAULT_KEY = "sever-binds-default";

export function sameLayout(a: Record<ActionId, Bind[]>, b: Record<ActionId, Bind[]>) {
  return ACTION_ROWS.every((row) => {
    const left = a[row.id] ?? [];
    const right = b[row.id] ?? [];
    return left.length === right.length && left.every((bind) => right.some((other) => sameBind(bind, other)));
  });
}

export function sameBind(a: Bind, b: Bind) {
  if (a.kind !== b.kind) return false;
  if (a.kind === "key" && b.kind === "key") return a.code === b.code;
  if (a.kind === "mouse" && b.kind === "mouse") return a.button === b.button;
  if (a.kind === "pad" && b.kind === "pad") return a.button === b.button;
  return false;
}

export function cloneBinds(src: Record<ActionId, Bind[]>): Record<ActionId, Bind[]> {
  const out = {} as Record<ActionId, Bind[]>;
  for (const row of ACTION_ROWS) out[row.id] = src[row.id].map((b) => ({ ...b }));
  return out;
}

function isBind(v: unknown): v is Bind {
  if (!v || typeof v !== "object") return false;
  const b = v as Bind;
  if (b.kind === "key") return typeof b.code === "string" && b.code.length > 0;
  if (b.kind === "mouse") return b.button === 0 || b.button === 1 || b.button === 2;
  if (b.kind === "pad") return Number.isInteger(b.button) && b.button >= 0 && b.button < 20;
  return false;
}

let liveDefault = cloneBinds(FACTORY);

function writeStore(key: string, raw: string) {
  try {
    localStorage.setItem(key, raw);
  } catch {
    /* ignore */
  }
  try {
    sessionStorage.setItem(key, raw);
  } catch {
    /* ignore */
  }
}

function readStore(key: string): string | null {
  try {
    const v = localStorage.getItem(key);
    if (v) return v;
  } catch {
    /* ignore */
  }
  try {
    const v = sessionStorage.getItem(key);
    if (v) return v;
  } catch {
    /* ignore */
  }
  return null;
}

export function parseBinds(raw: string | null, fallback: Record<ActionId, Bind[]> = liveDefault): Record<ActionId, Bind[]> {
  const out = cloneBinds(fallback);
  if (!raw) return out;
  try {
    const data = JSON.parse(raw) as Partial<Record<ActionId, Bind[]>>;
    for (const row of ACTION_ROWS) {
      const list = data[row.id];
      if (!Array.isArray(list)) continue;
      const clean = list.filter(isBind);
      if (clean.length) out[row.id] = clean;
    }
  } catch {
    /* keep fallback */
  }
  return out;
}

export function saveBinds(binds: Record<ActionId, Bind[]>) {
  liveDefault = cloneBinds(binds);
  const raw = JSON.stringify(liveDefault);
  writeStore(BINDS_KEY, raw);
  writeStore(DEFAULT_KEY, raw);
}

const STOCK_KEYS_111 = {
  swap: ["KeyE"],
  swapLeft: ["KeyQ"],
  eject: ["ControlLeft", "KeyZ", "KeyX", "KeyC", "KeyF", "KeyR"],
} as const;

const STOCK_KEYS_112 = {
  swap: ["KeyF"],
  swapLeft: ["KeyE"],
  eject: ["KeyQ", "ControlLeft", "KeyZ", "KeyX", "KeyC", "KeyR"],
} as const;

function keySet(list: Bind[]) {
  return list.filter((b) => b.kind === "key").map((b) => b.code).sort().join("\0");
}

function matchesStock(binds: Record<ActionId, Bind[]>, stock: { swap: readonly string[]; swapLeft: readonly string[]; eject: readonly string[] }) {
  return (Object.keys(stock) as (keyof typeof stock)[]).every(
    (id) => keySet(binds[id]) === [...stock[id]].sort().join("\0"),
  );
}

function takeFactoryKeys(parsed: Record<ActionId, Bind[]>) {
  for (const id of ["swap", "swapLeft", "eject"] as const) {
    const kept = parsed[id].filter((b) => b.kind !== "key");
    const keys = FACTORY[id].filter((b) => b.kind === "key");
    parsed[id] = [...keys.map((b) => ({ ...b })), ...kept.map((b) => ({ ...b }))];
  }
  saveBinds(parsed);
  return cloneBinds(parsed);
}

export function loadBinds(): Record<ActionId, Bind[]> {
  const current = readStore(BINDS_KEY) ?? readStore(DEFAULT_KEY);
  let parsed = parseBinds(current, current ? cloneBinds(FACTORY) : liveDefault);
  let legacy = false;
  try { legacy = !!current && !Object.hasOwn(JSON.parse(current), "swapLeft"); } catch { /* invalid save uses defaults */ }
  if (legacy) {
    // Upgrade the two historical factory layouts, or only the owner-replaced
    // equipment actions in a custom layout. Preserve unrelated preferences.
    const old = parseBinds(current, cloneBinds(PREVIOUS_FACTORY));
    if (sameLayout(old, PREVIOUS_FACTORY)) parsed = cloneBinds(FACTORY);
    const changed = ["swap", "swapLeft", "eject"] as const;
    const reserved = changed.flatMap(id => FACTORY[id]);
    for (const row of ACTION_ROWS) {
      parsed[row.id] = parsed[row.id].filter(bind => !reserved.some(r => sameBind(bind, r)));
      if (!parsed[row.id].length) parsed[row.id] = FACTORY[row.id].filter(bind => !reserved.some(r => sameBind(bind, r))).map(b => ({ ...b }));
    }
    for (const id of changed) parsed[id] = FACTORY[id].map(b => ({ ...b }));
    if (!parsed.pause.length) parsed.pause = [{ kind: "key", code: "Escape" }];
    saveBinds(parsed);
    return cloneBinds(parsed);
  }
  if (current && (matchesStock(parsed, STOCK_KEYS_111) || matchesStock(parsed, STOCK_KEYS_112))) return takeFactoryKeys(parsed);
  liveDefault = cloneBinds(parsed);
  return cloneBinds(liveDefault);
}

export function stockBinds(): Record<ActionId, Bind[]> {
  return cloneBinds(FACTORY);
}

export function defaultBinds(): Record<ActionId, Bind[]> {
  return cloneBinds(liveDefault);
}

export function applyBind(binds: Record<ActionId, Bind[]>, action: ActionId, bind: Bind) {
  const next = cloneBinds(binds);
  for (const row of ACTION_ROWS) {
    next[row.id] = next[row.id].filter((b) => !sameBind(b, bind));
    if (row.id === action) next[row.id] = next[row.id].filter((b) => b.kind !== bind.kind);
  }
  next[action] = [...next[action], bind];
  if (next.pause.length === 0) return binds;
  return next;
}

const KEY_LABEL: Record<string, string> = {
  Space: "Space",
  ShiftLeft: "Shift",
  ShiftRight: "R-Shift",
  Escape: "Esc",
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
  Enter: "Enter",
  ControlLeft: "Ctrl",
  ControlRight: "R-Ctrl",
  AltLeft: "Alt",
  AltRight: "R-Alt",
};

const PAD_LABEL = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Select", "Start", "LS", "RS", "Up", "Down", "Left", "Right"];
const PAD_PS = ["Cross", "Circle", "Square", "Triangle", "L1", "R1", "L2", "R2", "Share", "Options", "L3", "R3", "Up", "Down", "Left", "Right"];

export function padNames(button: number): [string, string] | null {
  const xbox = PAD_LABEL[button];
  const ps = PAD_PS[button];
  return xbox && ps ? [xbox, ps] : null;
}

export function labelBind(b: Bind) {
  if (b.kind === "key") {
    if (KEY_LABEL[b.code]) return KEY_LABEL[b.code];
    if (b.code.startsWith("Key")) return b.code.slice(3);
    if (b.code.startsWith("Digit")) return b.code.slice(5);
    return b.code;
  }
  if (b.kind === "mouse") return b.button === 0 ? "LMB" : b.button === 2 ? "RMB" : "MMB";
  const names = padNames(b.button);
  return names ? `${names[0]} / ${names[1]}` : `Pad ${b.button}`;
}

export function labelAction(binds: Record<ActionId, Bind[]>, id: ActionId) {
  const list = binds[id] ?? [];
  if (!list.length) return "—";
  return list.map(labelBind).join(" / ");
}

export function actionHas(binds: Record<ActionId, Bind[]>, id: ActionId, held: (b: Bind) => boolean) {
  return (binds[id] ?? []).some(held);
}
