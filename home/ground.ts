// Sums about where one can stand. The server has the last word; the page only needs a good guess at once, for a drop.
import { canStand } from '../shared/place.ts';
import type { Place, Spot } from '../shared/place.ts';

export type Point = { x: number; y: number; z: number };

export const heightAt = (place: Place, spot: Spot): number => place.patches.find((p) => p.id === spot.patch)?.height ?? 0;

/** How far the place reaches from left to right, and how high its highest ground is. */
export function reach(place: Place): { left: number; right: number; top: number } {
  const xs = place.patches.flatMap((p) => p.corners.map((c) => c.x));
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.max(...place.patches.map((p) => p.height)) };
}

/** Where something lands that is let go of here: the highest ground below it, or else the nearest free ground. */
export function spotBelow(place: Place, at: Point): Spot {
  const below = place.patches.filter((p) => p.height <= at.y + 0.15).sort((a, b) => b.height - a.height);
  for (const { id: patch } of below) {
    const spot = { patch, x: at.x, z: at.z };
    if (canStand(place, spot)) return spot;
  }
  let best: Spot = place.points[0].at; // always free ground: the checker of `Place` sees to that
  let far = Infinity;
  const candidates = below.length ? below : place.patches;
  for (const { id: patch } of candidates)
    for (const spot of nearby(place, patch, at)) {
      const d = Math.hypot(spot.x - at.x, spot.z - at.z); // height does not count: things fall down, not sideways
      if (d < far && canStand(place, spot)) [best, far] = [spot, d];
    }
  return best;
}

/** The nearest points on the edges of a patch and of what stands on it, moved a little towards the free side. */
function* nearby(place: Place, patch: string, at: Point): Generator<Spot> {
  const { corners } = place.patches.find((p) => p.id === patch)!;
  const middle = { x: mean(corners.map((c) => c.x)), z: mean(corners.map((c) => c.z)) };
  const STEP = 0.06;
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const along = Math.min(1, Math.max(0, ((at.x - a.x) * (b.x - a.x) + (at.z - a.z) * (b.z - a.z)) / length ** 2));
    const x = a.x + along * (b.x - a.x);
    const z = a.z + along * (b.z - a.z);
    const home = Math.hypot(middle.x - x, middle.z - z) || 1;
    // Which side is inside depends on the shape, so try both sides of the edge, and towards the middle for corners.
    const [nx, nz] = [(-(b.z - a.z) / length) * STEP, ((b.x - a.x) / length) * STEP];
    yield { patch, x: x + nx, z: z + nz };
    yield { patch, x: x - nx, z: z - nz };
    yield { patch, x: x + ((middle.x - x) / home) * STEP, z: z + ((middle.z - z) / home) * STEP };
  }
  for (const block of place.blocks.filter((b) => b.patch === patch))
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 2 * Math.PI;
      yield { patch, x: block.x + Math.cos(a) * (block.r + STEP), z: block.z + Math.sin(a) * (block.r + STEP) };
    }
}
const mean = (xs: number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length;
