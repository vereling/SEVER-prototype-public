export const RENDER_SCALES = [1, 0.9, 0.8] as const;

// RAF cadence is not GPU time. A small target-relative tolerance absorbs
// ordinary 60Hz scheduling jitter; recovery needs real observed headroom.
export const TARGET_FRAME_SECONDS = 1 / 60;
export const PRESSURE_FRAME_SECONDS = TARGET_FRAME_SECONDS * 1.03;
export const RECOVERY_FRAME_SECONDS = TARGET_FRAME_SECONDS * 0.9;
const WINDOW_SECONDS = 0.5;

/** Two slow windows lower scale; ten headroom windows raise it.
 * Reference keeps the original per-frame thresholds for the partial A/B.
 */
export class RenderScaleGovernor {
  private readonly reference: boolean;
  constructor(reference = false) { this.reference = reference; }
  private level = 0;
  private slow = 0;
  private fast = 0;
  private elapsed = 0;
  private frames = 0;

  get scale() {
    return RENDER_SCALES[this.level];
  }

  sample(frameSeconds: number, active: boolean) {
    if (!active || !Number.isFinite(frameSeconds) || frameSeconds <= 0) {
      this.slow = this.fast = this.frames = this.elapsed = 0;
      return false;
    }
    if (this.reference) return this.sampleReference(frameSeconds);
    this.elapsed += frameSeconds;
    this.frames += 1;
    if (this.elapsed + 1e-9 < WINDOW_SECONDS) return false;
    const mean = this.elapsed / this.frames;
    this.elapsed = this.frames = 0;
    this.slow = mean > PRESSURE_FRAME_SECONDS + 1e-9 ? this.slow + 1 : 0;
    this.fast = mean <= RECOVERY_FRAME_SECONDS + 1e-9 ? this.fast + 1 : 0;
    return this.adjust(2, 10);
  }

  private sampleReference(frameSeconds: number) {
    if (frameSeconds >= 0.08) {
      this.slow = this.fast = 0;
      return false;
    }
    if (frameSeconds >= 0.0215) {
      this.slow += 1;
      this.fast = 0;
    } else {
      this.slow = Math.max(0, this.slow - 1);
      this.fast = frameSeconds <= 0.018 ? this.fast + 1 : 0;
    }
    return this.adjust(18, 300);
  }

  private adjust(slowNeeded: number, fastNeeded: number) {
    if (this.slow >= slowNeeded && this.level < RENDER_SCALES.length - 1) {
      this.level += 1;
      this.slow = this.fast = 0;
      return true;
    }
    if (this.fast >= fastNeeded && this.level > 0) {
      this.level -= 1;
      this.slow = this.fast = 0;
      return true;
    }
    return false;
  }
}

export function renderPixelRatio(deviceRatio: number, scale: number) {
  const dpr = Number.isFinite(deviceRatio) && deviceRatio > 0 ? deviceRatio : 1;
  return Math.max(0.8, Math.min(dpr, 1.5) * scale);
}
