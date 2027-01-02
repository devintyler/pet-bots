// The opening of a room in the old tree, on the world's side (docs/notes/room-ceremony.md; shared/ceremony.ts has the steps and
// the places). A room that is earned (tree.ts) waits in line; the first one is announced once what its creature will say is settled
// (choosing.ts), and you tap "…'s room is ready". Then the world brings everybody in, keeps them where they watch from, holds the
// room back as one that is still being built until it pops into place, sends its creature in and has it say why it takes that
// colour. The page plays the building and how they all take it.
//
// It never happens while nobody looks: it begins with your tap, and if none of your pages has shown the tree for AWAY, it is called
// off, everything is as it was, and the notice comes back. Once the party has begun you have seen it. All of it is in the saved
// world (`opening` of the tree), so it goes on after a restart if a page is back in time, and is called off if not.
import type { Answer } from '../shared/messages.ts';
import { GATHERS, SAYS, STEPS, endOf, watchSpots } from '../shared/ceremony.ts';
import type { CeremonyNow } from '../shared/ceremony.ts';
import type { Spot } from '../shared/place.ts';
import { TREE, cushionAt, doorInside, fireAt, flamesFor, inTree } from '../shared/tree.ts';
import { walkSeconds } from '../shared/verbs.ts';
import { begin, wake } from './acts.ts';
import { codeChooses } from './choosing.ts';
import { letBe } from './enjoy.ts';
import { whirling } from './forms.ts';
import { asleep, hatching, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { drop } from './owner.ts';
import { endScene } from './scenes.ts';
import type { Creature, World } from './state.ts';
import { MINUTE, SECOND } from './state.ts';
import { HOME, build, isInside, isOpened, roomOf, spot, unbuild } from './tree.ts';
import type { Room } from './tree.ts';
import { findPath, pathLength } from './walk.ts';

/** `seats`: where each watches from, and when it sets off. `unseen`: none of your pages shows the tree since then. `said`: it has said why. */
export type Opening = { now: CeremonyNow; seats: Record<string, { at: Spot; leaves: number }>; unseen?: number; said?: true };

/** So long may nobody see it (a page that loads again, another app for a moment, a restart) before it is called off. */
export const AWAY = 12 * SECOND;
/** After its third heart, so long until its room can be announced: the moment of the heart comes first. */
export const SETTLES = 12 * SECOND;
/** After a ceremony, so long until the next one waits for you. */
export const RESTS = 5 * MINUTE;

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });

/** Is one going on? Then nothing else big begins (scenes.ts, eggs.ts, farewell.ts, forms.ts). */
export const ceremonyOn = (w: World): boolean => !!w.tree?.opening;
/** Is this the one whose room is being opened now? It is on its big day, and is not picked up or startled. */
export const itsDay = (w: World, who: string): boolean => w.tree?.opening?.now.who === who;
/** What goes on already and comes first, in words for you; null: nothing. */
function busyWith(w: World): string | null {
  if (w.farewell) return 'first the goodbye, then the room';
  if (w.opening) return 'first the egg, then the room';
  if (whirling(w) || w.forms?.turning?.begins || w.forms?.matching?.begins) return 'somebody is just changing; in a moment';
  return null;
}
/** Does one of your pages show the tree? */
const seesIt = (life: Life): boolean => life.world.owner.watching && (life.treeSeen ?? life.world.owner.area === TREE.area);

// ---- waiting in line ---------------------------------------------------------------------------------------------------

/** Whose rooms wait to be opened: the newly earned first (their heart has only just filled), then those that had a room before, the oldest first. */
const inLine = (life: Life): Room[] =>
  life.world.tree!.rooms.filter((r) => r.earned !== undefined && !r.opened && life.creature(r.who) && !hatching(life.creature(r.who)!, life.world.now)).sort((a, b) => Number(!!a.was) - Number(!!b.was) || a.earned! - b.earned!);

