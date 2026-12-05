/** Pause/lock helpers. Pure so lock failures can be tested without the canvas. */

export type PauseScreen = "title" | "playing" | "paused" | "dead" | "victory" | "garage";

export function isPointerLockNoise(err: unknown) {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err ?? "");
  return /pointerlock|PointerLock|NotAllowedError/i.test(msg);
}

/** Convert a lock API return value into a promise that never rejects. */
export function settleLockAttempt(result: Promise<void> | void): Promise<void> {
  if (result && typeof (result as Promise<void>).then === "function") {
    return (result as Promise<void>).then(
      () => undefined,
      () => undefined,
    );
  }
  return Promise.resolve();
}

/**
 * Call the lock API, swallow sync throws and rejected promises.
 * Recheck stillWanted before the fallback. If a delayed grant arrives after
 * pause/leave, call releaseLate so the pause menu is not mouse-captured.
 */
export async function requestPointerLockWithFallback(
  request: (kind: "adjusted" | "plain") => Promise<void> | void,
  isLocked: () => boolean,
  stillWanted: () => boolean = () => true,
  releaseLate: () => void = () => {},
): Promise<void> {
  const attempt = async (kind: "adjusted" | "plain") => {
    if (!stillWanted()) return;
    try {
      await settleLockAttempt(request(kind));
    } catch {
      /* request() threw synchronously */
    }
  };
  await attempt("adjusted");
  if (!stillWanted()) {
    if (isLocked()) releaseLate();
    return;
  }
  if (isLocked()) return;
  await attempt("plain");
  if (!stillWanted() && isLocked()) releaseLate();
}

export function applyPauseInput(
  screen: PauseScreen,
  ev: { pauseEdge: boolean; leftPreview: boolean; lockLost: boolean },
): PauseScreen {
  if (screen === "paused" && ev.pauseEdge) return "playing";
  if (screen === "playing" && (ev.pauseEdge || ev.leftPreview || ev.lockLost)) return "paused";
  return screen;
}

/** Don't ask for lock while Esc/P is still held — browsers refuse lock on the unlock key. */
export function shouldRequestLock(ev: { playing: boolean; locked: boolean; pauseHeld: boolean }) {
  return ev.playing && !ev.locked && !ev.pauseHeld;
}

/** True while we still want a granted lock (even if we already have one). */
export function stillWantsLock(ev: { playing: boolean; pauseHeld: boolean }) {
  return ev.playing && !ev.pauseHeld;
}
