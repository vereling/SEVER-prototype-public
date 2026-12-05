export const PAD_ACCEPT = 0;
export const PAD_UP = 12;
export const PAD_DOWN = 13;
export const PAD_LEFT = 14;
export const PAD_RIGHT = 15;

export function menuIndex(index: number, count: number, delta: number) {
  if (count <= 0) return 0;
  const span = Math.abs(delta) + 1;
  return ((index + delta) % count + count * span) % count;
}

export function sliderStep(value: number, min: number, max: number, step: number, dir: number) {
  const size = step > 0 ? step : 1;
  const next = value + dir * size;
  const snapped = Math.round(next / size) * size;
  return Math.min(max, Math.max(min, snapped));
}

export const PAD_BACK = 1;
export const MENU_BUTTONS = [PAD_ACCEPT, PAD_BACK, PAD_UP, PAD_DOWN, PAD_LEFT, PAD_RIGHT] as const;
export type MenuButton = (typeof MENU_BUTTONS)[number];

/** Circle takes precedence if both face buttons go down on the same frame. */
export function menuCommand(current: ReadonlySet<number>, previous: ReadonlySet<number>) {
  if (current.has(PAD_BACK) && !previous.has(PAD_BACK)) return "back";
  if (current.has(PAD_ACCEPT) && !previous.has(PAD_ACCEPT)) return "confirm";
  return null;
}
