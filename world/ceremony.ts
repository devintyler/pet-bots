// The opening of a room in the old tree, on the world's side (docs/notes/room-ceremony.md; shared/ceremony.ts has the steps and
// the places). The world brings everybody in, keeps them where they watch from, holds the room back as one that is still being
// built until it pops into place, and sends its creature in. The page plays the building and how they all take it.
//
// For now only a TEST HOME's scene starts one (world/staged.ts); a room earned in ordinary play lights up as before. What is
// going on is kept only while the world runs: after a restart the room is simply built (tree.ts `tendTree`).
import { GATHERS, STEPS, endOf, watchSpots } from '../shared/ceremony.ts';
import type { CeremonyNow } from '../shared/ceremony.ts';
import type { Spot } from '../shared/place.ts';
import { TREE, cushionAt, doorInside, fireAt, flamesFor, inTree } from '../shared/tree.ts';
import { walkSeconds } from '../shared/verbs.ts';
import { begin, wake } from './acts.ts';
import { asleep, whereNow } from './life.ts';
import type { Life } from './life.ts';
import type { Creature, World } from './state.ts';
import { SECOND } from './state.ts';
import { HOME, isInside, spot } from './tree.ts';
import { findPath, pathLength } from './walk.ts';

type Seat = { at: Spot; leaves: number };
/** `opens`: null while the room only waits for it (`holdBack`). */
type Running = { who: string; until: number; opens: CeremonyNow | null; seats: Map<string, Seat> };
const running = new WeakMap<World, Running>();
const now = (w: World): Running | undefined => {
  const r = running.get(w);
  return r && w.now < r.until && w.creatures.some((c) => c.id === r.who) ? r : undefined;
};
/** Is one going on? Then nothing else big begins (scenes.ts). */
export const ceremonyOn = (w: World): boolean => !!now(w);
/** Is this one's room held back: earned, but not to be seen built yet? */
export function heldBack(w: World, who: string): boolean {
  const r = now(w);
  return r?.who === who && (!r.opens || w.now < r.opens.builds + STEPS.pop * SECOND);
}

/** From now on its room is one that is being built, for at most `ms`, until the ceremony begins. */
export function holdBack(life: Life, c: Creature, ms: number): void {
  running.set(life.world, { who: c.id, until: life.world.now + ms, opens: null, seats: new Map() });
}

/**
 * It begins: everybody sets off for the place to watch from, sleepers after they have woken. Whoever is not in the tree waits
 * behind its door, so that they come in one after the other. (The view is inside by now: nobody sees them put there.)
 *
 * `from`: it is at that second of STEPS already, and everybody stands where they would by then. For looking at one moment
 * without waiting for it (docs/testing.md).
 */
export function openRoom(life: Life, c: Creature, from?: number): CeremonyNow {
  const w = life.world, rooms = w.tree!.rooms, room = rooms.findIndex((r) => r.who === c.id), starts = Math.round(w.now) + 300;
  const spots = watchSpots(room, rooms.length, w.creatures.length);
  const r: Running = { who: c.id, until: w.now + 60 * SECOND, opens: null, seats: new Map() };
  running.set(w, r);
  // Its own creature has the nearest place. Of the others, whoever is in the tree already takes the one nearest to it.
  const inside = w.creatures.filter((o) => isInside(w, o)), outside = w.creatures.filter((o) => !inside.includes(o)), left = spots.slice(1);
  const seat = (o: Creature) => {
    if (o === c) return spots[0];
    const at = whereNow(o, w.now).at, from = inside.includes(o) ? at : doorInside;
    const near = left.reduce((best, s, i) => (Math.hypot(s.x - from.x, s.z - from.z) < Math.hypot(left[best].x - from.x, left[best].z - from.z) ? i : best), 0);
    return left.splice(near, 1)[0] ?? spots[0];
  };
  const door = w.place.joins.find((j) => j.by === 'portal' && j.to.patch === TREE.area)?.from;
  const order = [...inside, ...outside.sort((a, b) => Number(b === c) - Number(a === c))], apart = Math.min(0.6, 4 / Math.max(1, outside.length));
  let last: number = GATHERS.least;
  for (const o of order) {
    const at = spot(seat(o)), turn = outside.indexOf(o), sleeps = asleep(o);
    if (turn >= 0) {
      if (door) o.at = { ...door };
      Object.assign(o, { act: null, stance: 'stand' });
      life.tellCreature(o);
    } else if (sleeps) wake(life, o);
    else Object.assign(o, whereNow(o, w.now), { act: null });
    const leaves = turn < 0 ? (sleeps ? 2.2 : 0.2 * inside.indexOf(o)) : 0.2 + turn * apart;
    Object.assign(o, { plan: null, owed: null, freeAt: starts + leaves * SECOND });
    r.seats.set(o.id, { at, leaves: starts + leaves * SECOND });
    last = Math.max(last, leaves + walkTo(life, o, at).takes + 0.4);
  }
  const builds = starts + Math.round(Math.min(GATHERS.most, last) * SECOND);
  r.opens = { who: c.id, room, starts, builds, cast: order.map((o) => ({ who: o.id, x: r.seats.get(o.id)!.at.x, z: r.seats.get(o.id)!.at.z })) };
  if (from !== undefined) inTheMiddle(life, r, r.opens, from);
  r.until = endOf(r.opens);
  return r.opens;
}

