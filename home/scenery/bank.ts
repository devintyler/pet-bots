// The grassy bank behind the trees of the deep glade, with its edge of earth and stones, steps, grass and lanterns. The older
// `glade.json` has none.
import { closedCurve, colourOf, openCurve, oval, randomFrom, roughen, shade, sketch } from '../../draw/ink/index.ts';
import type { Drawing, Shape } from '../../draw/ink/index.ts';
import type { Mesh } from 'three';
import type { Place } from '../../shared/place.ts';
import type { Garden } from './garden.ts';
import type { Hanging, Kit } from './glade.ts';
import { floorOf } from './grounds.ts';
import * as big from './landmarks.ts';
import { STONE, WARM_INK, moss } from './plants.ts';
import { now } from './season.ts';

export const bankOf = (place: Place) => place.patches.find((p) => p.id === 'bank');

/** What stood in the back of the glade makes room: bushes go behind the bank, and small plants to its foot. */
export function makeRoom(place: Place): (x: number, z: number, what: 'bush' | 'plant') => { x: number; y: number; z: number } {
  const bank = bankOf(place);
  return (x, z, what) => {
    if (!bank || x < -4.95 || x > 14) return { x, y: 0, z };
    if (what === 'bush') return { x, y: bank.height, z: -5.15 - (Math.abs(z * 7) % 0.6) };
    return x > -0.9 && z < -1.2 && z > -2.6 ? { x, y: 0, z: -2.7 } : { x, y: 0, z };
  };
}

/** A piece of the edge: earth with stones in it, and grass that hangs over from above. */
function edge(wide: number, high: number, seed: number): Drawing {
  const luck = randomFrom(seed), h = wide / 2, earth = colourOf('#8a6647');
  const stones = Array.from({ length: Math.round(wide * 2.2) }, (_, i): Shape => {
    const r = 0.07 + luck() * 0.09, x = -h + ((i + 0.5) * wide) / Math.round(wide * 2.2) + (luck() - 0.5) * 0.15, y = 0.04 + luck() * (high * 0.5);
    return { outline: roughen(oval(x, y, r * 1.35, r, 0.02), 'facets', 0.012, seed + i), length: 0.3, color: shade(STONE, -0.12 + luck() * 0.06), tip: shade(STONE, 0.02), surface: 'stone' };
  });
  return sketch([
    { big: true, outline: closedCurve([[-h, -0.05, 1], [-h, high, 1], [h, high, 1], [h, -0.05, 1]], 0.06), length: high, color: shade(earth, -0.12), tip: shade(earth, 0), surface: 'stone', lines: [{ points: openCurve([[-h * 0.6, high * 0.5], [-h * 0.3, high * 0.42], [0, high * 0.5]]), width: 0.7 }] },
    ...stones,
    moss([[-h - 0.03, high - 0.1], [-h - 0.03, high + 0.035], [0, high + 0.045], [h + 0.03, high + 0.035], [h + 0.03, high - 0.1], [h * 0.6, high - 0.17], [h * 0.2, high - 0.09], [-h * 0.25, high - 0.19], [-h * 0.65, high - 0.1]], 1.2, seed),
  ], { ink: WARM_INK, line: 1 });
}

export function raiseBank(g: Garden, place: Place, kit: Kit): { floors: Mesh[]; lanterns: Hanging[] } {
  const bank = bankOf(place);
  if (!bank) return { floors: [], lanterns: [] };
  const { luck, between, pick } = g, y = bank.height, WIDE = 1.5;
  const pieces = [3, 14, 27].map((seed) => edge(WIDE, y, seed));
  const ledge = place.patches.find((p) => p.id === 'ledge')!.corners.map((c) => c.x);
  for (let x = -0.95 + WIDE / 2; x < 14.4; x += WIDE - 0.02) if (x < Math.min(...ledge) - 0.2 || x > Math.max(...ledge) + 0.2) g.put(pick(pieces), x, -2.78, { flip: luck() < 0.5 });
  for (const x of [-3.6, -2.1]) g.put(pick(pieces), x, -3.33);
  g.put(kit.stone[0], -4.35, -3.4, { size: 1.5 }).put(kit.bush[2], -4.75, -4.3, { size: 1.05, loose: 0.02 });
  // stone steps, where the bank is climbed most often
  for (const x of [1.1, 9.8]) g.put(big.flatStone(1.1), x, -2.62, { size: 0.95 }).put(big.flatStone(0.95), x + 0.04, -2.74, { size: 0.9, y: 0.19 });
  for (const [x, z] of [[-6.75, -3.06], [-5.45, -3.56]]) g.put(big.flatStone(1.1), x, z, { size: 0.52, flip: luck() < 0.5 });

  // Grass and flowers on top. Low, where they walk, and high along the back.
  const onPath = (z: number) => Math.abs(z + 3.75) < 0.3;
  const snow = now.season === 'winter';
  for (let i = 0; i < (snow ? 150 : 620); i++) {
    const x = between(-4.2, 14.2), z = between(-5.1, -2.84);
    if (x < -1.2 && z > -3.4) continue;
    if (onPath(z) || place.points.some((p) => p.at.patch === 'bank' && Math.abs(p.at.x - x) < 0.35 && Math.abs(p.at.z - z) < 0.4)) continue;
    g.put(pick(kit.tuft), x, z, { y, size: between(0.7, 1.2) * (z < -4.7 ? 1.15 : 0.7), loose: 0.4, flip: luck() < 0.5, tint: big.tinted(between(0.84, 1.02)) });
  }
  for (let i = 0; i < (snow ? 20 : 70); i++) {
    const back = luck() < 0.7, z = back ? between(-5.1, -4.75) : between(-3.1, -2.86), x = between(-1, 14);
    g.put(pick([...kit.daisy, ...kit.bell, ...kit.poppy, ...(back ? [...kit.fern, ...kit.mushroom] : [])]), x, z, { y, size: between(0.75, 1.1), loose: 0.3, flip: luck() < 0.5 });
  }
  g.put(big.lanternPost(), 0.3, -4.55, { y }).put(big.lanternPost(), 9.1, -4.6, { y, flip: true });
  const lanterns = [{ x: 0.72, y: y + 1.64, z: -4.53, size: 0.72 }, { x: 8.68, y: y + 1.64, z: -4.58, size: 0.72 }];
  const top = [{ x: -4.7, z: -5.6 }, { x: 15.5, z: -5.6 }, { x: 15.5, z: -2.78 }, ...bank.corners.slice(3).map((c) => ({ x: c.x, z: c.z + 0.02 }))];
  return { floors: [floorOf(top, y, 'grass')], lanterns };
}
