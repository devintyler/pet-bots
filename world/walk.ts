// Finding the way: over patches and joins, around blocks, and around everybody who stands there.
//
// The way is a line with corners. Possible corners are a ring of points around everything round, the joins between
// patches, and the inner corners of a patch. Two corners are connected if the straight line between them is free, and
// the shortest chain wins. Most walks are one straight line and never get that far. For the others, what never changes about
// a place is worked out only once (`groundOf`).
import { areaAt, canStand, groundAt, isWater, onlyArea, outOfDoorway, stepLength } from '../shared/place.ts';
import { TREE } from '../shared/tree.ts';
import type { Place, Spot } from '../shared/place.ts';
import { roll } from './luck.ts';
import type { Luck } from './luck.ts';

/** Something round in the way. `flat` 2 means that depth counts double: creatures are cards, wide but thin. */
export type Round = { patch: string; x: number; z: number; r: number; flat: number };

export const apart = (a: { x: number; z: number }, b: { x: number; z: number }, flat = 1) => length(a.x - b.x, (a.z - b.z) * flat);
/** Math.hypot does the same, only much slower, and this is asked millions of times. */
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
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
/** So far one can see what happens. */
export const SIGHT = 6;
/** Can somebody at `a` see what happens at `b`? The same part of the place, and near enough. Whatever you do is answered only by those who can. */
export const inSight = (place: Place, a: Spot, b: Spot): boolean => together(place, a, b) && apart(a, b) <= SIGHT;
/**
 * The way out of the area around this x: the portal's side here, and its other side. An area can have more than one (the
 * glade has the ring to the cave and the door of the old tree): `toward` picks the one that leads to the area at that x.
 * Without it, never the door of the tree: nobody's idea leads in there by chance (world/tree.ts).
 */
export function portalFrom(place: Place, x: number, toward?: number): { here: Spot; there: Spot } | null {
  const here = place.areas && areaAt(place, x)?.id, wanted = toward === undefined ? undefined : areaAt(place, toward)?.id;
  const ways: { here: Spot; there: Spot }[] = [];
  for (const j of here ? place.joins : [])
    if (j.by === 'portal') {
      if (areaAt(place, j.from.x)?.id === here) ways.push({ here: j.from, there: j.to });
      else if (areaAt(place, j.to.x)?.id === here) ways.push({ here: j.to, there: j.from });
    }
  const to = (w: { there: Spot }) => areaAt(place, w.there.x)?.id;
  return ways.find((w) => wanted !== undefined && to(w) === wanted) ?? ways.find((w) => to(w) !== TREE.area) ?? ways[0] ?? null;
}

const round = (n: number) => Math.round(n * 1000) / 1000 + 0; // + 0 turns -0 into 0, which is what a saved file makes of it
const tidy = (s: Spot): Spot => ({ patch: s.patch, x: round(s.x), z: round(s.z) });

/** Is the straight line free of what never moves: blocks, and the edge of the patch? */
function clear(ground: Ground, a: Spot, b: Spot): boolean {
  if (a.patch !== b.patch) return false;
  const { corners, blocks } = ground.patches.get(a.patch)!;
  if (!blocks.every((o) => nearest(a, b, o) >= o.r)) return false;
  // Both ends are on the patch, so the line stays on it unless it crosses the edge.
  return corners.every((c, i) => !cross(a, b, c, corners[(i + 1) % corners.length]));
}
/** Is it free of everybody who stands about? */
const nobodyBetween = (a: Spot, b: Spot, others: Round[]) => others.every((o) => o.patch !== a.patch || nearest(a, b, o) >= o.r - 1e-6);
type Dot = { x: number; z: number };
/** On which side of the line from a to b does c lie? */
const side = (a: Dot, b: Dot, c: Dot) => Math.sign((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x));
const cross = (a: Dot, b: Dot, c: Dot, d: Dot) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
/** How near the line from a to b comes to the middle of something round. */
function nearest(a: Spot, b: Spot, o: Round): number {
  const dx = b.x - a.x, dz = (b.z - a.z) * o.flat, ox = o.x - a.x, oz = (o.z - a.z) * o.flat;
  const long = dx * dx + dz * dz;
  const k = long ? Math.min(1, Math.max(0, (ox * dx + oz * dz) / long)) : 0;
  return length(ox - dx * k, oz - dz * k);
}

