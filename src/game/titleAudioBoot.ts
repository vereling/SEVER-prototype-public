/** Kept separate so the server-rendered document can start title I/O before
 * the game bundle and WebGL boot, without loading the audio/three.js graph. */
export const TITLE_MUSIC_FILES = ["/audio/music/sever-title-intro.ogg", "/audio/music/sever-title-loop.ogg"] as const;

type TitleBytes = readonly [ArrayBuffer, ArrayBuffer];

type TitleBoot = {
  takeBytes(): Promise<TitleBytes | null> | null;
  takeContext(): AudioContext | null;
};

// Standalone authored JavaScript: a bundler cannot rewrite its closures or
// leave helper references unavailable in the server's inline script.
export const TITLE_AUDIO_BOOT_SCRIPT = `((scope, files, waitMs) => {
  if (scope.__severTitleBoot) return;
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), waitMs);
  const get = async (url) => {
    const response = await fetch(url, { signal: abort.signal });
    if (!response.ok) throw new Error("Title asset unavailable");
    return response.arrayBuffer();
  };
  // Handle failure immediately: the engine may not have loaded yet.
  let bytes = Promise.all([get(files[0]), get(files[1])])
    .catch(() => null).finally(() => clearTimeout(timeout));
  let ctx = null;
  const eventNames = ["pointerdown", "pointerup", "click", "keydown"];
  const detach = () => {
    for (const event of eventNames) scope.removeEventListener(event, unlock, true);
  };
  function unlock(event) {
    // Gamepad polling is not user activation. The browser remains authoritative
    // on whether a real pointer or keyboard event can resume audio.
    if (!event.isTrusted || navigator.userActivation?.isActive === false) return;
    try {
      const Ctx = scope.AudioContext || scope.webkitAudioContext;
      if (!Ctx) return;
      ctx ??= new Ctx({ latencyHint: "interactive" });
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    } catch { /* the game can retry on a later gesture */ }
  }
  for (const event of eventNames) scope.addEventListener(event, unlock, true);
  scope.__severTitleBoot = {
    takeBytes: () => {
      const next = bytes;
      bytes = null;
      return next;
    },
    takeContext: () => {
      detach();
      const next = ctx;
      ctx = null;
      return next;
    },
  };
})(window, ${JSON.stringify(TITLE_MUSIC_FILES)}, 5000);`;

export function claimTitleBoot() {
  if (typeof window === "undefined") return null;
  const scope = window as Window & { __severTitleBoot?: TitleBoot };
  const boot = scope.__severTitleBoot;
  delete scope.__severTitleBoot;
  return boot ?? null;
}
