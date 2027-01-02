// Asks why a creature takes the colour it takes for its room in the old tree (prompts/room.ts). Claude Haiku, as for talking: the
// same voice, thinking off, no backup. One question for each creature, made ahead (world/choosing.ts says when); a second only if
// the first came to nothing. Like every call it passes the money lock first (money.ts), and besides the day and the month there are
// at most ROOM_CALLS in 24 hours. Nothing here changes the world, and nothing waits for it.
import { costOf, isPeak, savedBy, worstCase } from './models.ts';
import { NoMoney } from './money.ts';
import type { Ledger } from './money.ts';
import { findJson } from './ask/desk.ts';
import { CallFailed, wholeText } from './ask/question.ts';
import type { Asker, Question } from './ask/question.ts';
import { ROOM_RULES, roomMoment } from './prompts/room.ts';
import type { RoomMoment } from './prompts/room.ts';

/** So many calls for the whole home in 24 hours, those that came to nothing included. */
export const ROOM_CALLS = 6;
const NAME = 'room: ', DAY = 86_400_000;
/** Tokens of an answer at most: ten words of JSON need about forty. */
const LONGEST = 150;
/** Seconds: after this it counts as too slow. Nobody waits for it. */
const PATIENCE = 30;

/** As it was written: world/choosing.ts reads and checks it. */
export type Chosen = { colour: string; why: string };
/** `money`: no call was made (no money, a pause, or the calls of these 24 hours are used up). `model`: the call brought nothing usable. */
export type Why = { answer: Chosen } | { none: 'money' | 'model'; why: string };

/** The question for this creature. `facts` is only for the pretend model, and is never sent. */
export const roomQuestion = (m: RoomMoment): Question => ({
  job: 'rooms', what: `${NAME}${m.name}`, rules: ROOM_RULES, home: '', moment: roomMoment(m), longest: LONGEST, keep: 'no', patience: PATIENCE, quick: true, facts: m,
});
export function readChosen(written: unknown): Chosen | null {
  const w = written as Partial<Chosen> | null;
  return w && typeof w === 'object' && typeof w.colour === 'string' && typeof w.why === 'string' && w.why.trim() ? { colour: w.colour, why: w.why } : null;
}

export class Chooser {
  #o: { ask: Asker; ledger: Ledger; clock: () => number; wall: () => Date };

  /** `ask`: Claude Haiku, or the pretend model. `wall`: the clock on the wall, as the ledger has it. */
  constructor(o: { ask: Asker; ledger: Ledger; clock?: () => number; wall: () => Date }) {
    this.#o = { clock: Date.now, ...o };
  }
  async ask(m: RoomMoment): Promise<Why> {
    const { ledger, clock, wall } = this.#o, q = roomQuestion(m);
    if (ledger.callsSince(NAME, new Date(wall().getTime() - DAY)) >= ROOM_CALLS) return { none: 'money', why: `the ${ROOM_CALLS} calls of these 24 hours are used up` };
    let call: number;
    try {
      call = ledger.reserve({ job: 'rooms', what: q.what, model: 'haiku' }, worstCase('haiku', wholeText(q), q.longest));
    } catch (e) {
      if (!(e instanceof NoMoney)) throw e;
      return { none: 'money', why: e.message };
    }
    const peak = isPeak(clock()), watch = performance.now();
    try {
      const reply = await this.#o.ask(q), answer = reply.finished ? readChosen(findJson(reply.text)) : null;
      const problem = answer ? undefined : reply.finished ? 'not the asked-for form' : 'the answer was cut off or refused';
      ledger.settle(call, { dollars: costOf('haiku', reply.usage, peak), usage: reply.usage, saved: savedBy('haiku', reply.usage, peak), seconds: (performance.now() - watch) / 1000, ...(problem && { problem }) });
      return answer ? { answer } : { none: 'model', why: problem! };
    } catch (e) {
      const failed = e instanceof CallFailed ? e : new CallFailed('something went wrong while asking', { billed: true, again: false });
      ledger.failed(call, failed.billed, failed.message);
      if (!(e instanceof CallFailed)) console.error("a room's colour: a fault of our own:", e);
      return { none: 'model', why: failed.message };
    }
  }
}
