// Who moves the view when the owner does not (`feel.view`). It only chooses what to look at and how to frame it, as plain
// sums, so that it can be tested without a picture; page.ts moves the camera there (`Eye.glide`).
//
//   yours          nothing moves by itself
//   big-moments    it goes to what should not be missed: a big scene, an egg that opens, a present for you, a goodbye
//   sitting-back   it also goes, all the time, to whoever does the most
//
// Whenever the owner moves the view it is theirs at once, and stays theirs for a while.
import type { FeelSettings } from '../shared/settings.ts';
import { lookAt } from './eye.ts';

export type ViewMode = FeelSettings['view'];
/** What the director has to know about somebody, once a second. */
export type Somebody = {
  id: string;
  x: number;
  asleep: boolean;
  walking: boolean;
  holding: boolean; // has, makes or carries a thing
  busyWith: boolean; // is doing something with somebody else
  speaking: boolean;
};
/** What to look at: some of them, framed together; or a spot; or nothing in particular while all sleep. */
export type Subject = { cast: readonly string[] } | { x: number } | 'drift';
export type Sight = {
  somebody: readonly Somebody[];
  scene: { cast: readonly string[] } | null; // one that is being played
  here(x: number): boolean; // is it in the part of the place that is shown?
};
type Moment = { key: string; subject: Subject; until: number; seen: boolean };

export const KEEPS_AWAY = 45_000; // ms after the owner has moved the view
export const STAYS = 12_000; // ms that it looks at one before it may look at another
const SCENE = 10;

export class Director {
  mode: ViewMode = 'big-moments';
  subject: Subject | null = null;
  #since = 0;
  #away = 0; // until when it keeps away
  #last: string | null = null; // whom the owner touched last
  #moments: Moment[] = [];

  /** The owner has moved the view. */
  handed(now: number): void {
    this.#away = now + KEEPS_AWAY;
    this.subject = null;
    for (const m of this.#moments) m.seen = true; // it does not pull them back to what they turned away from
  }
  /** The owner has asked it to move the view again. */
  resume(): void {
    this.#away = 0;
  }
  touched(id: string): void {
    this.#last = id;
  }
  /** Something that should not be missed. Told again with the same key, it only lasts longer (or ends sooner). */
  big(key: string, subject: Subject, until: number): void {
    const known = this.#moments.find((m) => m.key === key);
    if (known) return void Object.assign(known, { subject, until });
    this.#moments.push({ key, subject, until, seen: false });
    if (this.mode === 'sitting-back') this.#away = 0; // the next great moment ends the keeping away
  }
  /** That moment is over. */
  over(key: string, now: number): void {
    const m = this.#moments.find((one) => one.key === key);
    if (m) m.until = Math.min(m.until, now);
  }
  forget(): void {
    this.#moments = [];
    this.subject = null;
  }

  /** Once a second. */
  choose(now: number, sight: Sight): Subject | null {
    this.#moments = this.#moments.filter((m) => now < m.until + 60_000); // a while longer, so that a key stays known
    if (this.mode === 'yours' || now < this.#away) return (this.subject = null);
    const big = this.#moments.findLast((m) => !m.seen && now < m.until);
    if (big) return this.#look(big.subject, now);
    if (this.mode === 'big-moments') return (this.subject = null); // the view stays where it was left
    return this.#follow(now, sight);
  }
  /** Sitting back: whoever does the most, though not one after the other in a hurry. */
  #follow(now: number, sight: Sight): Subject | null {
    const { scene, somebody } = sight;
    if (!somebody.length) return (this.subject = null);
    if (!scene && somebody.every((s) => s.asleep)) return this.#look('drift', now);
    const numbers = somebody.map((s) => ({ s, n: this.#number(s, sight) }));
    // Into the other part of the place only for a scene.
    let best: (typeof numbers)[number] | null = null;
    for (const one of numbers) if ((one.n >= SCENE || sight.here(one.s.x)) && (!best || one.n > best.n)) best = one;
    if (!best) return this.subject;
    const cast = this.subject && this.subject !== 'drift' && 'cast' in this.subject ? this.subject.cast : [];
    const seen = numbers.filter(({ s }) => cast.includes(s.id));
    const mine = Math.max(0, ...seen.map(({ n }) => n));
    // A scene does not wait. It is framed as a whole.
    if (scene && best.n >= SCENE) return this.#look({ cast: scene.cast }, now);
    const stay = seen.length && (now - this.#since < STAYS || seen.some(({ s }) => s.speaking) || best.n <= mine);
    return stay ? this.subject : this.#look({ cast: [best.s.id] }, now);
  }
  #number(s: Somebody, sight: Sight): number {
    const does = sight.scene?.cast.includes(s.id) ? SCENE : s.asleep ? 0.2 : s.busyWith ? 5 : s.holding ? 3 : s.walking ? 2 : 1;
    return does + (s.id === this.#last ? 2 : 0);
  }
  #look(subject: Subject, now: number): Subject {
    if (JSON.stringify(subject) !== JSON.stringify(this.subject)) this.#since = now;
    return (this.subject = subject);
  }
}

export type Spot3 = { x: number; y: number; height: number };
export type View = { x: number; y: number; far: number };
/** Farther back than this they are only dots, above all on a phone held upright. */
export const MOST_FAR = 16;
/**
 * From where those are seen well. One alone from `least`; more of them with a creature's width to spare on each side, and
 * never nearer than that. `farFor` and `farForTall` say from how far so much is seen from side to side and from top to bottom.
 * Stand they too far apart for that, the first one (whoever is speaking) is kept with as many of the others as are near.
 */
export function frame(spots: readonly Spot3[], least: number, farFor: (across: number) => number, farForTall: (up: number) => number): View | null {
  if (!spots.length) return null;
  const [first] = spots, off = (s: Spot3) => Math.hypot(s.x - first.x, s.y - first.y);
  const near = [...spots].sort((a, b) => off(a) - off(b));
  for (;;) {
    const xs = near.map((s) => s.x), ys = near.map((s) => s.y), wide = Math.max(...near.map((s) => s.height));
    const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const far = near.length === 1 ? least : Math.max(least, farFor(right - left + 3 * wide), farForTall(high - low + 2 * wide));
    if (near.length > 1 && far > Math.max(least, MOST_FAR)) {
      near.pop();
      continue;
    }
    const middle = { y: (low + high) / 2, height: near.reduce((sum, s) => sum + s.height, 0) / near.length };
    return { x: (left + right) / 2, y: lookAt(middle, far), far };
  }
}

const DRIFTS = 0.22; // lengths a second
/** While all sleep: slowly from one end to the other, and back. */
export function driftX(now: number, left: number, right: number): number {
  const [from, to] = right - left > 8 ? [left + 4, right - 4] : [(left + right) / 2, (left + right) / 2], long = to - from;
  if (long <= 0) return from;
  const gone = ((now / 1000) * DRIFTS) % (2 * long);
  return from + (gone < long ? gone : 2 * long - gone);
}
