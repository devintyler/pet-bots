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

/**
 * The ground that is seen right behind `feet` from the eye: the bank at the back, the top of a branch, the path in front. On
 * the screen that is where somebody seems to stand, so it is where one expects them to land. Null: only sky or bushes there.
 */
export function spotSeen(place: Place, eye: Point, feet: Point, swims = true): Spot | null {
  let best: Spot | null = null, near = Infinity;
  for (const { id: patch, height, water } of place.patches) {
    if ((water && !swims) || Math.abs(eye.y - feet.y) < 1e-4) continue;
    const t = (eye.y - height) / (eye.y - feet.y); // 1 is at the feet, more is behind them
    // A floor above the eye is only seen as an edge: then it is enough to be a little above it.
    const spot = { patch, x: eye.x + (feet.x - eye.x) * t, z: eye.z + (feet.z - eye.z) * t };
    if (t > 0.3 && t < near && canStand(place, spot)) [best, near] = [spot, t];
  }
  return best ?? edgeSeen(place, eye, feet);
}
/** Floors as high as the eye or higher, such as branches: seen from below, the feet only have to be just above their edge. */
function edgeSeen(place: Place, eye: Point, feet: Point): Spot | null {
  let best: Spot | null = null, near = 0.45;
  for (const { id: patch, height, corners } of place.patches) {
    if (height < 1) continue;
    const z = mean(corners.map((c) => c.z)), t = (z - eye.z) / (feet.z - eye.z);
    const spot = { patch, x: eye.x + (feet.x - eye.x) * t, z }, above = eye.y + (feet.y - eye.y) * t - height;
    if (above > -0.12 && above < near && canStand(place, spot)) [best, near] = [spot, above];
  }
  return best;
}

/** Where something lands that is let go of here: the highest ground below it, or else the nearest free ground. */
export function spotBelow(place: Place, at: Point): Spot {
  const below = place.patches.filter((p) => !p.water && p.height <= at.y + 0.15).sort((a, b) => b.height - a.height);
  for (const { id: patch } of below) {
    const spot = { patch, x: at.x, z: at.z };
    if (canStand(place, spot)) return spot;
  }
  let best: Spot = place.points[0].at; // always free ground: the checker of `Place` sees to that
  let far = Infinity;
  const candidates = below.length ? below : place.patches.filter((p) => !p.water);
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
