// What somebody has in mind when it sets off on a long way: a picture of whom or what it is going to, a sign for the place, or for
// what it is going to do there. The page shows it as a small thought. No dice in here: it is read from the plan that is there already.
import type { Aim } from '../shared/messages.ts';
import { isWater } from '../shared/place.ts';
import type { Place } from '../shared/place.ts';
import type { Verb } from '../shared/verbs.ts';
import type { Life } from './life.ts';
import { SECOND } from './state.ts';
import type { Creature, Step } from './state.ts';
import { together } from './walk.ts';

/** A shorter way speaks for itself: one sees at once where it leads. */
const LONG = 2.6;
/** And not again so soon, or everybody would be thinking all the time. */
const REST = 18 * SECOND;
const SHOWN = 'shows what it is up to';

const OF_PLACE: Record<Place['points'][number]['kind'], Aim['sign']> = { sleep: 'bed', water: 'water', view: 'view', portal: 'portal', nest: 'nest', gifts: 'gifts', play: 'play', hide: 'hide', shelf: 'shelf', shop: 'shop', bath: 'bath', farewell: 'gate', open: 'stroll' };
const TO_DO: Partial<Record<Verb, Aim['sign']>> = { nap: 'bed', make: 'make', dance: 'dance', hop: 'play', toss: 'play', kick: 'play', hide: 'hide', hug: 'love', comfort: 'love', bow: 'love', give: 'give', eat: 'eat', show: 'give' };
/** These say nothing about why it went there. */
const ON_THE_WAY: readonly Verb[] = ['look', 'wait', 'say', 'think', 'nod', 'wave', 'laugh', 'refuse'];

export function aimOf(life: Life, c: Creature, step: Step, from: 'habit' | 'scene', long: number): Aim | undefined {
  const now = life.world.now;
  if (long < LONG || now - (c.lastTime[SHOWN] ?? -Infinity) < REST) return undefined;
  const aim = c.plan?.idea === 'two alike' ? undefined : aimFrom(life, c, step, from); // that is not given away
  if (!aim) return undefined;
  c.lastTime[SHOWN] = now;
  return aim;
}

/**
 * What this step and the rest of its plan lead to, as it stands: whom or what, and a sign for the place or the deed. Changes nothing.
 * `after`: the steps that follow it, if `step` is no longer the first of its plan (it is under way already).
 */
export function aimFrom(life: Life, c: Creature, step: Step, from: 'habit' | 'scene', after?: readonly Step[]): Aim | undefined {
  const w = life.world, { place } = w;
  // What it will do there: everything up to its next way.
  const rest: readonly Pick<Step, 'do' | 'to' | 'about'>[] = after ?? (from === 'scene' ? (w.playing?.scene.beats.slice(w.playing.next).filter((b) => b.who === c.id).slice(1) ?? []) : c.plan?.steps[0] === step ? c.plan.steps.slice(1) : []);
  const next = rest.findIndex((s) => s.do === 'go'), there = next < 0 ? rest : rest.slice(0, next);
  const deed = step.do === 'go' ? there.find((s) => !ON_THE_WAY.includes(s.do)) : step;
  const known = (id: string | undefined) => (id && (life.creature(id) || life.thing(id) || life.visitor(id) || w.eggs.some((e) => e.id === id)) ? id : undefined);
  const point = place.points.find((p) => p.id === (step.to ?? deed?.to)), here = life.spotOf(c.id)!;
  const goal = step.at ?? life.spotOf(step.to), over = !!goal && !together(place, here, goal);

  const held = life.held(c)?.id;
  const where = point ? OF_PLACE[point.kind] : step.at && isWater(place, step.at.patch) ? 'water' : undefined;
  const sign = c.plan?.idea === 'toasts a marshmallow' ? 'eat' : over ? 'portal' : where === 'bath' ? where : ((deed && TO_DO[deed.do]) ?? (c.plan?.idea === 'wraps itself up' ? 'nest' : deed?.do === 'sit' && (!where || where === 'stroll') ? 'sit' : where));
  // Bringing something: that is what it thinks of. Otherwise whom or what it goes to.
  const to = (deed && ['give', 'show', 'put'].includes(deed.do) ? held : undefined) ?? known(step.to) ?? known(deed?.to) ?? (deed?.do === 'make' ? known(deed.about) : undefined);
  if (to === undefined && sign === undefined) return undefined;
  return { ...(to !== undefined && { to }), ...(sign !== undefined && !(to !== undefined && ['stroll', 'sit'].includes(sign)) && { sign }) };
}
