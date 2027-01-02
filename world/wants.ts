// A thing out of the shop that somebody would love to have. Now and then a look at the stall ends like that (the idea
// 'at the shop'): its card shows the thing, it says so a few times, and the shop keeps the thing for it. It lasts until it
// has it, or until the day is over, and then it is simply forgotten: nothing is lost by not giving it.
//
// `want` of a creature is the wish itself. `got` is what it has been given and has not yet been happy about: it may have
// been asleep, or in the middle of a scene.
import { SHOP } from '../shared/shop.ts';
import { SHELF } from '../shared/furniture.ts';
import { OWNER } from '../shared/together.ts';
import { asleep } from './life.ts';
import type { Life } from './life.ts';
import { dayOf } from './state.ts';
import type { Creature, Thing, World } from './state.ts';

/** How many want something at the same time, at most: one in three of those at home, and never more than this. */
const MOST_WANTING = 2;
/** So often it says so in a day, at most. */
export const MOST_ASKS = 3;

/** What it wants, as long as the wish holds: today, and while the thing is in the shop or with you, or lies about. */
export function wanted(w: World, c: Creature): Thing | undefined {
  if (!c.want || c.want.day !== dayOf(w.now, w.offset)) return undefined;
  const t = w.things.find((x) => x.id === c.want!.thing);
  const someoneElses = t && w.creatures.some((o) => o !== c && (o.id === t.in || o.id === t.heldBy));
  return someoneElses ? undefined : t;
}
/** May this visit to the shop end in wanting that? Never the egg, nor what another one wants, and once a day at most. */
export function mayWant(w: World, c: Creature, thing: string): boolean {
  const good = w.shop.goods.find((g) => g.thing === thing);
  if (!good || good.kind === 'egg' || wanted(w, c) || c.got || c.wantedOn === dayOf(w.now, w.offset)) return false;
  const others = w.creatures.filter((o) => wanted(w, o));
  return others.length < Math.max(1, Math.min(MOST_WANTING, Math.floor(w.creatures.length / 3))) && others.every((o) => o.want!.thing !== thing);
}
export function beginWant(life: Life, c: Creature, thing: string): void {
  const w = life.world, day = dayOf(w.now, w.offset);
  c.want = { thing, day, asked: 0 };
  c.wantedOn = day;
  delete c.fancies; // it is no secret any more
}
/** A wish that does not hold any more goes. Called with every turn (habits.ts). */
export function tendWant(life: Life, c: Creature): void {
  if (c.want && !wanted(life.world, c)) delete c.want;
  if (c.got && !life.thing(c.got)) delete c.got;
}
/** What may not be taken off the counter. */
export const spokenFor = (w: World): Set<string> => new Set(w.creatures.flatMap((c) => wanted(w, c)?.id ?? []));
/** Is it happy about its new thing, or about to be? No scene begins then: it would take the happy one away from it. */
export const GOT = 'got what it wanted';
export const rejoices = (c: Creature) => c.plan?.idea === GOT || (!!c.got && !asleep(c));
/** For the page: only what can be given to it can be shown to be wanted. */
export const wantShown = (w: World, c: Creature): string | undefined => {
  const t = wanted(w, c);
  return t && (t.in === SHOP || t.in === OWNER || t.in === SHELF || t.at) ? t.id : undefined;
};
