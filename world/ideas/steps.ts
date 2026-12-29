// Pieces that several ideas are put together from: opening a present, eating, a bath, the pond, the ring, juggling,
// and where to stand so that the watcher can see.
import type { Spot } from '../../shared/place.ts';
import { apart, around, together } from '../walk.ts';
import { areaAt, areasOf } from '../../shared/place.ts';
import { whereNow } from '../life.ts';
import type { Life } from '../life.ts';
import { behindCover } from '../state.ts';
import { OWNER } from '../../shared/together.ts';
import { UNPACKS } from '../baskets.ts';
import { GOT } from '../wants.ts';
import { shyOf } from '../shy.ts';
import { beginsAfter } from '../after.ts';
import { BATH, besideTub, isFull, tasteOf, tubOf } from '../care.ts';
import type { Creature, Plan, Step, Thing } from '../state.ts';
import { View } from './view.ts';

/**
 * What it wished for has fallen from above, or still lies there wrapped because something came in between: that comes before
 * anything else it could think of. Not again and again, if there is no way to get there.
 */
export function itsPresent(life: Life, c: Creature): Plan | null {
  const { now, things, place } = life.world, t = things.find((x) => x.wrapped && x.for === c.id && x.at && together(place, x.at, whereNow(c, now).at));
  if (!t || now - (c.lastTime[UNPACKS] ?? -Infinity) < 8000) return null;
  c.lastTime[UNPACKS] = now;
  return { idea: UNPACKS, steps: openIt(new View(life, c), t) };
}
/**
 * You have given it what it asked you for. Very happy, so that one sees it from anywhere: it jumps, says so, dances, and
 * the others come and look (after.ts). Null if there is nothing to be happy about.
 */
export function itsWanted(life: Life, c: Creature): Plan | null {
  const t = life.thing(c.got);
  if (!c.got) return null;
  delete c.got;
  if (!t || (t.heldBy !== c.id && t.in !== c.id && !(t.at && together(life.world.place, t.at, whereNow(c, life.world.now).at)))) return null;
  const v = new View(life, c), held = t.heldBy === c.id;
  life.feels(c, 'joy', 'owner');
  beginsAfter(life, 'present', c.id, v.at);
  return { idea: GOT, steps: [
    ...(!held && t.at ? [{ do: 'take', to: t.id } as Step] : []),
    { do: 'hop', ...v.feel('joy') },
    { do: 'say', words: v.mutter('gotWant', t.record.name, 0.45), about: t.id, mark: 'love', ...v.feel('joy') },
    { do: 'hop', ...v.feel('joy') },
    { do: 'dance', main: true, ...v.feel('joy') },
    ...(t.record.food
      ? (held || t.at ? dine(v, t) : [])
      : [...(held || t.at ? juggle(v, t, 2) : []), { do: 'look', stay: 3, ...v.feel('love') } as Step, { do: 'wave', ...v.feel('love') } as Step, ...(held || t.at ? [{ do: 'put', keep: true } as Step] : [])]),
  ] };
}
/** It runs to its present, tears it open, cannot believe it, and plays with what was inside. */
export function openIt(v: View, t: Thing): Step[] {
  return [
    ...(v.hand ? [{ do: 'put' } as Step] : []),
    { do: 'look', to: t.id, ...v.feel('surprised') },
    { do: 'go', to: t.id, how: 'hurried' },
    { do: 'inspect', to: t.id, opens: true, main: true, ...v.feel('curious') },
    { do: 'look', to: t.id, stay: 0.6, ...v.feel('joy') },
    { do: 'say', words: v.mutter('wishCame', t.record.name, 0.45), ...v.feel('joy') },
    { do: 'hop', ...v.feel('joy') },
    { do: 'take', to: t.id, ...v.feel('love') },
    { do: 'dance', ...v.feel('joy') },
    ...juggle(v, t, 2), { do: 'look', stay: 2.5, ...v.feel('love') }, { do: 'wave' }, v.chance(0.7) ? { do: 'put', keep: true } : { do: 'put' },
  ];
}
/** It eats what it holds, or has just picked up. How it likes that depends on its taste; nobody has to finish anything. */
export function dine(v: View, t: Thing): Step[] {
  if (isFull(v.w, v.me)) return [{ do: 'look', to: t.id, stay: 1 }, ...v.say('tooRound', t.id, 2), { do: 'put', keep: true }];
  const { loves, odd } = tasteOf(v.w, v.me), { food, name } = t.record;
  const eat: Step = { do: 'eat', main: true, ...(food === loves && v.feel('love')) };
  if (food === loves) return [
    eat,
    { do: 'say', words: v.mutter('yum', name, 0.35), ...v.feel('joy') },
    v.one<Step>({ do: 'hop', ...v.feel('joy') }, { do: 'dance', ...v.feel('joy') }),
  ];
  if (food === odd) return [
    eat,
    { do: 'wait', ...v.feel('surprised') },
    { do: 'say', words: v.mutter('strangeFood', name, 0.35) },
    { do: 'refuse' },
    { do: 'laugh', ...v.feel('happy') },
  ];
  return [eat, ...v.say('tasty', undefined, 1.8, v.feel('happy')), { do: 'nod', ...v.feel('happy') }];
}
/** The last speck is off: that has to be shown. */
export const shining = (v: View): Step[] => [
  { do: 'hop', ...v.feel('joy') },
  { do: 'say', words: v.mutter('clean', undefined, 0.35), ...v.feel('proud') },
  ...v.maybe(0.5, { do: 'dance', ...v.feel('joy') }),
  { do: 'look', stay: 1.5, ...v.feel('love') },
];
export const howItShines = (life: Life, c: Creature): Step[] => shining(new View(life, c));
/** You have put it into the tub. */
export function bathTime(life: Life, c: Creature): Plan | null {
  const v = new View(life, c), t = tubOf(v.place);
  if (!t) return null;
  const soap: Step = { do: 'hop', to: t.id, main: true, ...v.feel('happy') };
  return { idea: BATH, steps: [
    { do: 'look', stay: 0.6, ...v.feel('surprised') },
    soap,
    ...v.say('foam', undefined, 1.8),
    { do: 'sit', stay: 3 },
    ...v.maybe(0.7, { do: 'say', words: v.mutter('song', undefined, 0.6) }),
    { do: 'laugh', ...v.feel('happy') },
    { do: 'look', stay: 2, ...v.feel('love') },
    soap, ...outOfTub(v), ...v.say('clean', undefined, 2, v.feel('proud')), v.one<Step>({ do: 'dance', ...v.feel('joy') }, { do: 'hop', ...v.feel('joy') }),
  ] };
}
/** Over the edge, and it shakes the foam off. */
export function outOfTub(v: View): Step[] {
  const at = besideTub(v.place);
  return at ? [{ do: 'go', at }, { do: 'stomp', ...v.feel('happy') }] : [];
}
/** Made by it, or given to it, and nobody has told it to leave it there. */
export const mine = (v: View, t: Thing) => (t.for ?? t.by) === v.me.id && (!!t.made || t.from === OWNER) && !(t.at && apart(t.at, v.at) > 14);

