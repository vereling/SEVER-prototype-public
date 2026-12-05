export type Chamfer = "tlbr" | "trbl" | "all";

/** Equal px on both axes so every cut is 45°. */
export function chamferPath(w: number, h: number, cut: number, kind: Chamfer = "tlbr") {
  if (w < 2 || h < 2) return "";
  const c = Math.max(0, Math.min(cut, w / 2, h / 2));
  if (kind === "all") {
    return `M${c},0 H${w - c} L${w},${c} V${h - c} L${w - c},${h} H${c} L0,${h - c} V${c} Z`;
  }
  if (kind === "trbl") {
    return `M0,0 H${w - c} L${w},${c} V${h} H${c} L0,${h - c} Z`;
  }
  return `M${c},0 H${w} V${h - c} L${w - c},${h} H0 V${c} Z`;
}