/** Whose room waits for your tap. One that has become an egg meanwhile gives its turn away, and has it again later. */
function announce(life: Life): boolean {
  const w = life.world, tree = w.tree!, line = inLine(life);
  let changed = false;
  if (tree.next && !line.some((r) => r.who === tree.next!.who)) [changed] = [true, delete tree.next];
  // Plain words where no model is asked, or if its answer never came (a server that stopped meanwhile): nobody waits for that.
  for (const r of line) if (!life.asksWhy || (r.asked && w.now - r.asked.at > MINUTE)) r.choice ??= codeChooses(life, life.creature(r.who)!, r);
  if (tree.next || w.now < (tree.rests ?? 0)) return changed;
  const [first] = line;
  if (!first?.choice || w.now - first.earned! < SETTLES) return changed;
  tree.next = { who: first.who, since: Math.round(w.now) };
  return true;
}

/** Called before every turn of the world (tree.ts `tendTree`): the line, and how the one that goes on is doing. True: the rooms have changed. */
export function tendOpening(life: Life): boolean {
  const w = life.world, tree = w.tree!, o = tree.opening;
  if (!o) return announce(life);
  const at = (step: number) => o.now.builds + step * SECOND, c = life.creature(o.now.who), room = roomOf(w, o.now.who);
  const long = o.unseen !== undefined && w.now - o.unseen > AWAY; // asked first: after a restart a page may be back only now
  if (seesIt(life)) delete o.unseen;
  else o.unseen ??= w.now;
  // Once it is opened you have been there for the party: what you leave after that is no loss.
  if (!c || !room || (!room.opened && (long || w.now >= endOf(o.now)))) return callOff(life), true;
  let changed = false;
  if (w.now >= at(STEPS.pop) && !room.built) [changed] = [true, build(life, c, room)];
  if (w.now >= at(STEPS.party) && o.unseen === undefined && !room.opened) isOpened(room);
  if (w.now < endOf(o.now)) return changed;
  delete tree.opening;
  delete tree.next;
  tree.rests = w.now + RESTS;
  life.tell({ kind: 'room-opens' });
  return true;
}
/** Everything is as it was before your tap, and it waits for you again. */
export function callOff(life: Life): void {
  const w = life.world, tree = w.tree!, o = tree.opening;
  if (!o) return;
  const room = roomOf(w, o.now.who);
  delete tree.opening;
  if (room && !room.opened) {
    unbuild(room);
    tree.next = { who: room.who, since: Math.round(w.now) };
  }
  life.tell({ kind: 'room-opens' });
  w.creatures.forEach((c, i) => !c.carried && Object.assign(c, { plan: null, owed: null, freeAt: Math.min(c.freeAt, w.now + 300 + 400 * i) }));
}

// ---- it begins ---------------------------------------------------------------------------------------------------------

/** The word `open-room`: you have tapped the notice, or the room itself, and your page shows the tree. `from`: see `beginOpening`; only a test home's scene says it. */
export function openRoom(life: Life, who: string, from?: number): Answer {
  const w = life.world, c = life.creature(who), room = roomOf(w, who);
  if (!c || !room) return no('nobody here is called that');
  if (w.tree!.opening) return itsDay(w, who) ? yes : no('one room at a time'); // tapped on two pages
  if (w.tree!.next?.who !== who) return no(room.built ? 'its room is open already' : 'its room is not ready yet');
  const busy = busyWith(w);
  if (busy) return no(busy);
  beginOpening(life, c, room, from);
  return yes;
}

/**
 * It begins: everybody sets off for the place to watch from, sleepers after they have woken. Whoever is not in the tree waits
 * behind its door, so that they come in one after the other. (The view is inside by now: nobody sees them put there.)
 *
 * `from`: it is at that second of STEPS already, and everybody stands where they would by then. For looking at one moment
 * without waiting for it (docs/testing.md).
 */
