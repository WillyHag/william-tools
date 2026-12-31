export type Direction = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";
export type FocusRect = { left: number; right: number; top: number; bottom: number };

// Horizontal movement stays in the current visual row. Vertical movement first
// chooses the nearest row, then the control closest to the current column.
export function directionalFocus(rects: readonly FocusRect[], current: number, direction: Direction): number | null {
  const a = rects[current];
  if (!a) return null;
  const horizontal = direction === "ArrowLeft" || direction === "ArrowRight";
  const backward = direction === "ArrowLeft" || direction === "ArrowUp";
  const centerX = (r: FocusRect) => (r.left + r.right) / 2;
  const centerY = (r: FocusRect) => (r.top + r.bottom) / 2;
  const candidates: { index: number; distance: number; alignment: number }[] = [];
  rects.forEach((b, index) => {
    if (index === current) return;
    if (horizontal) {
      const overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      const minHeight = Math.min(a.bottom - a.top, b.bottom - b.top);
      const dx = (centerX(b) - centerX(a)) * (backward ? -1 : 1);
      if (overlap >= minHeight * 0.5 && dx > 2)
        candidates.push({ index, distance: dx, alignment: Math.abs(centerY(b) - centerY(a)) });
    } else {
      const gap = backward ? a.top - b.bottom : b.top - a.bottom;
      if (gap >= -2)
        candidates.push({ index, distance: Math.max(0, gap), alignment: Math.abs(centerX(b) - centerX(a)) });
    }
  });
  if (!candidates.length) return null;
  const nearest = Math.min(...candidates.map(c => c.distance));
  return candidates.filter(c => c.distance <= nearest + (horizontal ? 0 : 3))
    .sort((a, b) => a.alignment - b.alignment || a.distance - b.distance || a.index - b.index)[0].index;
}
