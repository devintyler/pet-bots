// Where one may come to stand so that everybody can be seen. You look from the front, so somebody a little behind or before
// another is hidden by it: what counts is how far apart two are sideways. Whoever moves in gives room to those who are
// there, or on their way there. Walking past each other is as it was (walk.ts).
import { canStand } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import { asleep, half, hatching, walking, whereNow, whereTo } from './life.ts';
import { begin, wayTo } from './acts.ts';
import { hasBath } from './care.ts';
import { walkSeconds } from '../shared/verbs.ts';
import { pathLength } from './walk.ts';
import { SECOND } from './state.ts';
import type { Life } from './life.ts';
import type { Creature, World } from './state.ts';

/** More than a light overlap: nearer sideways than this share of what their widths take. */
export const HIDES = 0.75;
/** What is aimed for when somebody moves in: a little more than that. */
const APART = 0.9;
/** So far to each side it looks for a place. */
const ASIDE = 1.6;

const height = (w: World, patch: string) => w.place.patches.find((p) => p.id === patch)!.height;
/** Would one at `a` and one at `b`, so wide together, hide each other? */
export const covers = (w: World, a: Spot, b: Spot, wide: number, share = HIDES): boolean =>
  Math.abs(height(w, a.patch) - height(w, b.patch)) < 0.3 && Math.abs(a.z - b.z) < 2.5 && Math.abs(a.x - b.x) < share * wide;

/** While an egg opens, and while somebody is welcomed: what must be seen, and who it is. */
export function onShow(w: World): { at: Spot; half: number; who?: string } | null {
  const o = w.opening;
  if (!o) return null;
  const c = w.creatures.find((x) => x.id === o.hatched), at = c ? whereNow(c, w.now).at : (o.at ?? w.eggs.find((e) => e.id === o.egg)?.at);
  return at ? { at, half: c ? half(c) : 0.3, who: c?.id } : null;
}
/** Does somebody of this width, at this spot, stand before it? */
export function before(w: World, spot: Spot, wide: number): boolean {
  const s = onShow(w);
  return !!s && spot.z > s.at.z + 0.05 && covers(w, spot, s.at, s.half + wide);
}

/** Can `c` stand there, and see and be seen? */
export function inSight(life: Life, c: Creature, spot: Spot, share = APART): boolean {
  const w = life.world;
  if (onShow(w)?.who !== c.id && before(w, spot, half(c))) return false;
  return w.creatures.every((o) => o === c || o.carried || !covers(w, spot, whereTo(o), half(c) + half(o), share));
}

/** The nearest spot to the side of `wish`, at the same depth, where it can be seen; `wish` itself if there is none. */
export function toTheSide(life: Life, c: Creature, wish: Spot, must = false): Spot {
  if (!must && inSight(life, c, wish, HIDES)) return wish; // `must`: it is hidden all the same, by two at once
  const { place } = life.world, from = whereNow(c, life.world.now).at, near = from.x < wish.x ? -1 : 1;
  for (let far = 0.15; far <= ASIDE; far += 0.15)
    for (const side of [near, -near]) {
      const spot = { patch: wish.patch, x: Math.round((wish.x + side * far) * 1000) / 1000, z: wish.z };
      if (canStand(place, spot) && inSight(life, c, spot)) return spot;
    }
  return wish;
}

// ---- nobody stays behind the others --------------------------------------------------------------------------------
// Whoever moves in gives room (above), but not every way of getting somewhere can ask first: a chase, a hop after a
// butterfly, the wind, a push, no room beside a thing. And two who each cover only a part can cover a third one
// entirely. So a moment after anybody has moved, it is looked at again, and somebody takes a step to the side.

/** So much of somebody's width behind others, and it counts as hidden. */
export const BEHIND = 0.65;

/** Who of `all` stands in front of `b`. */
function inFront(w: World, b: Creature, all: Creature[]): Creature[] {
  const at = whereNow(b, w.now).at;
  return all.filter((f) => {
    const there = whereNow(f, w.now).at;
    return f !== b && there.z > at.z + 0.05 && covers(w, at, there, half(b) + half(f), 1);
  });
}

/** How much of `b`, from left to right, is behind those who stand in front of it: 0 to 1. */
export function behind(w: World, b: Creature): number {
  const { x } = whereNow(b, w.now).at, all = w.creatures.filter((c) => !c.carried && !walking(c, w.now));
  const spans = inFront(w, b, all)
    .map((f) => [Math.max(x - half(b), whereNow(f, w.now).at.x - half(f)), Math.min(x + half(b), whereNow(f, w.now).at.x + half(f))])
    .sort((p, q) => p[0] - q[0]);
  let covered = 0, edge = -Infinity;
  for (const [left, right] of spans) {
    covered += Math.max(0, right - Math.max(left, edge));
    edge = Math.max(edge, right);
  }
  return covered / (2 * half(b));
}

/**
 * What may be broken off for a step: nothing that is done with somebody, and nothing that something hangs on. Whoever
 * plays in a scene, owes an answer, or is being come to stays where the story counts on it.
 */
const PASSIVE = ['sit', 'wait', 'look', 'think', 'nod', 'busy', 'attend', 'go', 'land'];
function mayStep(life: Life, c: Creature): boolean {
  const w = life.world;
  if (c.carried || asleep(c) || hatching(c, w.now) || walking(c, w.now) || c.upset || c.enjoys || hasBath(c) || c.act?.do === 'hide') return false;
  if (w.later.some((l) => l.by?.who === c.id && l.by.act === c.act?.act)) return false; // in the middle of something
  if (w.playing?.cast.includes(c.id) || c.owed || c.plan?.idea.startsWith('answers:')) return false;
  if (w.creatures.some((o) => o !== c && ((o.act?.to === c.id && w.now < o.act.ends) || o.owed?.by === c.id))) return false;
  return !c.act || c.act.ends <= w.now || PASSIVE.includes(c.act.do);
}

/** Looks whether somebody stands hidden, and has the hidden one, or else one before it, step aside. */
export function makeRoom(life: Life): void {
  const w = life.world, again = (ms: number) => life.later({ when: w.now + ms, kind: 'room' });
  if (w.opening || w.farewell) return; // a big moment places everybody itself
  if (w.creatures.some((c) => walking(c, w.now))) return again(SECOND);
  const up = w.creatures.filter((c) => !c.carried);
  const hidden = up.filter((c) => !asleep(c) && c.act?.do !== 'hide' && behind(w, c) >= BEHIND);
  for (const b of hidden)
    for (const c of [b, ...inFront(w, b, up)]) {
      if (!mayStep(life, c)) continue;
      const { at } = whereNow(c, w.now), spot = toTheSide(life, c, at, true);
      const path = spot !== at ? wayTo(life, c, at, spot) : null;
      if (!path) continue;
      const act = begin(life, c, { do: 'go', path, walk: walkSeconds(pathLength(path), c.record, w.settings.feel.speed), takes: 0.3 });
      c.freeAt = act.ends + 500;
      return;
    }
  if (hidden.length) again(5 * SECOND); // somebody is busy: a little later
}
