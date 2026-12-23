// Makes one creature: a first record, then up to three times "draw it, let Opus look, change it", then a last look that
// only chooses. Every step is saved, so a stopped run goes on where it was and pays for nothing twice.
//
// The rule that all of this serves: whoever hatches was seen by Opus exactly as it is, and passed the soak test.
import fs from 'node:fs';
import path from 'node:path';
import type Anthropic from '@anthropic-ai/sdk';
import { must } from '../shared/check.ts';
import { CreatureFile, mendCreature } from '../shared/creature.ts';
import type { CreatureRecord } from '../shared/creature.ts';
import { tooAlike } from './alike.ts';
import type { Start } from './dice.ts';
import { BAD_ANSWERS, LAST_TOKENS, MAX_TOKENS, REVISIONS, TRIES } from './limits.ts';
import { CallFailed } from './model.ts';
import type { Model, Reply } from './model.ts';
import { OverBudget, inputOf, mostTokens, pictureTokens, worstCase } from './money.ts';
import type { Purse } from './money.ts';
import { GUIDE, draftTurn, lastMessage, lookMessage, lookTurn, request, residentLine } from './prompts.ts';
import type { Turn } from './prompts.ts';
import { COLUMNS, ROWS, TILE } from './size.ts';
import type { Studio } from './studio.ts';

/** One record, and what became of it. `drawn` is there as soon as its picture is. */
export type Version = { record: CreatureRecord; repairs: string[]; drawn?: { problems: string[]; alike: string | null }; said?: string };
export type Egg = {
  number: number;
  real: boolean; // false: made by the pretend model, and never let into the world
  state: 'making' | 'ready' | 'given-up';
  began: number;
  start: Start;
  neighbours: CreatureRecord[]; // who lived here when it was begun: kept, so that the conversation stays the same
  versions: Version[];
  talk: Turn[]; // everything said so far; dropped when the egg is finished
  tokens: number; // how long the talk was at the last answer
  bad: number; // useless answers so far
  why?: string; // why it was given up
  creature?: CreatureFile;
};

/** This egg has to rest: the model is busy, the money for today is used up, or two answers were no use. Later it goes on. */
export class NotNow extends Error {}

const PICTURE = pictureTokens(COLUMNS * TILE, ROWS * TILE);
const LOOK_TEXT = 1_500; // more tokens than the words that go with a picture

export type Tools = { folder: string; model: Model; studio: Studio; purse: Purse; clock?: () => number; wait?: (ms: number) => Promise<void>; log?: (line: string) => void };

export class Maker {
  /** Set this to stop after the step it is busy with. The egg goes on from there next time. */
  stopping = false;
  #t: Required<Tools>;
  constructor(tools: Tools) {
    this.#t = { clock: Date.now, wait: (ms) => new Promise((ok) => setTimeout(ok, ms)), log: () => {}, ...tools };
    fs.mkdirSync(tools.folder, { recursive: true, mode: 0o700 });
  }

  // ---- the files ----
  #name(egg: { number: number }): string {
    return path.join(this.#t.folder, `egg-${String(egg.number).padStart(4, '0')}`);
  }
  eggs(): Egg[] {
    return fs.readdirSync(this.#t.folder).filter((f) => /^egg-\d+\.json$/.test(f)).sort().map((f) => JSON.parse(fs.readFileSync(path.join(this.#t.folder, f), 'utf8')) as Egg);
  }
  #save(egg: Egg): void {
    const file = `${this.#name(egg)}.json`;
    fs.writeFileSync(`${file}.new`, JSON.stringify(egg, null, 1), { mode: 0o600, flush: true });
    fs.renameSync(`${file}.new`, file); // never half a file
  }
  begin(number: number, start: Start, neighbours: readonly CreatureRecord[]): Egg {
    const egg: Egg = { number, real: this.#t.model.real, state: 'making', began: this.#t.clock(), start, neighbours: [...neighbours], versions: [], talk: [], tokens: 0, bad: 0 };
    this.#save(egg);
    return egg;
  }

  // ---- the way from dice to a creature ----
  /** Goes on until the egg is ready or given up. Throws NotNow if it has to rest first. */
  async make(egg: Egg): Promise<void> {
    if (egg.real !== this.#t.model.real) throw new Error('a practice egg and a real one do not mix');
    try {
      while (egg.state === 'making') {
        if (this.stopping) throw new NotNow('stopped');
        const version = egg.versions.at(-1);
        if (!version) await this.#draft(egg);
        else if (!version.drawn) await this.#draw(egg, version);
        else await this.#look(egg, version, version.drawn);
        this.#save(egg);
      }
    } catch (error) {
      // Its own dollar is used up, before any of it could be approved: other dice get a new one.
      if (error instanceof OverBudget && error.lock === 'creature') this.#giveUp(egg, 'its money was used up');
      else if (error instanceof OverBudget) throw new NotNow(error.message);
      else throw error;
    } finally {
      if (egg.state === 'making' && egg.bad >= BAD_ANSWERS) this.#giveUp(egg, 'too many answers were no use');
      this.#save(egg);
    }
  }
  #giveUp(egg: Egg, why: string): void {
    Object.assign(egg, { state: 'given-up', why, talk: [] });
    this.#t.log(`egg ${egg.number} is given up: ${why}`);
  }

  async #draft(egg: Egg): Promise<void> {
    const turn = draftTurn(egg.start, egg.neighbours.map(residentLine));
    const { reply, value } = await this.#ask(egg, 'first record', turn, MAX_TOKENS, 0, readRecord);
    this.#heard(egg, turn, reply);
    egg.versions.push(value);
  }

