// The homes in the old tree, on the world's side (shared/tree.ts has the format and where everything stands).
//
// - Every creature that lives here has a room in the ring, in the order they came. It is being built from the day it moves
//   in. At three hearts with you it is **earned**: what it will look like is settled ahead (choosing.ts), and it waits until you
//   come to see it opened (ceremony.ts). Until then it is still being built, for everybody. A goodbye takes it away.
// - One that was built before rooms had an opening waits for its own too (`waitForOpenings`, once, as the world is loaded): how it
//   looked is kept in `was` and comes back with it, and what is in it stays in it meanwhile, out of sight.
// - Once, when a saved world first meets the tree, the hollow at its foot is emptied: what lies there is set down outside,
//   and whoever is in it walks out. From then on the door is the nook's back wall: one may rest in the nook in front of it
//   (I27), and whoever goes through squeezes past (world/acts.ts `wayTo`).
// - Who has a room goes in now and then by day: home to sit on its cushion a while, to sit by the fire, or to visit a friend
//   who is in its own room just then; and comes out again. Nobody else goes in: the way in is refused to whoever has no built
//   room (`mayGoIn`), so no idea can lead there by chance.
// - Nobody hangs about in the tree: whoever is anywhere else inside (put down by you, or left there by a saved world) picks one
//   of those after about ten seconds, or goes out. The flames are nobody's place: whoever finds itself in them is scorched a
//   little, jumps out of the way, and goes on.
// - What you gave it is kept in its room (baskets.ts, `room` of a thing): what was in its basket goes in as its room is
//   opened, and a present you hand it later is often carried home at once and put on the shelf (`carriesHome`).
// - At night (owner, 2026-12-28: they choose; about six nights in ten at home; a sleepy one may sleep outside): each night
//   it rolls once whether it sleeps at home (`sleepsAtHome`, HOME_NIGHTS). If so it goes in at bedtime, carrying home a
//   present it still has in its hands, and lies down on its cushion (`bedAtHome`, from habits.ts `toBed`). One that has
//   nodded off outside before bedtime sleeps on where it is (habits.ts), and so do the nights it rolls "outside". Woken in
//   the night it sits by the fire a little, or looks out of its window, and goes back to its cushion (`nightInside`); in
//   the morning it walks out of the door (`morningOut`).
import type { Answer } from '../shared/messages.ts';
import { isDoorway } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import { FIRE_SEATS, MOST_ROOMS, TREE, TREE_FIRE, cushionAt, doorInside, fireAt, fireSeat, fireWide, flamesFor, inTree, roomAt, seatFor } from '../shared/tree.ts';
import type { RoomNow, TreeNow } from '../shared/tree.ts';
import { begin } from './acts.ts';
import { waitsForIt } from './forms.ts';
import { bondOf, yourHearts } from './bonds.ts';
import { ceremonyOn, tendOpening } from './ceremony.ts';
import type { Opening } from './ceremony.ts';
import { codeChooses } from './choosing.ts';
import type { Choice } from './choosing.ts';
import { asleep, staging, walking, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { dice, roll } from './luck.ts';
import { drop } from './owner.ts';
import type { Creature, Plan, Step, Thing, World } from './state.ts';
import { DAY, HOUR, MINUTE, SECOND } from './state.ts';
import { freeSpot } from './walk.ts';
import { mutter } from './words.ts';
import { belongsInRoom, ownThings } from './baskets.ts';
import { fireside, goesInToToast, keptForToasting } from './toasting.ts';

/** How a room looks, as its creature has chosen it. */
export type Look = Pick<RoomNow, 'wall' | 'pattern' | 'rug' | 'cushion' | 'cushionKind'>;
/**
 * A room as the world keeps it. Whether its creature is in it is worked out from where it stands, and `ready` from the tree's `next`.
 * `earned`: it has its three hearts since then. `opened`: you have seen it opened; only then are the next three forgotten.
 * `was`: how it looked when it was built already, before rooms had an opening. `choice`: what it will choose and say (choosing.ts;
 * never told before it says it). `asked`: how often a model was asked for that, and when last.
 */
export type Room = Omit<RoomNow, 'home' | 'ready'> & { earned?: number; opened?: true; was?: Look; choice?: Choice; asked?: { times: number; at: number } };
/** `next`: whose room waits for your tap, since when. `rests`: no other one before that. `opening`: the one that goes on now (ceremony.ts). */
export type Tree = { rooms: Room[]; emptied?: true; next?: { who: string; since: number }; rests?: number; opening?: Opening };

/** The heart with you at which a room is earned. */
export const BUILT_AT = 3;
/** Ideas, in `lastTime`. */
export const HOME = 'goes home', OUT = 'comes out of its room', AT_HOME = 'at home', FIRESIDE = 'by the fire', VISIT = 'visits a friend', SCORCHED = 'too near the fire';
/** How long somebody may stand about in the tree, not at home, by the fire or visiting, before it picks one or goes out. */
const HANGS = 10 * SECOND;
/** About so many nights it sleeps in its room. One that nodded off outside sleeps on there too, so a little more than six in ten. */
export const HOME_NIGHTS = 0.65;
/** Which night it is: from noon to noon, so that the evening and the morning after are the same night. */
const nightOf = (w: World) => Math.floor((w.now + w.offset * MINUTE - 12 * HOUR) / DAY);
/** How long it stays in, and how seldom it goes. */
const STAYS = { least: 2 * MINUTE, most: 6 * MINUTE }, AGAIN = 25 * MINUTE, GOES = 0.08;

/** Bare wood: how a room looks while it is being built (the page draws it dark anyway). */
const WOOD = '#8a6a50', BARE: Look = { wall: WOOD, pattern: 'plain', rug: WOOD, cushion: WOOD, cushionKind: 'round' };

const sitting = (roll: () => number) => 15 + roll() * 25;

export const hasTree = (w: World): boolean => !!w.place.areas?.some((a) => a.id === TREE.area);
export const roomOf = (w: World, who: string): Room | undefined => w.tree?.rooms.find((r) => r.who === who);
export const isInside = (w: World, c: Creature): boolean => inTree(whereNow(c, w.now).at.x);
/** May it go through the door? Only into a room that is built: nobody wanders in. */
export const mayGoIn = (w: World, c: Creature): boolean => !!roomOf(w, c.id)?.built;
export const spot = (at: { x: number; z: number }): Spot => ({ patch: TREE.area, x: Math.round(at.x * 1000) / 1000, z: Math.round(at.z * 1000) / 1000 });
/** Where its cushion is now: the ring has as many places as rooms. */
export function cushionOf(w: World, who: string): Spot | null {
  const rooms = w.tree?.rooms ?? [], k = rooms.findIndex((r) => r.who === who);
  return k < 0 ? null : spot(cushionAt(k, rooms.length));
}
/**
 * The way inside goes round the fire, never through it: a step beside it first, on the side of where it is going, if the
 * straight line would pass too close. `from` outside the tree counts as the door.
 */
export function roundTheFire(w: World, from: { x: number; z: number }, to: { x: number; z: number }): Step[] {
  const n = w.tree?.rooms.length ?? 1, f = fireAt(n), r = 0.63 * fireWide(n) + 0.8;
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
  // Once, when a saved world first meets the tree. After that the nook is a place to rest again, with the door as its back
  // wall: whoever goes in or out squeezes past those resting there (acts.ts `wayTo`), so nobody is set outside any more.
  if (!tree.emptied) {
    emptyHollow(life);
    [tree.emptied, changed] = [true, true];
  }
  // A goodbye: the circle closes up. One that is an egg and changes lives here still, and finds its room as it was (B62).
  const kept = tree.rooms.filter((r) => r.who === w.forms?.wrapped?.creature.id || w.creatures.some((c) => c.id === r.who));
  if (kept.length !== tree.rooms.length) [tree.rooms, changed] = [kept, true];
  for (const c of [...w.creatures].sort((a, b) => (a.came ?? 0) - (b.came ?? 0))) {
    let room = roomOf(w, c.id);
    if (!room && tree.rooms.length < MOST_ROOMS) {
      tree.rooms.push((room = { who: c.id, built: false, ...BARE, since: c.came ?? w.now }));
      changed = true;
    }
    if (!room) continue;
    const earned = yourHearts(c) >= BUILT_AT;
    if (earned && room.earned === undefined && !room.opened) [room.earned, changed] = [w.now, true];
    else if (!earned && (room.built || room.earned !== undefined)) {
      // Only "Set hearts" and the scenes, in a test home, take a room away: it goes back to being built.
      unbuild(room);
      for (const key of ['earned', 'opened', 'was', 'choice', 'asked'] as const) delete room[key];
      changed = true;
      if (isInside(w, c) && !c.carried) Object.assign(c, { plan: null, freeAt: Math.min(c.freeAt, w.now + SECOND) }); // out it goes
    }
  }
  if (tendOpening(life)) changed = true;
  for (const c of w.creatures) if (tree.rooms.length && !c.carried && isInside(w, c)) keepsMoving(life, c);
  carriesIn(life);
  return changed;
}

/** Bare boards again. What is known of it (`was`, `choice`) stays. */
export function unbuild(room: Room): void {
  Object.assign(room, { built: false, ...BARE });
  delete room.lit;
}
/** There it stands, in its colours: those it had, or has settled on. */
export function build(life: Life, c: Creature, room: Room): void {
  const look = room.was ?? (room.choice ??= codeChooses(life, c, room)).look;
  Object.assign(room, { ...look, built: true, lit: Math.round(life.world.now) });
}
/** You have seen it: from now on it is simply its room. */
export function isOpened(room: Room): void {
  room.opened = true;
  for (const key of ['earned', 'was', 'choice', 'asked'] as const) delete room[key];
}
/** Every room that is earned is opened at once, without a ceremony: for the scenes of a test home, and for tests. */
export function openAtOnce(life: Life, who?: string): void {
  tendTree(life);
  for (const room of life.world.tree?.rooms ?? []) {
    const c = life.creature(room.who);
    if (!c || room.earned === undefined || (who && room.who !== who)) continue;
    if (!room.built) build(life, c, room);
    isOpened(room);
  }
  tendTree(life);
}
/**
 * Once, as a world is loaded that was saved before rooms had an opening: each built room waits for its own now, one after the other.
 * Nothing of it is lost: how it looked is kept, and the things in it keep their mark. Whoever sleeps in one sleeps on.
 */
export function waitForOpenings(w: World): void {
  for (const room of w.tree?.rooms ?? []) {
    if (!room.built || room.opened || w.tree!.opening?.now.who === room.who) continue;
    const { wall, pattern, rug, cushion, cushionKind, lit } = room;
    Object.assign(room, { was: { wall, pattern, rug, cushion, cushionKind }, earned: lit ?? w.now });
    unbuild(room);
  }
}

/**
 * What you gave it is kept in its room once it has one: whatever of that is still in its basket (from before the room was
 * built, given while it slept, or in a world saved before rooms kept things) goes in. A room that goes back to being built
 * (only "Set hearts" in a test home) gives it all back to the basket.
 */
function carriesIn(life: Life): void {
  const w = life.world;
  for (const t of w.things) {
    const c = t.in ? life.creature(t.in) : undefined;
    if (!c) continue;
    const belongs = belongsInRoom(w, c, t);
    if (belongs === !!t.room) continue;
    if (belongs) t.room = true;
    else delete t.room;
    life.tellThing(t);
  }
}

/**
 * You have just given it something and it has a room: home with it in its hands, through the door and onto its cushion,
 * where it puts it away on the shelf, has a proud look, and sits a moment; then it comes out again as after any stay
 * (`treeIdea`). Null: no room yet, not a thing for the room, or night (it is going to bed). `anyHour`: at night too (a test
 * home's scene).
 */
export function carriesHome(life: Life, c: Creature, t: Thing, anyHour = false): Step[] | null {
  const w = life.world, home = cushionOf(w, c.id);
  if (!hasTree(w) || !home || !mayGoIn(w, c) || !belongsInRoom(w, c, t) || (life.night && !anyHour) || c.carried) return null;
  const roll = dice(`${c.id} ${w.now} carries`);
  return [
    ...homeward(w, whereNow(c, w.now).at, home).map((s): Step => ({ ...s, feel: 'happy' })),
    { do: 'look', stay: 0.6 },
    { do: 'put', keep: true, main: true, feel: 'proud' },
    { do: 'look', stay: 1.5, feel: 'proud' },
    { do: 'sit', stay: 4 + roll() * 5, feel: 'happy' },
  ];
}

/**
 * Once, when a saved world first meets the tree: what lies in the nook is set down at the foot of the tree, and whoever stands
 * in it walks out, so that the door is seen clear the first time. Nothing is lost. A creature crossing it is left alone.
 */
function emptyHollow(life: Life): void {
  const w = life.world;
  for (const t of w.things) {
    if (!t.at || !isDoorway(w.place, t.at.patch)) continue;
    t.at = freeSpot(w.place, foot(w), w.things.flatMap((o) => (o.at && o !== t ? [{ ...o.at, r: o.record.size + 0.1, flat: 2 }] : [])), w.luck);
    life.tellThing(t);
  }
  for (const c of w.creatures) {
    if (c.carried || !isDoorway(w.place, whereNow(c, w.now).at.patch) || walking(c, w.now)) continue;
    if (asleep(c)) c.stance = 'stand';
    c.plan = { idea: OUT, steps: [{ do: 'go', at: foot(w) }, { do: 'look' }] };
    c.freeAt = w.now;
  }
}

/** What the page is told: every room, and who is in it. */
export function treeNow(life: Life): TreeNow | undefined {
  const w = life.world;
  if (!hasTree(w) || !w.tree) return undefined;
  // While a scene of a test home plays, no sign of another one comes over it (I45).
  const next = w.tree.opening || staging(life) ? undefined : w.tree.next;
  return {
    rooms: w.tree.rooms.map(({ who, built, wall, pattern, rug, cushion, cushionKind, since, lit }) => {
      const c = life.creature(who); // field by field: what it will choose and say is not told before it does
      return { who, built, wall, pattern, rug, cushion, cushionKind, since, ...(lit !== undefined && { lit }), home: built && !!c && !c.carried && isInside(w, c), ...(next?.who === who && !built && { ready: next.since }) };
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
    if (life.night && sleepsAtHome(life, c)) return { idea: 'bed', steps: bedAtHome(life, c) ?? [] }; // it is at home for the night
    if (!room?.built || !home || life.night || now - went > stays) {
      c.lastTime[OUT] = now;
      return { idea: OUT, steps: [...roundTheFire(w, whereNow(c, now).at, doorInside), { do: 'go', at: foot(w) }, { do: 'look' }] };
    }
    // Where it is fine already it stays a while longer; otherwise somewhere it may be.
    const where = whereInTree(w, c);
    if (where === 'fire') return fireside(life, c);
    if (where === 'visit' && c.plan?.idea === VISIT) return visiting(w, c, c.plan.about!) ?? goesHome(w, c, home, AT_HOME);
    return where === 'home' ? goesHome(w, c, home, AT_HOME) : somewhereInside(life, c, home, AT_HOME);
  }
  if (!room?.built || !home || life.night || c.carried) return null;
  const toast = goesInToToast(life, c); // in the afternoon and evening it may go in to toast a marshmallow (toasting.ts)
  if (toast) return toast;
  if (now - (c.lastTime[HOME] ?? -Infinity) < AGAIN || dice(`${c.id} ${now}`)() >= GOES) return null;
  c.lastTime[HOME] = now;
  return somewhereInside(life, c, home, HOME);
}

// ---- the night ---------------------------------------------------------------------------------------------------------

/** Does it sleep in its room tonight? Rolled once a night for each, so it is the same all night, after a restart too. */
export function sleepsAtHome(life: Life, c: Creature): boolean {
  const w = life.world;
  return hasTree(w) && mayGoIn(w, c) && !!cushionOf(w, c.id) && dice(`${c.id} night ${nightOf(w)}`)() < HOME_NIGHTS;
}
/**
 * The way to bed at home: in through the door if it is out (slowly, sleepy), carrying a present of yours home if it still
 * has it in its hands (anything else is set down first), onto its cushion, one last look, and it sits; habits.ts has it lie
 * down when this is through. Null: it sleeps outside tonight. `tonight`: whatever the dice said (a test home's scene).
 */
export function bedAtHome(life: Life, c: Creature, tonight = false): Step[] | null {
  if (!(tonight ? mayGoIn(life.world, c) && !!cushionOf(life.world, c.id) : sleepsAtHome(life, c))) return null;
  const w = life.world, home = cushionOf(w, c.id)!, held = life.held(c), keepsIt = !!held && belongsInRoom(w, c, held);
  const there = whereInTree(w, c) === 'home';
  return [
    ...(held && !keepsIt ? [{ do: 'put' } as Step] : []),
    ...(there ? [] : homeward(w, whereNow(c, w.now).at, home).map((s): Step => ({ ...s, how: 'heavy', feel: 'sleepy' }))),
    ...(keepsIt ? [{ do: 'put', keep: true } as Step] : []),
    { do: 'look', stay: 1, feel: 'sleepy' },
    { do: 'sit', stay: 4, feel: 'sleepy' },
  ];
}
/**
 * Up in the middle of the night, at home: a little while by the fire, or a look out of its window from its cushion, and
 * back to bed. Null: it is not in the tree (then the night walk outside, habits.ts).
 */
export function nightInside(life: Life, c: Creature): Plan | null {
  const w = life.world, home = cushionOf(w, c.id);
  if (!hasTree(w) || !isInside(w, c) || !home) return null;
  const roll = dice(`${c.id} ${w.now} night`);
  if (roll() < 0.5) {
    const fire = byTheFire(w, c);
    return { idea: 'night walk', about: TREE_FIRE, steps: [{ do: 'wait' }, ...fire.steps.map((s): Step => (s.do === 'go' ? { ...s, how: 'heavy' } : s.do === 'sit' ? { ...s, stay: 15 + roll() * 20, feel: 'calm' } : s)), ...homeward(w, whereNow(c, w.now).at, home).map((s): Step => ({ ...s, how: 'heavy', feel: 'sleepy' }))] };
  }
  return { idea: 'night walk', steps: [{ do: 'wait' }, { do: 'sit', stay: 3 }, { do: 'look', stay: 6 + roll() * 6, feel: 'calm', main: true }, { do: 'sit', stay: 8 }] };
}
/** The morning, at home: out of the door and into the day. Null: it is not in the tree. */
export function morningOut(life: Life, c: Creature): Step[] | null {
  const w = life.world;
  if (!hasTree(w) || !isInside(w, c)) return null;
  return [...roundTheFire(w, whereNow(c, w.now).at, doorInside).map((s): Step => ({ ...s, how: 'heavy' })), { do: 'go', at: foot(w), how: 'heavy' }];
}

/** In the tree: mostly home, sometimes by the fire, now and then to a friend who is in its room. The tree's own dice. */
function somewhereInside(life: Life, c: Creature, home: Spot, idea: string): Plan {
  const w = life.world, roll = dice(`${c.id} ${w.now} where`)();
  const friend = roll > 0.8 ? friendAtHome(w, c) : undefined;
  if (friend) return visiting(w, c, friend.id)!;
  if (roll > 0.55) return fireside(life, c);
  return goesHome(w, c, home, idea);
}
const goesHome = (w: World, c: Creature, home: Spot, idea: string): Plan => {
  const at = whereNow(c, w.now).at, on = Math.hypot(at.x - home.x, at.z - home.z) < 0.3;
  return { idea, steps: [...(on ? [] : homeward(w, at, home).map((s): Step => ({ ...s, feel: 'happy' }))), ...inItsRoom(w, c)] };
};
/**
 * On its cushion, what one does in its own room (I32): plays with its things, sits and thinks, talks to itself or to you
 * (if you are looking), or has a nap; and sits a while. Nothing of outside: no stones, no gathering, no building.
 */
function inItsRoom(w: World, c: Creature): Step[] {
  const roll = dice(`${c.id} ${w.now} room`), luck = { at: Math.floor(roll() * 2 ** 32) }, pick = roll();
  const says = (topic: 'room' | 'roomYou', you = false): Step => ({ do: 'say', words: mutter(luck, topic, undefined, 0.4, you && !!w.settings.world.callsYou), feel: 'happy' });
  const friend = w.creatures.filter((o) => o !== c).sort((a, b) => bondOf(w, c, b.id) - bondOf(w, c, a.id))[0];
  const sit: Step = { do: 'sit', stay: sitting(roll) * 0.7 };
  const own = ownThings(w, c.id).filter((t) => !t.wrapped && !t.record.food), t = own[Math.floor(roll() * own.length)];
  if (pick < 0.3 && t) // with its things: one off its shelf or out of its basket, played with, and back
    return [{ do: 'take', to: t.id }, { do: 'busy', how: 'play', to: t.id, takes: 8 + roll() * 8, feel: 'happy' }, ...(roll() < 0.5 ? [{ do: 'toss' } as Step] : []), ...(roll() < 0.4 ? [says('room')] : []), { do: 'put', keep: true }, sit];
  if (pick < 0.5 && friend) return [{ do: 'sit', stay: 2 }, { do: 'think', about: friend.id, mark: bondOf(w, c, friend.id) > 0.4 ? 'love' : undefined, stay: 2, feel: 'calm' }, sit];
  if (pick < 0.65) return [{ do: 'sit', stay: 2 }, says('room'), sit]; // to itself
  if (pick < 0.8 && w.seen) return [{ do: 'look', stay: 1 }, says('roomYou', true), { do: 'wave', feel: 'happy' }, sit]; // to you
  if (pick < 0.9) return [{ do: 'sit', stay: 3, feel: 'sleepy' }, { do: 'nap', stay: 30 + roll() * 40 }];
  return [{ do: 'sit', stay: sitting(roll) }];
}
/** A seat by the fire, warm and at a comfortable distance: the free one nearest to where it is. */
export function byTheFire(w: World, c: Creature): Plan {
  const n = w.tree!.rooms.length, at = whereNow(c, w.now).at, roll = dice(`${c.id} ${w.now} fire`);
  const taken = w.creatures.filter((o) => o !== c && isInside(w, o)).map((o) => whereNow(o, w.now).at);
  const seats = Array.from({ length: FIRE_SEATS }, (_, i) => fireSeat(i, n)).filter((s) => !taken.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 0.7) && !keptForToasting(w, s, c.id)); // the two marshmallow seats are kept for the two (toasting.ts)
  const seat = [...seats].sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0] ?? fireSeat(Math.floor(roll() * FIRE_SEATS), n);
  const on = Math.hypot(at.x - seat.x, at.z - seat.z) < 0.35;
  return {
    idea: FIRESIDE,
    about: TREE_FIRE,
    steps: [...(on ? [] : [...roundTheFire(w, at, seat), { do: 'go', at: spot(seat) } as Step]), { do: 'look', to: TREE_FIRE, stay: 1, feel: 'calm' }, { do: 'sit', stay: sitting(roll) * 0.8, feel: 'happy' }],
  };
}
/** A friend that is in its own room now, if there is one this one likes enough. */
function friendAtHome(w: World, c: Creature): Creature | undefined {
  return w.creatures.find((o) => o !== c && !o.carried && whereInTree(w, o) === 'home' && bondOf(w, c, o.id) >= 0.2);
}
/** Beside the friend's cushion, a little to the side, as long as the friend is in. Null if it is not in any more. */
export function visiting(w: World, c: Creature, who: string): Plan | null {
  const o = w.creatures.find((x) => x.id === who), rooms = w.tree!.rooms, k = rooms.findIndex((r) => r.who === who);
  if (!o || k < 0 || whereInTree(w, o) !== 'home') return null;
  const m = roomAt(k, rooms.length), seat = spot({ x: m.x - 0.42 * TREE.room, z: m.z + 0.1 * TREE.room }), at = whereNow(c, w.now).at;
  const on = Math.hypot(at.x - seat.x, at.z - seat.z) < 0.35;
  return {
    idea: VISIT,
    about: who,
    steps: [...(on ? [] : [...roundTheFire(w, at, seat), { do: 'go', at: seat, feel: 'happy' } as Step, { do: 'wave', to: who, feel: 'happy' } as Step]), ...aVisit(w, c, o)],
  };
}

/** Sitting with a friend in its room: they talk, laugh, think; indoor things only (I32). */
function aVisit(w: World, c: Creature, o: Creature): Step[] {
  const roll = dice(`${c.id} ${w.now} visit`), luck = { at: Math.floor(roll() * 2 ** 32) }, sit = sitting(roll) * 0.7;
  const talk: Step = { do: 'say', to: o.id, words: mutter(luck, 'visit', o.record.name, 0.4), feel: 'happy' };
  const pick = roll();
  if (pick < 0.4) return [{ do: 'sit', stay: 2 }, talk, { do: 'sit', stay: sit, feel: 'happy' }];
  if (pick < 0.6) return [{ do: 'sit', stay: 2 }, talk, { do: 'laugh', feel: 'joy' }, { do: 'sit', stay: sit, feel: 'happy' }];
  if (pick < 0.75) return [{ do: 'sit', stay: 3 }, { do: 'think', about: o.id, mark: 'love', stay: 2, feel: 'calm' }, { do: 'sit', stay: sit, feel: 'happy' }];
  return [{ do: 'sit', stay: sit, feel: 'happy' }];
}

/**
 * Where in the tree it is: in its own room, by the fire at a comfortable distance, in another's room (a visit only counts
 * while that one is in), or in the flames. Null: anywhere else.
 */
export function whereInTree(w: World, c: Creature): 'home' | 'fire' | 'visit' | 'flames' | null {
  const rooms = w.tree?.rooms ?? [], n = rooms.length;
  if (!n) return null;
  const at = whereNow(c, w.now).at, f = fireAt(n), far = Math.hypot(at.x - f.x, at.z - f.z);
  if (far < flamesFor(n) + 0.12) return 'flames';
  if (Math.abs(far - seatFor(n)) < 0.55) return 'fire';
  const k = rooms.findIndex((_, i) => { const m = roomAt(i, n); return Math.hypot(at.x - m.x, at.z - m.z) < TREE.room * 0.95; });
  if (k < 0) return null;
  if (rooms[k].who === c.id) return rooms[k].built ? 'home' : null;
  const o = w.creatures.find((x) => x.id === rooms[k].who);
  return o && o !== c && whereInTree(w, o) === 'home' ? 'visit' : null;
}

/** Since when somebody has been standing about in the tree where nobody belongs (kept only while the world runs). */
const strays = new WeakMap<World, Map<string, number>>();
/**
 * Every turn, for whoever is inside: out of the flames at once; a visit ends when the friend goes out; and whoever has been
 * standing about for HANGS picks somewhere it may be, or goes out. Also after a reload and in a saved world.
 */
function keepsMoving(life: Life, c: Creature): void {
  const w = life.world, seen = strays.get(w) ?? new Map<string, number>(), where = whereInTree(w, c);
  strays.set(w, seen);
  if (where === 'flames' && c.plan?.idea !== SCORCHED) return void (seen.delete(c.id), scorched(life, c));
  if (c.plan?.idea === VISIT && !visiting(w, c, c.plan.about ?? '')) {
    c.plan = treeIdea(life, c); // the friend has gone out: so does the visit
    c.freeAt = Math.min(c.freeAt, w.now + 600);
  }
  const busy = w.playing?.cast.includes(c.id) || waitsForIt(c) || ceremonyOn(w) || !!w.farewell || !!w.opening; // a scene, a new look, a goodbye come first
  if (where || busy || walking(c, w.now) || asleep(c)) return void seen.delete(c.id);
  const since = seen.get(c.id) ?? w.now;
  seen.set(c.id, since);
  if (w.now - since < HANGS) return;
  seen.delete(c.id);
  Object.assign(c, { plan: treeIdea(life, c), owed: null, freeAt: Math.min(c.freeAt, w.now + 300) });
}
/** In the flames: a little scorch (the page shows small flames and "!" over it), a jump out of the way, and on with its day. */
function scorched(life: Life, c: Creature): void {
  const w = life.world, n = w.tree!.rooms.length, f = fireAt(n), at = whereNow(c, w.now).at;
  const a = Math.hypot(at.x - f.x, at.z - f.z) > 0.05 ? Math.atan2(at.z - f.z, at.x - f.x) : Math.PI / 2, r = seatFor(n) + 0.25;
  Object.assign(c, whereNow(c, w.now), { act: null, owed: null, stance: 'stand' });
  begin(life, c, { do: 'startled', takes: 0.45, feel: 'surprised' }); // short: out of the flames at once
  c.plan = { idea: SCORCHED, steps: [{ do: 'go', at: spot({ x: f.x + Math.cos(a) * r, z: f.z + Math.sin(a) * r }), how: 'hurried' }, { do: 'look', to: TREE_FIRE, stay: 1.2, feel: 'surprised' }] };
  c.freeAt = w.now + 450;
}
/**
 * You have put it down inside. Whatever it had in mind outside stays outside (I32: no building with stones in its room).
 * On its own cushion it stays and sits; in the flames, out it jumps; by the fire it sits there; anywhere else it looks about
 * and then does something inside (I34: its room, a friend's, the fire), not straight out again. Without a room, out it goes.
 */
export function landsInTree(life: Life, c: Creature): void {
  const w = life.world, where = whereInTree(w, c), home = cushionOf(w, c.id);
  if (where === 'flames') return scorched(life, c);
  c.owed = null;
  if (!roomOf(w, c.id)?.built || !home) return void (c.plan = treeIdea(life, c));
  c.lastTime[HOME] = w.now; // its stay in the tree begins now
  if (where === 'home') return void (c.plan = { idea: AT_HOME, steps: [{ do: 'look', stay: 1, feel: 'happy' }, ...inItsRoom(w, c)] });
  if (where === 'fire') return void (c.plan = byTheFire(w, c));
  const then = somewhereInside(life, c, home, HOME);
  c.plan = { ...then, steps: [{ do: 'look', stay: 1.2, feel: 'curious' }, ...then.steps] };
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
