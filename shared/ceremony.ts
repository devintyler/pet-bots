// The opening of a room in the old tree (docs/notes/room-ceremony.md): everybody comes in and gathers round the room's place,
// it is built before their eyes, pops into place, its creature goes in and its colours spread, and there is a small party.
// The steps and their times are here, so that the world (who stands where, when the room counts as built) and the page (which
// plays all of it) agree. `CeremonyNow` is what the page is told of one that goes on (`room-opens` news, `opens` of the welcome).
import { also, colour, id, list, moment, number, object, whole } from './check.ts';
import type { Typed } from './check.ts';
import { MOST_ROOMS, TREE, doorInside, fireAt, flamesFor, roomAt, trunkFor } from './tree.ts';

/**
 * The steps, in seconds after everybody has gathered (`builds`). About 42 s, and the gathering before it about 6.
 *
 * **The choosing** is between `chooses` and `colours`: the room stands there in bare wood and its creature is on its cushion. It
 * tries its colours (`tries`, each a patch on the wall that grows and fades again, the last one stays), then says why it takes
 * that one (`says`), and then the colour spreads over all of it. Everything after is counted from it: a longer choosing moves the rest along.
 */
export const CHOOSING = 8.2;
/** In the choosing: how long it looks at each colour, and when, after `chooses`, it begins to say why. */
export const TRIES = { first: 0.3, each: 1.05 } as const, SAYS = 3.6;
/** So many colours are tried, the one it takes among them, last. */
export const MOST_TRIES = 3;
/** Before the colours spread, the one it has taken draws back into its cushion: so long. */
const DRAWS_BACK = 0.55;
const CHOOSES = 23;
export const STEPS = {
  lights: 0.2, // small lights rise out of the fire and fly over to the tools
  wakes: 1.9, // the hammer and the saw wake up
  boards: 3.3, // the boards fly up one by one and are nailed on, slowly first, then faster and faster
  slips: 11, // the last one hangs by one nail, swings, and comes down; up it goes again
  trims: 13.5, // the saw runs along the crooked tops
  hush: 16, // the tools lie down; everything holds its breath, and light shows between the boards
  crouch: 17.7, // the room draws itself together ...
  pop: 18.3, // ... and there it stands. From here on the world counts it as built
  things: 19.6, // the chest, the shelf and the cushion pop up in it
  enters: 20.8, // its creature goes in
  chooses: CHOOSES,
  colours: CHOOSES + CHOOSING, // the colours spread from where it stands
  party: CHOOSES + CHOOSING + 1.9,
  leaves: CHOOSES + CHOOSING + 8.6, // the view draws back to the whole tree
  ends: CHOOSES + CHOOSING + 10.6,
} as const;

/**
 * Which of `count` colours it is trying at `t`, and how far that has come up the wall, 0 to 1: each comes and goes, the last one
 * stays while it says why. Null: none of them.
 */
export function trying(t: number, count: number): { k: number; part: number } | null {
  const u = t - STEPS.chooses - TRIES.first, left = STEPS.colours - t, smooth = (v: number) => { const x = Math.min(1, Math.max(0, v)); return x * x * (3 - 2 * x); };
  if (u < 0 || left <= 0) return null;
  const k = Math.min(count - 1, Math.floor(u / TRIES.each)), at = u - k * TRIES.each, up = smooth(at / 0.4);
  return { k, part: k < count - 1 ? up * (1 - smooth((at - TRIES.each + 0.3) / 0.3)) : up * smooth(left / DRAWS_BACK) };
}

/** How long the gathering may take: as long as the last one walks, within these. */
export const GATHERS = { least: 3, most: 9.5 } as const;
/** When each of `count` boards lands, in seconds after `boards`: one, and one, and then a run. */
export function boardTimes(count: number): number[] {
  let at = 0.7, gap = 1.25;
  return Array.from({ length: count }, () => {
    const lands = at;
    at += gap;
    gap = Math.max(0.3, gap * 0.8);
    return Math.round(lands * 1000) / 1000;
  });
}

