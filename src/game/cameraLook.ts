/** Positive browser mouse Y is DOWN. Positive chase pitch raises the eye and looks down. */
export const CHASE_HEIGHT_SCALE = 1;
export const CHASE_ORBIT_PITCH = 0.28;
export const DEFAULT_VIEW_PITCH = -0.10;
export const VIEW_PITCH_LIMIT = 0.62;
export const VIEW_PITCH_MIN = -1.40;
export function mouseViewPitch(pitch: number, dy: number, sensitivity: number, rateDy = 0, rateSensitivity = sensitivity) {
  return Math.max(VIEW_PITCH_MIN, Math.min(VIEW_PITCH_LIMIT,
    pitch + Math.max(-72, Math.min(72, dy)) * sensitivity + rateDy * rateSensitivity));
}
