// Your finger on the home. The page shows what happens to the scenery at once and tells; here every other page is told
// too, a lamp stays dark for a while, a frog jumps, and the nearest one that is awake answers. Whoever is busy only
// glances and goes on (pace.ts). At most one answers each touch, and the same spot only every twenty seconds.
import type { Answer } from '../shared/messages.ts';
import { areaAt } from '../shared/place.ts';
import type { Place } from '../shared/place.ts';
import { OWNER } from '../shared/together.ts';
import { unpacks } from './baskets.ts';
import { grow } from './bonds.ts';
import { hasBath } from './care.ts';
import { asleep, hatching, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { between, weighted } from './luck.ts';
import { actOver, busy, glance, restOf } from './pace.ts';
import { MINUTE, SECOND, nearThings } from './state.ts';
import type { Creature, Step, Thing } from './state.ts';
import { apart, dry, freeSpot } from './walk.ts';
import { startle } from './visitors.ts';
import { TOUCHED, View } from './ideas.ts';

/** Lamps light themselves again after so long. */
export const DARK = 2 * MINUTE;
/** The same spot gets an answer only this often. It still shows its effect. */
const AGAIN = 20 * SECOND;
/** So far away somebody still notices. A dark lamp is noticed from farther. */
const REACH = 3, LIGHT_REACH = 6;

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });

export const darkNow = (life: Life) => Object.entries(life.world.dark ?? {}).filter(([, until]) => until > life.world.now).map(([point, until]) => ({ point, until: Math.round(until) }));

/** Whose plan your finger may change: awake, on its feet, and not in the middle of something that matters more. */
export const free = (life: Life, c: Creature): boolean => {
  const w = life.world;
  return !asleep(c) && !c.carried && !c.enjoys && !hasBath(c) && !unpacks(c) && !hatching(c, w.now) && !w.playing?.cast.includes(c.id) && !w.opening && !w.farewell;
};
const inArea = (place: Place, x: number) => areaAt(place, x)?.id;
function nearest(life: Life, x: number, z: number, reach: number): Creature | undefined {
  const w = life.world, far = (c: Creature) => apart(whereNow(c, w.now).at, { x, z });
  return w.creatures.filter((c) => free(life, c) && inArea(w.place, whereNow(c, w.now).at.x) === inArea(w.place, x) && far(c) <= reach).sort((a, b) => far(a) - far(b))[0];
}
/** It notices, and answers. Busy, it only glances; otherwise what it did is dropped for this. */
function answers(life: Life, c: Creature, steps: Step[], about: string): void {
  const w = life.world;
  grow(life, c, OWNER, 'touch'); // as a stroke, at half strength
  c.mood.affection = Math.min(1, c.mood.affection + 0.03);
  if (busy(life, c)) c.plan!.steps.unshift(...glance(steps, about), ...restOf(c, w.now));
  else c.plan = { idea: 'answers: touched', steps, about };
  c.freeAt = Math.min(c.freeAt, Math.max(actOver(c), w.now + between(w.luck, 300, 700)));
}
/** True if this spot may answer again now. */
function fresh(life: Life, key: string): boolean {
  const w = life.world, last = (w.touched ??= {})[key] ?? -Infinity;
  if (w.now - last < AGAIN) return false;
  w.touched[key] = w.now;
  return true;
}

export function touch(life: Life, id: string): Answer {
  const w = life.world, point = w.place.points.find((p) => p.id === id);
  if (!point?.touch) return no('nothing there answers');
  const how = point.touch;
  let until: number | undefined;
  if (how === 'light') {
    const dark = (w.dark ??= {});
    if (dark[id] > w.now) delete dark[id];
    else {
      until = dark[id] = Math.round(w.now + DARK);
      life.later({ when: until, kind: 'relight', point: id });
    }
  }
  life.tell({ kind: 'touched', point: id, how, by: 'owner', ...(until !== undefined && { until }) });
  if (how === 'ripple') for (const v of w.visitors.filter((v) => v.kind === 'frog')) if (apart(life.spotOf(v.id)!, point.at) < 2.5) startle(life, v.id);
  if (!fresh(life, id)) return yes;
  life.note({ kind: 'owner-touched', from: 'owner', point: id });
  // Whoever is inside comes first: a knock is for them.
  const inside = how === 'knock' && point.at.patch !== w.place.patches[0].id ? w.creatures.find((c) => free(life, c) && whereNow(c, w.now).at.patch === point.at.patch) : undefined;
  const c = inside ?? nearest(life, point.at.x, point.at.z, how === 'light' ? LIGHT_REACH : REACH);
  if (!c) return yes;
  const v = new View(life, c);
  const steps = weighted(w.luck, TOUCHED[how](v, point, { dark: until !== undefined, inside: c === inside }).map(([weight, does]) => [does, weight] as const));
  if (steps?.length) answers(life, c, steps, id);
  return yes;
}

/** A lamp that you have put out lights itself. */
export function relight(life: Life, id: string): void {
  const w = life.world, until = w.dark?.[id];
  if (until === undefined || until > w.now) return;
  delete w.dark![id];
  life.tell({ kind: 'touched', point: id, how: 'light', by: 'owner' });
}

/** Light enough for a gust: it rolls, floats or is small. */
const light = (t: Thing) => !!t.at && !t.wrapped && (t.record.rolls || t.record.floats || t.record.size <= 0.14);
/** A swipe over open ground. It takes one light thing along, and somebody runs after it. */
export function gust(life: Life, from: number, to: number): Answer {
  const w = life.world, sign = to >= from ? 1 : -1, least = Math.min(from, to) - 0.5, most = Math.max(from, to) + 0.5;
  life.tell({ kind: 'gusted', from, to, by: 'owner' });
  if (!fresh(life, 'gust')) return yes;
  life.note({ kind: 'owner-touched', from: 'owner' });
  const t = w.things.find((t) => light(t) && t.at!.x >= least && t.at!.x <= most && inArea(w.place, t.at!.x) === inArea(w.place, from));
  if (t) {
    t.at = freeSpot(w.place, dry(w.place, { ...t.at!, x: t.at!.x + sign * 1.2 }), nearThings(w, t.id));
    life.tellThing(t);
  }
  const at = t?.at ?? { x: (from + to) / 2, z: 0.5 };
  const c = nearest(life, at.x, at.z, t ? LIGHT_REACH : REACH);
  if (!c) return yes;
  const v = new View(life, c);
  answers(life, c, t
    ? [{ do: 'look', to: t.id, feel: 'surprised' }, ...v.say('windy', t.id, 1.6), { do: 'go', to: t.id, how: 'hurried' }, { do: 'inspect', to: t.id, main: true }, { do: 'laugh', feel: 'happy' }]
    : [{ do: 'look', stay: 1, feel: 'surprised' }, ...v.say('windy', undefined, 1.6), { do: 'hop', feel: 'happy' }, { do: 'laugh' }], t?.id ?? c.id);
  return yes;
}