/** Not while everybody is wanted here, nor while a model writes a scene for those who are here. */
export const mayLeave = (v: View) => !!v.ring && !v.w.opening && !v.w.farewell && !v.life.night && !v.dusk && (!v.life.asking || v.life.asking !== areaAt(v.w.place, v.at.x)?.id);

/** Over there, a few steps from the ring, so that the next one can come out. */
export function beside(v: View): Spot {
  const { x, z, patch } = v.portal!.there, area = areaAt(v.w.place, x)!;
  return { patch, x: x + Math.sign((area.left + area.right) / 2 - x) * 1.7, z: z + 0.8 };
}
/** It asks somebody to come along through the ring. The quicker one is there first and waits a little. */
export function goTogether(v: View, o: Creature): Step[] {
  return [
    { do: 'wave', to: o.id, invites: true, ...v.feel('happy') },
    ...v.say('comeAlong', undefined, 2),
    v.go(v.ring!, 'bouncy'),
    { do: 'wait', stay: 1 },
    { do: 'go', to: v.beyond()!, main: true },
    { do: 'look', stay: 1.5, ...v.feel('surprised') },
    { do: 'go', to: o.id },
    { do: 'laugh', ...v.feel('happy') },
    v.sit(6, 14),
  ];
}

/** The water, if there is any, and the ways into it: the highest first. */
export function pond(v: View, which?: string) {
  // The one it is in, or one of them: the large one more often, where one can jump from high up.
  const { place } = v, waters = place.patches.filter((p) => p.water), patch = waters.find((p) => p.id === (which ?? v.at.patch)) ?? (v.chance(0.62) ? waters[0] : waters.at(-1)), high = (id: string) => place.patches.find((p) => p.id === id)!.height;
  if (!patch) return null;
  const from = place.joins.flatMap((j) => (j.to.patch === patch.id ? [{ dry: j.from, in: j.to }] : j.from.patch === patch.id ? [{ dry: j.to, in: j.from }] : []));
  return { patch, from: from.sort((a, b) => high(b.dry.patch) - high(a.dry.patch)) };
}
/** Up the bank, and it shakes the drops off. */
export function outOfWater(v: View, which?: string): Step[] {
  const all = pond(v, which)?.from ?? [], banks = all.filter((f) => f.dry.patch === v.place.patches[0].id), ways = banks.length ? banks : all;
  return ways.length ? [{ do: 'go', at: v.one(...ways).dry }, { do: 'stomp', ...v.feel('happy') }] : [];
}
/** A few throws. How they end depends on practice; the last word is always a good one, or a cross one. */
export function juggle(v: View, t: Thing, throws = 1 + Math.floor(v.between(0, 2.6))): Step[] {
  const out: Step[] = [];
  for (let i = 0; i < throws; i++) {
    if (v.chance(v.me.skill)) out.push({ do: 'toss', main: true, ...v.feel('happy') });
    else out.push(
      { do: 'toss', fails: true, main: true },
      ...v.say('dropped', t.id, 0.8),
      ...v.maybe(0.3, { do: 'stomp', ...v.feel('cross') }),
      { do: 'take', to: t.id },
    );
  }
  return out;
}
/** What it found behind the bush it takes out to where it can be seen, before it plays with it. */
export const intoView = (v: View, t: Thing): Step[] => (t.at && behindCover(v.w.place, t.at) ? [{ do: 'go', at: outOfHiding(v, t.at) }] : []);
/** How far it is to somewhere to hide. */
export const hideout = (v: View) => Math.min(...v.place.points.filter((p) => p.kind === 'hide').map((p) => apart(p.at, v.at)));
/** In front of the bush, where the watcher can see it again. */
export function outOfHiding(v: View, from = v.at): Spot {
  const p = [...v.place.points].filter((x) => x.kind === 'hide').sort((a, b) => apart(a.at, from) - apart(b.at, from))[0]?.at ?? from;
  return { patch: p.patch, x: p.x + (v.chance(0.5) ? 1 : -1) * v.between(0.8, 1.5), z: p.z + v.between(0.9, 1.5) };
}
/** An open spot close to the watcher; with `toYou` also if you look at the other side of the portal. */
export function front(v: View, toYou = false, shy = shyOf(v.me)): Spot {
  const yours = toYou && v.missed ? areasOf(v.w.place).find((a) => a.id === v.w.owner.area) : undefined;
  if (yours) {
    const x = v.portal!.there.x, { corners, id } = around(v.w.place, x).patches[0];
    return { patch: id, x: x + ((yours.left + yours.right) / 2 - x) * v.between(0.3, 0.6), z: Math.max(...corners.map((c) => c.z)) - v.between(0.12, 0.3) };
  }
  const on = v.w.place.patches.find((p) => p.id === v.at.patch)!;
  // From up on something it comes down to the ground: a toadstool has no front to speak of.
  const patch = on.height > 0 ? v.place.patches[0] : on, { left, right } = areaAt(v.w.place, v.at.x) ?? { left: 0, right: 0 }, middle = (left + right) / 2;
  const near = Math.max(...patch.corners.map((c) => c.z));
  // Shy of you: it keeps a few steps back from the front (never off its patch), and the shyer the farther.
  const far = Math.min(...patch.corners.map((c) => c.z)) + 0.1;
  return { patch: patch.id, x: middle + (v.at.x - middle) * 0.6 + v.between(-0.3, 0.3), z: Math.max(far, near - v.between(0.12, 0.3) - shy * v.between(1, 1.8)) };
}

// ---- what you lend it ------------------------------------------------------------------------------------------------

export const BORROWS = 'plays with what you lent';
/** It has a proper go with it, in the way that suits the thing, and sets it down. */
export function playsWith(v: View, t: Thing): Step[] {
  const go: Step[] = [{ do: 'busy', how: v.one('play', 'play', 'study'), to: t.id, takes: Math.round(v.between(20, 35)) }];
  return [
    { do: 'look', to: t.id, stay: 0.5, ...v.feel('curious') },
    ...v.say('thanks', t.id, 1.2),
    ...(t.record.rolls && v.chance(0.6) ? [{ do: 'kick', ...v.feel('joy') } as Step] : juggle(v, t, 1)),
    ...go,
    { do: 'put', main: true },
  ];
}
