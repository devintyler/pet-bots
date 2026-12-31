// Makes new forms for creatures that live here: a second egg for one, or matching looks for two. The same way as an egg
// (maker.ts): Opus says what changes, the studio draws it and puts it through every movement, Opus looks and changes it, and a
// last look only chooses. Every step is saved.
//
// The rule that all of this serves: a form that nobody has looked at is never shown. Only `#ready` writes `looked`, and only for
// records that were drawn, passed the soak test, and were seen by Opus exactly as they are.
import fs from 'node:fs';
import path from 'node:path';
import { must } from '../shared/check.ts';
import { CreatureFile } from '../shared/creature.ts';
import type { CreatureRecord } from '../shared/creature.ts';
import { change } from './forms.ts';
import type { Changed, FormKind } from './forms.ts';
import { firstMessage, lastMessage, lookMessage, turnOf } from './form-prompts.ts';
import type { Notes } from './form-prompts.ts';
import { BAD_ANSWERS, FORM_REVISIONS, LAST_TOKENS, MAX_TOKENS } from './limits.ts';
import type { Reply } from './model.ts';
import { OverBudget, worstCase } from './money.ts';
import type { Tools } from './maker.ts';
import type { Turn } from './prompts.ts';
import { NotNow, PICTURE, Talker, said } from './talk.ts';
import type { Talk } from './talk.ts';

const HOUR = 3_600_000;
const LOOK_TEXT = 1_500; // more tokens than the words that go with the pictures

/** What the world orders. `records`: how they look now, one or two. */
export type FormOrder = { id: string; kind: FormKind; who: string[]; records: CreatureRecord[]; lives: string[][] };
type Look = { made: Changed[]; drawn?: string[][]; said?: string }; // drawn: what the soak test found, for each of them
export type FormJob = Talk & { order: FormOrder; real: boolean; state: 'making' | 'ready' | 'given-up'; began: number; looks: Look[]; why?: string; forms?: CreatureFile[] };
export type Made = { state: 'making' } | { state: 'given-up'; why: string } | { state: 'ready'; forms: CreatureFile[] };

export class Tailor {
  /** Resolves when it has stopped working for now. For tests and tools; the world need not wait. */
  working: Promise<void> | null = null;
  /** Mistakes since the start, with their times, for the status page. */
  readonly mistakes: { at: number; what: string }[] = [];
  #t: Required<Tools>;
  #talker: Talker;
  #stopping = false;
  #restUntil = 0;
  #failed = 0;
  #job: FormJob | null = null;

  constructor(tools: Tools) {
    this.#t = { clock: Date.now, wait: (ms) => new Promise((ok) => setTimeout(ok, ms)), log: () => {}, ...tools };
    this.#talker = new Talker(this.#t);
  }

