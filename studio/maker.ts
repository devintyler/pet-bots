// Makes one creature: a first record, then up to three times "draw it, let Opus look, change it", then a last look that
// only chooses. Every step is saved, so a stopped run goes on where it was and pays for nothing twice.
//
// The rule that all of this serves: whoever hatches was seen by Opus exactly as it is, and passed the soak test.
import fs from 'node:fs';
import path from 'node:path';
import { must } from '../shared/check.ts';
import { CreatureFile, MOST_OWN, mendCreature } from '../shared/creature.ts';
import type { CreatureRecord } from '../shared/creature.ts';
import { tooAlike } from './alike.ts';
import type { Start } from './dice.ts';
import { BAD_ANSWERS, LAST_TOKENS, MAX_TOKENS, REVISIONS } from './limits.ts';
import type { Model, Reply } from './model.ts';
import { OverBudget, worstCase } from './money.ts';
import type { Purse } from './money.ts';
import { draftTurn, lastMessage, lookMessage, lookTurn, residentLine } from './prompts.ts';
import type { Turn } from './prompts.ts';
import type { Studio } from './studio.ts';
import { NotNow, PICTURE, Talker, said } from './talk.ts';
import type { Talk } from './talk.ts';

export { NotNow, readAnswer } from './talk.ts';

/** One record, and what became of it. `drawn` is there as soon as its picture is. */
export type Version = { record: CreatureRecord; repairs: string[]; drawn?: { problems: string[]; alike: string | null }; said?: string };
export type Egg = Talk & {
  number: number;
  real: boolean; // false: made by the pretend model, and never let into the world
  state: 'making' | 'ready' | 'given-up';
  began: number;
  start: Start;
  neighbours: CreatureRecord[]; // who lived here when it was begun: kept, so that the conversation stays the same
  versions: Version[];
  why?: string; // why it was given up
  creature?: CreatureFile;
};

const LOOK_TEXT = 1_500; // more tokens than the words that go with a picture

export type Tools = { folder: string; model: Model; studio: Studio; purse: Purse; clock?: () => number; wait?: (ms: number) => Promise<void>; log?: (line: string) => void };

export class Maker {
  /** Set this to stop after the step it is busy with. The egg goes on from there next time. */
  stopping = false;
  #t: Required<Tools>;
  #talker: Talker;
  constructor(tools: Tools) {
    this.#t = { clock: Date.now, wait: (ms) => new Promise((ok) => setTimeout(ok, ms)), log: () => {}, ...tools };
    this.#talker = new Talker(this.#t);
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
    this.#talker.heard(egg, turn, reply);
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
      const most = worstCase(this.#talker.most(egg, turn), MAX_TOKENS);
      if (this.#t.purse.refuses({ what: 'a look', creature: String(egg.number), most, keep }) !== 'creature') {
        const { reply, value } = await this.#ask(egg, `look ${look}`, turn, MAX_TOKENS, keep, (answer) => {
          if (answer.done === true) return problems.length ? null : 'happy';
          return readRecord(answer.record);
        });
        this.#talker.heard(egg, turn, reply);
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
    this.#talker.heard(egg, turn, reply);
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
  #ask<T>(egg: Egg, what: string, turn: Turn, longest: number, keep: number, read: (answer: Record<string, unknown>) => T | null): Promise<{ reply: Reply; value: T }> {
    return this.#talker.ask(egg, { name: `egg ${egg.number}, ${what}`, creature: String(egg.number), turn, longest, keep }, read, () => this.#save(egg));
  }
}

/** What is drawn, looked at and saved is the repaired record: one and the same. */
function readRecord(data: unknown): Version | null {
  const r = mendCreature(data);
  if (!r.ok) return null;
  // The format holds one part more, for a matching look: a new creature does not get it.
  const { own } = r.value, over = own.length > MOST_OWN ? [`own: there is room for ${MOST_OWN}, so the rest was left out.`] : [];
  return { record: { ...r.value, own: own.slice(0, MOST_OWN) }, repairs: [...over, ...r.repairs].slice(0, 8) };
}
