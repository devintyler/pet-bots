// Finding the way: over patches and joins, around blocks, and around everybody who stands there.
//
// The way is a line with corners. Possible corners are a ring of points around everything round, the joins between
// patches, and the inner corners of a patch. Two corners are connected if the straight line between them is free, and
// the shortest chain wins. Most walks are one straight line and never get that far.
import { areaAt, canStand, groundAt, isWater, onlyArea, stepLength } from '../shared/place.ts';
import type { Place, Spot } from '../shared/place.ts';
import { roll } from './luck.ts';
import type { Luck } from './luck.ts';

/** Something round in the way. `flat` 2 means that depth counts double: creatures are cards, wide but thin. */
export type Round = { patch: string; x: number; z: number; r: number; flat: number };

export const apart = (a: { x: number; z: number }, b: { x: number; z: number }, flat = 1) => Math.hypot(a.x - b.x, (a.z - b.z) * flat);
/** The area around this x, as a place of its own; the whole place if it has no areas. Kept, because it is asked for all the time. */
export function around(place: Place, x: number): Place {
  const area = place.areas && areaAt(place, x);
  if (!area) return place;
  if (!AREAS.has(place)) AREAS.set(place, new Map());
  const known = AREAS.get(place)!;
  if (!known.has(area.id)) known.set(area.id, onlyArea(place, area));
  return known.get(area.id)!;
}
const AREAS = new WeakMap<Place, Map<string, Place>>();
/** Are both in the same area? Who is not can neither be seen nor heard. */
export const together = (place: Place, a: { x: number }, b: { x: number }): boolean => !place.areas || areaAt(place, a.x)?.id === areaAt(place, b.x)?.id;
/** The way out of the area around this x: the portal's side here, and its other side. */
export function portalFrom(place: Place, x: number): { here: Spot; there: Spot } | null {
  const here = place.areas && areaAt(place, x)?.id;
  for (const j of here ? place.joins : [])
    if (j.by === 'portal') {
      if (areaAt(place, j.from.x)?.id === here) return { here: j.from, there: j.to };
      if (areaAt(place, j.to.x)?.id === here) return { here: j.to, there: j.from };
    }
  return null;
}

const round = (n: number) => Math.round(n * 1000) / 1000 + 0; // + 0 turns -0 into 0, which is what a saved file makes of it
const tidy = (s: Spot): Spot => ({ patch: s.patch, x: round(s.x), z: round(s.z) });

/** Is the straight line free? */
function open(place: Place, a: Spot, b: Spot, others: Round[]): boolean {
  if (a.patch !== b.patch) return false;
  if (!others.every((o) => o.patch !== a.patch || nearest(a, b, o) >= o.r - 1e-6)) return false;
  if (!place.blocks.every((o) => o.patch !== a.patch || nearest(a, b, { ...o, flat: 1 }) >= o.r)) return false;
  // Both ends are on the patch, so the line stays on it unless it crosses the edge.
  const { corners } = place.patches.find((p) => p.id === a.patch)!;
  return corners.every((c, i) => !cross(a, b, c, corners[(i + 1) % corners.length]));
}
type Dot = { x: number; z: number };
/** On which side of the line from a to b does c lie? */
const side = (a: Dot, b: Dot, c: Dot) => Math.sign((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x));
const cross = (a: Dot, b: Dot, c: Dot, d: Dot) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
/** How near the line from a to b comes to the middle of something round. */
function nearest(a: Spot, b: Spot, o: Round): number {
  const dx = b.x - a.x, dz = (b.z - a.z) * o.flat, ox = o.x - a.x, oz = (o.z - a.z) * o.flat;
  const long = dx * dx + dz * dz;
  const k = long ? Math.min(1, Math.max(0, (ox * dx + oz * dz) / long)) : 0;
  return Math.hypot(ox - dx * k, oz - dz * k);
}

const RING = 10;
function corners(place: Place, others: Round[]): Spot[] {
  const out: Spot[] = [];
  const blocks = place.blocks.map((b) => ({ ...b, flat: 1 }));
  for (const o of [...blocks, ...others]) {
    const r = o.r / Math.cos(Math.PI / RING) + 0.03; // so that the straight pieces between the points stay outside too
    for (let i = 0; i < RING; i++) {
      const angle = (i / RING) * 2 * Math.PI;
      out.push(tidy({ patch: o.patch, x: o.x + Math.cos(angle) * r, z: o.z + (Math.sin(angle) * r) / o.flat }));
    }
  }
  for (const p of place.patches)
    p.corners.forEach((c, i) => {
      const before = p.corners.at(i - 1)!, after = p.corners[(i + 1) % p.corners.length];
      const inwards = { x: c.x * 2 - (before.x + after.x) / 2, z: c.z * 2 - (before.z + after.z) / 2 };
      const d = apart(c, inwards) || 1;
      const spot = tidy({ patch: p.id, x: c.x + ((inwards.x - c.x) / d) * 0.06, z: c.z + ((inwards.z - c.z) / d) * 0.06 });
      out.push(spot); // away from its neighbours: on the ground only if this corner points inwards
    });
  return out.filter((s) => canStand(place, s) && others.every((o) => o.patch !== s.patch || apart(s, o, o.flat) >= o.r));
}

