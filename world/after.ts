// Afterwards. A big moment does not end when it is over: for some minutes the home stays with it. Whoever would think of
// something new does a thing that belongs to the moment, nobody goes far from it, no scene is asked for, and no visitor
// comes. `world.after` holds which moment it is; this file holds what each one does meanwhile.
//
// A creature asks here each time it has nothing to do (habits.ts) and gets a few steps at a time, so that whatever breaks
// in (your hand) is answered, and the moment goes on afterwards.
import { areaAt } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import { asleep, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { between, one } from './luck.ts';
import { calmness } from './pace.ts';
import { View } from './ideas.ts';
import { front, outOfWater } from './ideas/steps.ts';
import { SECOND, somewhere } from './state.ts';
import type { Creature, Plan, Step, World } from './state.ts';
import { bondOf } from './bonds.ts';
import { apart } from './walk.ts';

export type AfterKind = 'hatching' | 'present' | 'form' | 'return';
export type After = {
  kind: AfterKind;
  about: string; // whom it is about
  at: Spot; // nobody goes far from here
  since: number;
  until: number;
  friend?: string; // who came closest: leads the newcomer about, and watches it sleep
  done: string[]; // parts that have happened, such as `mim shown`
};
/** How long, in seconds, at the starting value of `pace.calm`. */
const LASTS: Record<AfterKind, [number, number]> = { hatching: [250, 350], present: [60, 120], form: [100, 140], return: [60, 120] };
/** "A few steps". */
const NEAR = 3.2;

export const afterOn = (w: World): boolean => !!w.after && w.now < w.after.until;
export const PREFIX = 'after: ';

/** A big moment has just happened. With `pace.calm` at 0 there is no afterwards, as before. */
export function beginsAfter(life: Life, kind: AfterKind, about: string, at: Spot): void {
  const w = life.world, calm = calmness(w);
  if (!calm || (afterOn(w) && w.after!.kind === 'hatching')) return; // nothing is bigger than a newcomer
  const long = between(w.luck, ...LASTS[kind]) * Math.min(1.3, calm) * SECOND;
  w.after = { kind, about, at, since: w.now, until: w.now + long, done: [] };
}

/** What it does now, or null: there is no moment, or it has nothing to do with this one (it is elsewhere). */
export function afterPlan(life: Life, c: Creature): Plan | null {
  const w = life.world, a = w.after;
  if (!a) return null;
  if (w.now >= a.until) {
    delete w.after;
    return null;
  }
  const here = whereNow(c, w.now).at;
  if (areaAt(w.place, here.x)?.id !== areaAt(w.place, a.at.x)?.id) return null;
  // What a present or your coming is worth wears off: towards the end more and more of them have other things in mind.
  const left = (a.until - w.now) / (a.until - a.since);
  if (a.kind !== 'hatching' && c.id !== a.about && between(w.luck, 0, 0.5) > left) return null;
  const v = new View(life, c);
  const steps = a.kind === 'hatching' ? (c.id === a.about ? newcomer(life, v, a) : welcomer(life, v, a)) : a.kind === 'form' ? form(v, a) : a.kind === 'present' ? present(v, a) : back(v, a);
  return steps.length ? { idea: `${PREFIX}${a.kind}`, steps } : null;
}

/** Once in this moment. */
function once(a: After, what: string): boolean {
  if (a.done.includes(what)) return false;
  a.done.push(what);
  return true;
}
/** How far the moment has got, 0 to 1. */
const through = (w: World, a: After) => (w.now - a.since) / (a.until - a.since);
/** A spot a little way from the middle of the moment. */
const around = (w: World, a: After, most: number): Spot => {
  for (let i = 0; i < 8; i++) {
    const spot = somewhere(w, a.at.x);
    if (spot.patch === a.at.patch && apart(spot, a.at) < most && apart(spot, a.at) > 0.6) return spot;
  }
  return { ...a.at, x: a.at.x + between(w.luck, -most, most) * 0.6, z: a.at.z + 0.5 };
};
const near = (v: View, a: After): Step[] => (apart(v.at, a.at) > NEAR ? [{ do: 'go', at: around(v.w, a, NEAR * 0.7) }] : []);
const sits = (v: View, to: string | undefined, long = v.between(12, 28)): Step[] => [{ do: 'sit', stay: 3 }, { do: 'look', to, stay: long }];

// ---- a hatching ------------------------------------------------------------------------------------------------------

/**
 * The newcomer looks at each of them and at you, takes its first steps and falls over, says its first word, is shown
 * things, is led a few steps, grows tired and has its first nap beside the nest.
 */
function newcomer(life: Life, v: View, a: After): Step[] {
  const w = v.w, friends = v.others.filter((o) => !asleep(o));
  if (once(a, 'met')) return [...friends.flatMap((f): Step[] => [{ do: 'look', to: f.id, stay: 4, feel: 'curious' }]), { do: 'look', stay: 4, feel: 'shy' }, { do: 'wave', feel: 'happy', main: true }, { do: 'wait', stay: 4 }];
  if (once(a, 'steps')) return [
    { do: 'go', at: around(w, a, 1.4), how: 'sneaky', feel: 'curious' },
    { do: 'go', at: around(w, a, 1.8), how: 'bouncy', feel: 'joy' },
    { do: 'sit', stay: 2, feel: 'surprised', main: true }, // over it goes
    { do: 'look', stay: 3 },
    { do: 'laugh', feel: 'happy' },
    { do: 'say', words: v.mutter('hello', undefined, 0.2), feel: 'joy' },
    { do: 'wait', stay: 5 },
  ];
  if (through(w, a) < 0.5) return sits(v, friends.length ? v.one(...friends).id : undefined); // waits to be shown things
  if (once(a, 'led')) {
    const friend = life.creature(a.friend);
    const spot = w.place.points.filter((p) => ['view', 'water', 'open', 'play'].includes(p.kind) && apart(p.at, a.at) < NEAR && p.at.patch === a.at.patch).sort((x, y) => apart(x.at, a.at) - apart(y.at, a.at))[0];
    if (friend && spot) return [{ do: 'look', to: friend.id }, { do: 'go', to: spot.id, how: 'bouncy' }, { do: 'look', to: spot.id, stay: 8, feel: 'joy' }, { do: 'say', words: v.mutter('look', undefined, 0.2) }, { do: 'wait', stay: 6 }];
  }
  // Tired: back beside the nest, and asleep until the moment is over.
  const rest = Math.max(20, (a.until - w.now) / SECOND - 8);
  a.done.push('asleep');
  return [
    { do: 'go', at: { ...a.at, z: a.at.z + 0.4 }, how: 'heavy', feel: 'sleepy' },
    { do: 'sit', stay: 4, feel: 'sleepy' },
    { do: 'nap', stay: rest, main: true },
    { do: 'look', stay: 2, feel: 'sleepy' }, // it wakes
  ];
}
/** The others: each shows it one thing, one leads it, one watches it sleep, and the rest drift off one at a time, looking back. */
function welcomer(life: Life, v: View, a: After): Step[] {
  const w = v.w, c = v.me, little = life.creature(a.about);
  if (!little) return [];
  const asleepNow = asleep(little) || a.done.includes('asleep');
  const others = w.creatures.filter((o) => o.id !== a.about && !asleep(o) && !o.carried).sort((x, y) => bondOf(w, y, a.about) - bondOf(w, x, a.about) || apart(whereNow(x, w.now).at, a.at) - apart(whereNow(y, w.now).at, a.at));
  a.friend ??= others[0]?.id;
  if (!asleepNow && once(a, `${c.id} shown`)) {
    const t = v.hand ?? v.loose.filter((x) => apart(x.at!, a.at) < NEAR + 1).sort((x, y) => apart(x.at!, v.at) - apart(y.at!, v.at))[0];
    // One after the other, or they would all crowd round at once.
    const wait: Step[] = [{ do: 'look', to: a.about, stay: 6 + 14 * others.indexOf(c) }];
    if (!t) return [...wait, { do: 'go', to: a.about }, { do: v.mind.cheer > 0.6 ? 'dance' : 'bow', to: a.about, main: true, feel: 'joy' }, { do: 'look', to: a.about, stay: 6 }];
    return [...wait, ...(v.hand ? [] : [{ do: 'take', to: t.id } as Step]), { do: 'go', to: a.about }, { do: 'show', to: a.about, main: true, feel: 'proud' }, { do: 'look', to: a.about, stay: 6 }, { do: 'put' }];
  }
  if (!asleepNow && a.friend === c.id && through(w, a) >= 0.45 && a.done.includes(`${a.about} led-by`) === false && once(a, `${a.about} led-by`))
    return [{ do: 'go', to: a.about }, { do: 'wave', to: a.about, feel: 'happy' }, { do: 'look', to: a.about, stay: 10 }];
  // It sleeps. One stays beside it; the others go a little way off, one at a time.
  const rank = others.filter((o) => o.id !== a.friend).findIndex((o) => o.id === c.id);
  if (asleepNow && c.id !== a.friend && through(w, a) > 0.65 + 0.1 * Math.max(0, rank) && once(a, `${c.id} off`))
    return [{ do: 'look', to: a.about, stay: 3, feel: 'love' }, { do: 'go', at: around(w, a, NEAR), how: 'sneaky' }, { do: 'look', to: a.about, stay: 6 }, { do: 'sit', stay: v.between(10, 25) }];
  return [...near(v, a), ...sits(v, a.about)];
}

// ---- smaller moments -------------------------------------------------------------------------------------------------

/** Looked at from all sides, for a while. */
function form(v: View, a: After): Step[] {
  if (v.me.id === a.about) return [v.one<Step>({ do: 'dance', feel: 'joy' }, { do: 'look', stay: 8, feel: 'proud' }, { do: 'hop', feel: 'happy' }), { do: 'look', stay: v.between(6, 16) }];
  if (!v.here(a.about)) return [];
  const spot = v.life.spotOf(a.about)!, side = v.at.x < spot.x ? 1 : -1; // round to the other side
  return [
    { do: 'go', at: { ...spot, x: spot.x + side * v.between(0.7, 1.1), z: spot.z + 0.2 }, how: 'sneaky' },
    { do: 'look', to: a.about, stay: v.between(5, 12), feel: 'curious' },
    ...v.maybe(0.3, { do: 'inspect', to: a.about }),
  ];
}
/** A present or a granted wish: it tries it, shows it round, and the others want a look. */
function present(v: View, a: After): Step[] {
  const friend = v.friend;
  if (v.me.id === a.about) {
    const t = v.hand;
    if (!t) return [...near(v, a), ...sits(v, friend?.id, v.between(8, 20))];
    return [v.one<Step>({ do: 'toss', feel: 'happy' }, { do: 'look', to: t.id, stay: 8, feel: 'love' }), ...(friend ? [{ do: 'show', to: friend.id, feel: 'proud' } as Step] : []), { do: 'look', to: t.id, stay: v.between(8, 18) }];
  }
  return [...near(v, a), { do: 'look', to: a.about, stay: v.between(8, 20), feel: 'curious' }, ...v.maybe(0.3, { do: 'sit', stay: 8 })];
}
/** You are back after a long time: they stay near the front and bring what there is to show. */
function back(v: View, a: After): Step[] {
  const out: Step[] = v.at.patch !== a.at.patch ? outOfWater(v) : [];
  const t = v.hand ?? v.loose.filter((x) => x.made !== undefined && x.by === v.me.id)[0];
  const here: Step = { do: 'go', at: front(v) };
  if (t && once(a, `${v.me.id} shown`)) return [...out, ...(v.hand ? [] : [{ do: 'take', to: t.id } as Step]), here, { do: 'say', about: t.id, mark: 'love', feel: 'proud' }, { do: 'look', stay: v.between(6, 14) }, { do: 'put' }];
  return [...out, ...(apart(v.at, a.at) > NEAR * 0.6 ? [here] : []), { do: 'sit', stay: 4 }, { do: 'look', stay: v.between(10, 25), feel: one(v.luck, ['love', 'happy', 'calm']) }];
}
