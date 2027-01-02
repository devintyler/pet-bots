// The money locks and the spending log, for every model call of the pets: scenes, nights, and later new creatures.
//
//   1. Before a call its worst case is written down, and must fit under every limit. Otherwise nobody is asked.
//   2. After the call the real cost takes its place. If the program dies in between, the worst case stays counted.
//   3. Outside this program: the spend limit of the pets' own workspace in the Claude Console.
//
// Lines are only ever added; the last line of a call is the one that counts. Nothing is asked again without passing here.
import type { DatabaseSync } from 'node:sqlite';
import type { ModelName, Settings } from '../shared/settings.ts';
import type { Usage } from './models.ts';

export class NoMoney extends Error {}
export type Job = 'scenes' | 'nights' | 'creatures' | 'talk' | 'rooms';
export type Limits = Settings['money'];
/** `creature`: with a name here, the limit for one new creature holds too. */
export type Purpose = { job: Job; what: string; model: ModelName; creature?: string };
/** Lines that `carryOver` copies, in the order of the table; `line` and `call` are given anew. */
const REST = 'day, at, job, what, model, creature, state, dollars, input, cache_read, cache_write, output, saved, seconds, problem';
type Sum = { dollars: number };
/** Dollars, today and this month. */
export type Spent = { day: number; month: number };

