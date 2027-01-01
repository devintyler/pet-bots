// While a card or a panel at the side is open, the free space beside it is the view (I61): whoever it is about slides out from
// behind it. The picture as a whole is shifted (`setViewOffset` of the camera), not the place in it, so it is the same in the glade, in
// the cave, in the old tree and in one of its rooms, and a finger still meets what is drawn under it. These are plain sums, in pixels.
export type Box = { x: number; y: number; w: number; h: number };
export type Slide = { x: number; y: number };

const AIR = 14; // px between somebody and a panel
const MOST = 0.5; // of the screen: farther than this the picture is never shifted

/** How far the free part of the screen reaches from left to right. */
export function free(panels: readonly Box[], width: number): { left: number; right: number } {
  let [left, right] = [0, width];
  for (const p of panels) p.x + p.w / 2 < width / 2 ? (left = Math.max(left, p.x + p.w)) : (right = Math.min(right, p.x));
  return left < right ? { left, right } : { left: 0, right: width };
}
const over = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Where the picture should be shifted to (to the right: above 0) so that `it` is clear. `it` is where it would be without any
 * shift, `now` the shift that holds already. It stays as it is unless a panel lies over it: so nothing moves without need, nor
 * to and fro while somebody walks.
 */
export function slideFor(it: Box, panels: readonly Box[], now: Slide, screen: { w: number; h: number }): Slide {
  const seen = { ...it, x: it.x + now.x, y: it.y + now.y }, off = seen.x + seen.w * 0.5 < 0 || seen.x + seen.w * 0.5 > screen.w;
  if (!off && !panels.some((p) => over(seen, p))) return now;
  const { left, right } = free(panels, screen.w), room = right - left - 2 * AIR;
  const x = room < it.w ? (left + right - it.w) / 2 : Math.min(Math.max(it.x, left + AIR), right - AIR - it.w); // as little as will do
  const most = screen.w * MOST;
  return { x: Math.min(Math.max(x - it.x, -most), most), y: now.y };
}
/**
 * The same on a phone held upright, where a sheet comes from below: up (below 0), so that `it` stands above the sheet, in the middle of
 * what is free. `top`: where the free part begins. Whoever is taller than that shows at least its head.
 */
export function liftFor(it: Box, panels: readonly Box[], now: Slide, { top, h }: { top: number; h: number }): Slide {
  const seen = { ...it, x: it.x + now.x, y: it.y + now.y };
  if (seen.y >= top && !panels.some((p) => over(seen, p))) return now;
  const foot = Math.min(h, ...panels.map((p) => p.y)), room = foot - top - 2 * AIR;
  const y = room < it.h ? top + AIR : Math.min(it.y, foot - AIR - it.h); // as little as will do
  return { x: 0, y: Math.max(-h * MOST, Math.min(0, y - it.y)) };
}
/** How far past the edges of the place one may look meanwhile, as parts of the screen: as much as is covered there, less what the shift shows already. */
export function beyond(panels: readonly Box[], slide: Slide, width: number): { left: number; right: number } {
  const { left, right } = free(panels, width);
  return { left: Math.max(0, (left - slide.x) / width), right: Math.max(0, (width - right + slide.x) / width) };
}
