// Asks for one answer when you talk with one at nine hearts (docs/reviews/2026-12-30-talking.md). Claude Haiku only, with no other
// company as a backup, so that what you type goes to one company; thinking off, at the lowest effort. One try per line: an answer
// that cannot be used is not asked for again (the creature babbles instead), and it still counts.
//
// Like every call it passes the money lock first (money.ts): the most it could cost is set aside, and must fit under the day and
// the month. Nothing here changes the world; world/talk.ts decides what of the answer is said, done and kept.
import { MODELS, costOf, isPeak, savedBy, worstCase } from './models.ts';
import { NoMoney } from './money.ts';
import type { Ledger } from './money.ts';
import { CallFailed, wholeText } from './ask/question.ts';
import type { Asker, Question } from './ask/question.ts';
import { findJson } from './ask/desk.ts';
import { TALK_DOES, TALK_FEELS, TALK_RULES, talkMoment } from './prompts/talk.ts';
import type { TalkMoment } from './prompts/talk.ts';

/** Tokens of an answer at most: a dozen words of JSON need about fifty. */
const LONGEST = 200;
/** Seconds: after this it counts as too slow, and it babbles. The trial's answers took about one. */
const PATIENCE = 20;

export type TalkAnswer = { says: string; feel: (typeof TALK_FEELS)[number]; does: (typeof TALK_DOES)[number]; keep: string; madeUp: boolean };
/** `money`: no call was made, for want of money or because calls are paused; `model`: the call brought nothing usable. */
export type Talked = { answer: TalkAnswer } | { none: 'money' | 'model'; why: string };

/** The question for this moment. `facts` is only for the pretend model, and is never sent. */
export const talkQuestion = (m: TalkMoment): Question => ({
  job: 'talk', what: `talk: ${m.name}`, rules: TALK_RULES, home: '', moment: talkMoment(m), longest: LONGEST, keep: '5m', patience: PATIENCE, quick: true, facts: m,
});

/** What the model wrote, made safe: `says` must be there; a feeling or movement not on the lists is read as calm, or as nothing. */
export function readTalk(written: unknown): TalkAnswer | null {
  if (!written || typeof written !== 'object') return null;
  const w = written as Record<string, unknown>, says = typeof w.says === 'string' ? w.says.trim() : '';
  if (!says) return null;
  const from = <T extends string>(list: readonly T[], value: unknown, or: T): T => (list.includes(value as T) ? (value as T) : or);
  return { says, feel: from(TALK_FEELS, w.feel, 'calm'), does: from(TALK_DOES, w.does, 'nothing'), keep: typeof w.keep === 'string' ? w.keep.trim() : '', madeUp: w.madeUp === true };
}

export class Talker {
  #ask: Asker;
  #ledger: Ledger;
  #clock: () => number;
  /** Why the last line got no answer: for the logs. */
  silent: string | null = null;

  /** `ask`: Claude Haiku, or the pretend model. `ledger`: where it is written down, with the limits that hold for it. */
  constructor({ ask, ledger, clock = Date.now }: { ask: Asker; ledger: Ledger; clock?: () => number }) {
    this.#ask = ask;
    this.#ledger = ledger;
    this.#clock = clock;
  }

  async answer(m: TalkMoment): Promise<Talked> {
    const q = talkQuestion(m);
    let call: number;
    try {
      call = this.#ledger.reserve({ job: 'talk', what: q.what, model: 'haiku' }, worstCase('haiku', wholeText(q), q.longest));
    } catch (e) {
      if (!(e instanceof NoMoney)) throw e;
      return this.#none('money', e.message);
    }
    const began = this.#clock(), watch = performance.now();
    try {
      const reply = await this.#ask(q);
      const answer = reply.finished ? readTalk(findJson(reply.text)) : null;
      const peak = isPeak(began);
      this.#ledger.settle(call, { dollars: costOf('haiku', reply.usage, peak), usage: reply.usage, saved: savedBy('haiku', reply.usage, peak), seconds: (performance.now() - watch) / 1000, ...(!answer && { problem: reply.finished ? 'not the asked-for form' : 'the answer was cut off or refused' }) });
      if (!answer) return this.#none('model', 'not the asked-for form');
      this.silent = null;
      return { answer };
    } catch (e) {
      const failed = e instanceof CallFailed ? e : new CallFailed('something went wrong while asking', { billed: true, again: false });
      this.#ledger.failed(call, failed.billed, failed.message);
      if (!(e instanceof CallFailed)) console.error('talking: a fault of our own:', e);
      return this.#none('model', failed.message);
    }
  }
  #none(none: 'money' | 'model', why: string): Talked {
    this.silent = why;
    return { none, why };
  }
}

/** Which model answers: always this one (no backup, and not a setting, so that nothing can send your words elsewhere). */
export const TALK_MODEL = MODELS.haiku;