/** Makes the table, if it is not there yet. */
function prepare(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS spending (
      line INTEGER PRIMARY KEY AUTOINCREMENT, call INTEGER NOT NULL, day TEXT NOT NULL, at TEXT NOT NULL, job TEXT NOT NULL, what TEXT NOT NULL,
      model TEXT NOT NULL, creature TEXT, state TEXT NOT NULL CHECK (state IN ('reserved', 'paid', 'not billed')), dollars REAL NOT NULL CHECK (dollars >= 0),
      input INTEGER, cache_read INTEGER, cache_write INTEGER, output INTEGER, saved REAL, seconds REAL, problem TEXT);
    CREATE INDEX IF NOT EXISTS spending_call ON spending (call);
    CREATE INDEX IF NOT EXISTS spending_day ON spending (day);
    CREATE VIEW IF NOT EXISTS calls AS SELECT * FROM spending s WHERE line = (SELECT MAX(line) FROM spending WHERE call = s.call);
    ${['UPDATE', 'DELETE'].map((what) => `CREATE TRIGGER IF NOT EXISTS spending_${what} BEFORE ${what} ON spending BEGIN SELECT RAISE(ABORT, 'the spending log is only ever added to'); END;`).join('\n')}
  `);
}
/**
 * Until 2026-12-24 the spending log was a table in the saved world, and putting back a copy of the world forgot what was spent
 * since. This brings the lines of that table over, each of them once. If older code has run again in between, its new lines
 * follow the next time.
 */
export function carryOver(from: DatabaseSync, to: DatabaseSync): void {
  prepare(to);
  to.exec('CREATE TABLE IF NOT EXISTS carried (line INTEGER NOT NULL)'); // up to where the old table has been read
  if (!from.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'spending'").get()) return;
  const last = (db: DatabaseSync, what: string, table: string) => (db.prepare(`SELECT COALESCE(MAX(${what}), 0) AS n FROM ${table}`).get() as { n: number }).n;
  const lines = from.prepare(`SELECT line, call, ${REST} FROM spending WHERE line > ? ORDER BY line`).all(last(to, 'line', 'carried'));
  if (!lines.length) return;
  const shift = last(to, 'call', 'spending'); // the numbers of the calls must not meet those that are here already
  const add = to.prepare(`INSERT INTO spending (call, ${REST}) VALUES (?${', ?'.repeat(REST.split(',').length)})`);
  to.exec('BEGIN IMMEDIATE');
  try {
    for (const { line, call, ...rest } of lines) add.run((call as number) + shift, ...Object.values(rest));
    to.prepare('INSERT INTO carried VALUES (?)').run(lines.at(-1)!.line);
    to.exec('COMMIT');
  } catch (error) {
    to.exec('ROLLBACK');
    throw error;
  }
}

export class Ledger {
  private db: DatabaseSync;
  private limits: () => Limits;
  private ever: number;
  private elsewhere: () => Spent;
  private wall: () => Date; // reads as the clock on the wall with the UTC functions

  /**
   * `ever` is a cap over everything in this log. Trials use it. `elsewhere`: what another log holds that lives from the same
   * budget, such as the one of `studio/`. It counts for the day and the month.
   */
  constructor(db: DatabaseSync, limits: () => Limits, wall: () => Date, ever = Infinity, elsewhere: () => Spent = () => ({ day: 0, month: 0 })) {
    this.db = db;
    this.limits = limits;
    this.wall = wall;
    this.ever = ever;
    this.elsewhere = elsewhere;
    prepare(db);
  }
  private sum(where: string, ...values: string[]): number {
    return (this.db.prepare(`SELECT COALESCE(SUM(dollars), 0) AS dollars FROM calls WHERE ${where}`).get(...values) as Sum).dollars;
  }
  private get day(): string {
    return this.wall().toISOString().slice(0, 10);
  }
  /** What this log alone holds. */
  get own(): Spent {
    return { day: this.sum('day = ?', this.day), month: this.sum('day LIKE ?', `${this.day.slice(0, 7)}-%`) };
  }
  get today(): number {
    return this.own.day + this.elsewhere().day;
  }
  get thisMonth(): number {
    return this.own.month + this.elsewhere().month;
  }
  get total(): number {
    return this.sum('1 = 1');
  }
  /** Calls of today that gave nothing usable. */
  get errorsToday(): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM calls WHERE day = ? AND problem IS NOT NULL').get(this.day) as { n: number }).n;
  }
  /** Calls whose name begins like this, since that moment on the wall clock; also those that came to nothing. */
  callsSince(name: string, since: Date): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM calls WHERE substr(what, 1, ?) = ? AND at > ?').get(name.length, name, since.toISOString().slice(0, 19)) as { n: number }).n;
  }
  /** Sets the most aside that a call can cost, and gives its number. Throws NoMoney if it does not fit. */
  reserve(purpose: Purpose, most: number): number {
    const { perDay, perMonth, perCreature, paused } = this.limits(), { creature } = purpose;
    if (paused) throw new NoMoney('all model calls are paused');
    const locks: [string, number, number][] = [
      ['today', this.today, perDay],
      ['this month', this.thisMonth, perMonth],
      ['in all', this.total, this.ever],
      ...(creature ? [[`for ${creature}`, this.sum('creature = ?', creature), perCreature] as [string, number, number]] : []),
    ];
    for (const [when, spent, limit] of locks)
      if (!(most >= 0) || spent + most > limit) throw new NoMoney(`"${purpose.what}" could cost $${most.toFixed(4)}, and $${spent.toFixed(4)} of $${limit} is used ${when}`);
    const call = 1 + ((this.db.prepare('SELECT MAX(call) AS last FROM spending').get() as { last: number | null }).last ?? 0);
    this.db
      .prepare("INSERT INTO spending (call, day, at, job, what, model, creature, state, dollars) VALUES (?, ?, ?, ?, ?, ?, ?, 'reserved', ?)")
      .run(call, this.day, this.wall().toISOString().slice(0, 19), purpose.job, purpose.what, purpose.model, creature ?? null, most);
    return call;
  }
  /** The bill has come. It counts for the day on which the call began. */
  settle(call: number, bill: { dollars: number; usage: Usage; saved: number; seconds: number; problem?: string }): void {
    const { usage: u } = bill;
    this.close(call, 'paid', bill.dollars, [u.input, u.cacheRead, u.cacheWrite, u.output, bill.saved, bill.seconds, bill.problem?.slice(0, 300) ?? null]);
  }
  /** It failed. If it may have cost something all the same, the worst case stays counted. */
  failed(call: number, billed: boolean, problem: string): void {
    const kept = this.db.prepare('SELECT dollars FROM calls WHERE call = ?').get(call) as Sum;
    this.close(call, billed ? 'reserved' : 'not billed', billed ? kept.dollars : 0, [null, null, null, null, null, null, problem.slice(0, 300)]);
  }
  private close(call: number, state: string, dollars: number, rest: (number | string | null)[]): void {
    this.db
      .prepare(`INSERT INTO spending (call, day, at, job, what, model, creature, state, dollars, input, cache_read, cache_write, output, saved, seconds, problem)
        SELECT call, day, ?, job, what, model, creature, ?, ?, ?, ?, ?, ?, ?, ?, ? FROM calls WHERE call = ?`)
      .run(this.wall().toISOString().slice(0, 19), state, dollars, ...rest, call);
  }
  /** Sums for a person: what each job cost with each model. */
  table(): { job: string; model: string; calls: number; bad: number; dollars: number; saved: number; output: number }[] {
    return this.db.prepare('SELECT job, model, COUNT(*) AS calls, COUNT(problem) AS bad, SUM(dollars) AS dollars, COALESCE(SUM(saved), 0) AS saved, COALESCE(SUM(output), 0) AS output FROM calls GROUP BY job, model ORDER BY job, model').all() as any;
  }
}