  /** Call it about once a minute with what is wanted. Goes on with it in the background, and says how far it is. Never throws. */
  tend(order: FormOrder): Made {
    if (this.#job?.order.id !== order.id) {
      if (this.working) return { state: 'making' }; // finishes the step for the one before it first
      this.#job = this.#load(order);
      this.#restUntil = this.#failed = 0;
    }
    const job = this.#job!;
    if (job.state === 'ready') return { state: 'ready', forms: job.forms!.map((f) => must(CreatureFile, f, order.id)) };
    if (job.state === 'given-up') return { state: 'given-up', why: job.why ?? 'nothing came of it' };
    if (!this.working && !this.#stopping && this.#t.clock() >= this.#restUntil)
      this.working = this.#make(job)
        .then(() => void (this.#failed = 0))
        .catch((error: unknown) => {
          const what = error instanceof Error ? error.message : String(error);
          this.mistakes.push({ at: this.#t.clock(), what });
          if (this.mistakes.length > 100) this.mistakes.shift();
          this.#t.log(what);
          // An hour, then two, four, and at most a day: a fault that stays must not cost money again and again.
          this.#restUntil = this.#t.clock() + Math.min(24, 2 ** this.#failed++) * HOUR;
        })
        .finally(() => void (this.working = null));
    return { state: 'making' };
  }
  /** Before the program ends: finishes the step it is busy with, so that no paid answer is lost and no Firefox stays behind. */
  async stop(): Promise<void> {
    this.#stopping = true;
    await this.working;
  }

  // ---- the files ----
  #file(order: FormOrder, end: string): string {
    return path.join(this.#t.folder, 'forms', `${order.id}${end}`);
  }
  #load(order: FormOrder): FormJob {
    const file = this.#file(order, '.json');
    if (fs.existsSync(file)) {
      const job = JSON.parse(fs.readFileSync(file, 'utf8')) as FormJob;
      if (job.real === this.#t.model.real) return job;
      // Practice and the real thing do not mix: what a pretend model has begun is not worn in earnest.
      return { ...job, state: 'given-up', why: 'it was only practice' };
    }
    const job: FormJob = { order, real: this.#t.model.real, state: 'making', began: this.#t.clock(), looks: [], talk: [], tokens: 0, bad: 0 };
    this.#save(job);
    return job;
  }
  #save(job: FormJob): void {
    const file = this.#file(job.order, '.json');
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    fs.writeFileSync(`${file}.new`, JSON.stringify(job, null, 1), { mode: 0o600, flush: true });
    fs.renameSync(`${file}.new`, file); // never half a file
  }

  // ---- the way to a form ----
  async #make(job: FormJob): Promise<void> {
    try {
      while (job.state === 'making') {
        if (this.#stopping) throw new NotNow('stopped');
        const look = job.looks.at(-1);
        if (!look) await this.#first(job);
        else if (!look.drawn) await this.#draw(job, look);
        else await this.#look(job, look, look.drawn);
        this.#save(job);
      }
    } catch (error) {
      if (error instanceof OverBudget && error.lock === 'creature') this.#giveUp(job, 'its money was used up');
      else if (error instanceof OverBudget) throw new NotNow(error.message);
      else throw error;
    } finally {
      if (job.state === 'making' && job.bad >= BAD_ANSWERS) this.#giveUp(job, 'too many answers were no use');
      this.#save(job);
    }
  }
  #giveUp(job: FormJob, why: string): void {
    Object.assign(job, { state: 'given-up', why, talk: [] });
    this.#t.log(`${job.order.id} is given up: ${why}`);
  }
  /** The pictures of one look; look 0 is how they are now. */
  async #pictures(job: FormJob, look: number, records: readonly CreatureRecord[]): Promise<string[][]> {
    const found: string[][] = [];
    for (const [i, record] of records.entries()) {
      const partner = records[1 - i] ?? job.order.records[0]; // the soak test needs two
      const { png, problems } = await this.#t.studio.draw(record, partner).catch((error: unknown) => {
        job.bad++; // it may be this very record that cannot be drawn
        throw error;
      });
      fs.writeFileSync(this.#file(job.order, `-look-${look}-${i + 1}.png`), png, { mode: 0o600 });
      found.push(problems);
    }
    return found;
  }
  #seen(job: FormJob, look: number): string[] {
    return job.order.records.map((_, i) => fs.readFileSync(this.#file(job.order, `-look-${look}-${i + 1}.png`)).toString('base64'));
  }

  async #first(job: FormJob): Promise<void> {
    const { order } = job;
    if (order.records.some((_, i) => !fs.existsSync(this.#file(order, `-look-0-${i + 1}.png`)))) await this.#pictures(job, 0, order.records);
    const turn = turnOf(this.#seen(job, 0), firstMessage(order), true);
    const { reply, value } = await this.#ask(job, 'first changes', turn, MAX_TOKENS, 0, (answer) => this.#read(job, answer));
    this.#talker.heard(job, turn, reply);
    job.looks.push({ made: value });
  }
  /** One answer for each of them, or it is no use. */
  #read({ order }: FormJob, answer: Record<string, unknown>): Changed[] | null {
    const all = order.kind === 'pair' ? answer.changes : [answer.changes];
    if (!Array.isArray(all) || all.length !== order.records.length) return null;
    const made = order.records.map((old, i) => change(old, all[i], order.kind, order.records[1 - i]));
    return made.every((m) => m !== null) ? made : null;
  }
  async #draw(job: FormJob, look: Look): Promise<void> {
    look.drawn = await this.#pictures(job, job.looks.length, look.made.map((m) => m.record));
  }

  async #look(job: FormJob, look: Look, drawn: string[][]): Promise<void> {
    const n = job.looks.length, { kind, records } = job.order, pngs = this.#seen(job, n), left = FORM_REVISIONS + 1 - n;
    const seen = notesOn(job.order, look.made, drawn);
    // A change needs money for the change and for the last look at it. If that is not there, this is the last look.
    if (left > 0) {
      const turn = turnOf(pngs, lookMessage(kind, n, left, seen), n <= 2); // four places can be remembered: the guide and the first message have two
      const keep = worstCase(job.tokens + 2 * (records.length * PICTURE + LOOK_TEXT) + MAX_TOKENS, LAST_TOKENS);
      const most = worstCase(this.#talker.most(job, turn), MAX_TOKENS);
      if (this.#t.purse.refuses({ what: 'a look', creature: job.order.id, most, keep }) !== 'creature') {
        const { reply, value } = await this.#ask(job, `look ${n}`, turn, MAX_TOKENS, keep, (answer) => (answer.done === true ? (seen.problems.length ? null : ('happy' as const)) : this.#read(job, answer)));
        this.#talker.heard(job, turn, reply);
        look.said = said(reply);
        if (value === 'happy') this.#ready(job, n);
        else job.looks.push({ made: value });
        return;
      }
      this.#t.log(`${job.order.id}: no money for another change, so look ${n} is the last`);
    }
    const able = job.looks.flatMap((l, i) => (l.drawn && !notesOn(job.order, l.made, l.drawn).problems.length ? [i + 1] : []));
    if (!able.length) return this.#giveUp(job, 'none of the drawings was good enough');
    const turn = turnOf(pngs, lastMessage(kind, n, able, seen), false);
    const { reply, value } = await this.#ask(job, 'last look', turn, LAST_TOKENS, 0, (answer) => (answer.show === 0 || able.includes(answer.show as number) ? { show: answer.show as number } : null));
    this.#talker.heard(job, turn, reply);
    look.said = said(reply);
    if (value.show) this.#ready(job, value.show);
    else this.#giveUp(job, 'none of the drawings was good enough');
  }

  /** The only place where a form gets its `looked`. */
  #ready(job: FormJob, n: number): void {
    const { made, drawn } = job.looks[n - 1];
    if (!drawn || notesOn(job.order, made, drawn).problems.length) throw new Error('nobody wears what was not drawn, or what failed the soak test');
    job.forms = made.map(({ record }, i) => must(CreatureFile, { id: `${job.order.id}${made.length > 1 ? `-${i + 1}` : ''}`, record, looked: { by: 'opus', at: Math.round(this.#t.clock()) } }, job.order.id));
    job.state = 'ready';
    job.talk = [];
  }
  #ask<T>(job: FormJob, what: string, turn: Turn, longest: number, keep: number, read: (answer: Record<string, unknown>) => T | null): Promise<{ reply: Reply; value: T }> {
    return this.#talker.ask(job, { name: `${job.order.id}, ${what}`, creature: job.order.id, turn, longest, keep }, read, () => this.#save(job));
  }
}

/** With two of them, every line says whom it is about. */
function notesOn({ records }: FormOrder, made: readonly Changed[], drawn: readonly string[][]): Notes {
  const about = (i: number) => (records.length > 1 ? `${records[i].name}: ` : '');
  return {
    repairs: made.flatMap((m, i) => m.repairs.map((r) => `${about(i)}${r}`)),
    problems: made.flatMap((m, i) => [...m.problems, ...drawn[i].map((p) => `In its movements something goes wrong. ${p}`)].map((p) => `${about(i)}${p}`)),
  };
}
