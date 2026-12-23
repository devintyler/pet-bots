// What is asked, in the order in which it is sent: what never changes first, the moment last. Both providers can then
// reread the start from their cache for about a tenth of the price or less, as long as it is the same to the letter.
import type { Usage } from '../models.ts';
import type { Job } from '../money.ts';

export type Question = {
  job: Job;
  what: string; // for the spending log
  rules: string; // the same for every question of this kind
  home: string; // the same as long as the same creatures are there
  moment: string; // new every time
  longest: number; // tokens, thinking included
  keep: 'no' | '5m' | '1h'; // how long Claude should remember the first two parts. DeepSeek decides that by itself
  patience: number; // seconds until it counts as too slow
  facts?: unknown; // the same as data. Only the pretend model looks at it, and it is never sent
};
export const wholeText = (q: Question): string => `${q.rules}\n\n${q.home}\n\n${q.moment}`;

export type Reply = {
  text: string;
  finished: boolean; // false: cut off, or refused
  usage: Usage;
};
/** Somebody who can be asked: Claude, DeepSeek, or the pretend model. */
export type Asker = (q: Question) => Promise<Reply>;

/** No usable reply came. What matters then: may it have cost something, and is it worth asking the same one again? */
export class CallFailed extends Error {
  billed: boolean;
  again: boolean;
  constructor(message: string, { billed, again }: { billed: boolean; again: boolean }) {
    super(message);
    this.billed = billed;
    this.again = again;
  }
}
