import * as THREE from "three";
import type { RobotKind } from "./types";
import { retainRenderResource, releaseRenderResource } from "./renderResources.ts";

const GLYPH_KINDS: readonly RobotKind[] = ["zeta", "epsilon", "delta", "gamma", "beta", "alpha"];
type Entry = { texture: THREE.Texture; ready: Promise<boolean>; finish: (ok: boolean) => void };

/** A renderer owns these six texture identities. Never share this cache with
 * Garage's renderer: only robots within the same renderer share its leases. */
export class GlyphTextureCache {
  private readonly entries = new Map<RobotKind, Entry>();
  private disposed = false;

  constructor(private readonly timeoutMs = 8000) {}

  texture(kind: RobotKind): THREE.Texture | null {
    if (this.disposed || typeof document === "undefined") return null;
    const existing = this.entries.get(kind);
    if (existing) return existing.texture;

    // Transparent, valid fallback: a missing glyph never becomes a solid gold
    // square and never holds the loading screen indefinitely.
    const blank = document.createElement("canvas");
    blank.width = blank.height = 1;
    const texture: THREE.Texture = new THREE.Texture(blank);
    texture.colorSpace = THREE.NoColorSpace;
    texture.needsUpdate = true;
    retainRenderResource(texture); // cache owner, independent of robot leases

    let finish!: (ok: boolean) => void;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ready = new Promise<boolean>(resolve => {
      finish = ok => {
        if (settled) return;
        settled = true;
        if (timer !== undefined) clearTimeout(timer);
        resolve(ok);
      };
    });
    this.entries.set(kind, { texture, ready, finish });
    timer = setTimeout(() => finish(false), this.timeoutMs);
    try {
      new THREE.ImageLoader().load(`/glyphs/${kind}.png`, async image => {
        // Explicit decode keeps first use from deferring image decoding to the
        // first gameplay draw. The same deadline covers a stalled decoder.
        if (this.disposed || settled) return;
        try { await image.decode?.(); } catch { finish(false); return; }
        // A late response after cancellation/timeout must not revive a released
        // texture or silently change an explicitly completed fallback stage.
        if (this.disposed || settled) return;
        texture.image = image;
        texture.needsUpdate = true;
        finish(true);
      }, undefined, () => finish(false));
    } catch {
      finish(false);
    }
    return texture;
  }

  async prepare(): Promise<{ failed: number; cancelled: boolean }> {
    const pending = GLYPH_KINDS.map(kind => {
      this.texture(kind);
      return this.entries.get(kind)?.ready ?? Promise.resolve(false);
    });
    const results = await Promise.all(pending);
    return { failed: results.filter(ok => !ok).length, cancelled: this.disposed };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const entry of this.entries.values()) {
      entry.finish(false);
      releaseRenderResource(entry.texture);
    }
    this.entries.clear();
  }
}

export function createGlyphTextureCache() { return new GlyphTextureCache(); }
export function prepareGlyphs(cache: GlyphTextureCache) { return cache.prepare(); }
