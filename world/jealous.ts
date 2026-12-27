// Jealous of you. Somebody is stroked or brushed for more than a few seconds, and the others who have a heart for you see
// it. Each comes to the front, between you and the one under your hand, and tries to be seen, a few times over: by
// temperament it pushes in, shows off, or brings you something. Then it turns its back, sulks and peeks (one that sulks
// by nature tries only once). A stroke for it ends that with joy; otherwise it wears off in two minutes. No bond changes
// by any of it. The page is told who is jealous (`jealous` of `CreatureNow`).
import { areaAt, canStand } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import { OWNER } from '../shared/together.ts';
import { ONE_HEART, bondOf } from './bonds.ts';
import { half, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { weighted } from './luck.ts';
import { soon } from './pace.ts';
import { MINUTE, SECOND } from './state.ts';
import type { Creature, Step } from './state.ts';
import { apart, freeSpot } from './walk.ts';
import { JEALOUS, View } from './ideas.ts';
import { free } from './touched.ts';

/** How one begins: gets in between, turns its back, does its tricks, or fetches you something. */
export type Jealousy = 'pushes' | 'sulks' | 'shows-off' | 'brings';

/** Stroked for longer than this, the others notice. */
export const NOTICED_AFTER = 8 * SECOND;
/** Not more often than this for each one. */
const REST = 10 * MINUTE;
export const WEARS_OFF = 2 * MINUTE;
/** So far one can see what you are up to. */
const SIGHT = 6;

/** Call while `c` is being stroked: once per stroking, after long enough, the others have their say. */
export function sees(life: Life, c: Creature): void {
  const w = life.world, { now } = w;
  if (c.strokedSince === undefined || c.envied || now - c.strokedSince < NOTICED_AFTER) return;
  c.envied = true;
  const at = whereNow(c, now).at, area = areaAt(w.place, at.x)?.id;
  let came = 0;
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
    o.upset = { why: 'jealous', of: c.id, since: Math.round(now), way: kind };
    o.lastJealous = now;
    o.plan = { idea: 'jealous', steps: JEALOUS[kind](v, c, near, inTheWay(life, c, o, came++)), about: c.id };
    o.owed = null;
    life.tellCreature(o);
    soon(life, o);
    life.later({ when: now + WEARS_OFF, kind: 'over-it', who: o.id });
  }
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

/** It is not jealous any more, and the page is told. */
export function calmed(life: Life, c: Creature): void {
  if (!c.upset) return;
  delete c.upset;
  life.tellCreature(c);
}

/** You have turned to the jealous one. Call after its stroke: what it does next is joy. */
export function madeUp(life: Life, c: Creature): void {
  if (!c.upset) return;
  calmed(life, c);
  const steps: Step[] = [{ do: 'look', feel: 'love', stay: 1 }, { do: 'hop', feel: 'joy' }, { do: 'dance', feel: 'joy' }, { do: 'sit', stay: 10, feel: 'love' }];
  c.plan = { idea: 'not jealous', steps };
  delete c.doing;
}

export function overIt(life: Life, who: string): void {
  const c = life.creature(who);
  if (!c?.upset || life.world.now - c.upset.since < WEARS_OFF - SECOND) return;
  calmed(life, c);
  if (c.plan?.idea !== 'jealous') return;
  c.plan = null;
  soon(life, c);
}
