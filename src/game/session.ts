/** Local crash card. Not Sentry. Enough that "it crashed" isn't a dead end. */

export type Verb =
  | "idle"
  | "punch"
  | "hammer"
  | "laser"
  | "kick"
  | "graft"
  | "dump"
  | "roll"
  | "slam"
  | "sprint"
  | "eject";

export interface CrashCard {
  at: string;
  wave: number;
  score: number;
  verb: Verb;
  screen: string;
  error: string;
  where: string;
}

const CRASH_KEY = "sever-crash";
const SNAP_KEY = "sever-session";

interface Snap {
  wave: number;
  score: number;
  screen: string;
  verb: Verb;
}

let snap: Snap = { wave: 0, score: 0, screen: "title", verb: "idle" };
let armed = true;
let persisted: Snap | null = null;

export function note(verb: Verb) {
  snap.verb = verb;
}

export function mark(wave: number, score: number, screen: string) {
  snap.wave = wave;
  snap.score = score;
  snap.screen = screen;
  if (persisted && persisted.wave === snap.wave && persisted.score === snap.score &&
      persisted.screen === snap.screen && persisted.verb === snap.verb) return;
  try {
    localStorage.setItem(SNAP_KEY, JSON.stringify(snap));
    persisted = { ...snap };
  } catch {
    /* ignore */
  }
}

export function readCrash(): CrashCard | null {
  try {
    const raw = localStorage.getItem(CRASH_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CrashCard;
  } catch {
    return null;
  }
}

export function clearCrash() {
  try {
    localStorage.removeItem(CRASH_KEY);
  } catch {
    /* ignore */
  }
}

export function crash(err: unknown, where: string) {
  if (!armed) return;
  armed = false;
  const error = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  const card: CrashCard = {
    at: new Date().toISOString(),
    wave: snap.wave,
    score: snap.score,
    verb: snap.verb,
    screen: snap.screen,
    error: error.slice(0, 240),
    where,
  };
  try {
    localStorage.setItem(CRASH_KEY, JSON.stringify(card));
  } catch {
    /* ignore */
  }
  try {
    window.__severCrash = card;
  } catch {
    /* ignore */
  }
  console.error("[SEVER crash]", card, err);
}

export function armCrash() {
  armed = true;
}

declare global {
  interface Window {
    __severCrash?: CrashCard;
  }
}