/** The corner points from `from` to `to`, both included; null if there is no way. */
export function findPath(place: Place, from: Spot, to: Spot, others: Round[] = []): Spot[] | null {
  from = tidy(from);
  to = tidy(to);
  if (!canStand(place, from)) from = freeSpot(place, from, []); // stopped right at an edge: a hair's breadth back
  if (!canStand(place, to)) return null;
  if (!together(place, from, to)) {
    // To the portal, through it, and on from there: two ways of the ordinary kind.
    const door = portalFrom(place, from.x);
    if (!door || !together(place, door.there, to)) return null;
    if (!others.every((o) => o.patch !== door.there.patch || apart(door.there, o, o.flat) >= o.r * 0.9)) return null; // somebody stands right behind it
    const first = findPath(place, from, door.here, others), then = first && findPath(place, door.there, to, others);
    return then && [...first, ...then];
  }
  place = around(place, from.x); // what lies in another area cannot be in the way
  // Whoever starts or ends inside somebody's space may do that, as long as the way goes no deeper into it.
  others = others.map((o) => ({ ...o, r: Math.min(o.r, ...[from, to].filter((s) => s.patch === o.patch).map((s) => apart(s, o, o.flat))) }));
  if (open(place, from, to, others)) return [from, to];

  // Through water only for whoever wants to go in or out: nobody swims because it is shorter.
  const swims = (patch: string) => !isWater(place, patch) || patch === from.patch || patch === to.patch;
  const joins = place.joins.filter((j) => swims(j.from.patch) && swims(j.to.patch)).flatMap((j) => [[j.from, j.to], [j.to, j.from]] as const);
  const spots = [from, to, ...joins.map(([a]) => a), ...corners(place, others)];
  const far = spots.map(() => Infinity), via = spots.map(() => -1), done = spots.map(() => false);
  far[0] = 0;
  const room = (s: Spot) => others.every((o) => o.patch !== s.patch || apart(s, o, o.flat) >= o.r * 0.9); // nobody stands on the last step
  for (;;) {
    let i = -1;
    for (let k = 0; k < spots.length; k++) if (!done[k] && far[k] < Infinity && (i < 0 || far[k] < far[i])) i = k;
    if (i < 0) return null;
    if (i === 1) break;
    done[i] = true;
    const across = i >= 2 && i < 2 + joins.length ? joins[i - 2][1] : null;
    for (let k = 0; k < spots.length; k++) {
      if (done[k]) continue;
      const over = across !== null && k >= 2 && k < 2 + joins.length && spots[k] === across && room(across);
      const d = far[i] + apart(spots[i], spots[k]);
      if (d < far[k] && (over || open(place, spots[i], spots[k], others))) {
        far[k] = d;
        via[k] = i;
      }
    }
  }
  const path: Spot[] = [];
  for (let i = 1; i >= 0; i = via[i]) path.unshift(spots[i]);
  return path;
}

export const pathLength = (path: Spot[]) => path.reduce((sum, p, i) => sum + (i ? stepLength(p, path[i - 1]) : 0), 0);

/** Where somebody is after this share of the path, and which way it walks there. */
export function along(path: Spot[], share: number): { at: Spot; dx: number } {
  let left = Math.min(1, Math.max(0, share)) * pathLength(path);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], d = stepLength(a, b);
    if (left <= d || i === path.length - 1) {
      const k = d ? Math.min(1, left / d) : 1;
      if (a.patch !== b.patch) return { at: k < 0.5 ? a : b, dx: b.x - a.x }; // in the middle of a join: on one side of it
      return { at: tidy({ patch: a.patch, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }), dx: b.x - a.x };
    }
    left -= d;
  }
  return { at: path[0], dx: 0 };
}

/** Where a thing comes to lie: on the water it would drift away, so it is washed up on the bank. */
export function dry(place: Place, spot: Spot): Spot {
  return isWater(place, spot.patch) ? ontoGround(place, { ...spot, patch: groundAt(place, spot.x).id }) : spot;
}
/** The nearest spot where one can stand without being in anybody's space; searched in growing rings. */
export function freeSpot(place: Place, near: Spot, others: Round[], luck?: Luck): Spot {
  const patch = place.patches.some((p) => p.id === near.patch) ? near.patch : groundAt(place, near.x).id;
  if (!canStand(place, { ...near, patch })) near = ontoGround(place, { ...near, patch });
  const turn = luck ? roll(luck) * 6.28 : 0;
  let least: Spot | null = null; // stands on the ground, but in somebody's space
  for (let r = 0; r < 8; r += r < 0.1 ? 0.03 : 0.12)
    for (let i = 0, n = r ? 12 : 1; i < n; i++) {
      const angle = turn + (i / n) * 2 * Math.PI;
      const s = tidy({ patch, x: near.x + Math.cos(angle) * r, z: near.z + Math.sin(angle) * r });
      if (!canStand(place, s)) continue;
      if (others.every((o) => o.patch !== patch || apart(s, o, o.flat) >= o.r)) return s;
      least ??= s;
    }
  return least ?? place.points[0].at;
}
/** Somebody may be dropped far outside: the nearest point on the edge of the patch, and a little way in. */
function ontoGround(place: Place, near: Spot): Spot {
  const { corners } = place.patches.find((p) => p.id === near.patch)!;
  let best = near, far = Infinity;
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length], dx = b.x - a.x, dz = b.z - a.z;
    const k = Math.min(1, Math.max(0, ((near.x - a.x) * dx + (near.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    const spot = { patch: near.patch, x: a.x + dx * k, z: a.z + dz * k };
    if (apart(spot, near) < far) [best, far] = [spot, apart(spot, near)];
  });
  return best;
}
