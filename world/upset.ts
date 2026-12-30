// Upset, and wanting you. Three things bring it on:
//
//   jealous      you stroke or brush somebody for more than a few seconds, and the others who have a heart for you notice
//                (from three hearts; at two it is jealous shyly: it stays where it is, sulks and peeks, see `shyly`)
//   fell out     a friend has just shoved it roughly, or got a thing away from it
//   left alone   you were away for a whole day: one of them, the fondest of you, has felt it
//
// Whoever is comes to the front, where you see it, and goes back and forth: it tries to be seen (the page has it jump and
// stamp while it waits), then turns its back and sulks, then tries again. Your attention ends it with joy, at any moment.
// Otherwise it wears off after some minutes, or a moment after you have gone: that is, no page of yours is open and
// visible any more. No bond changes by any of it. The page is told who is upset and why (`upset` of `CreatureNow`).
import { areaAt, canStand } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import { OWNER } from '../shared/together.ts';
import type { Upset } from '../shared/messages.ts';
import { ONE_HEART, bondOf } from './bonds.ts';
import { NO_LONGER_SHY, heartsOf } from './shy.ts';
import { asleep, half, hatching, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { weighted } from './luck.ts';
import { afterOn } from './after.ts';
import { soon } from './pace.ts';
import { HOUR, MINUTE, SECOND } from './state.ts';
import type { Creature, Plan, Step } from './state.ts';
import { apart, freeSpot, together } from './walk.ts';
import { begin, makeWay } from './acts.ts';
import { unpacks } from './baskets.ts';
import { hasBath } from './care.ts';
import { endScene } from './scenes.ts';
import { IDEAS, JEALOUS, View, beSeen } from './ideas.ts';
import { front } from './ideas/steps.ts';
import { free } from './touched.ts';

/** The name of the plan of whoever is upset. */
export const UPSET = 'upset';
/** How one that is jealous begins: gets in between, turns its back, does its tricks, or fetches you something. At two
 * hearts only `peeks`: it stays where it is, sulks and peeks over (still shy of you, it does not come forward). */
export type Jealousy = 'pushes' | 'sulks' | 'shows-off' | 'brings' | 'peeks';
/** From so many hearts it can be jealous at all: shyly while still shy of you (`NO_LONGER_SHY`), as before from then on. */
export const JEALOUS_FROM = 2;

/** Stroked for so long, somebody who is doing nothing in particular notices, and somebody who is busy. */
export const NOTICES = { idle: 4 * SECOND, busy: 10 * SECOND };
/** How far off it is still noticed, in the same part of the place: most of one, far more than a phone shows. */
export const JEALOUS_REACH = 20;
/** Jealous not more often than this, each one. */
const REST = 10 * MINUTE;
/** Upset for another reason not more often than this, each one. */
const REST_OTHERWISE = HOUR;
export const WEARS_OFF = 4 * MINUTE;
/** So long you have to be gone before it gives up: a look at another app does not count. */
const GONE = 30 * SECOND;
/** Away for so long, and somebody has felt left alone. */
export const LEFT_ALONE = 20 * HOUR;
/** A friend's rough deed has so long to get its turn, when something else is in the way at first. */
export const HURTS_FOR = 2 * MINUTE;
/** Seconds for which it tries to be seen, and for which it sulks, before it changes over. */
const TRIES: [number, number] = [18, 24], SULKS: [number, number] = [14, 20];
/** More turns of the two than fit into `WEARS_OFF`: it is the clock that ends it. */
const TURNS = 10;

/**
 * Call while `c` is being stroked, again and again: whoever can tell by now is jealous. Somebody doing nothing in
 * particular notices soon; somebody busy, or in a scene, only after a while, and then it drops what it was doing.
 */
export function sees(life: Life, c: Creature): void {
  const w = life.world, { now } = w;
  if (c.strokedSince === undefined || w.opening || w.farewell) return; // a big moment has everybody's eyes
  const long = now - c.strokedSince, at = whereNow(c, now).at;
  for (const o of w.creatures) {
    if (o === c || o.upset || asleep(o) || o.carried || o.enjoys || hatching(o, now) || hasBath(o) || transforms(w, o)) continue;
    if (long < (isBusy(life, o) ? NOTICES.busy : NOTICES.idle)) continue;
    const there = whereNow(o, now).at;
    if (!together(w.place, there, at) || apart(there, at) > JEALOUS_REACH) continue;
    if (heartsOf(o) < JEALOUS_FROM || now - (o.lastJealous ?? -Infinity) < REST) continue;
    leavesScene(life, o);
    if (heartsOf(o) < NO_LONGER_SHY) {
      shyly(life, o, c);
      continue;
    }
    // It stops where it is, also in the middle of a walk, and looks.
    begin(life, o, { do: 'attend', to: c.id, takes: 1.2, feel: 'surprised', faces: at.x < there.x ? 'left' : 'right' });
    makeWay(life, o);
    const v = new View(life, o), { bold, cheer } = o.record.mind, thing = v.hand ?? v.thing();
    const way = weighted<Exclude<Jealousy, 'peeks'>>(w.luck, [
      ['pushes', 0.2 + bold],
      ['sulks', 0.2 + 1.2 * (1 - cheer)],
      ['shows-off', 0.2 + cheer * (0.5 + o.record.moves.bounce)],
      ['brings', thing ? 0.2 + o.mood.affection : 0],
    ])!;
    o.lastJealous = now;
    const before = w.creatures.filter((x) => x.upset?.of === c.id).length; // they take turns on the two sides
    o.plan = begins(life, v, 'jealous', c.id, inTheWay(life, c, o, before), { ...JEALOUS[way](v, c, thing), way });
    o.freeAt = o.act!.ends; // the look first
  }
}

/**
 * Jealous, and still shy of you (two hearts): it does not push in, show off or bring anything. It stops where it is and
 * peeks over at `c`, then turns its back and sulks (the page has it peek over its shoulder meanwhile), and peeks again.
 * Never a hop or a wave: the page keeps a secret look as it is (draw/stage.ts), not as a try to be seen.
 */
function shyly(life: Life, o: Creature, c: Creature): void {
  const w = life.world, at = whereNow(c, w.now).at, there = whereNow(o, w.now).at;
  begin(life, o, { do: 'look', to: c.id, how: 'secretly', takes: 1.6, feel: 'surprised', faces: at.x < there.x ? 'left' : 'right' });
  const v = new View(life, o);
  o.lastJealous = w.now;
  const turns = Array.from({ length: TURNS }, (): Step[] => [
    { do: 'sulk', to: c.id, stay: v.between(...SULKS), ...v.feel('sad') },
    { do: 'look', to: c.id, how: 'secretly', stay: v.between(3, 5), ...v.feel('sad') },
    // now and then a glance out at you, too: did you see?
    ...v.maybe(0.5, { do: 'look', how: 'secretly', stay: v.between(1.5, 2.5), ...v.feel('shy') } as Step),
  ]);
  o.plan = begins(life, v, 'jealous', c.id, there, { tries: [], way: 'peeks' }, turns.flat());
  o.freeAt = o.act!.ends; // the peek first
}

/** It is about to change, or to meet its pair for it (forms.ts): that has its eyes. */
const transforms = (w: Life['world'], o: Creature): boolean => w.forms?.turning?.who === o.id || !!w.forms?.matching?.who.includes(o.id);

/** Not just sitting, looking or strolling about: it is in a story, at something lively, or in the middle of an answer. */
function isBusy(life: Life, c: Creature): boolean {
  const p = c.plan;
  if (life.world.playing?.cast.includes(c.id) || unpacks(c)) return true;
  if (!p?.steps.length || p.till !== undefined) return false;
  return !IDEAS[p.idea]?.calm;
}

/** Its part in the scene is over: what was still to come with it is left out, and the others play on. */
function leavesScene(life: Life, c: Creature): void {
  const p = life.world.playing;
  if (!p?.cast.includes(c.id)) return;
  p.cast = p.cast.filter((id) => id !== c.id);
  if (p.told) p.told.cast = p.cast;
  const beats = p.scene.beats.slice(0, p.next);
  let dropped = false; // the first of those that happen together: whoever comes next in the group takes its place
  for (const beat of p.scene.beats.slice(p.next)) {
    const its = beat.who === c.id || beat.to === c.id;
    if (!beat.with) dropped = its;
    else if (!its && dropped) {
      beats.push({ ...beat, with: false });
      dropped = false;
      continue;
    }
    if (!its) beats.push(beat);
  }
  p.scene = { ...p.scene, beats };
  if (!p.cast.length) endScene(life, true);
}

/**
 * It is upset from now on, and this is its plan. `goes`: what it does the first few times that it tries to be seen, on the
 * `spot`; afterwards it only comes back there. Between two tries it turns its back on `of`. `instead`: other steps for
 * all of it (the shy way).
 */
function begins(life: Life, v: View, why: Upset, of: string | undefined, spot: Spot, goes: { first?: Step[]; tries: Step[][]; way?: Jealousy }, instead?: Step[]): Plan {
  const w = life.world, c = v.me;
  c.upset = { why, ...(of && { of }), since: Math.round(w.now), ...(goes.way && { way: goes.way }) };
  c.owed = null;
  life.tellCreature(c);
  soon(life, c);
  life.later({ when: w.now + WEARS_OFF, kind: 'over-it', who: c.id });
  if (instead) return { idea: UPSET, steps: instead, about: of };
  const turns = Array.from({ length: TURNS }, (_, n): Step[] => [
    ...(goes.tries[n] ? beSeen(v, spot, n, goes.tries[n], why === 'jealous' ? 'jealous' : why === 'left alone' ? 'sulk' : undefined) : [{ do: 'go', at: spot } as Step]),
    { do: 'wait', stay: v.between(...TRIES) },
    { do: 'sulk', to: of, stay: v.between(...SULKS), ...v.feel('sad') },
  ]);
  return { idea: UPSET, steps: [...(goes.first ?? []), ...turns.flat()], about: of };
}

/**
 * Where the `n`th of them puts itself: nearer to you than the one your hand is on, and a little to one side, so that the
 * hand still gets there. The second one takes the other side.
 */
function inTheWay(life: Life, c: Creature, o: Creature, n: number): Spot {
  const w = life.world, { at } = whereNow(c, w.now), side = n % 2 ? -1 : 1;
  // By how wide both are, so that the stroked one can still be seen and reached between them.
  const wish = { patch: at.patch, x: at.x + side * (0.45 + half(c) + half(o) + 0.6 * Math.floor(n / 2)), z: at.z + 0.55 };
  // At the very front there is no nearer: then as near as it gets.
  while (wish.z > at.z && !canStand(w.place, wish)) wish.z -= 0.1;
  return canStand(w.place, wish) ? wish : freeSpot(w.place, wish, w.creatures.map((o) => ({ ...whereNow(o, w.now).at, r: 0.45, flat: 2 })));
}

/**
 * A friend was rough with `who` a few seconds ago. It comes to you about that, unless it does not care for you, has done
 * so lately, somebody else already sits there upset, or nobody is there to come to. `until`: after that it is old news.
 */
export function fellOut(life: Life, who: string, until: number): void {
  const w = life.world, { now, owner } = w, c = life.creature(who);
  if (!c?.sore || c.sore.until <= now || c.upset) return;
  if (!owner.watching || life.night || c.stance === 'nap' || asleep(c) || bondOf(life.world, c, OWNER) < ONE_HEART) return;
  if (now - (c.lastHurt ?? -Infinity) < REST_OTHERWISE || w.creatures.some((o) => o.upset && o.upset.why !== 'jealous')) return;
  if (owner.area !== undefined && areaAt(w.place, whereNow(c, now).at.x)?.id !== owner.area) return;
  // Your hand is on it, a story has it, or a big moment is on: a little later.
  if (!free(life, c) || afterOn(w)) {
    if (now < until) life.later({ when: now + 10 * SECOND, kind: 'hurt', who, until });
    return;
  }
  c.lastHurt = now;
  const v = new View(life, c);
  c.plan = begins(life, v, 'fell out', c.sore.who, front(v), { tries: [[{ do: 'look', feel: 'sad', stay: 2 }, { do: 'wave' }]] });
}

/** What it does instead of greeting you, after a whole day without you. */
export function leftAlone(life: Life, c: Creature): Plan {
  c.lastHurt = life.world.now;
  const v = new View(life, c);
  return begins(life, v, 'left alone', undefined, front(v, true), { tries: [[{ do: 'look', feel: 'sad', stay: 2 }, { do: 'wave' }]] });
}

/**
 * It has something new: given to it, or picked up after losing something. Whoever does is not sad or cross about a loss,
 * and has not fallen out with anybody over it. What things mean between two is for the hearts rework to say.
 */
export function consoled(life: Life, c: Creature): void {
  const lost = !!c.sore && c.sore.until > life.world.now, low = c.feel.until > life.world.now && (c.feel.is === 'sad' || (lost && c.feel.is === 'cross'));
  c.sore = null;
  if (c.upset?.why === 'fell out') calmed(life, c);
  if (low) life.feels(c, 'happy', 'world');
}

/** It is not upset any more, and the page is told. */
export function calmed(life: Life, c: Creature): void {
  if (!c.upset) return;
  delete c.upset;
  life.tellCreature(c);
}

/**
 * You have given it your attention: it is glad, and no longer upset. For what has an answer of its own (a word, a present);
 * `madeUp` is for what has none. True if it was upset.
 */
export function turnedTo(life: Life, c: Creature): boolean {
  if (c.missed) delete c.missed.alone; // you were quicker than it
  if (!c.upset) return false;
  calmed(life, c);
  life.feels(c, 'joy', 'owner');
  return true;
}

/** You have turned to the upset one. Call after its stroke: what it does next is joy. */
export function madeUp(life: Life, c: Creature): void {
  if (!turnedTo(life, c)) return;
  const steps: Step[] = [{ do: 'look', feel: 'love', stay: 1 }, { do: 'hop', feel: 'joy' }, { do: 'dance', feel: 'joy' }, { do: 'sit', stay: 10, feel: 'love' }];
  c.plan = { idea: 'made up', steps };
  c.owed = null;
  delete c.doing;
}

/** Its time is up, or you have been gone long enough. */
export function overIt(life: Life, who: string): void {
  const c = life.creature(who), { now, owner } = life.world;
  if (!c?.upset) return;
  const gone = !owner.watching && now - owner.since >= GONE - SECOND;
  if (!gone && now - c.upset.since < WEARS_OFF - SECOND) return;
  calmed(life, c);
  if (c.plan?.idea !== UPSET) return;
  c.plan = null;
  soon(life, c);
}

/** You have just gone. */
export function ownerGone(life: Life): void {
  for (const c of life.world.creatures) if (c.upset) life.later({ when: life.world.now + GONE, kind: 'over-it', who: c.id });
}

/** You are back after a whole day: the one who is fondest of you has felt it. It shows when its turn to greet you comes. */
export function missedMuch(life: Life): void {
  const w = life.world;
  const fondest = w.creatures.filter((c) => !c.carried && c.missed && bondOf(life.world, c, OWNER) >= ONE_HEART).sort((a, b) => bondOf(life.world, b, OWNER) - bondOf(life.world, a, OWNER))[0];
  if (!fondest) return;
  fondest.missed!.alone = true;
  if (!life.night) fondest.freeAt = Math.min(fondest.freeAt, w.now + SECOND);
}
