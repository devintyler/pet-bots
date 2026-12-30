// Consoling: when one of them turns sad, it sits with it for a while instead of skipping on to the next thing, and now
// and then a friend who is near comes over, is gentle with it (a hug, a pat, a word, by how well they know each other)
// and it brightens. Only one comes: never a crowd. Not every time: then it gets over it by itself, a little later.
// Nothing lasting comes of it either way (the game is carefree); a comfort counts between the two as it always has (bonds.ts).
//
// How: `Life.feels` asks for a `low` a moment after somebody newly turns sad. Then `feelsLow` decides whether it sits
// with it, and whether somebody comes; after that the same `low` comes back every second to see whether the friend has
// got there, and ends it.
import { bondOf } from './bonds.ts';
import { begin } from './acts.ts';
import { View } from './ideas.ts';
import { CONSOLES, comfortSteps, consoledBy } from './ideas/together.ts';
import { asleep, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { chance, weighted } from './luck.ts';
import { soon } from './pace.ts';
import { onlyWatches } from './shy.ts';
import { MINUTE, SECOND } from './state.ts';
import type { Creature, Step } from './state.ts';
import { free } from './touched.ts';
import { apart, together } from './walk.ts';

/** The plan of one that sits with its sadness, and of one that has been comforted. */
export const LOW = 'feels low', CHEERED = 'cheered up';
/** Seconds it sits with it: long enough for a friend to see it and come over, short enough not to weigh on anybody. */
export const SITS: [number, number] = [20, 30];
/** It sits with a sadness not more often than this; in between a sadness passes as it did before. */
export const LOW_REST = 6 * MINUTE;
/** How often somebody comes, when somebody could: not every time. */
export const COMES = 0.6;
/** How far off a friend still sees it, in metres. */
const SEES = 9;
/** How often it looks whether the friend has come. */
const LOOKS = SECOND;
/** What a friend may break off to come over: nothing is lost with any of these (a give or a game would be). */
const IDLE: readonly string[] = ['look', 'wait', 'sit', 'think', 'busy', 'inspect', 'go', 'nod', 'laugh', 'say'];
/** Steps of what it was at that may come first, before it sits with it: what goes with being sad. */
const SAD_ENOUGH: readonly string[] = ['say', 'look', 'sit', 'sulk'];
/** What the one who comes does that counts as being comforted, once it is there. */
const GENTLE: readonly string[] = ['hug', 'comfort', 'say', 'give'];

/** Called a moment after `who` turned sad, and then every second while it sits with it. */
export function feelsLow(life: Life, who: string): void {
  const c = life.creature(who);
  if (!c) return;
  if (c.low) return looks(life, c);
  const w = life.world, { now } = w;
  if (c.feel.is !== 'sad' || c.feel.until <= now || !free(life, c) || c.upset || c.plan?.idea === 'farewell') return;
  if (now - (c.lastLow ?? -Infinity) < LOW_REST) return;
  sitsWithIt(life, c, chance(w.luck, COMES) ? whoComes(life, c) : undefined);
}

/** It sits with its sadness; `o`, if anybody, comes over to it. (Also for a scene in a test home: staged.ts.) */
export function sitsWithIt(life: Life, c: Creature, o: Creature | undefined): void {
  const w = life.world, { now } = w;
  c.lastLow = now;
  const v = new View(life, c), stay = v.between(...SITS);
  // What it was saying or doing about it comes first, if that is short; then it sits with it.
  const before: Step[] = [];
  for (const step of c.plan?.steps ?? []) {
    if (before.length === 2 || !SAD_ENOUGH.includes(step.do) || (step.feel && step.feel !== 'sad')) break;
    before.push(step);
  }
  // In three parts, with a sad look out between: a leaf landing on it wakes it from one part, not from all of it.
  const part = (stay - 5) / 3, sits: Step[] = [{ do: 'sit', stay: part, feel: 'sad' }, { do: 'look', stay: 2.5, feel: 'sad' }];
  c.plan = { idea: LOW, steps: [...before, ...sits, ...sits, { do: 'sit', stay: part, feel: 'sad' }] };
  c.low = { until: now + (stay + 12) * SECOND };
  soon(life, c);
  if (o) comesOver(life, o, c);
  life.later({ when: now + LOOKS, kind: 'low', who: c.id });
}

/** A friend near it who is free to come: rather one that is fond of it, and of a cheerful mind. */
function whoComes(life: Life, c: Creature): Creature | undefined {
  const w = life.world, here = whereNow(c, w.now).at;
  return weighted(w.luck, w.creatures.map((o) => {
    const there = whereNow(o, w.now).at;
    const idle = !o.act || o.act.ends <= w.now || (IDLE.includes(o.act.do) && o.act.to !== c.id);
    const can = o !== c && idle && free(life, o) && !o.upset && !o.low && !o.sore && c.sore?.who !== o.id && !onlyWatches(o)
      && o.plan?.idea !== 'farewell' && together(w.place, here, there) && apart(here, there) <= SEES && !consoledBy(w, c, o);
    return [o, can ? (0.3 + o.record.mind.cheer) * (0.5 + 1.2 * bondOf(w, o, c.id)) : 0];
  }));
}

/** `o` has seen it: it stops, looks over, and goes to it. */
function comesOver(life: Life, o: Creature, c: Creature): void {
  const w = life.world, at = whereNow(c, w.now).at, there = whereNow(o, w.now).at;
  begin(life, o, { do: 'look', to: c.id, takes: 1.2, feel: 'surprised', faces: at.x < there.x ? 'left' : 'right' });
  const steps = comfortSteps(new View(life, o), c);
  if (steps[0]?.do === 'look' && steps[0].to === c.id) steps.shift(); // it has just looked
  o.plan = { idea: CONSOLES, steps, about: c.id };
  o.lastTime.comfort = w.now;
  o.owed = null;
  o.freeAt = o.act!.ends;
  c.low!.by = o.id;
}

/** Every second while it sits with it: has the friend got there? Is it over? */
function looks(life: Life, c: Creature): void {
  const { now } = life.world, low = c.low!, o = low.by ? life.creature(low.by) : undefined;
  // The friend is with it and is gentle with it: it brightens. (A hug may already have ended its plan: it answers a hug.)
  if (o && o.act?.to === c.id && GENTLE.includes(o.act.do) && now >= o.act.arrives) return brightens(life, c, o);
  if (o && o.plan?.idea !== CONSOLES && o.act?.to !== c.id) delete low.by; // something else came up: nobody is coming now
  // Over by itself: its time is up, or something else has its attention now (you, a story, being upset with you) and
  // nobody is on the way. Somebody on the way still gets there until its time is up.
  const elsewhere = c.plan?.idea !== LOW || !free(life, c) || !!c.upset || asleep(c);
  if (now >= low.until || (elsewhere && !low.by)) return void delete c.low;
  life.later({ when: now + LOOKS, kind: 'low', who: c.id });
}

/** Comforted: it looks at its friend, says so in its way, and sits with it a while, glad. */
function brightens(life: Life, c: Creature, o: Creature): void {
  delete c.low;
  const v = new View(life, c), to = o.id;
  life.feels(c, 'happy', 'world');
  c.plan = {
    idea: CHEERED, about: to,
    steps: [
      { do: 'look', to, stay: 1.2, ...v.feel('love') },
      ...v.say('comforted', undefined, 1.8, { to, main: true }),
      v.one<Step>({ do: 'hug', to, ...v.feel('love') }, { do: 'nod', to, ...v.feel('happy') }, { do: 'hop', ...v.feel('joy') }),
      { do: 'sit', stay: v.between(6, 10), ...v.feel('happy') },
    ],
  };
  c.owed = null;
  soon(life, c);
}
