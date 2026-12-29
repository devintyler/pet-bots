// A place: where creatures can be, and the points they can go to. The world walks on it and the page draws scenery on
// it, so this file holds only what both need. Bushes, lamps and light belong to `home/`.
//
// The measure: 1 is about as tall as a middling creature. x runs from left to right, z towards the watcher, and height
// belongs to the patch you stand on.
import { also, id, list, maybe, number, object, oneOf, text, yesNo } from './check.ts';
import type { Typed } from './check.ts';

const x = number(-200, 200),
  z = number(-20, 20);

/** Where somebody or something is. The patch is needed because one can lie above another, such as a tree house. */
export const Spot = object({ patch: id(), x, z });
export type Spot = Typed<typeof Spot>;

export const POINT_KINDS = ['open', 'hide', 'sleep', 'nest', 'water', 'play', 'shelf', 'gifts', 'shop', 'portal', 'farewell', 'view', 'bath'] as const;

/** What happens to somebody who hops there: it is thrown up high, water splashes, leaves fly about, crystals ring, or foam flies: that one is a bath. */
export const GIVES = ['spring', 'splash', 'leaves', 'chime', 'foam'] as const;

/**
 * What scenery does when a finger touches it: snow or petals come down, rings on the water, a knock at a door, a crystal
 * rings, a lamp goes dark, leaves fly up. The page draws it and the world has somebody answer (world/touched.ts).
 */
export const TOUCHES = ['shake', 'ripple', 'knock', 'ring', 'light', 'rustle'] as const;
export type Touch = (typeof TOUCHES)[number];

/**
 * A step longer than this is no step: it leads through a portal. No area is wider, and two of them lie farther apart than
 * this, so everybody can tell from two spots alone.
 */
export const LEAP = 40;
/** How long the way through a portal counts, whatever the measure says. */
const THROUGH = 1.4;

const form = object({
  id: id(),
  name: text(40),
  // Parts of the place that one sees one at a time, such as a glade and a cave, from left to right. All of them use the same
  // measure and lie far apart in it, so a spot alone still says where somebody is. The page begins in the first one.
  // Left out: everything is one area. `roof`: under the ground, where there is no weather and always lamplight.
  areas: maybe(list(object({ id: id(), name: text(40), left: x, right: x, roof: maybe(yesNo()) }), { least: 1, most: 6 })),
  // Flat pieces of ground on which creatures walk freely, as outlines of corners.
  // `water`: one swims there. Nobody's way leads through it, unless they want to go in or out, and nothing is laid down on it.
  patches: list(object({ id: id(), height: number(0, 10, 0), water: maybe(yesNo()), corners: list(object({ x, z }), { least: 3, most: 40 }) }), { least: 1, most: 80 }),
  // The only ways from one patch to another. `portal`: from one area to another, in no time.
  joins: list(object({ from: Spot, to: Spot, by: oneOf(['walk', 'hop', 'portal'], 'walk') }), { most: 100 }),
  // The shelf on which things are shown off, and your basket (furniture.ts): where each stands. Without one there is none.
  shelf: maybe(object({ x, z })),
  basket: maybe(object({ x, z })),
  // Where a snowman is built in winter. Without it nobody builds one.
  snowman: maybe(object({ x, z })),
  // Round things in the way: walk around them.
  blocks: list(object({ patch: id(), x, z, r: number(0.05, 5) }), { most: 200 }),
  // The counter of the shop: its middle, how high and how wide it is (shop.ts). Without one there is no shop here.
  counter: maybe(object({ x, z, height: number(0, 3), wide: number(0.4, 4) })),
  // Points with a name. The text is what a model reads: "the round door in the old tree, far left".
  points: list(object({ id: id(), kind: oneOf(POINT_KINDS, 'open'), at: Spot, text: text(100), gives: maybe(oneOf(GIVES)), touch: maybe(oneOf(TOUCHES)) }), { least: 1, most: 80 }),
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
  (p.areas ?? []).forEach((a, i, all) => {
    if (a.right <= a.left || a.right - a.left >= LEAP) problem(`the area ${a.id} is too wide, or has no width`);
    if (i && a.left - all[i - 1].right <= LEAP) problem(`the area ${a.id} is too near to the one before it`);
  });
  if (p.areas) for (const q of p.patches) if (new Set(q.corners.map((c) => areaAt(p, c.x)?.id)).size > 1 || !areaAt(p, q.corners[0].x)) problem(`the patch ${q.id} is not in one area`);
  for (const j of p.joins) if ((j.by === 'portal') !== isLeap(j.from, j.to)) problem(`the join from ${j.from.patch} to ${j.to.patch} has to be a portal if it leads to another area, and only then`);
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

export type Area = NonNullable<Place['areas']>[number];
type Flat = { x: number; z: number };
/** Is this the way through a portal, and not over the ground? */
export const isLeap = (a: { x: number }, b: { x: number }): boolean => Math.abs(a.x - b.x) > LEAP;
/** How long a step from here to there is. The world plans with it and the page draws with it, so it exists once. */
export const stepLength = (a: Flat, b: Flat): number => (isLeap(a, b) ? THROUGH : Math.hypot(a.x - b.x, a.z - b.z));
/** The area at this x. Without areas the whole place is one, and its id is that of the place. */
export function areaAt(place: Place, x: number): Area | null {
  return areasOf(place).find((a) => x >= a.left && x <= a.right) ?? null;
}
export function areasOf(place: Place): Area[] {
  if (place.areas) return place.areas;
  const xs = place.patches.flatMap((p) => p.corners.map((c) => c.x));
  return [{ id: place.id, name: place.name, left: Math.min(...xs), right: Math.max(...xs) }];
}
/** Only what lies in this area, as a place of its own. */
export function onlyArea(place: Place, area: Area): Place {
  if (!place.areas) return place;
  const here = ({ x }: { x: number }) => x >= area.left && x <= area.right;
  return {
    ...place, areas: [area], patches: place.patches.filter((p) => here(p.corners[0])), joins: place.joins.filter((j) => here(j.from) && here(j.to)),
    blocks: place.blocks.filter(here), points: place.points.filter((p) => here(p.at)),
  };
}
/** The main ground of the area at this x: the first patch that is there. */
export function groundAt(place: Place, x: number): Place['patches'][number] {
  const area = place.areas && areaAt(place, x);
  return (area && place.patches.find((p) => p.corners[0].x >= area.left && p.corners[0].x <= area.right)) || place.patches[0];
}
/**
 * Is this patch only a way through? A portal starts on it and it is not the main ground of its area: the hollow at the foot
 * of the old tree, in front of the door to the homes. One walks over it; nobody stops, plays, sleeps or is put down there.
 */
export function isDoorway(place: Place, patch: string): boolean {
  const p = place.patches.find((q) => q.id === patch);
  return !!p && !!place.areas && place.joins.some((j) => j.by === 'portal' && j.from.patch === patch) && groundAt(place, p.corners[0].x).id !== patch;
}
/** A spot out of the doorway: where it was meant to be, or else on the ground in front of the door. */
export function outOfDoorway(place: Place, spot: Spot): Spot {
  if (!isDoorway(place, spot.patch)) return spot;
  return place.joins.find((j) => j.to.patch === spot.patch && j.from.patch !== spot.patch)?.from ?? { ...spot, patch: groundAt(place, spot.x).id };
}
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
