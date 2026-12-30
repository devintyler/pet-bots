// Heart 8: a rhythm game it teaches you. It comes to the front, says "copy me!", and hops a short rhythm: every landing is a
// thump you hear and a flash on the drum the page shows. Then it waits for you to tap it back on that drum. Roughly right
// counts: faster or slower is fine, only the shape of it matters (`matches`). Right: it is delighted, and hops you a longer
// one (three at most). Wrong: "almost!", it hops it again, and waits again. Nobody taps: it asks gently a few times, then
// says "later" and hops by itself. Nothing is lost either way, and every try counts as playing with you.
//
// Its moment at eight hearts introduces it (moment.ts). After that it starts the game itself now and then, while you watch,
// and not often (the idea in ideas/you.ts). The page knows from `rhythm` of the creature that it waits for your taps, and
// from `beats` of the hop when to flash the drum.
import { OWNER } from '../shared/together.ts';
import type { Answer } from '../shared/messages.ts';
import { grow, yourHearts } from './bonds.ts';
import { asleep, hatching } from './life.ts';
import type { Life } from './life.ts';
import { SECOND } from './state.ts';
import type { Creature, Step } from './state.ts';
import { View } from './ideas/view.ts';
import { front } from './ideas/steps.ts';
import { canStand } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';

/** From this heart it teaches you the game. */
export const RHYTHM_FROM = 8;
/** The plan of the game, so that nothing else breaks into it (habits.ts). Also the name of the idea that starts it. */
export const RHYTHM = 'hops a rhythm for you';
/** How long it waits for your taps after showing a rhythm, asking now and then; then it gives up gently. */
export const LISTENS = 55 * SECOND;
/** Rhythms in one game at most, each a little longer; and wrong tries before it says "later", with no harm done. */
const ROUNDS = 3, MISSES = 4;
/** From the start of the hop to its first landing (ms): time to crouch and jump. After the last landing, a moment to land. */
const LEAD = 650, TAIL = 600;

/** What it is playing with you: the rhythm now, how far it has got, and whether it listens for your taps now. */
export type Rhythm = { beats: number[]; round: number; misses: number; until: number; listening?: boolean; tried?: boolean };

/**
 * The rhythms, in beats of its own pace: the first round three or four even hops, then one with a gap, then a longer one. Kept
 * simple on purpose: a phone and a thumb.
 */
const PATTERNS: number[][][] = [
  [[0, 1, 2], [0, 1, 2, 3]],
  [[0, 1, 2, 4], [0, 2, 3, 4], [0, 1, 3, 4], [0, 1, 1.5, 2]],
  [[0, 1, 2, 3, 5, 6], [0, 0.5, 1, 2, 3], [0, 1, 1.5, 2, 4], [0, 2, 3, 4, 6]],
];
/** Its own pace: a quick one hops quicker (one beat, ms). */
export const beatOf = (c: Creature) => Math.round(560 - 140 * c.record.moves.tempo);

/** A rhythm for this round, in milliseconds from the first landing. */
export function rhythmFor(v: View, round: number): number[] {
  const unit = beatOf(v.me), pattern = v.one(...PATTERNS[Math.min(round, PATTERNS.length - 1)]);
  return pattern.map((b) => Math.round(b * unit));
}

/**
 * Is this what it hopped, roughly? Your taps are stretched to its length (any pace is fine), and then each tap may be off by
 * about a third of the shortest gap, and never less than 0.18 s. Two taps closer than 0.08 s are one (a finger that bounces).
 */
export function matches(beats: readonly number[], taps: readonly number[]): boolean {
  const tapped = taps.filter((t, i) => !i || t - taps[i - 1] >= 80);
  if (tapped.length !== beats.length || beats.length < 2) return false;
  const k = (tapped.at(-1)! - tapped[0]) / beats.at(-1)!;
  if (k < 0.5 || k > 2) return false; // twice as fast or twice as slow: that is another rhythm
  const gap = Math.min(...beats.slice(1).map((b, i) => b - beats[i])) * k;
  return beats.every((b, i) => Math.abs(tapped[i] - tapped[0] - b * k) <= Math.max(180, gap * 0.36));
}

/** Where it plays: at the front, a little back, as the throwing game (you.ts). */
function playsAt(v: View): Spot {
  const at = front(v, true, 0), back = { ...at, z: at.z - 0.6 };
  return canStand(v.w.place, back) ? back : at;
}
/** It hops the rhythm: one act, every landing on its beat. */
const hops = (beats: number[], v: View): Step => ({ do: 'hop', beats: beats.map((b) => b + LEAD), takes: (LEAD + beats.at(-1)! + TAIL) / SECOND, ...v.feel('joy') });

/** It listens for your taps, and asks now and then; it shows it once more in the middle; then it gives up gently. */
function listens(v: View, beats: number[]): Step[] {
  const ask = (i: number): Step[] => [
    { do: 'look', takes: v.between(6, 7.5), ...v.feel('curious'), ...(i ? {} : { rhythm: 'listens' as const }) },
    { do: 'say', words: v.mutter(i ? 'yourTurn' : 'tapTap', undefined, 0.4), ...v.feel('happy') },
  ];
  return [
    ...ask(0),
    ...ask(1),
    { do: 'look', stay: 0.4 },
    { ...hops(beats, v), ...v.feel('happy') }, // once more, in case you missed it
    ...ask(2),
    { do: 'look', takes: v.between(6, 7.5), ...v.feel('curious') },
    // Nobody tapped: never mind. It says so, and hops a little by itself.
    { do: 'say', words: v.mutter('rhythmLater', undefined, 0.4), rhythm: 'over', ...v.feel('calm') },
    { do: 'hop', takes: 2.2, ...v.feel('happy') },
  ];
}