  async #draw(egg: Egg, version: Version): Promise<void> {
    const partner = egg.neighbours[0] ?? version.record; // the soak test needs two
    const { png, problems } = await this.#t.studio.draw(version.record, partner).catch((error: unknown) => {
      egg.bad++; // it may be this very record that cannot be drawn
      throw error;
    });
    fs.writeFileSync(this.#picture(egg, egg.versions.length), png, { mode: 0o600 });
    version.drawn = { problems, alike: tooAlike(version.record, egg.neighbours) };
  }
  #picture(egg: Egg, look: number): string {
    return `${this.#name(egg)}-look-${look}.png`;
  }

  async #look(egg: Egg, version: Version, { problems, alike }: { problems: string[]; alike: string | null }): Promise<void> {
    const look = egg.versions.length,
      png = fs.readFileSync(this.#picture(egg, look)).toString('base64');
    const { repairs } = version;

    // A change needs money for the change and for the last look at it. If that is not there, this is the last look.
    if (look <= REVISIONS) {
      const turn = lookTurn(png, lookMessage(look, { repairs, problems, alike }), look <= 3); // four places can be remembered, and the guide has one
      const keep = worstCase(egg.tokens + 2 * (PICTURE + LOOK_TEXT) + MAX_TOKENS, LAST_TOKENS);
      const most = worstCase(this.#input(egg, turn), MAX_TOKENS);
      if (this.#t.purse.refuses({ what: 'a look', creature: String(egg.number), most, keep }) !== 'creature') {
        const { reply, value } = await this.#ask(egg, `look ${look}`, turn, MAX_TOKENS, keep, (answer) => {
          if (answer.done === true) return problems.length ? null : 'happy';
          return readRecord(answer.record);
        });
        this.#heard(egg, turn, reply);
        version.said = said(reply);
        if (value === 'happy') this.#ready(egg, look);
        else egg.versions.push(value);
        return;
      }
      this.#t.log(`egg ${egg.number}: no money for another change, so look ${look} is the last`);
    }

    const able = egg.versions.flatMap((v, i) => (v.drawn?.problems.length === 0 ? [i + 1] : []));
    if (!able.length) return this.#giveUp(egg, 'nothing passed the soak test');
    const turn = lookTurn(png, lastMessage(look, { repairs, problems, alike, able }), false);
    const { reply, value } = await this.#ask(egg, 'last look', turn, LAST_TOKENS, 0, (answer) => (answer.show === 0 || able.includes(answer.show as number) ? { show: answer.show as number } : null));
    this.#heard(egg, turn, reply);
    version.said = said(reply);
    if (value.show) this.#ready(egg, value.show);
    else this.#giveUp(egg, 'Opus found none of them fit to be seen');
  }

  /** The only place where a creature gets its `looked`. */
  #ready(egg: Egg, look: number): void {
    const { record, drawn } = egg.versions[look - 1];
    if (!drawn || drawn.problems.length) throw new Error('nobody hatches who was not drawn, or who failed the soak test');
    const name = record.name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+|-+$/g, '').slice(0, 24).replace(/-+$/, '') || 'creature';
    // The number keeps it apart from everybody and from every thing and spot in the home.
    egg.creature = must(CreatureFile, { id: `${name}-${egg.number}`, record, looked: { by: 'opus', at: Math.round(this.#t.clock()) } }, `egg ${egg.number}`);
    egg.state = 'ready';
    egg.talk = [];
  }

  // ---- asking ----
  #heard(egg: Egg, turn: Turn, reply: Reply): void {
    egg.talk.push(turn, { role: 'assistant', content: reply.content }); // as it came: the thinking in it may not be changed
    egg.tokens = inputOf(reply.usage) + reply.usage.output_tokens;
  }
  /** The most this request can count: what was counted last time, and a generous guess for what is new. */
  #input(egg: Egg, turn: Turn): number {
    const text = typeof turn.content === 'string' ? turn.content : turn.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    return (egg.tokens || mostTokens(GUIDE) + 500) + (typeof turn.content === 'string' ? 0 : PICTURE) + mostTokens(text);
  }
  async #ask<T>(egg: Egg, what: string, turn: Turn, maxTokens: number, keep: number, read: (answer: Record<string, unknown>) => T | null): Promise<{ reply: Reply; value: T }> {
    for (let i = 0; i < TRIES && egg.bad < BAD_ANSWERS; i++) {
      const reply = await this.#pay(egg, `egg ${egg.number}, ${what}`, turn, maxTokens, keep);
      const answer = readAnswer(reply),
        value = answer && read(answer);
      if (value !== null) return { reply, value };
      egg.bad++;
      this.#save(egg);
      this.#t.log(`egg ${egg.number}, ${what}: an answer that is no use (${reply.stop})`);
    }
    throw new NotNow(`egg ${egg.number}, ${what}: no useful answer`);
  }
  async #pay(egg: Egg, what: string, turn: Turn, maxTokens: number, keep: number): Promise<Reply> {
    const { purse, model, wait, log } = this.#t;
    const most = worstCase(this.#input(egg, turn), maxTokens);
    for (let tries = 1; ; tries++) {
      const call = purse.reserve({ what, creature: String(egg.number), most, keep });
      let reply: Reply;
      try {
        reply = await model.ask(request([...egg.talk, turn], maxTokens));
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
const said = (reply: Reply) => String(readAnswer(reply)?.looks ?? '').slice(0, 1000);

/** What is drawn, looked at and saved is the repaired record: one and the same. */
function readRecord(data: unknown): Version | null {
  const r = mendCreature(data);
  return r.ok ? { record: r.value, repairs: r.repairs.slice(0, 8) } : null;
}
