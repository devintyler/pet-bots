// Asks the right model for a job, by the rule in shared/settings.ts: first `use`, then its backup, and after a bad spell
// the backup alone for a while. Every try passes the money lock first. Nothing here ever throws because of a model: if no
// good answer comes, the answer is null and life goes on without one.
import type { ModelName, Settings } from '../../shared/settings.ts';
import { MODELS, costOf, isPeak, savedBy, worstCase } from '../models.ts';
import { NoMoney } from '../money.ts';
import type { Job, Ledger } from '../money.ts';
import { CallFailed, wholeText } from './question.ts';
import type { Asker, Question } from './question.ts';

/** The jobs that have a role in the settings. Talking and a room's colour never come to the desk: one model, no backup (talk.ts, room.ts). */
type Asked = Exclude<Job, 'talk' | 'rooms'>;
export type Read<T> = { ok: true; value: T } | { ok: false; problems: string[] };
/** How a job has been going: for each of the last jobs, whether the backup had to do it. Saved, so a restart keeps it. */
export type Spell = { last: boolean[]; restsUntil: number };
export type Answered<T> = { value: T; model: ModelName; call: number };

export class Desk {
  /** Why the last question got no answer. For the status page and the logs. */
  silent: string | null = null;
  private models: Partial<Record<ModelName, Asker>>;
  private ledger: Ledger;
  private settings: () => Settings;
  private spells: Partial<Record<Job, Spell>>;
  private clock: () => number;
  private priceClock: () => number;

  constructor(o: { models: Partial<Record<ModelName, Asker>>; ledger: Ledger; settings: () => Settings; spells: Partial<Record<Job, Spell>>; clock: () => number; priceClock?: () => number }) {
    this.models = o.models;
    this.ledger = o.ledger;
    this.settings = o.settings;
    this.spells = o.spells;
    this.clock = o.clock;
    this.priceClock = o.priceClock ?? o.clock;
  }

  /** `most`: calls for this one job, whoever is asked. */
  async ask<T>(q: Question, read: (written: unknown) => Read<T>, most = Infinity): Promise<Answered<T> | null> {
    const role = this.settings().models[q.job as Asked], spell = (this.spells[q.job] ??= { last: [], restsUntil: 0 });
    this.silent = null;
    const left = { calls: most };
    try {
      const rested = this.clock() >= spell.restsUntil;
      if (rested) {
        const good = await this.tries(role.use, role.tries, q, read, left);
        // Whoever did not get all its tries has not had a fair chance.
        if (good || most >= role.tries) spell.last = [...spell.last, !good].slice(-role.ofLast);
        if (good) return good;
        if (spell.last.filter(Boolean).length >= role.badJobs) Object.assign(spell, { last: [], restsUntil: this.clock() + role.restMinutes * 60_000 });
      }
      return role.backup === 'nobody' ? null : await this.tries(role.backup, role.tries, q, read, left);
    } catch (e) {
      if (!(e instanceof NoMoney)) throw e;
      this.silent = e.message; // money is no reason to ask the backup
      return null;
    }
  }
  /** Models that are in a bad spell now. */
  get resting(): ModelName[] {
    const { models } = this.settings();
    return [...new Set((Object.keys(this.spells) as Job[]).filter((job) => this.spells[job]!.restsUntil > this.clock()).map((job) => models[job as Asked].use))];
  }

  private async tries<T>(who: ModelName, most: number, first: Question, read: (written: unknown) => Read<T>, left: { calls: number }): Promise<Answered<T> | null> {
    const ask = this.models[who];
    if (!ask) {
      this.silent = `${MODELS[who].name} is not connected`;
      return null;
    }
    let q = first;
    for (let i = 0; i < most && left.calls > 0; i++) {
      const call = this.ledger.reserve({ job: q.job, what: q.what, model: who }, worstCase(who, wholeText(q), q.longest));
      left.calls--;
      const began = this.priceClock(), watch = performance.now();
      try {
        const reply = await ask(q);
        const peak = isPeak(began) || isPeak(this.priceClock());
        const found = reply.finished ? read(findJson(reply.text)) : { ok: false as const, problems: ['the answer was cut off or refused'] };
        const problem = found.ok ? undefined : found.problems.slice(0, 3).join('; ') || 'not usable';
        this.ledger.settle(call, { dollars: costOf(who, reply.usage, peak), usage: reply.usage, saved: savedBy(who, reply.usage, peak), seconds: (performance.now() - watch) / 1000, problem });
        if (found.ok) return { value: found.value, model: who, call };
        this.silent = problem!;
        // Added at the very end, so that the cached beginning stays the same.
        q = { ...first, moment: `${first.moment}\n\n(An earlier answer could not be used: ${problem}. Take care of that.)` };
      } catch (e) {
        const failed = e instanceof CallFailed ? e : new CallFailed('something went wrong while asking', { billed: true, again: false });
        this.ledger.failed(call, failed.billed, failed.message);
        this.silent = failed.message;
        if (!(e instanceof CallFailed)) throw e; // a fault of our own: do not hide it
        if (!failed.again) return null;
      }
    }
    return null;
  }
}

/** The JSON object in an answer, also if there are words or a code fence around it. */
export function findJson(text: string): unknown {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b < a) return undefined;
  try {
    return JSON.parse(text.slice(a, b + 1));
  } catch {
    return undefined;
  }
}