const RING = 10;
/** Points all around something round. */
function ring(o: Round): Spot[] {
  const r = o.r / Math.cos(Math.PI / RING) + 0.03; // so that the straight pieces between the points stay outside too
  return Array.from({ length: RING }, (_, i) => {
    const angle = (i / RING) * 2 * Math.PI;
    return tidy({ patch: o.patch, x: o.x + Math.cos(angle) * r, z: o.z + (Math.sin(angle) * r) / o.flat });
  });
}

/** A possible corner of a way. `fixed`: its number among those that never change; -1 for one that is only there this time. */
type Corner = { at: Spot; fixed: number };
/**
 * What never changes about a place, worked out once: the corners at joins, blocks and edges, and which of them see each
 * other. That is most of the work of finding a way. Only the creatures are new every time.
 */
type Ground = {
  patches: Map<string, { corners: Dot[]; blocks: Round[] }>;
  joins: { from: Corner; to: Spot }[]; // both ways
  aroundBlocks: Corner[];
  atEdges: Corner[];
  sees: Uint8Array; // for each pair of fixed corners: 0 not looked at yet, 1 yes, 2 no
  count: number;
};
const GROUNDS = new WeakMap<Place, Ground>(); // forgotten together with the place. Nobody changes a place: a rebuilt one is a new one
function groundOf(place: Place): Ground {
  const known = GROUNDS.get(place);
  if (known) return known;
  let count = 0;
  const fixed = (at: Spot): Corner => ({ at, fixed: count++ });
  const blocks = place.blocks.map((b) => ({ ...b, flat: 1 }));
  const joins = place.joins.flatMap((j) => [{ from: fixed(j.from), to: j.to }, { from: fixed(j.to), to: j.from }]);
  const aroundBlocks = blocks.flatMap(ring).filter((s) => canStand(place, s)).map(fixed);
  const atEdges = place.patches.flatMap((p) =>
    p.corners.map((c, i) => {
      const before = p.corners.at(i - 1)!, after = p.corners[(i + 1) % p.corners.length];
      const inwards = { x: c.x * 2 - (before.x + after.x) / 2, z: c.z * 2 - (before.z + after.z) / 2 };
      const d = apart(c, inwards) || 1;
      return tidy({ patch: p.id, x: c.x + ((inwards.x - c.x) / d) * 0.06, z: c.z + ((inwards.z - c.z) / d) * 0.06 });
    }), // away from its neighbours: on the ground only if this corner points inwards
  ).filter((s) => canStand(place, s)).map(fixed);
  const patches = new Map(place.patches.map((p) => [p.id, { corners: p.corners, blocks: blocks.filter((b) => b.patch === p.id) }]));
  const ground = { patches, joins, aroundBlocks, atEdges, sees: new Uint8Array(count * count), count };
  GROUNDS.set(place, ground);
  return ground;
}
/** The same as `clear`, but looked up if both corners are always there. */
function sees(ground: Ground, a: Corner, b: Corner): boolean {
  if (a.at.patch !== b.at.patch) return false;
  if (a.fixed < 0 || b.fixed < 0) return clear(ground, a.at, b.at);
  const pair = a.fixed * ground.count + b.fixed;
  ground.sees[pair] ||= clear(ground, a.at, b.at) ? 1 : 2;
  return ground.sees[pair] === 1;
}

