// A place: where creatures can be, and the points they can go to. The world walks on it and the page draws scenery on
// it, so this file holds only what both need. Bushes, lamps and light belong to `home/`.
//
// The measure: 1 is about as tall as a middling creature. x runs from left to right, z towards the watcher, and height
// belongs to the patch you stand on.
import { also, id, list, maybe, number, object, oneOf, text, yesNo } from './check.ts';
import type { Typed } from './check.ts';

const x = number(-50, 50),
  z = number(-20, 20);

/** Where somebody or something is. The patch is needed because one can lie above another, such as a tree house. */
export const Spot = object({ patch: id(), x, z });
export type Spot = Typed<typeof Spot>;

export const POINT_KINDS = ['open', 'hide', 'sleep', 'nest', 'water', 'play', 'shelf', 'gifts', 'shop', 'portal', 'farewell', 'view'] as const;

/** What happens to somebody who hops there: it is thrown up high, water splashes, or leaves fly about. */
export const GIVES = ['spring', 'splash', 'leaves'] as const;

const form = object({
  id: id(),
  name: text(40),
  // Flat pieces of ground on which creatures walk freely, as outlines of corners.
  // `water`: one swims there. Nobody's way leads through it, unless they want to go in or out, and nothing is laid down on it.
  patches: list(object({ id: id(), height: number(0, 10, 0), water: maybe(yesNo()), corners: list(object({ x, z }), { least: 3, most: 40 }) }), { least: 1, most: 30 }),
  // The only ways from one patch to another.
  joins: list(object({ from: Spot, to: Spot, by: oneOf(['walk', 'hop'], 'walk') }), { most: 40 }),
  // Round things in the way: walk around them.
  blocks: list(object({ patch: id(), x, z, r: number(0.05, 5) }), { most: 100 }),
  // Points with a name. The text is what a model reads: "the round door in the old tree, far left".
  points: list(object({ id: id(), kind: oneOf(POINT_KINDS, 'open'), at: Spot, text: text(100), gives: maybe(oneOf(GIVES)) }), { least: 1, most: 40 }),
});

export const Place = also(form, (p, problem) => {
  const patches = new Set(p.patches.map((q) => q.id));
  if (patches.size < p.patches.length) problem('two patches have the same id');
  if (new Set(p.points.map((q) => q.id)).size < p.points.length) problem('two points have the same id');
  const on = (what: string, spot: Spot) => canStand(p, spot) || problem(`${what} is not on free ground`);
  for (const q of p.points) on(`the point ${q.id}`, q.at);
  for (const j of p.joins) {
    on(`the join from ${j.from.patch} to ${j.to.patch} starts where it`, j.from);
    on(`the join from ${j.from.patch} to ${j.to.patch} ends where it`, j.to);
  }
  // Joins go both ways, so start anywhere and see how far you get.
  const reached = new Set([p.patches[0].id]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const { from, to } of p.joins)
      if (reached.has(from.patch) !== reached.has(to.patch)) {
        reached.add(from.patch).add(to.patch);
        grew = true;
      }
  }
  for (const q of patches) if (!reached.has(q)) problem(`nobody can get to the patch ${q}`);
});
export type Place = Typed<typeof form>;

/** Does one swim there? */
export const isWater = (place: Place, patch: string): boolean => !!place.patches.find((p) => p.id === patch)?.water;
/** Is this spot on its patch, and not inside something? */
export function canStand(place: Place, spot: Spot): boolean {
  const patch = place.patches.find((p) => p.id === spot.patch);
  if (!patch || !inside(patch.corners, spot)) return false;
  return place.blocks.every((b) => b.patch !== spot.patch || Math.hypot(b.x - spot.x, b.z - spot.z) >= b.r);
}
// Draw a line from the point to the far right and count the edges it crosses: an odd number means inside.
function inside(corners: { x: number; z: number }[], at: { x: number; z: number }): boolean {
  let odd = false;
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length];
    if (a.z > at.z !== b.z > at.z && at.x < a.x + ((at.z - a.z) / (b.z - a.z)) * (b.x - a.x)) odd = !odd;
  });
  return odd;
}