/** Everybody is at their place, and the building began so long ago. Not while its creature walks in and up on its cushion: then just before that. */
function inTheMiddle(life: Life, r: Running, opens: CeremonyNow, from: number): void {
  const w = life.world, second = from > STEPS.enters && from < STEPS.chooses + 1.5 ? STEPS.enters : Math.min(Math.max(0, from), STEPS.ends - 1);
  opens.builds = Math.round(w.now - second * SECOND);
  opens.starts = opens.builds - GATHERS.least * SECOND;
  for (const [id, seat] of r.seats) {
    const o = life.creature(id)!, home = id === r.who && second > STEPS.enters;
    const at = home ? spot(cushionAt(opens.room, w.tree!.rooms.length)) : seat.at;
    seat.leaves = w.now;
    Object.assign(o, { at, act: null, stance: 'stand' });
    life.tellCreature(o);
    // The page believes an act on the way through the door more than the news of where somebody is: so one step, there.
    begin(life, o, { do: 'go', path: [{ ...at, z: at.z - 0.1 }, at], walk: 0.2, feel: 'happy', takes: 0.1 });
  }
}

/**
 * From one place inside to another, in a bow round the flames if the straight way comes near them: the corners between the two.
 * (`roundTheFire` in tree.ts has one corner, which is enough for somebody who comes from the door; here they come from everywhere,
 * from a seat at the fire too, and one that is scorched on the way is late.)
 */
export function roundFire(rooms: number, a: { x: number; z: number }, b: { x: number; z: number }): { x: number; z: number }[] {
  const f = fireAt(rooms), near = flamesFor(rooms) + 0.35, dx = b.x - a.x, dz = b.z - a.z, long = dx * dx + dz * dz;
  const k = long ? Math.min(1, Math.max(0, ((f.x - a.x) * dx + (f.z - a.z) * dz) / long)) : 0;
  if (Math.hypot(a.x + dx * k - f.x, a.z + dz * k - f.z) >= near) return [];
  const from = Math.atan2(a.z - f.z, a.x - f.x), turn = Math.atan2(Math.sin(Math.atan2(b.z - f.z, b.x - f.x) - from), Math.cos(Math.atan2(b.z - f.z, b.x - f.x) - from));
  const steps = Math.max(2, Math.ceil(Math.abs(turn) / 0.6)), r = near + 0.3;
  return Array.from({ length: steps - 1 }, (_, i) => from + (turn * (i + 1)) / steps).map((v) => ({ x: f.x + Math.cos(v) * r, z: f.z + Math.sin(v) * r }));
}

/** The way there, round the fire, and how long it takes: at an easy pace, or running if that would keep the others waiting. */
function walkTo(life: Life, o: Creature, to: Spot): { path: Spot[]; takes: number; how: 'bouncy' | 'hurried' } {
  const w = life.world, from = whereNow(o, w.now).at, outside = !inTree(from.x), inner = outside ? { ...doorInside } : from;
  const lead = outside ? findPath(w.place, from, spot(doorInside)) : [from];
  const path = [...(lead ?? [from]), ...roundFire(w.tree!.rooms.length, inner, to).map(spot), to];
  const easy = walkSeconds(pathLength(path), o.record, w.settings.feel.speed, 'bouncy'), how = easy > 4 ? 'hurried' : 'bouncy';
  return { path, how, takes: how === 'bouncy' ? easy : Math.min(5.2, walkSeconds(pathLength(path), o.record, w.settings.feel.speed, how)) };
}

/**
 * The turn of a creature while a room is opened (habits.ts asks first): it goes to its place, stays there, and the one whose
 * room it is goes in when its time has come. Put down somewhere by your hand, it walks back. False: none is going on.
 */
export function atCeremony(life: Life, c: Creature): boolean {
  const w = life.world, r = now(w), mine = r?.seats.get(c.id);
  if (!r?.opens || !mine) return false;
  const { builds } = r.opens, goesIn = builds + STEPS.enters * SECOND;
  Object.assign(c, { plan: null, owed: null });
  if (asleep(c)) return wake(life, c), true;
  if (w.now < mine.leaves) return (c.freeAt = mine.leaves), true;
  const own = c.id === r.who && w.now >= goesIn, to = own ? spot(cushionAt(r.opens.room, w.tree!.rooms.length)) : mine.at;
  const at = whereNow(c, w.now).at;
  if (isInside(w, c) === (to.patch === TREE.area) && Math.hypot(at.x - to.x, at.z - to.z) < 0.12) {
    // There already. On after the end, one by one, so that they do not all turn away at once.
    const index = [...r.seats.keys()].indexOf(c.id), ends = endOf(r.opens) + 400 + index * 700;
    c.lastTime[HOME] = w.now; // for those with a room their stay in the tree begins now: they do not all leave again
    c.freeAt = c.id === r.who && w.now < goesIn ? goesIn : ends;
    return true;
  }
  const way = walkTo(life, c, to), by = own ? (STEPS.chooses - STEPS.enters - 0.5) : way.takes;
  begin(life, c, { do: 'go', path: way.path, walk: Math.min(way.takes, by), how: way.how, feel: 'happy', takes: 0.3 });
  return true;
}
