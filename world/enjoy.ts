// Being stroked or brushed. Whoever is walks nowhere for as long as it goes on, and enjoys it; then it goes on with what it was
// doing, from the step in which you came. How it breathes, blinks and leans into your hand meanwhile is up to the page.
//
// The page says so again and again while your hand is there, and `let-be` when it is gone. If that word never comes, a few
// seconds without a stroke are enough.
import { begin, makeWay } from './acts.ts';
import { asleep, walking } from './life.ts';
import type { Life } from './life.ts';
import { SECOND } from './state.ts';
import type { Creature, Step } from './state.ts';

/** So long after the last stroke it still waits for the next one. The page strokes more often than that (home/hand.ts). */
const WAITS = 4 * SECOND;
/** One act lasts this long, so that it does not begin anew with every stroke. */
const ONE_ACT = 14;

export const enjoying = (c: Creature): boolean => !!c.enjoys && c.act?.do === 'patted';

export function enjoys(life: Life, c: Creature): void {
  const w = life.world, { now } = w;
  if (asleep(c)) return;
  if (w.farewell) return void begin(life, c, { do: 'patted', takes: 1.8 }); // a goodbye does not wait for it
  if (!enjoying(c)) {
    if (w.playing?.cast.includes(c.id)) {
      if (!sceneWaits(life, c)) return; // it stands there anyway, and is busy with its hands
    } else if (c.act?.do === 'sulk') c.plan = null; // being stroked ends a sulk
    else remembers(life, c);
  }
  c.enjoys = true;
  if (c.act?.do !== 'patted' || c.act.ends < now + WAITS) begin(life, c, { do: 'patted', takes: ONE_ACT });
  makeWay(life, c);
  noMore(life, c);
  life.later({ when: now + WAITS, kind: 'let-be', who: c.id });
}
/** Your hand is gone: one more look at you, and it goes on. */
export function letBe(life: Life, c: Creature): void {
  const was = enjoying(c);
  stops(life, c);
  if (was) begin(life, c, { do: 'look', takes: 1.1, feel: 'love' });
}
/** Without the look: something else begins right away. */
export function stops(life: Life, c: Creature): void {
  noMore(life, c);
  delete c.enjoys;
}
const noMore = (life: Life, c: Creature) => void (life.world.later = life.world.later.filter((l) => !(l.kind === 'let-be' && l.who === c.id)));

/** The step it is in the middle of comes first again: a way it has not finished, or something that has not happened yet. */
function remembers({ world: w }: Life, c: Creature): void {
  const { act, plan, doing } = c;
  if (!act || !plan || doing?.act !== act.act || w.now >= act.ends) return;
  if (walking(c, w.now) || w.later.some((l) => l.by?.who === c.id && l.by.act === act.act)) plan.steps.unshift(doing.step);
}
export function begins(c: Creature, before: number | undefined, step: Step): void {
  if (c.act && c.act.act !== before) c.doing = { act: c.act.act, step };
}
/** Somebody in a scene was on its way: that beat is played once more afterwards. False: it is not to be interrupted. */
function sceneWaits(life: Life, c: Creature): boolean {
  const w = life.world, p = w.playing!;
  if (walking(c, w.now)) {
    if (p.last !== undefined && p.scene.beats.slice(p.last, p.next).some((b) => b.who === c.id)) p.next = p.last;
    w.later = w.later.filter((l) => l.kind !== 'beat');
    life.later({ when: w.now + 300, kind: 'beat' }); // it waits for everybody who has a part in it (scenes.ts)
    return true;
  }
  return !c.act || w.now >= c.act.ends || c.act.do === 'attend';
}
