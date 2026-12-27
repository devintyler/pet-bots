// Jealous of you. Somebody is stroked or brushed for more than a few seconds, and the others who have a heart for you see
// it: by temperament one pushes in, sulks with its back turned, shows off, or brings you something. A stroke for it
// within a minute ends that with joy; otherwise it wears off in two minutes. No bond changes by any of it.
import { areaAt } from '../shared/place.ts';
import { OWNER } from '../shared/together.ts';
import { ONE_HEART, bondOf } from './bonds.ts';
import { whereNow } from './life.ts';
import type { Life } from './life.ts';
import { weighted } from './luck.ts';
import { soon } from './pace.ts';
import { MINUTE, SECOND } from './state.ts';
import type { Creature, Step } from './state.ts';
import { apart } from './walk.ts';
import { JEALOUS, View } from './ideas.ts';
import type { Jealousy } from './ideas.ts';
import { free } from './touched.ts';

/** Stroked for longer than this, the others notice. */
export const NOTICED_AFTER = 8 * SECOND;
/** Not more often than this for each one. */
const REST = 10 * MINUTE;
export const WEARS_OFF = 2 * MINUTE;
/** A stroke for it this soon ends it with joy. */
const IN_TIME = MINUTE;
/** So far one can see what you are up to. */
const SIGHT = 6;

/** Call while `c` is being stroked: once per stroking, after long enough, the others have their say. */
export function sees(life: Life, c: Creature): void {
  const w = life.world, { now } = w;
  if (c.strokedSince === undefined || c.envied || now - c.strokedSince < NOTICED_AFTER) return;
  c.envied = true;
  const at = whereNow(c, now).at, area = areaAt(w.place, at.x)?.id;
  for (const o of w.creatures) {
    const there = whereNow(o, now).at;
    if (o === c || !free(life, o) || areaAt(w.place, there.x)?.id !== area || apart(there, at) > SIGHT) continue;
    if (bondOf(o, OWNER) < ONE_HEART || now - (o.lastJealous ?? -Infinity) < REST) continue;
    const v = new View(life, o), { bold, cheer } = o.record.mind, near = v.hand ?? v.thing();
    const kind = weighted<Jealousy>(w.luck, [
      ['pushes', 0.2 + bold],
      ['sulks', 0.2 + 1.2 * (1 - cheer)],
      ['shows-off', 0.2 + cheer * (0.5 + o.record.moves.bounce)],
      ['brings', near ? 0.2 + o.mood.affection : 0],
    ])!;
    o.jealous = { of: c.id, since: now, kind };
    o.lastJealous = now;
    o.plan = { idea: 'jealous', steps: JEALOUS[kind](v, c, near), about: c.id };
    o.owed = null;
    soon(life, o);
    life.later({ when: now + WEARS_OFF, kind: 'over-it', who: o.id });
  }
}

/** You have turned to the jealous one. Call after its stroke: what it does next is joy. */
export function madeUp(life: Life, c: Creature): void {
  const j = c.jealous;
  if (!j) return;
  delete c.jealous;
  if (life.world.now - j.since >= IN_TIME) return;
  const steps: Step[] = [{ do: 'look', feel: 'love', stay: 1 }, { do: 'hop', feel: 'joy' }, { do: 'sit', stay: 10, feel: 'love' }];
  c.plan = { idea: 'not jealous', steps };
  delete c.doing;
}

export function overIt(life: Life, who: string): void {
  const c = life.creature(who);
  if (!c?.jealous || life.world.now - c.jealous.since < WEARS_OFF) return;
  delete c.jealous;
  if (c.plan?.idea !== 'jealous') return;
  c.plan = null;
  soon(life, c);
}
