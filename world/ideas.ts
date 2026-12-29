// What a creature may take into its head. Every idea is a small intention: something wakes its interest, it does
// something about it, and it comes to an end, with a look, a word or a sit-down.
//
// An idea says how much it feels like it now (`wants`, 0 = not at all, 1 = ordinary, more = eager) and then gives its
// steps. `calm` ideas are preferred after lively ones. `rest` is how many minutes it keeps away from the same idea.
// The running stories (gather, friend, practise, seat, stash) go on from one idea to the next for a day or so.
//
// The parts, in the order in which they are best read:
//   ideas/view.ts       the moment as one creature sees it, and the small steps that many ideas share
//   ideas/alone.ts      what it thinks of by itself
//   ideas/stories.ts    the running stories
//   ideas/together.ts   what it thinks of with somebody else around
//   ideas/replies.ts    what it does when something was done to it
//   ideas/steps.ts      pieces that several of them use: a present, a meal, a bath, the pond, the ring
import { ALONE } from './ideas/alone.ts';
import { STORIES } from './ideas/stories.ts';
import { TOGETHER } from './ideas/together.ts';
import type { Idea } from './ideas/view.ts';
import { ABOUT_YOU, WITH_YOU } from './ideas/you.ts';

export { View } from './ideas/view.ts';
export type { Idea } from './ideas/view.ts';
export { JEALOUS, REPLIES, beSeen, TOUCHED, somethingMoved, welcomeBack } from './ideas/replies.ts';
export { BORROWS, bathTime, howItShines, itsPresent, itsWanted, outOfHiding, outOfWater, playsWith } from './ideas/steps.ts';

/** Every idea by its name. The order matters: the dice go through them in it. */
export const IDEAS: Record<string, Idea> = { ...ALONE, ...STORIES, ...TOGETHER, ...ABOUT_YOU, ...WITH_YOU };
