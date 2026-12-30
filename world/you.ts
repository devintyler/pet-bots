// What it starts with you, from heart 4, and how it waits for you, from heart 8. (Questions, at 5 and 7, are in questions.ts.)
//
//   4  it starts things with you instead of only answering: it brings a thing to the front, drops it there and asks you to
//      throw it. Throw it (drag it away) and it runs after it, brings it back and asks again, a few times. Its moment ends
//      with the first such game. It also shows you what it holds more often.
//   8  it is the first at the front when you come: it runs there before the others, and after a while away it brings you
//      something it made while it waited ("I waited for you. I brought you this"), sets it down before you and looks up at you,
//      a little needy. Around the hour you usually come it is already sitting there, waiting. Its rhythm game is in rhythm.ts.
import { canStand } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import { grow, yourHearts } from './bonds.ts';
import { keep, madeFor } from './baskets.ts';
import { asleep, hatching, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { between } from './luck.ts';
import { MINUTE, SECOND } from './state.ts';
import { OWNER } from '../shared/together.ts';
import type { Creature, Step, Thing } from './state.ts';
import { View } from './ideas/view.ts';
import { front } from './ideas/steps.ts';
import { apart } from './walk.ts';

/** From this heart it starts games with you; from this one it is first at the front. */
export const STARTS_FROM = 4, FIRST_FROM = 8;
/**
 * It asks for about so long, waving and asking again, and then gives up gently; it fetches so often at most, and after the last
 * it stops asking. ASKING is how many times it asks again in that while (each a line, a wave or a hop, and a look at you).
 */
const ASKS = 90 * SECOND, ASKING = 7, ROUNDS = 3;
/** Time to fetch the thing and come to the front first, at most, before the asking begins. */
const BRINGS = 30 * SECOND;
/** It brings a thing from so near at most (metres), or one out of its basket. */
const NEAR = 4;
/**
 * It plays this far back from the very front (metres): what it sets down at the very front can be hidden behind a snow bank
 * or a tuft at the bottom of a phone's screen, and then there is nothing for your finger to take.
 */
const BACK = 0.6;
/** The plan of the game, so that nothing else breaks into it while it fetches (habits.ts). */
export const FETCH = 'fetches what you threw';

export const whole = (c: Creature) => Math.floor(yourHearts(c));
/** What it can bring you to throw: a thing nobody holds, not food, not wrapped, on this side; or one out of its own basket. */
export function toThrow(v: View): Thing | undefined {
  // Something near: a long walk first would hide what it is about.
  const fit = (t: Thing) => !t.record.food && !t.wrapped && t.record.size < 0.3, near = (t: Thing) => fit(t) && apart(t.at!, v.at) < NEAR;
  return (v.hand && fit(v.hand) ? v.hand : undefined) ?? v.thing(near) ?? v.basket.find(fit) ?? v.thing(fit);
}
/**
 * It brings it to the front, sets it down, looks at you and asks you to throw it: again and again, with a wave or a hop, for
 * about a minute and a half; then it gives up gently and plays with it by itself. `game` marks where the asking begins (the page
 * then knows, hand.ts and notices) and where it is over (acts.ts calls `game`).
 */
export function offers(v: View, t: Thing, first = true): Step[] {
  v.me.invites = { thing: t.id, until: v.w.now + BRINGS + ASKS, rounds: v.me.invites?.thing === t.id && !first ? v.me.invites.rounds : 0 };
  const asking = Array.from({ length: ASKING }, (_, i): Step[] => [
    { do: 'say', words: v.mutter(i ? 'waiting' : first ? 'throwIt' : 'again', undefined, 0.4), ...(i % 2 ? {} : { about: t.id }), ...(i ? {} : { main: true, game: 'asks' as const }), ...v.feel(i < 3 ? 'joy' : 'curious') },
    i % 2 ? { do: 'wave', ...v.feel('happy') } : { do: 'hop', ...v.feel('joy') },
    // A look that lasts (`takes`), not a look and a stay: a long stay would be filled with a pastime (pace.ts), and it would
    // seem to forget that it is waiting for you.
    { do: 'look', takes: v.between(6, 8), ...v.feel('curious') },
  ]).flat();
  return [
    ...(v.hand?.id === t.id ? [] : [{ do: 'take', to: t.id } as Step]),
    v.go(playsAt(v), 'bouncy'),
    { do: 'put', ...v.feel('happy') },
    { do: 'look', stay: 0.5 },
    ...asking,
    // Nobody threw it: never mind. It says so, and plays with it by itself for a moment.
    { do: 'say', words: v.mutter('giveUp', undefined, 0.4), game: 'over', ...v.feel('calm') },
    { do: 'take', to: t.id },
    { do: 'toss', ...v.feel('happy') },
    { do: 'put' },
  ];
}
/** A step of the game has begun (acts.ts): the asking (the page is told what it waits for), or it is over. */
export function game(life: Life, c: Creature, part: 'asks' | 'over'): void {
  const asked = c.invites;
  if (!asked) return;
  if (part === 'over') delete c.invites;
  else if (!asked.asking) Object.assign(asked, { asking: true, until: life.world.now + ASKS + 15 * SECOND });
  life.tellCreature(c);
}
/** Every turn (habits.ts): if something else has taken the game's place, it no longer waits for your throw. */
export function gameGoesOn(life: Life, c: Creature): void {
  if (!c.invites || c.plan?.idea === FETCH || c.plan?.steps.some((s) => s.game)) return;
  delete c.invites;
  life.tellCreature(c);
}

/** Where it plays: in front, a little back from the very front, if it can stand there. */
function playsAt(v: View): Spot {
  const at = front(v, true), back = { ...at, z: at.z - BACK };
  return canStand(v.w.place, back) ? back : at;
}
/** Its moment at 4 ends with the first game. Empty if there is nothing to throw. */
export function firstGame(life: Life, c: Creature): Step[] {
  const v = new View(life, c), t = toThrow(v);
  return t ? offers(v, t) : [];
}

/** You moved a thing (owner.ts). If somebody had asked you to throw it, it runs after it, brings it back and asks again. */
export function thrown(life: Life, id: string): void {
  const w = life.world;
  for (const c of w.creatures) {
    const asked = c.invites;
    if (asked?.thing !== id) continue;
    if (w.now > asked.until || asleep(c) || c.carried || hatching(c, w.now) || c.upset || w.playing?.cast.includes(c.id)) {
      delete c.invites;
      life.tellCreature(c);
      continue;
    }
    asked.rounds++;
    asked.asking = false; // it runs after it now: the page's notice goes
    grow(life, c, OWNER, 'play'); // a game with you
    const t = life.thing(id), v = new View(life, c);
    if (!t?.at || !v.here(id)) continue;
    const far = apart(whereNow(c, w.now).at, t.at);
    const back: Step[] = asked.rounds < ROUNDS ? offers(v, t, false).slice(1) : [v.go(playsAt(v)), { do: 'put' }, { do: 'say', words: v.mutter('managed', undefined, 0.4), ...v.feel('proud') }, { do: 'dance', ...v.feel('joy') }];
    if (asked.rounds >= ROUNDS) delete c.invites;
    life.tellCreature(c);
    c.plan = { idea: FETCH, steps: [{ do: 'look', to: id, stay: 0.2, ...v.feel('surprised') }, { do: 'take', to: id, how: far > 1 ? 'hurried' : 'bouncy', main: true, ...v.feel('joy') }, ...back] };
    Object.assign(c, { owed: null, noticed: null, freeAt: Math.min(c.freeAt, w.now + 250) });
  }
}

// ---- heart 8 ---------------------------------------------------------------------------------------------------------------

/** You have come (after a while away): the hour is remembered, the last fourteen times. */
export function cameAt(life: Life): void {
  const o = life.world.owner;
  o.hours = [...(o.hours ?? []), life.hour()].slice(-14);
}
/** The hour you usually come, if there is one: three of the last fourteen within the same hour. */
export function yourHour(life: Life): number | undefined {
  const hours = life.world.owner.hours ?? [];
  const near = (a: number, b: number) => Math.min(Math.abs(a - b), 24 - Math.abs(a - b)) <= 0.5;
  const best = hours.map((h) => ({ h, n: hours.filter((x) => near(x, h)).length })).sort((a, b) => b.n - a.n)[0];
  return best && best.n >= 3 ? best.h : undefined;
}
/** From half an hour before your hour until a quarter of an hour after it. */
export function nearYourHour(life: Life): boolean {
  const h = yourHour(life), now = life.hour();
  return h !== undefined && ((h - now + 24) % 24 <= 0.5 || (now - h + 24) % 24 <= 0.25);
}
/** After so long away it brings you something (hours); a shorter while, and it is only first. */
export const BRINGS_AFTER = 1;
/** The plan of being first with what it brought, so that nothing else breaks into it (habits.ts). */
export const BROUGHT_YOU = 'brought you something';
/** What it brought you lies before you for so long, and nobody else takes it meanwhile (acts.ts); after that it is a thing like any. */
export const YOURS_FOR = 2 * 60 * MINUTE;

/** You have just come, after `away` hours: whoever has eight hearts is at the front first, the others a good moment later. */
export function firstAtTheFront(life: Life, away = 0): void {
  // Back after a while (a plan to greet you now), or after hours (`missed`: it greets you on its next turn, habits.ts).
  // After hours away they are mostly in their long sleep, and wake as you come (owner.ts): the one at eight wakes first.
  const w = life.world, greets = (c: Creature) => (life.night ? !asleep(c) && c.stance !== 'sleep' : true) && (c.plan?.idea === 'you are back' || !!c.missed);
  const first = w.creatures.filter((c) => whole(c) >= FIRST_FROM && greets(c) && !c.carried && !c.upset && !w.playing?.cast.includes(c.id));
  if (!first.length) return;
  for (const c of w.creatures) {
    if (first.includes(c)) {
      // Asleep, it springs up at once, as if it had only half slept, waiting: no slow waking for this one.
      if (asleep(c)) (Object.assign(c, { stance: 'stand', act: null }), life.tellCreature(c));
      c.freeAt = Math.min(c.freeAt, w.now + 150);
      if (away >= BRINGS_AFTER && !life.night && !w.opening && !w.farewell) {
        c.missed = null; // this is its greeting
        c.plan = { idea: BROUGHT_YOU, steps: bringsYou(life, c) };
        c.owed = null;
        continue;
      }
      // Right in the middle of the front, where you look first.
      const go = c.plan?.idea === 'you are back' ? c.plan.steps.find((s) => s.do === 'go') : undefined;
      if (go) Object.assign(go, { at: middleFront(life, c), how: 'hurried' });
    } else if (greets(c)) c.freeAt = Math.max(c.freeAt, w.now + between(w.luck, 3.4, 4.4) * SECOND); // so that one sees who was first
  }
}
/**
 * It runs to the middle of the front with something in its hands, holds it up to you and says it waited, sets it down before you
 * and looks up at you: will you take it? What it holds already, if it is its own; otherwise something small it made while it waited.
 */
function bringsYou(life: Life, c: Creature): Step[] {
  const v = new View(life, c), held = v.hand, w = life.world;
  const t = held && !held.record.food && !held.wrapped && !held.hand && (held.by === c.id || held.in === c.id || !held.from) ? held : madeWhileWaiting(life, c, held);
  Object.assign(t, { for: OWNER, from: c.id, made: w.now }); // yours from now: nobody else takes it for a while (acts.ts)
  life.tellThing(t);
  return [
    { ...v.go(middleFront(life, c), 'hurried'), main: true, ...v.feel('joy') },
    { do: 'say', words: v.mutter('waitedFor', undefined, 0.5), about: t.id, mark: 'love', ...v.feel('love') },
    { do: 'hop', takes: 1.6, ...v.feel('joy') },
    { do: 'put', ...v.feel('shy') },
    { do: 'look', takes: 4.5, ...v.feel('love') },
    { do: 'sit', stay: 2 },
    { do: 'look', takes: 6, ...v.feel('shy') },
  ];
}
/** Something small it made while it waited for you, in its hands now. What it held instead is put away first, into its basket. */
function madeWhileWaiting(life: Life, c: Creature, held: Thing | undefined): Thing {
  if (held) keep(life, c, held);
  return madeFor(life, c, OWNER);
}
/** Brought for you, and lying before you a little while: the others leave it be (acts.ts), and so does it. */
export const broughtForYou = (t: Thing, now: number) => t.for === OWNER && !t.wrapped && !!t.at && !!t.from && t.from !== OWNER && now - (t.made ?? -Infinity) < YOURS_FOR;
/** You took what it brought you (into your basket): it is so glad. */
export function tookIt(life: Life, t: Thing): void {
  const c = life.creature(t.from);
  if (!c || t.for !== OWNER || life.world.now - (t.made ?? -Infinity) > YOURS_FOR || asleep(c) || c.carried) return;
  grow(life, c, OWNER, 'opened');
  life.feels(c, 'proud', 'owner');
  c.owed = { to: 'opened', until: life.world.now + 30 * SECOND };
  c.freeAt = Math.min(c.freeAt, life.world.now + 300);
}
function middleFront(life: Life, c: Creature): Spot {
  const v = new View(life, c), at = front(v, true, 0);
  return { ...at, z: at.z + 0.1 };
}
