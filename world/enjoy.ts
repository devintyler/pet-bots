// Being stroked or brushed. Whoever is walks nowhere for as long as it goes on, and enjoys it; then it goes on with what it was
// doing, from the step in which you came. How it breathes, blinks and leans into your hand meanwhile is up to the page.
//
// The page says so again and again while your hand is there, and `let-be` when it is gone. If that word never comes, a few
// seconds without a stroke are enough.
import { begin, makeWay } from './acts.ts';
import { NOTICES, sees } from './upset.ts';
import { asleep, walking } from './life.ts';
import type { Life } from './life.ts';
import { SECOND } from './state.ts';
import type { Creature, Step, World } from './state.ts';

/** So long after the last stroke it still waits for the next one. The page strokes more often than that (home/hand.ts). */
const WAITS = 4 * SECOND;
/** One act lasts this long, so that it does not begin anew with every stroke. */
const ONE_ACT = 14;

export const enjoying = (c: Creature): boolean => !!c.enjoys && c.act?.do === 'patted';

/** A goodbye does not wait, nor does somebody who is on the way to change, or sits there while the page counts down (forms.ts). */
function hasToGo(w: World, c: Creature): boolean {
  const { turning, matching } = w.forms ?? {};
  return !!w.farewell || (turning?.who === c.id && turning.tries > 0) || (!!matching?.spots && matching.who.includes(c.id));
}

export function enjoys(life: Life, c: Creature): void {
  const w = life.world, { now } = w;
  if (asleep(c)) return;
  if (hasToGo(w, c)) return; // no act of its own: the page shows that it likes it, and it does not lose a step
  if (!enjoying(c)) {
    if (w.playing?.cast.includes(c.id)) {
      if (!sceneWaits(life, c)) return; // it stands there anyway, and is busy with its hands
    } else if (c.act?.do === 'sulk') c.plan = null; // being stroked ends a sulk
    else remembers(life, c);
  }
  c.enjoys = true;
  const began = c.strokedSince === undefined;
  c.strokedSince ??= now;
  sees(life, c);
  if (c.act?.do !== 'patted' || c.act.ends < now + WAITS) begin(life, c, { do: 'patted', takes: ONE_ACT });
  makeWay(life, c);
  noMore(life, c);
  life.later({ when: now + WAITS, kind: 'let-be', who: c.id });
  // Whether anybody can tell by now is looked at with every stroke, and at these moments to the second. (After `let-be`: a
  // single stroke is over before the first of them.)
  if (began) for (const after of [NOTICES.idle, NOTICES.busy]) life.later({ when: now + after, kind: 'envy', who: c.id });
}
/** Your hand is gone: one more look at you, and it goes on. */
export function letBe(life: Life, c: Creature): void {
  const was = enjoying(c);
  stops(life, c);
  if (!was) return;
  begin(life, c, { do: 'look', takes: 1.1, feel: 'love' });
  // A scene that waits for it had reckoned with a longer time.
  const w = life.world;
  if (!w.playing?.waiting || !w.playing.cast.includes(c.id)) return;
  w.later = w.later.filter((l) => l.kind !== 'beat');
  life.later({ when: c.act!.ends + 50, kind: 'beat' });
}
/** Without the look: something else begins right away. */
export function stops(life: Life, c: Creature): void {
  noMore(life, c);
  delete c.enjoys;
  delete c.strokedSince;
}
const noMore = (life: Life, c: Creature) => void (life.world.later = life.world.later.filter((l) => !(l.kind === 'let-be' && l.who === c.id)));

/** The step it is in the middle of comes first again: a way it has not finished, or something that has not happened yet. */
function remembers({ world: w }: Life, c: Creature): void {
  const { act, plan, doing } = c;
  if (!act || !plan || doing?.act !== act.act || w.now >= act.ends) return;
  if (walking(c, w.now) || act.do === 'busy' || w.later.some((l) => l.by?.who === c.id && l.by.act === act.act)) plan.steps.unshift(doing.step);
}
export function begins(c: Creature, before: number | undefined, step: Step): void {
  if (c.act && c.act.act !== before) c.doing = { act: c.act.act, step };
}
/** Somebody in a scene was on its way: that beat is played once more afterwards. False: it is not to be interrupted. */
function sceneWaits(life: Life, c: Creature): boolean {
  const w = life.world, p = w.playing!;
  if (walking(c, w.now)) {
    // Not for ever: a chase takes longer than a patient hand waits. After that the scene goes on without this beat.
    if (p.last !== undefined && (p.held = p.held?.beat === p.last ? { beat: p.last, times: p.held.times + 1 } : { beat: p.last, times: 1 }).times <= 2 && p.scene.beats.slice(p.last, p.next).some((b) => b.who === c.id)) p.next = p.last;
    w.later = w.later.filter((l) => l.kind !== 'beat');
    life.later({ when: w.now + 300, kind: 'beat' }); // it waits for everybody who has a part in it (scenes.ts)
    return true;
  }
  return !c.act || w.now >= c.act.ends || c.act.do === 'attend';
}
