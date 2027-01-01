// Where one may come to stand so that everybody can be seen. You look from the front, so somebody a little behind or before
// another is hidden by it: what counts is how far apart two are sideways. Whoever moves in gives room to those who are
// there, or on their way there. Walking past each other is as it was (walk.ts).
import { canStand } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import { asleep, half, hatching, walking, whereNow, whereTo } from './life.ts';
import { begin, wayTo } from './acts.ts';
import { hasBath } from './care.ts';
import { ceremonyOn } from './ceremony.ts';
import { walkSeconds } from '../shared/verbs.ts';
import { apart, freeSpot, pathLength, together } from './walk.ts';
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

/** An ordinary second egg is on show for so long after it was wrapped (heart 6's until it opens: they wait round it). */
const WRAPPED_SHOW = 2 * 60 * SECOND;

/**
 * What must be seen now, and who it is (B25). While an egg opens and somebody is welcomed; and in a transformation, from the
 * sign on: the one that sits down to wrap itself up, its egg, and two that meet to match (the middle between them, as wide as
 * both). Nobody else stands before it (`before`), and whoever does steps to the side (`clearTheView`).
 */
export function onShow(w: World): { at: Spot; half: number; who?: string } | null {
  const o = w.opening, f = w.forms;
  if (o) {
    const c = w.creatures.find((x) => x.id === o.hatched), at = c ? whereNow(c, w.now).at : (o.at ?? w.eggs.find((e) => e.id === o.egg)?.at);
    return at ? { at, half: c ? half(c) : 0.3, who: c?.id } : null;
  }
  const turns = f?.turning?.begins ? w.creatures.find((x) => x.id === f.turning!.who) : undefined;
  if (turns) return { at: whereNow(turns, w.now).at, half: half(turns), who: turns.id };
  if (f?.wrapped && (f.wrapped.sixth || w.now < f.wrapped.since + WRAPPED_SHOW)) return { at: f.wrapped.at, half: 0.3 };
  const m = f?.matching;
  if (m?.spots && (m.begins || m.whirl)) {
    const [a, b] = m.spots;
    return { at: { patch: a.patch, x: (a.x + b.x) / 2, z: Math.max(a.z, b.z) }, half: Math.abs(a.x - b.x) / 2 + 0.35 };
  }
  return null;
}
/** Those who are part of what is on show: they may stand where they like. */
function inTheShow(w: World, c: Creature): boolean {
  const f = w.forms;
  return onShow(w)?.who === c.id || !!f?.matching?.who.includes(c.id) || f?.turning?.who === c.id;
}
/** Does somebody of this width, at this spot, stand before it? */
export function before(w: World, spot: Spot, wide: number): boolean {
  const s = onShow(w);
  return !!s && spot.z > s.at.z + 0.05 && covers(w, spot, s.at, s.half + wide);
}

/** Can `c` stand there, and see and be seen? */
export function inSight(life: Life, c: Creature, spot: Spot, share = APART): boolean {
  const w = life.world;
  if (!inTheShow(w, c) && before(w, spot, half(c))) return false;
  return w.creatures.every((o) => o === c || o.carried || !covers(w, spot, whereTo(o), half(c) + half(o), share));
}

/**
 * A place to watch `show` from: to its left and right, near first and rather on one's own side, never before it, and not
 * before or behind anybody else (where they stand, or are going). Where that cannot be had, a little closer, and farther out.
 */
export function aside(life: Life, c: Creature, show: Spot): Spot {
  const w = life.world, side = whereNow(c, w.now).at.x < show.x ? -1 : 1;
  const going = (o: Creature) => o.plan?.steps.find((s) => s.do === 'go')?.at ?? whereTo(o);
  const taken = w.creatures.filter((o) => o !== c && !o.carried).map((o) => ({ ...going(o), r: half(c) + half(o) }));
  // Out to 5.5 m: eleven others side by side take about that much to each side. (eggs.ts counts whoever is so near as there.)
  for (const room of [1, HIDES])
    for (let far = 1.1; far <= 5.5; far += 0.2)
      for (const dz of [0.3, 0.55, 0.95, 0.05, -0.3])
        for (const s of [side, -side]) {
          const spot = { patch: show.patch, x: show.x + s * far, z: show.z + dz };
          // Not at the foot of a ledge or right in front of the ring either: somebody may still have to come out there.
          const inTheWay = w.place.joins.some((j) => [j.from, j.to].some((e) => e.patch === spot.patch && apart(e, spot) < 0.7));
          if (!inTheWay && canStand(w.place, spot) && !before(w, spot, half(c)) && taken.every((o) => !covers(w, spot, o, o.r, room))) return spot;
        }
  // No room to the sides: then behind it, a little to the side, rather than before it.
  return toTheSide(life, c, freeSpot(w.place, { ...show, x: show.x + side * 0.8, z: show.z - 0.7 }, taken.map((o) => ({ ...o, flat: 2 }))));
}
/** Whoever is so near what is on show (metres) is placed for it; farther off it is not in the picture anyway. */
const NEAR_SHOW = 7;
/** In a big moment nobody near is more than this share of its width behind others (in daily life BEHIND). */
export const SHOWN = 0.35;
/**
 * A transformation begins, or goes on to its next part: whoever is near and stands (or is going to stand) before it, or
 * behind somebody else, walks to the side first, and then goes on with what it was doing.
 */
export function clearTheView(life: Life): void {
  const w = life.world, show = onShow(w);
  if (!show) return;
  for (const c of w.creatures) {
    if (c.carried || asleep(c) || hatching(c, w.now) || inTheShow(w, c)) continue;
    const going = c.plan?.steps.find((s) => s.do === 'go')?.at ?? whereTo(c), still = !walking(c, w.now) && !c.plan?.steps.some((s) => s.do === 'go');
    if (!together(w.place, going, show.at) || apart(going, show.at) > NEAR_SHOW) continue;
    if (!before(w, going, half(c)) && !(still && behind(w, c) > SHOWN)) continue;
    const steps = (c.plan?.steps ?? []).filter((s) => !(s.do === 'go' && s.at && before(w, s.at, half(c)))); // or it would walk back there
    c.plan = { idea: c.plan?.idea ?? 'makes room', ...(c.plan?.because && { because: c.plan.because }), steps: [{ do: 'go', at: aside(life, c, show.at) }, ...steps] };
    c.freeAt = Math.min(c.freeAt, w.now + 300);
  }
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
  if (w.opening || w.farewell || ceremonyOn(w)) return; // a big moment places everybody itself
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