/** One that is going on. `starts`: they set off; `builds`: all are there, and STEPS begins. In ms of the world's clock. */
export const CeremonyNow = also(
  object({
    who: id(), // whose room it is
    room: whole(0, MOST_ROOMS - 1), // its place in the ring
    starts: moment(),
    builds: moment(),
    /** Where everybody stands to watch, its own creature too. */
    cast: list(object({ who: id(), x: number(-1000, 1000), z: number(-1000, 1000) }), { least: 1, most: 12 }),
    /** The wall colours it tries, one after the other; the last one is the one it takes. */
    tries: list(colour(), { least: 1, most: MOST_TRIES }),
  }),
  (c, problem) => {
    if (c.builds < c.starts) problem('they gather before it is built');
    if (!c.cast.some((s) => s.who === c.who)) problem('whose room it is watches too');
  },
);
export type CeremonyNow = Typed<typeof CeremonyNow>;
export const endOf = (c: CeremonyNow): number => c.builds + STEPS.ends * 1000;

/**
 * Where `count` of them stand to watch room `k` of `rooms`: on both sides of it, near, turned to it; out of the flames, the
 * other rooms and the way in front of the door; and not in front of the room as the watcher sees it. The view looks down from
 * the front, so one that stands in front of the floor hides what is about two lengths behind it. The first place is the
 * nearest one: it is for the creature whose room it is.
 */
export function watchSpots(k: number, rooms: number, count: number): { x: number; z: number }[] {
  const m = roomAt(k, rooms), f = fireAt(rooms), R = TREE.room, wall = trunkFor(rooms) * R - 0.75;
  const others = Array.from({ length: rooms }, (_, i) => roomAt(i, rooms)).filter((_, i) => i !== k);
  type Seat = { x: number; z: number; costs: number };
  const seats: Seat[] = [];
  for (let x = m.x - 9; x <= m.x + 9; x += 0.3)
    for (let z = m.z - 7; z <= m.z + 9; z += 0.3) {
      const dx = x - m.x, dz = z - m.z, far = Math.hypot(dx, dz), fromFire = Math.hypot(x - f.x, z - f.z);
      if (far < R + 0.55 || fromFire > wall || fromFire < flamesFor(rooms) + 0.6) continue;
      if (z < f.z && z > f.z - 3.2 && Math.abs(x - f.x) < flamesFor(rooms) + 0.45) continue; // the flames would hide it
      if (Math.hypot(x - doorInside.x, z - doorInside.z) < 1) continue;
      if (others.some((o) => Math.hypot(x - o.x, z - o.z) < R + 0.15 || (z < o.z && z > o.z - 4 && Math.abs(x - o.x) < R))) continue; // in another's room, or behind its wall
      if (dz > 0 && dz < R + 2.3 && Math.abs(dx) < R + 0.2) continue; // it would hide the room
      if (dz <= 0 && Math.abs(dx) < R + 0.75) continue; // and the room would hide it: its wall stands high behind it while it is built
      seats.push({ x, z, costs: far + (dz > 0 ? 0.55 : 0.25) * Math.abs(dz) + (Math.abs(dx) < 0.5 ? 0.5 : 0) });
    }
  const taken: Seat[] = [];
  const clear = (s: Seat, by: number) => taken.every((t) => Math.hypot((t.x - s.x) / 0.95, (t.z - s.z) / 1.9) >= by); // beside each other rather than one behind the other
  while (taken.length < count) {
    // one on the left, one on the right, so that it is watched from both sides; closer together only if there is no room left
    const left = taken.filter((t) => t.x < m.x).length, right = taken.length - left;
    let best: Seat | undefined;
    for (const by of [1.1, 0.85, 0.6, 0.35]) {
      const free = seats.filter((s) => clear(s, by)).map((s) => ({ s, c: s.costs + 1.1 * Math.max(0, s.x < m.x ? left - right : right - left) }));
      best = free.sort((a, b) => a.c - b.c)[0]?.s;
      if (best) break;
    }
    if (!best) break; // no more room in the tree than that (a test sees to it that this does not happen)
    taken.push(best);
  }
  const at = (v: number) => Math.round(v * 1000) / 1000;
  return taken.map(({ x, z }) => ({ x: at(x), z: at(z) }));
}
