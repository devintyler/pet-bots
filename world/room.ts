// Where one may come to stand so that everybody can be seen. You look from the front, so somebody a little behind or before
// another is hidden by it: what counts is how far apart two are sideways. Whoever moves in gives room to those who are
// there, or on their way there. Walking past each other is as it was (walk.ts).
import { canStand } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import { half, whereNow, whereTo } from './life.ts';
import type { Life } from './life.ts';
import type { Creature, World } from './state.ts';

/** More than a light overlap: nearer sideways than this share of what their widths take. */
export const HIDES = 0.75;
/** What is aimed for when somebody moves in: a little more than that. */
const APART = 0.9;
/** So far to each side it looks for a place. */
const ASIDE = 1.6;

const height = (w: World, patch: string) => w.place.patches.find((p) => p.id === patch)!.height;
/** Would one at `a` and one at `b`, so wide together, hide each other? */
export const covers = (w: World, a: Spot, b: Spot, wide: number, share = HIDES): boolean =>
  Math.abs(height(w, a.patch) - height(w, b.patch)) < 0.3 && Math.abs(a.z - b.z) < 2.5 && Math.abs(a.x - b.x) < share * wide;

/** While an egg opens, and while somebody is welcomed: what must be seen, and who it is. */
export function onShow(w: World): { at: Spot; half: number; who?: string } | null {
  const o = w.opening;
  if (!o) return null;
  const c = w.creatures.find((x) => x.id === o.hatched), at = c ? whereNow(c, w.now).at : (o.at ?? w.eggs.find((e) => e.id === o.egg)?.at);
  return at ? { at, half: c ? half(c) : 0.3, who: c?.id } : null;
}
/** Does somebody of this width, at this spot, stand before it? */
export function before(w: World, spot: Spot, wide: number): boolean {
  const s = onShow(w);
  return !!s && spot.z > s.at.z + 0.05 && covers(w, spot, s.at, s.half + wide);
}

/** Can `c` stand there, and see and be seen? */
export function inSight(life: Life, c: Creature, spot: Spot, share = APART): boolean {
  const w = life.world;
  if (onShow(w)?.who !== c.id && before(w, spot, half(c))) return false;
  return w.creatures.every((o) => o === c || o.carried || !covers(w, spot, whereTo(o), half(c) + half(o), share));
}

/** The nearest spot to the side of `wish`, at the same depth, where it can be seen; `wish` itself if there is none. */
export function toTheSide(life: Life, c: Creature, wish: Spot): Spot {
  if (inSight(life, c, wish, HIDES)) return wish;
  const { place } = life.world, from = whereNow(c, life.world.now).at, near = from.x < wish.x ? -1 : 1;
  for (let far = 0.15; far <= ASIDE; far += 0.15)
    for (const side of [near, -near]) {
      const spot = { patch: wish.patch, x: Math.round((wish.x + side * far) * 1000) / 1000, z: wish.z };
      if (canStand(place, spot) && inSight(life, c, spot)) return spot;
    }
  return wish;
}