export function beginOpening(life: Life, c: Creature, room: Room, from?: number): void {
  const w = life.world, rooms = w.tree!.rooms, k = rooms.indexOf(room), starts = Math.round(w.now) + 300;
  if (w.playing) endScene(life, false);
  for (const o of w.creatures) {
    if (o.carried) drop(life, o.id, o.at);
    if (o.enjoys) letBe(life, o);
  }
  const choice = (room.choice ??= codeChooses(life, c, room)), seats: Opening['seats'] = {};
  const spots = watchSpots(k, rooms.length, w.creatures.length);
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
    seats[o.id] = { at, leaves: starts + leaves * SECOND };
    last = Math.max(last, leaves + walkTo(life, o, at).takes + 0.4);
  }
  const builds = starts + Math.round(Math.min(GATHERS.most, last) * SECOND);
  const now: CeremonyNow = { who: c.id, room: k, starts, builds, cast: order.map((o) => ({ who: o.id, x: seats[o.id].at.x, z: seats[o.id].at.z })), tries: choice.tries };
  w.tree!.opening = { now, seats };
  if (from !== undefined) inTheMiddle(life, w.tree!.opening, from);
  life.tell({ kind: 'room-opens', opens: now }); // last: whoever keeps it for the album takes its picture now, with everybody in place
}

/**
 * Everybody is at their place, and the building began so long ago. Not in the middle of its creature's walk to its cushion, or of
 * the words that say why: then just before that.
 */
function inTheMiddle(life: Life, opening: Opening, from: number): void {
  const w = life.world, { now: opens, seats } = opening, says = STEPS.chooses + SAYS;
  const second = from > STEPS.enters && from < STEPS.chooses + 1.5 ? STEPS.enters : from > says && from < STEPS.colours ? says : Math.min(Math.max(0, from), STEPS.ends - 1);
  opens.builds = Math.round(w.now - second * SECOND);
  opens.starts = opens.builds - GATHERS.least * SECOND;
  if (second >= STEPS.colours) opening.said = true;
  for (const [id, seat] of Object.entries(seats)) {
    const o = life.creature(id)!, home = id === opens.who && second > STEPS.enters;
    const at = home ? spot(cushionAt(opens.room, w.tree!.rooms.length)) : seat.at;
    seat.leaves = w.now;
    Object.assign(o, { at, act: null, stance: 'stand' });
    life.tellCreature(o);
    // The page believes an act on the way through the door more than the news of where somebody is: so one step, there.
    // It is done already, so that the page has it watch from the first moment on.
    const step = begin(life, o, { do: 'go', path: [{ ...at, z: at.z - 0.1 }, at], walk: 0.2, feel: 'happy', takes: 0.1 });
    for (const key of ['starts', 'arrives', 'ends'] as const) step[key] -= 400;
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
  const w = life.world, o = w.tree?.opening, mine = o?.seats[c.id];
  if (!o || !mine) return false;
  const { builds, who } = o.now, goesIn = builds + STEPS.enters * SECOND, says = builds + (STEPS.chooses + SAYS) * SECOND;
  Object.assign(c, { plan: null, owed: null });
  if (asleep(c)) return wake(life, c), true;
  if (w.now < mine.leaves) return (c.freeAt = mine.leaves), true;
  const own = c.id === who && w.now >= goesIn, to = own ? spot(cushionAt(o.now.room, w.tree!.rooms.length)) : mine.at;
  const at = whereNow(c, w.now).at;
  if (isInside(w, c) === (to.patch === TREE.area) && Math.hypot(at.x - to.x, at.z - to.z) < 0.12) {
    // There already. On after the end, one by one, so that they do not all turn away at once.
    const ends = endOf(o.now) + 400 + Object.keys(o.seats).indexOf(c.id) * 700, choice = roomOf(w, who)?.choice;
    c.lastTime[HOME] = w.now; // for those with a room their stay in the tree begins now: they do not all leave again
    c.freeAt = c.id === who && w.now < goesIn ? goesIn : own && !o.said && w.now < says ? says : ends;
    if (!own || o.said || w.now < says || !choice || w.now >= builds + STEPS.party * SECOND) return true;
    // It has tried its colours, and says why it takes this one. An act like any other: its bubble, its babble, the album.
    o.said = true;
    begin(life, c, { do: 'say', words: choice.says, feel: 'proud', takes: Math.min(STEPS.colours - STEPS.chooses - SAYS, Math.max(2.2, choice.says.length * 0.08)) });
    c.freeAt = ends;
    return true;
  }
  const way = walkTo(life, c, to), by = own ? (STEPS.chooses - STEPS.enters - 0.5) : way.takes;
  begin(life, c, { do: 'go', path: way.path, walk: Math.min(way.takes, by), how: way.how, feel: 'happy', takes: 0.3 });
  return true;
}
