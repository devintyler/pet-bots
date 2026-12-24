// One conversation with Opus, for a new creature (maker.ts) or a new form (tailor.ts): asking, paying, and what happens when an
// answer is no use. It is plain data that can be saved, so a stopped run goes on where it was and pays for nothing twice.
import type Anthropic from '@anthropic-ai/sdk';
import { BAD_ANSWERS, TRIES } from './limits.ts';
import { CallFailed } from './model.ts';
import type { Model, Reply } from './model.ts';
import { inputOf, mostTokens, pictureTokens, worstCase } from './money.ts';
import type { Purse } from './money.ts';
import { GUIDE, request } from './prompts.ts';
import type { Turn } from './prompts.ts';
import { COLUMNS, ROWS, TILE } from './size.ts';

export type Talk = {
  talk: Turn[]; // everything said so far; dropped when it is finished
  tokens: number; // how long the talk was at the last answer
  bad: number; // useless answers so far
};
/** It has to rest: the model is busy, the money for today is used up, or two answers were no use. Later it goes on. */
export class NotNow extends Error {}

export const PICTURE = pictureTokens(COLUMNS * TILE, ROWS * TILE);
export type Phone = { model: Model; purse: Purse; wait: (ms: number) => Promise<void>; log: (line: string) => void };
/** `name` is how the log calls it, `creature` whose money it is. `keep`: this much must stay free for its last look. */
export type Asked = { name: string; creature: string; turn: Turn; longest: number; keep: number };

export class Talker {
  #p: Phone;
  constructor(phone: Phone) {
    this.#p = phone;
  }
  /** What was asked and answered is part of the talk from now on. */
  heard(t: Talk, turn: Turn, reply: Reply): void {
    t.talk.push(turn, { role: 'assistant', content: reply.content }); // as it came: the thinking in it may not be changed
    t.tokens = inputOf(reply.usage) + reply.usage.output_tokens;
  }
  /** The most this request can count: what was counted last time, and a generous guess for what is new. */
  most(t: Talk, turn: Turn): number {
    const blocks = typeof turn.content === 'string' ? [{ type: 'text' as const, text: turn.content }] : turn.content;
    const words = blocks.map((b) => (b.type === 'text' ? b.text : '')).join('');
    return (t.tokens || mostTokens(GUIDE) + 500) + mostTokens(words) + blocks.filter((b) => b.type === 'image').length * PICTURE;
  }
  /** Asks until `read` finds something of use. `useless` is told about every answer that was not, so that it can be saved. */
  async ask<T>(t: Talk, a: Asked, read: (answer: Record<string, unknown>) => T | null, useless: () => void): Promise<{ reply: Reply; value: T }> {
    for (let i = 0; i < TRIES && t.bad < BAD_ANSWERS; i++) {
      const reply = await this.#pay(t, a);
      const answer = readAnswer(reply),
        value = answer && read(answer);
      if (value !== null) return { reply, value };
      t.bad++;
      useless();
      this.#p.log(`${a.name}: an answer that is no use (${reply.stop})`);
    }
    throw new NotNow(`${a.name}: no useful answer`);
  }
  async #pay(t: Talk, { name: what, creature, turn, longest, keep }: Asked): Promise<Reply> {
    const { purse, model, wait, log } = this.#p;
    const most = worstCase(this.most(t, turn), longest);
    for (let tries = 1; ; tries++) {
      const call = purse.reserve({ what, creature, most, keep });
      let reply: Reply;
      try {
        reply = await model.ask(request([...t.talk, turn], longest));
      } catch (error) {
        if (!(error instanceof CallFailed)) throw error; // the most stays counted: nobody knows what happened
        if (!error.billed) purse.release(call, error.message);
        if (!error.again || tries >= 3) throw new NotNow(`${what}: ${error.message}`);
        log(`${what}: ${error.message}, trying again`);
        await wait(20_000 * tries);
        continue;
      }
      const dollars = purse.settle(call, reply.usage);
      if (dollars > most) throw new Error(`${what} cost $${dollars.toFixed(3)}, more than the most it should ($${most.toFixed(3)}): the locks count wrongly`);
      return reply;
    }
  }
}

/** The answer as an object, or null. Forgives a code fence and stray words around the JSON. */
export function readAnswer({ stop, content }: Reply): Record<string, unknown> | null {
  if (stop !== 'end_turn') return null; // cut off, or refused
  const text = (content as Anthropic.ContentBlock[]).map((b) => (b.type === 'text' ? b.text : '')).join('');
  try {
    const answer = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    return answer && typeof answer === 'object' ? answer : null;
  } catch {
    return null;
  }
}
export const said = (reply: Reply) => String(readAnswer(reply)?.looks ?? '').slice(0, 1000);