/** It shows you a rhythm (`round`) and listens for it. `first`: it comes to the front and says "copy me!" first. */
export function teaches(v: View, round = 0, first = true): Step[] {
  const beats = rhythmFor(v, round);
  v.me.rhythm = { beats, round, misses: v.me.rhythm?.misses ?? 0, until: v.w.now + 3 * 60 * SECOND, ...(v.me.rhythm?.tried && { tried: true }) };
  return [
    ...(first ? [v.go(playsAt(v), 'bouncy'), { do: 'look', stay: 0.5 } as Step, { do: 'say', words: v.mutter('copyMe', undefined, 0.4), main: true, ...v.feel('joy') } as Step] : []),
    { do: 'look', stay: 0.3 },
    hops(beats, v),
    ...listens(v, beats),
  ];
}
/** Its moment at eight hearts ends with the game: its first rhythm. */
export function firstRhythm(life: Life, c: Creature): Step[] {
  return teaches(new View(life, c));
}

/** A step of the game has begun (acts.ts): it listens for your taps now (the page is told), or the game is over. */
export function rhythmPart(life: Life, c: Creature, part: 'listens' | 'over'): void {
  if (!c.rhythm) return;
  if (part === 'over') delete c.rhythm;
  else Object.assign(c.rhythm, { listening: true, until: life.world.now + LISTENS });
  life.tellCreature(c);
}
/** Every turn (habits.ts): if something else has taken the game's place, it no longer waits for your taps. */
export function rhythmGoesOn(life: Life, c: Creature): void {
  if (!c.rhythm || c.plan?.steps.some((s) => s.rhythm || s.beats)) return;
  if (c.rhythm.listening && c.rhythm.until > life.world.now && c.plan?.idea === RHYTHM) return;
  delete c.rhythm;
  life.tellCreature(c);
}

/** You tapped its rhythm back (the word `rhythm`): right, and it is delighted; not quite, and it shows it again. */
export function tapped(life: Life, who: string, taps: number[]): Answer {
  const c = life.creature(who), w = life.world, r = c?.rhythm;
  if (!c || !r?.listening || w.now > r.until + 3 * SECOND) return { ok: false, why: 'it is not waiting for a rhythm', lines: [] };
  if (asleep(c) || c.carried || hatching(c, w.now) || w.playing?.cast.includes(c.id)) return { ok: false, why: 'it cannot play now', lines: [] };
  if (!r.tried) grow(life, c, OWNER, 'play'); // a game with you, right or wrong; once a game
  r.tried = true;
  r.listening = false; // it answers now: the drum waits
  const v = new View(life, c), right = matches(r.beats, taps);
  let steps: Step[];
  if (right && r.round + 1 >= ROUNDS) {
    delete c.rhythm;
    steps = [{ do: 'look', stay: 0.2, ...v.feel('surprised') }, { do: 'say', words: v.mutter('rhythmYes', undefined, 0.4), main: true, ...v.feel('joy') }, { do: 'dance', ...v.feel('joy') }, { do: 'say', words: v.mutter('rhythmBand', undefined, 0.4), ...v.feel('proud') }, { do: 'look', stay: 3, ...v.feel('love') }];
  } else if (right) {
    r.round++;
    steps = [{ do: 'look', stay: 0.2, ...v.feel('surprised') }, { do: 'say', words: v.mutter('rhythmYes', undefined, 0.4), main: true, ...v.feel('joy') }, { do: 'hop', takes: 2.2, ...v.feel('joy') }, { do: 'say', words: v.mutter('rhythmMore', undefined, 0.4), ...v.feel('happy') }, ...teaches(v, r.round, false)];
  } else if (++r.misses >= MISSES) {
    delete c.rhythm;
    steps = [{ do: 'look', stay: 0.4, ...v.feel('happy') }, { do: 'say', words: v.mutter('rhythmLater', undefined, 0.4), main: true, ...v.feel('happy') }, { do: 'hop', takes: 2.2, ...v.feel('joy') }];
  } else {
    steps = [{ do: 'look', stay: 0.3, ...v.feel('curious') }, { do: 'say', words: v.mutter('rhythmAlmost', undefined, 0.4), main: true, ...v.feel('happy') }, { do: 'look', stay: 0.4 }, hops(r.beats, v), ...listens(v, r.beats)];
  }
  life.tellCreature(c);
  c.plan = { idea: RHYTHM, steps };
  Object.assign(c, { owed: null, noticed: null, freeAt: Math.min(c.freeAt, w.now + 250) });
  return { ok: true, lines: [] };
}

/** Does it play the game with you, from now on? */
export const playsRhythm = (c: Creature) => Math.floor(yourHearts(c)) >= RHYTHM_FROM;
