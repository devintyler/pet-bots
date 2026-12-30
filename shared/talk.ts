// Talking at nine hearts: you type a line on its card, and it answers out loud, short and childlike (docs/reviews/2026-12-30-talking.md).
// A model writes the answer (Haiku, only with `--paid talk`; in a test home a pretend one), and code decides what of it is said,
// done and kept (world/talk.ts). This is what the owner's pages are told: the last lines of this visit, what it keeps about you,
// and whether it is thinking or too tired of words today. Only the owner's pages get any of it (world/called.ts).
import { also, id, list, maybe, object, text, yesNo } from './check.ts';
import type { Typed } from './check.ts';
import { EARNED_HEARTS } from './together.ts';

/** From this heart with you it can be talked with. */
export const TALK_FROM = EARNED_HEARTS;
/** Letters you may type in one line. */
export const TALK_TYPED = 120;
/** Letters of one of its lines, as said: about 18 words, which is where code cuts. */
export const TALK_SAID = 140;
/** Lines of this visit that are kept (yours and its, together), shown on the card and sent with the next line. */
export const TALK_LINES = 6;
/** What it keeps about you from talking: so many, the oldest dropped. */
export const TALK_FACTS = 12;
/** Letters of one kept fact. */
export const FACT_LETTERS = 60;

/** One line of the talk. `you`: yours; otherwise its own. `unsure`: it made that up ("i tink…"), so it is not remembered. */
export const TalkLine = object({ you: yesNo(), words: text(TALK_SAID), unsure: maybe(yesNo()) });
export type TalkLine = Typed<typeof TalkLine>;

/**
 * One creature at nine hearts, as its card shows the talk. `waiting`: your line is on its way to it, and it is thinking.
 * `tired`: no more answers today (the day's lines are used up, calls are paused, or the money for the day is gone): it
 * babbles, and the card says so.
 */
export const TalkNow = also(
  object({
    who: id(),
    lines: list(TalkLine, { most: TALK_LINES }),
    facts: list(text(FACT_LETTERS), { most: TALK_FACTS }),
    waiting: yesNo(false),
    tired: yesNo(false),
  }),
  (t, problem) => {
    if (t.lines.some((l) => l.you && l.unsure)) problem('only its own lines can be made up');
  },
);
export type TalkNow = Typed<typeof TalkNow>;
