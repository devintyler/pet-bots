// The homes in the old tree, on the world's side (shared/tree.ts has the format and where everything stands).
//
// - Every creature that lives here has a room in the ring, in the order they came. It is being built from the day it moves
//   in, and is built, lit and coloured by the creature itself, when it has three hearts with you. A goodbye takes it away.
// - Once, when a saved world first meets the tree, the hollow at its foot is emptied: what lies there is set down outside,
//   and whoever is in it walks out. From then on the hollow is the doorway, no longer a place to sleep.
// - Who has a room goes home now and then by day, sits on its cushion a while, and comes out again. Nobody else goes in:
//   the way in is refused to whoever has no built room (`mayGoIn`), so no idea can lead there by chance.
// Sleeping there, the shelf and what it keeps come later.
import type { Answer } from '../shared/messages.ts';
import { isDoorway } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import { CUSHION_KINDS, MOST_ROOMS, ROOM_PATTERNS, TREE, cushionAt, doorInside, fireAt, inTree } from '../shared/tree.ts';
import type { RoomNow, TreeNow } from '../shared/tree.ts';
import { yourHearts } from './bonds.ts';
import { asleep, walking, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { roll } from './luck.ts';
import { drop } from './owner.ts';
import type { Creature, Plan, Step, World } from './state.ts';
import { MINUTE, SECOND } from './state.ts';
import { freeSpot } from './walk.ts';

/** A room as the world keeps it. Whether its creature is in it is worked out from where it stands. */
export type Room = Omit<RoomNow, 'home'>;
export type Tree = { rooms: Room[]; emptied?: true };

/** The heart with you at which a room is built. */
export const BUILT_AT = 3;
/** Ideas, in `lastTime`. */
export const HOME = 'goes home', OUT = 'comes out of its room', AT_HOME = 'at home';
/** How long it stays in, and how seldom it goes. */
const STAYS = { least: 2 * MINUTE, most: 6 * MINUTE }, AGAIN = 25 * MINUTE, GOES = 0.08;

/** The colours a creature chooses among: soft paints for the wall, rugs and cushions (as on the look page, home/tree/look.ts). */
export const WALLS = ['#e9b8a0', '#e8cf8c', '#b9d49a', '#8fcfc0', '#8fb8e0', '#b6a6e0', '#e0a6c8', '#f0a58a', '#c9c08a', '#9ccf9a', '#a0c4d8', '#d8b0a0'];
export const RUGS = ['#c4584f', '#4f8fc4', '#d8a43c', '#6aa86a', '#9a6ac4', '#e27aa0', '#3fa8a0', '#d87a3c', '#7a8ad8', '#a8604a'];
export const CUSHIONS = ['#f4d27a', '#f2a0a8', '#a8d4f0', '#c8b4f0', '#b8e0a8', '#f6c49a', '#fff0d8', '#e8a8d8', '#9fd8d0', '#f0b878'];
/** Bare wood: how a room looks while it is being built (the page draws it dark anyway). */
const WOOD = '#8a6a50';

/**
 * Dice of the tree's own, from a word: so that going home, and the colours a room gets, leave the world's dice as they were,
 * and everything else happens as it would have without the tree.
 */
function dice(word: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
const sitting = (roll: () => number) => 15 + roll() * 25;

export const hasTree = (w: World): boolean => !!w.place.areas?.some((a) => a.id === TREE.area);
export const roomOf = (w: World, who: string): Room | undefined => w.tree?.rooms.find((r) => r.who === who);
export const isInside = (w: World, c: Creature): boolean => inTree(whereNow(c, w.now).at.x);
/** May it go through the door? Only into a room that is built: nobody wanders in. */
export const mayGoIn = (w: World, c: Creature): boolean => !!roomOf(w, c.id)?.built;
const spot = (at: { x: number; z: number }): Spot => ({ patch: TREE.area, x: Math.round(at.x * 1000) / 1000, z: Math.round(at.z * 1000) / 1000 });
/** Where its cushion is now: the ring has as many places as rooms. */
export function cushionOf(w: World, who: string): Spot | null {
  const rooms = w.tree?.rooms ?? [], k = rooms.findIndex((r) => r.who === who);
  return k < 0 ? null : spot(cushionAt(k, rooms.length));
}
/**
 * The way inside goes round the fire, never through it: a step beside it first, on the side of where it is going, if the
 * straight line would pass too close. `from` outside the tree counts as the door.
 */
function roundTheFire(w: World, from: { x: number; z: number }, to: { x: number; z: number }): Step[] {
  const n = w.tree?.rooms.length ?? 1, f = fireAt(n), wide = Math.min(2, 1 + 0.09 * Math.max(0, n - 1)), r = 0.63 * wide + 0.8;
  const a = inTree(from.x) ? from : doorInside, dx = to.x - a.x, dz = to.z - a.z, long = dx * dx + dz * dz;
  const k = long ? Math.min(1, Math.max(0, ((f.x - a.x) * dx + (f.z - a.z) * dz) / long)) : 0;
  if (Math.hypot(a.x + dx * k - f.x, a.z + dz * k - f.z) >= r) return [];
  const side = Math.sign((to.x + a.x) / 2 - f.x) || 1;
  return [{ do: 'go', at: spot({ x: f.x + side * r, z: f.z + 0.2 }) }];
}
/** Home to its cushion, from wherever it is. */
const homeward = (w: World, from: { x: number; z: number }, home: Spot): Step[] => [...roundTheFire(w, from, home), { do: 'go', at: home }];

/** Just outside, at the foot of the tree, a little to one side or the other. */
const foot = (w: World): Spot => {
  const door = w.place.points.find((p) => p.id === 'hollow')?.at ?? { patch: 'glade', x: -2.8, z: -1.05 };
  return freeSpot(w.place, { ...door, x: door.x + (roll(w.luck) - 0.5) * 0.8 }, [], w.luck);
};

/**
 * Keeps the rooms in step with who lives here and how many hearts each has. Called before every turn of the world; cheap.
 * True if something changed that the page should be told.
 */
export function tendTree(life: Life): boolean {
  const w = life.world;
  if (!hasTree(w)) return false;
  const tree = (w.tree ??= { rooms: [] });
  let changed = false;
  // The hollow is only the doorway: whatever lies in it, and whoever stops in it, is set outside. Every time: a saved world
  // may have habits and plans of its own that lead there.
  if (emptyHollow(life) || !tree.emptied) [tree.emptied, changed] = [true, true];
  const kept = tree.rooms.filter((r) => w.creatures.some((c) => c.id === r.who)); // a goodbye: the circle closes up
  if (kept.length !== tree.rooms.length) [tree.rooms, changed] = [kept, true];
  for (const c of [...w.creatures].sort((a, b) => (a.came ?? 0) - (b.came ?? 0))) {
    let room = roomOf(w, c.id);
    if (!room && tree.rooms.length < MOST_ROOMS) {
      tree.rooms.push((room = { who: c.id, built: false, wall: WOOD, pattern: 'plain', rug: WOOD, cushion: WOOD, cushionKind: 'round', since: c.came ?? w.now }));
      changed = true;
    }
    if (!room) continue;
    const earned = yourHearts(c) >= BUILT_AT;
    if (earned && !room.built) {
      Object.assign(room, { built: true, lit: w.now }, choose(w, c, room));
      celebrate(life, c);
      changed = true;
    } else if (!earned && room.built) {
      // Only "Set hearts" in a test home takes hearts away: the room goes back to being built.
      Object.assign(room, { built: false, wall: WOOD, pattern: 'plain', rug: WOOD, cushion: WOOD });
      delete room.lit;
      changed = true;
      if (isInside(w, c) && !c.carried) Object.assign(c, { plan: null, freeAt: Math.min(c.freeAt, w.now + SECOND) }); // out it goes
    }
  }
  return changed;
}

/**
 * The creature picks its colours: the paint nearest its own main colour and the cushion nearest its second, each unlike
 * its neighbours' in the ring; a rug and a pattern of its liking. The round cushion for now (the kinds stay in the format).
 */
function choose(w: World, c: Creature, room: Room): Pick<Room, 'wall' | 'pattern' | 'rug' | 'cushion' | 'cushionKind'> {
  const rooms = w.tree!.rooms, k = rooms.indexOf(room), roll = dice(`${c.id} ${room.since} ${w.now}`);
  const near = [rooms[k - 1], rooms[k + 1]].filter((r) => r?.built);
  const free = (all: string[], of: 'wall' | 'rug' | 'cushion') => all.filter((x) => !near.some((r) => r[of] === x));
  const nearest = (all: string[], to: string | undefined) => (to ? [...all].sort((a, b) => far(a, to) - far(b, to))[Math.floor(roll() * 2)] : undefined) ?? all[Math.floor(roll() * all.length)];
  const colours = c.record.colors;
  return {
    wall: nearest(free(WALLS, 'wall'), colours?.main),
    cushion: nearest(free(CUSHIONS, 'cushion'), colours?.second),
    rug: free(RUGS, 'rug')[Math.floor(roll() * free(RUGS, 'rug').length)],
    pattern: ROOM_PATTERNS[Math.floor(roll() * ROOM_PATTERNS.length)],
    cushionKind: CUSHION_KINDS[0],
  };
}
const far = (a: string, b: string) => [1, 3, 5].reduce((sum, i) => sum + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0);

/** Its room has just lit up: a happy little dance where it is, if it is awake and free. */
function celebrate(life: Life, c: Creature): void {
  const w = life.world;
  // Only one that is free: what it is in the middle of, or what was just done to it, comes first.
  if (asleep(c) || c.carried || w.playing?.cast.includes(c.id) || w.farewell || c.upset || c.owed || c.plan?.steps.length || c.freeAt > w.now + 2 * SECOND) return;
  c.plan = { idea: 'its room is ready', steps: [{ do: 'dance', feel: 'happy', main: true }, { do: 'look', stay: 1 }] };
  c.freeAt = Math.min(c.freeAt, w.now + SECOND);
}

/**
 * What lies in the hollow is set down at the foot of the tree, and whoever stops in it walks out. Nothing is lost. A creature
 * crossing it on its way to the door is left alone. True if anything was moved.
 */
function emptyHollow(life: Life): boolean {
  const w = life.world;
  let moved = false;
  for (const t of w.things) {
    if (!t.at || !isDoorway(w.place, t.at.patch)) continue;
    t.at = freeSpot(w.place, foot(w), w.things.flatMap((o) => (o.at && o !== t ? [{ ...o.at, r: o.record.size + 0.1, flat: 2 }] : [])), w.luck);
    life.tellThing(t);
    moved = true;
  }
  for (const c of w.creatures) {
    if (c.carried || !isDoorway(w.place, whereNow(c, w.now).at.patch) || walking(c, w.now)) continue;
    if (asleep(c)) c.stance = 'stand';
    c.plan = { idea: OUT, steps: [{ do: 'go', at: foot(w) }, { do: 'look' }] };
    c.freeAt = w.now;
    moved = true;
  }
  return moved;
}

/** What the page is told: every room, and who is in it. */
export function treeNow(life: Life): TreeNow | undefined {
  const w = life.world;
  if (!hasTree(w) || !w.tree) return undefined;
  return {
    rooms: w.tree.rooms.map((r) => {
      const c = life.creature(r.who);
      return { ...r, home: r.built && !!c && !c.carried && isInside(w, c) };
    }),
  };
}

/**
 * Inside, or about to go: what it does next, before any other idea. Inside: to its cushion and sitting there a while, then
 * out again (at once if its room is not built, or at night). Outside: now and then by day, home. Null: nothing of the tree.
 */
export function treeIdea(life: Life, c: Creature): Plan | null {
  const w = life.world, { now } = w;
  if (!hasTree(w)) return null;
  const room = roomOf(w, c.id), home = cushionOf(w, c.id);
  if (isInside(w, c)) {
    const went = c.lastTime[HOME] ?? 0, stays = STAYS.least + ((went / 1000) % 1) * (STAYS.most - STAYS.least);
    if (!room?.built || !home || life.night || now - went > stays) {
      c.lastTime[OUT] = now;
      return { idea: OUT, steps: [...roundTheFire(w, whereNow(c, now).at, doorInside), { do: 'go', at: foot(w) }, { do: 'look' }] };
    }
    const at = whereNow(c, now).at, on = Math.hypot(at.x - home.x, at.z - home.z) < 0.3;
    return { idea: AT_HOME, steps: [...(on ? [] : homeward(w, at, home)), { do: 'sit', stay: sitting(dice(`${c.id} ${w.now} sits`)) }] };
  }
  if (!room?.built || !home || life.night || c.carried || now - (c.lastTime[HOME] ?? -Infinity) < AGAIN || dice(`${c.id} ${now}`)() >= GOES) return null;
  c.lastTime[HOME] = now;
  return { idea: HOME, steps: [...homeward(w, whereNow(c, now).at, home).map((s): Step => ({ ...s, feel: 'happy' })), { do: 'sit', stay: sitting(dice(`${c.id} ${w.now} sits`)) }] };
}

/**
 * The owner has held it over the door: in it goes, to its room, if it has one that is built. Otherwise it is set down at
 * the foot of the tree and looks up at the door.
 */
export function goHome(life: Life, who: string): Answer {
  const w = life.world, c = life.creature(who);
  if (!c?.carried) return { ok: false, why: 'it is not in your hand', lines: [] };
  const home = cushionOf(w, who);
  if (!hasTree(w) || !home || !mayGoIn(w, c)) {
    const put = drop(life, who, foot(w));
    if (put.ok) Object.assign(c, { owed: null, plan: { idea: 'looks at the door', steps: [{ do: 'look', to: 'hollow', stay: 2 }] } });
    return put;
  }
  const put = drop(life, who, spot(doorInside));
  if (!put.ok) return put;
  c.lastTime[HOME] = w.now;
  Object.assign(c, { owed: null, plan: { idea: HOME, steps: [...homeward(w, c.at, home), { do: 'sit', stay: sitting(dice(`${c.id} ${w.now} sits`)) }] } });
  return put;
}