/** The corner points from `from` to `to`, both included; null if there is no way. */
export function findPath(place: Place, from: Spot, to: Spot, others: Round[] = []): Spot[] | null {
  from = tidy(from);
  to = tidy(to);
  if (!canStand(place, from)) from = freeSpot(place, from, []); // stopped right at an edge: a hair's breadth back
  if (!canStand(place, to)) return null;
  // Standing exactly on an edge counts as crossing it for every straight line, so nobody would ever find a way from there:
  // go from, and to, a hair's breadth inside, and keep the real spot as the end of the way.
  const start = onEdge(place, from) ? nudgeIn(place, from) : from, end = onEdge(place, to) ? nudgeIn(place, to) : to;
  if (start !== from || end !== to) {
    const way = findPath(place, start, end, others);
    return way && [from, ...way.slice(start !== from ? 1 : 0, end !== to ? -1 : undefined), to].filter((s, i, all) => !i || apart(s, all[i - 1]) > 0);
  }
  if (!together(place, from, to)) {
    // To the portal, through it, and on from there: two ways of the ordinary kind.
    // Into the tree from the cave goes through the glade: the portal there leads on (at most two in a row).
    const door = portalFrom(place, from.x, to.x);
    if (!door || (!together(place, door.there, to) && !portalFrom(place, door.there.x, to.x))) return null;
    if (!others.every((o) => o.patch !== door.there.patch || apart(door.there, o, o.flat) >= o.r * 0.9)) return null; // somebody stands right behind it
    const first = findPath(place, from, door.here, others), then = first && findPath(place, door.there, to, others);
    return then && [...first, ...then];
  }
  place = around(place, from.x); // what lies in another area cannot be in the way
  // Whoever starts or ends inside somebody's space may do that, as long as the way goes no deeper into it.
  others = others.map((o) => ({ ...o, r: Math.min(o.r, ...[from, to].filter((s) => s.patch === o.patch).map((s) => apart(s, o, o.flat))) }));
  const ground = groundOf(place);
  if (clear(ground, from, to) && nobodyBetween(from, to, others)) return [from, to];

  // Through water only for whoever wants to go in or out: nobody swims because it is shorter.
  const swims = (patch: string) => !isWater(place, patch) || patch === from.patch || patch === to.patch;
  const joins = ground.joins.filter((j) => swims(j.from.at.patch) && swims(j.to.patch));
  const passing = (at: Spot): Corner => ({ at, fixed: -1 });
  const free = ({ at }: Corner) => others.every((o) => o.patch !== at.patch || apart(at, o, o.flat) >= o.r);
  const aroundOthers = others.flatMap(ring).filter((s) => canStand(place, s)).map(passing);
  // First the two ends, then the joins, then everything else: the numbers below count on that.
  const spots: Corner[] = [passing(from), passing(to), ...joins.map((j) => j.from), ...[...ground.aroundBlocks, ...aroundOthers, ...ground.atEdges].filter(free)];
  const far = spots.map(() => Infinity), via = spots.map(() => -1), done = spots.map(() => false);
  far[0] = 0;
  // Whoever could be on the shortest way comes first: what is walked so far and the straight line from there to the end.
  const left = spots.map((s) => apart(s.at, to));
  const room = (s: Spot) => others.every((o) => o.patch !== s.patch || apart(s, o, o.flat) >= o.r * 0.9); // nobody stands on the last step
  for (;;) {
    let i = -1;
    for (let k = 0; k < spots.length; k++) if (!done[k] && far[k] < Infinity && (i < 0 || far[k] + left[k] < far[i] + left[i])) i = k;
    if (i < 0) return null;
    if (i === 1) break;
    done[i] = true;
    const here = spots[i].at, across = i >= 2 && i < 2 + joins.length ? joins[i - 2].to : null;
    for (let k = 0; k < spots.length; k++) {
      const there = spots[k].at, over = there === across;
      if (done[k] || (!over && there.patch !== here.patch)) continue;
      const d = far[i] + apart(here, there);
      if (d < far[k] && ((over && room(there)) || (sees(ground, spots[i], spots[k]) && nobodyBetween(here, there, others)))) {
        far[k] = d;
        via[k] = i;
      }
    }
  }
  const path: Spot[] = [];
  for (let i = 1; i >= 0; i = via[i]) path.unshift(spots[i].at);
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
  near = outOfDoorway(place, near); // nobody stops in the doorway of the old tree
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
/** How far a spot is from the nearest edge of its patch. */
function edgeDistance(place: Place, at: Spot): number {
  const { corners } = place.patches.find((p) => p.id === at.patch)!;
  return Math.min(...corners.map((a, i) => {
    const b = corners[(i + 1) % corners.length], dx = b.x - a.x, dz = b.z - a.z;
    const k = Math.min(1, Math.max(0, ((at.x - a.x) * dx + (at.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(at.x - (a.x + dx * k), at.z - (a.z + dz * k));
  }));
}
const SNUG = 0.03; // a spot closer to an edge than this counts as on it
const onEdge = (place: Place, at: Spot) => edgeDistance(place, at) < SNUG;
/** A hair's breadth in from an edge: the standable point nearby that is farthest from every edge. Stays put if there is none. */
function nudgeIn(place: Place, at: Spot): Spot {
  // The nearest ring that has somewhere clear of the edge; far enough out to get round a block that sits against the edge.
  for (const step of [SNUG * 2, SNUG * 4, SNUG * 10, SNUG * 16]) {
    let best: Spot | null = null, most = SNUG;
    for (let i = 0; i < 24; i++) {
      const s = tidy({ patch: at.patch, x: at.x + Math.cos((i / 24) * 2 * Math.PI) * step, z: at.z + Math.sin((i / 24) * 2 * Math.PI) * step });
      const d = canStand(place, s) ? edgeDistance(place, s) : -1;
      if (d > most) [best, most] = [s, d];
    }
    if (best) return best;
  }
  return at;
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
  return nudgeIn(place, tidy(best)); // on the edge itself nobody could walk anywhere
}
