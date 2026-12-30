// The moment a heart with you fills. The page shows a heart rising from the creature that bursts into small ones, with a sound a
// step higher for each heart (home/heart-moment.ts); here the creature itself stops, looks out at you and does its happy thing.
// Only while you are there: the points only come then (bonds.ts), and it waits for your next touch otherwise.
//
// A small one for every heart, a bigger one for 3, 6, 9 and 10 (BIG_HEARTS). What each does, in a word:
//   1  shy: a look, secretly, and a small heart. It does not come closer.        2  it stays close for the first time, a few seconds
//   3  no longer shy: waves, hops, comes to the front.  THE ROOM IS HOOKED IN HERE (`AFTER_THE_MOMENT[3]`, below)
//   4, 5, 7, 8  a look and a hop (8 then teaches you its rhythm game)         6, 9  it dances; 9 comes close and looks at you for a long moment        10  golden, the longest
import { BIG_HEARTS } from '../shared/together.ts';
import type { Answer } from '../shared/messages.ts';
import type { Step } from './state.ts';
import { SECOND } from './state.ts';
import { hatching, asleep } from './life.ts';
import type { Life } from './life.ts';
import type { Creature } from './state.ts';
import { View } from './ideas.ts';
import { front } from './ideas/steps.ts';
import { NO_LONGER_SHY } from './shy.ts';
import { firstQuestion, rightAtLast } from './questions.ts';
import { firstGame } from './you.ts';
import { sixthHeart } from './forms.ts';
import { firstRhythm } from './rhythm.ts';

/** The idea of the plan, so that nothing else breaks into it (habits.ts). */
export const MOMENT = 'its heart filled';

/**
 * What else happens when this heart has filled and its moment has begun: THE PLACE TO HOOK INTO for what the heart brings beyond the
 * moment. Heart 3: the creature runs to the old tree and looks back until the view follows, and inside a new room lights up (the room
 * builder). The moment itself (look, wave, hop) has already been set going; `c.plan` may be replaced by the hook, which should keep
 * to one plan and not touch the points. Called once for each time a heart fills (or is tried in a test home).
 */
export const AFTER_THE_MOMENT: Partial<Record<number, (life: Life, c: Creature, hearts: number) => void>> = {
  4: (life, c) => andThen(c, firstGame(life, c)), // it starts its first game with you right away (you.ts)
  5: (life, c) => andThen(c, firstQuestion(life, c)), // its first question (questions.ts)
  6: (life, c) => void sixthHeart(life, c), // its first transformation, if its look is ready: it wraps itself up after its dance (forms.ts)
  7: (life, c) => andThen(c, rightAtLast(life, c)), // an old answer, right at last, by itself
  8: (life, c) => andThen(c, firstRhythm(life, c)), // it teaches you its rhythm game: it hops, you tap it back (rhythm.ts)
};
/** After the moment's own steps, as part of it: nothing breaks into it. Only if it is free to celebrate at all. */
function andThen(c: Creature, steps: Step[]): void {
  if (c.plan?.idea === MOMENT) c.plan.steps.push(...steps);
}

/** Nothing is more important than a goodbye, a hatching, a story it is in, being carried or being stroked: then only the page shows it. */
export function mayCelebrate(life: Life, c: Creature): boolean {
  const w = life.world;
  return !(c.carried || asleep(c) || hatching(c, w.now) || c.enjoys || c.upset || w.playing?.cast.includes(c.id) || w.farewell || w.opening);
}

/** Its steps for this heart, as it stands where it is. */
export function momentSteps(v: View, hearts: number): Step[] {
  const love = v.feel('love'), joy = v.feel('joy');
  if (hearts < NO_LONGER_SHY - 1) return [{ do: 'look', how: 'secretly', stay: 1.8, main: true, ...love }, { do: 'sit', stay: 1.5 }]; // 1: it does not come closer
  if (hearts === NO_LONGER_SHY - 1) return [{ do: 'look', stay: 1.2, main: true, ...love }, v.go(front(v, true, 0), 'hurried'), { do: 'look', stay: 4, ...love }]; // 2: close, for the first time
  if (hearts === 3) return [v.go(front(v, true, 0), 'bouncy'), { do: 'look', stay: 1.4, main: true, ...love }, { do: 'wave', ...joy }, { do: 'hop', takes: 2.2, ...joy }];
  // 9: its last look is long, because over it rises its first thought: you (mind.ts)
  if (hearts === 9) return [v.go(front(v, true, 0)), { do: 'look', stay: 3.5, main: true, ...love }, { do: 'wave', ...joy }, { do: 'look', stay: 3.5, ...love }];
  if (hearts === 10) return [{ do: 'look', stay: 2.5, main: true, ...love }, { do: 'dance', takes: 5, ...joy }, { do: 'hop', takes: 2.5, ...joy }, { do: 'look', stay: 2, ...love }];
  if (BIG_HEARTS.includes(hearts)) return [{ do: 'look', stay: 2, main: true, ...love }, { do: 'dance', takes: 4, ...joy }, { do: 'look', stay: 1.5, ...love }]; // 6
  return [{ do: 'look', stay: 1.6, main: true, ...love }, { do: 'hop', takes: 2.2, ...joy }]; // 4, 5, 7, 8
}

/** It has just filled: `hearts` whole hearts now. The page is told, and the creature does its part if it is free to. */
export function heartFilled(life: Life, who: string, hearts: number): void {
  const c = life.creature(who), w = life.world;
  if (!c || !w.owner.watching) return;
  life.tell({ kind: 'heart', who, hearts });
  c.mood.joy = Math.min(1, c.mood.joy + (BIG_HEARTS.includes(hearts) ? 0.3 : 0.15));
  if (mayCelebrate(life, c)) {
    c.plan = { idea: MOMENT, steps: momentSteps(new View(life, c), hearts) };
    c.owed = null;
    c.freeAt = w.now + SECOND / 2;
  }
  AFTER_THE_MOMENT[hearts]?.(life, c, hearts);
}

/** "Try a heart" in the admin panel of a test home: the moment of this heart for this one, with no point earned and nothing saved. */
export function tryHeart(life: Life, who: string, hearts: number): Answer {
  if (!life.creature(who)) return { ok: false, why: 'nobody here is called that', lines: [] };
  if (!life.world.owner.watching) return { ok: false, why: 'it only shows while you are looking', lines: [] };
  heartFilled(life, who, hearts);
  return { ok: true, lines: [] };
}
