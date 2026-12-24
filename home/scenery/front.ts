// What grows nearest to the watcher, in front of the path: flower beds, a small pool to splash about in, and a ring of
// mushrooms. All of it is low, so that it never hides anybody's face.
import type { Place } from '../../shared/place.ts';
import type { Garden } from './garden.ts';
import type { Kit } from './glade.ts';
import * as big from './landmarks.ts';
import { now } from './season.ts';

export const POOL = { x: 2.7, z: 2.55, wide: 1.95, deep: 0.72 };
/** Only where the place has it: one can swim there. */
export const hasPool = (place: Place) => place.patches.some((p) => p.id === 'pool');

/** Each bed: its middle, how wide it is, and which flowers grow there, so that every one has colours of its own. */
const BEDS: [x: number, z: number, wide: number, what: (k: Kit) => Kit['daisy']][] = [
  [-12.6, 2.35, 1.3, (k) => [...k.poppy, k.daisy[0]]], [-8.9, 2.55, 1.5, (k) => [...k.bell, k.daisy[1]]], [-6.4, 2.2, 1.0, (k) => [k.daisy[2], k.poppy[0]]], [-2.4, 2.5, 1.5, (k) => [k.poppy[1], k.daisy[1], k.bell[1]]],
  [6.3, 2.3, 1.3, (k) => [...k.daisy, k.bell[0]]], [8.9, 2.6, 1.5, (k) => [...k.poppy, k.daisy[2]]], [12.3, 2.3, 1.3, (k) => [...k.bell, k.poppy[1]]],
];
export function plantFront(g: Garden, place: Place, kit: Kit): void {
  const { between, luck, pick } = g, flip = () => luck() < 0.5, snow = now.season === 'winter';
  for (const [x, z, wide, what] of BEDS) {
    const kinds = what(kit);
    for (let i = 0; i < (snow ? 5 : 26); i++) {
      const angle = luck() * 7, r = Math.sqrt(luck());
      g.put(pick(kinds), x + Math.cos(angle) * r * wide, z + Math.sin(angle) * r * 0.55, { size: between(0.75, 1.15), loose: 0.3, flip: flip() });
    }
    for (const side of [-1, 1]) g.put(pick([...kit.broad, kit.fern[1]]), x + side * wide * between(0.85, 1.05), z + between(-0.2, 0.35), { size: between(0.6, 0.85), loose: 0.1, flip: flip() });
    g.put(kit.stone[2], x + between(-0.6, 0.6) * wide, z + 0.6, { size: between(0.7, 1.1), flip: flip() });
  }
  if (!hasPool(place)) return;
  const { x, z, wide, deep } = POOL;
  // Round the pool: stones and reeds at the ends, flat stones to step in from, and two lily pads.
  for (const [dx, dz, size, k] of [[-1.02, 0.1, 1.05, 1], [-0.86, 0.75, 0.8, 2], [1.02, -0.05, 1, 1], [0.93, 0.7, 0.9, 2], [0.45, 1.08, 0.9, 2], [-0.35, 1.1, 1, 1], [-0.62, -0.95, 0.7, 2]]) g.put(kit.stone[k], x + dx * wide, z + dz * deep, { size, flip: flip() });
  for (const [dx, dz, size] of [[-1.1, -0.35, 0.62], [-1.0, 0.55, 0.5], [1.1, 0.35, 0.6]]) g.put(pick(kit.reeds), x + dx * wide, z + dz * deep, { size, loose: 0.1 });
  for (const at of [2, 3.45]) g.put(big.flatStone(0.8), at, z - deep * 0.98, { size: 0.42 });
  g.put(kit.lily[0], x + 0.95, z + 0.28, { y: 0.012, size: 0.75 }).put(kit.lily[1], x - 1.0, z + 0.3, { y: 0.012, size: 0.7 });
  // The ring of mushrooms, far enough apart to walk in.
  const ring = place.points.find((p) => p.id === 'mushroom-ring')?.at;
  if (ring) for (let i = 0; i < 11; i++) g.put(kit.mushroom[i % 3], ring.x + Math.cos((i / 11) * Math.PI * 2) * 0.86, ring.z + Math.sin((i / 11) * Math.PI * 2) * 0.42, { size: between(0.45, 0.7), flip: flip() });
}
