// Care, which is never a chore: being dirty and being washed, and what they think of food.
//
//   dirt     is only to be seen. It changes no mood and no bond. It comes slowly by itself, and quicker from puddles, leaves and
//            handicraft. Nobody stays really dirty for ever: a swim or a bath of their own takes the worst off
//   clean    you make them, all the way: with the brush, in the tub, or by letting them down into the pond. They like it,
//            and for six hours nothing sticks to them
//   food     is a present. Nobody gets hungry. Each has a taste it loves and one it finds odd, and both are fun to watch
import type { Taste } from '../shared/item.ts';
import { TASTES } from '../shared/item.ts';
import type { Answer } from '../shared/messages.ts';
import type { Place, Spot } from '../shared/place.ts';
import { OWNER } from '../shared/together.ts';
import { madeUp } from './upset.ts';
import { enjoys, stops } from './enjoy.ts';
import { howItShines } from './ideas.ts';
import { takeAway } from './baskets.ts';
import { grow } from './bonds.ts';
import { asleep, hatching, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { one } from './luck.ts';
import { HOUR, SECOND } from './state.ts';
import type { Creature, Thing, World } from './state.ts';
import { apart } from './walk.ts';

/** How much dirt an hour awake brings, and what one gets from things. */
export const AN_HOUR = 0.012;
export const FROM = { splash: 0.05, leaves: 0.035, make: 0.02 } as const;
/** What a swim or a bath of their own takes off, and cleaner than `to` they never get by it. */
const BY_THEMSELVES = { pond: { much: 0.08, to: 0.55 }, tub: { much: 0.4, to: 0.35 } };
const BRUSH = 0.13, TUB = 0.5, POND = 0.6;
const REJOICES = 9 * SECOND;
const BRUSH_AGAIN = 350; // ms: quicker strokes count as one

/** So long after you have made it clean, nothing sticks to it: not its own dust, and nothing that it plays in. */
export const STAYS_CLEAN = 6 * HOUR;
/** What the page is told, in steps, so that it does not hear of every speck. */
export const dirtSeen = (c: Creature): number => Math.round(c.dirt * 20) / 20;
export function soil(life: Life, c: Creature, much: number): void {
  if (much > 0 && life.world.now < (c.cleanUntil ?? 0)) return;
  const was = dirtSeen(c);
  c.dirt = Math.min(1, Math.max(0, c.dirt + much));
  if (dirtSeen(c) !== was) life.tellCreature(c);
}
/** Gives true if it is clean now, and was not before. */
function wash(life: Life, c: Creature, much: number): boolean {
  const was = c.dirt;
  soil(life, c, -much);
  c.mood.joy = Math.min(1, c.mood.joy + 0.04);
  if (c.dirt > 0.04) return false;
  c.cleanUntil = life.world.now + STAYS_CLEAN; // also a brush over somebody clean begins the hours anew
  soil(life, c, -1);
  if (was <= 0.04) return false;
  life.note({ kind: 'washed', from: 'owner', who: c.id });
  if (c.washing > 0.3) c.glow = Math.max(c.glow, 1); // that much work is worth a spark
  c.washing = 0;
  return true;
}
/** In the foam, or in the pond. `yours`: you have put it there. True if it shines now, thanks to you. */
export function bathes(life: Life, c: Creature, where: 'tub' | 'pond', yours: boolean): boolean {
  if (!yours) {
    const { much, to } = BY_THEMSELVES[where];
    soil(life, c, -Math.max(0, Math.min(much, c.dirt - to)));
    return false;
  }
  c.washing = Math.max(c.washing, c.dirt);
  grow(life, c, OWNER, 'bathe');
  return wash(life, c, where === 'tub' ? TUB : POND);
}

/** You brush it: a few strokes. It holds still for that, also if it was clean already. */
export function brush(life: Life, who: string): Answer {
  const c = life.creature(who), w = life.world;
  if (!c || c.carried || hatching(c, w.now)) return c ? { ok: true, lines: [] } : { ok: false, why: 'nobody here is called that', lines: [] };
  if (w.now - c.brushedAt < BRUSH_AGAIN) return { ok: true, lines: [] };
  if (w.now - c.brushedAt > 20 * SECOND) grow(life, c, OWNER, 'brush'); // once for every time that you take the brush
  c.brushedAt = w.now;
  c.washing = Math.max(c.washing, c.dirt);
  c.mood.affection = Math.min(1, c.mood.affection + 0.02);
  const shines = wash(life, c, BRUSH);
  if (shines) c.shinesAt = w.now;
  if (asleep(c)) return { ok: true, lines: [] };
  // It has just become clean and is glad about it: that is not held up by whoever goes on brushing.
  if (!shines && w.now - (c.shinesAt ?? -Infinity) < REJOICES) return { ok: true, lines: [] };
  enjoys(life, c);
  madeUp(life, c);
  if (shines && c.enjoys && !hasBath(c) && !w.opening && !w.playing?.cast.includes(who)) {
    stops(life, c);
    // Then it goes on with what it had in mind.
    c.plan = { ...(c.plan ?? { idea: 'shines' }), steps: [...howItShines(life, c), ...(c.plan?.steps ?? [])] };
    Object.assign(c, { owed: null, freeAt: w.now + 50 });
  }
  return { ok: true, lines: [] };
}
/** You have put it into the tub: it sees that through, whoever waves or pokes meanwhile. */
export const BATH = 'has a bath';
export const hasBath = (c: Creature): boolean => c.plan?.idea === BATH && c.plan.steps.length > 0;
export const tubOf = (place: Place) => place.points.find((p) => p.gives === 'foam');
/** Where one stands to get in, and gets out again. */
export function besideTub(place: Place): Spot | undefined {
  const patch = tubOf(place)?.at.patch, way = place.joins.find((j) => j.to.patch === patch || j.from.patch === patch);
  return patch && way ? (way.to.patch === patch ? way.from : way.to) : undefined;
}
/** The tub, if this spot is in it or right beside it, and nobody else sits there. Fingers are not that exact. */
export function tubAt(w: World, at: Spot, but: Creature): Spot | null {
  const tub = tubOf(w.place)?.at;
  if (!tub || (at.patch !== tub.patch && apart(at, tub) > 0.75)) return null;
  return w.creatures.some((o) => o !== but && !o.carried && whereNow(o, w.now).at.patch === tub.patch) ? null : tub;
}

// ---- food ------------------------------------------------------------------------------------------------------------

/** Rolled once, with the dice of the shop. */
export function tasteOf(w: World, c: Creature): { loves: Taste; odd: Taste } {
  if (c.taste) return c.taste;
  const loves = one(w.shop.luck, TASTES), odd = one(w.shop.luck, TASTES.filter((t) => t !== loves));
  return (c.taste = { loves, odd });
}
/** It has had enough for a while, and keeps the rest for later. */
export const isFull = (w: World, c: Creature): boolean => c.meals.filter((at) => w.now - at < 2 * HOUR).length >= 3;
/** May it eat this? Not what is meant for somebody else. */
export const isIts = (c: Creature, t: Thing): boolean => !!t.record.food && !t.wrapped && (t.for === undefined || t.for === c.id || t.heldBy === c.id || t.in === c.id);
/** The last bite. */
export function hasEaten(life: Life, c: Creature, t: Thing): void {
  const w = life.world, { food } = t.record;
  if (t.heldBy !== c.id || !food) return;
  const { loves, odd } = tasteOf(w, c);
  c.meals = [...c.meals.filter((at) => w.now - at < 2 * HOUR), w.now];
  c.mood.joy = Math.min(1, c.mood.joy + (food === loves ? 0.16 : food === odd ? 0.02 : 0.08));
  c.mood.energy = Math.min(1, c.mood.energy + 0.05);
  life.note({ kind: 'thing-eaten', from: w.playing ? 'scene' : 'habit', who: c.id, thing: t.id });
  takeAway(life, t);
}
