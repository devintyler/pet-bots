// The saved world: one SQLite file. Events are only ever added (the file itself refuses anything else), and the state
// beside them is always the one that belongs to the last event, because both are written in one go.
//
// Beside it, `spending.sqlite`: what the models have cost. It is a file of its own, because the world may be put back to a copy
// (see restore.ts), and money that is gone stays gone.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { CreatureRecord } from '../shared/creature.ts';
import type { EventKind, WorldEvent } from '../shared/event.ts';
import type { World } from './state.ts';
import { FORMAT } from '../shared/messages.ts';

const COPIES = 14; // nightly copies that are kept
const BEFORE = 5; // copies from before new code that are kept

/** Something the owner can put right, so it is said in plain words and without a list of code lines. */
export class Refused extends Error {}

/**
 * Opens a saved world for this program alone. Two servers on one world would break it: the first could never save again. SQLite
 * itself holds the lock, so it ends with the program, however that ends, and nobody finds an old lock after a crash. While it
 * is held, nobody else can even read the file: look into a copy instead.
 */
export function openAlone(file: string): DatabaseSync {
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA busy_timeout = 2000; PRAGMA locking_mode = EXCLUSIVE; PRAGMA journal_mode = WAL; BEGIN EXCLUSIVE; COMMIT');
    return db;
  } catch (error) {
    db.close();
    if ((error as { errcode?: number }).errcode !== 5) throw error; // 5: busy
    throw new Refused(`The saved world in ${path.dirname(file)} is in use by another program. Is the home running already? See: pgrep -af world/main.ts`);
  }
}

export class Store {
  folder: string;
  db: DatabaseSync;
  spending: DatabaseSync;
  constructor(folder: string) {
    this.folder = folder;
    fs.mkdirSync(path.join(folder, 'copies'), { recursive: true, mode: 0o700 });
    this.db = openAlone(path.join(folder, 'world.sqlite'));
    this.spending = new DatabaseSync(path.join(folder, 'spending.sqlite'));
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS state (one INTEGER PRIMARY KEY CHECK (one = 1), at INTEGER NOT NULL, world TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS events (number INTEGER PRIMARY KEY, at INTEGER NOT NULL, kind TEXT NOT NULL, who TEXT, event TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS events_at ON events (at);
      CREATE TABLE IF NOT EXISTS records (creature TEXT NOT NULL, version INTEGER NOT NULL, at INTEGER NOT NULL, record TEXT NOT NULL, PRIMARY KEY (creature, version));
      CREATE TABLE IF NOT EXISTS changes (number INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, setting TEXT NOT NULL, was TEXT NOT NULL, became TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS code (one INTEGER PRIMARY KEY CHECK (one = 1), mark TEXT NOT NULL);
      ${['events', 'records', 'changes'].flatMap((t) => ['UPDATE', 'DELETE'].map((what) => `CREATE TRIGGER IF NOT EXISTS ${t}_${what} BEFORE ${what} ON ${t} BEGIN SELECT RAISE(ABORT, 'history is only ever added to'); END;`)).join('\n')}
    `);
  }
  load(): World | null {
    const row = this.db.prepare('SELECT world FROM state').get();
    if (!row) return null;
    const world = JSON.parse(row.world as string) as World & { madeBy?: number };
    // Older code would load a newer world without complaint, and drop or break what it does not know.
    if ((world.madeBy ?? 0) > FORMAT) throw new Refused(`The saved world in ${this.folder} was last saved by newer code (format ${world.madeBy}, this code knows ${FORMAT}). Start the newer code, or put back a copy from before it: node world/tools/restore.ts`);
    delete world.madeBy;
    if (world.version !== 1) throw new Error(`the saved world has version ${world.version}, and this code reads version 1`);
    return world;
  }
  save(world: World, events: WorldEvent[]): void {
    this.together(() => {
      const add = this.db.prepare('INSERT INTO events (number, at, kind, who, event) VALUES (?, ?, ?, ?, ?)');
      for (const e of events) add.run(e.number, e.when, e.kind, e.who ?? e.whom ?? null, JSON.stringify(e));
      this.db.prepare('INSERT INTO state VALUES (1, ?, ?) ON CONFLICT (one) DO UPDATE SET at = excluded.at, world = excluded.world').run(Math.round(world.now), JSON.stringify({ ...world, madeBy: FORMAT }));
    });
  }
  private together(work: () => void): void {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      work();
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
  /** Every version of every record is kept. Saves only if something is different. */
  keepRecord(creature: string, at: number, record: CreatureRecord): void {
    const last = this.db.prepare('SELECT version, record FROM records WHERE creature = ? ORDER BY version DESC LIMIT 1').get(creature);
    const text = JSON.stringify(record);
    if (last?.record !== text) this.db.prepare('INSERT INTO records VALUES (?, ?, ?, ?)').run(creature, ((last?.version as number) ?? 0) + 1, Math.round(at), text);
  }
  /** When somebody first lived here. */
  firstSeen(creature: string): number | undefined {
    return (this.db.prepare('SELECT MIN(at) AS at FROM records WHERE creature = ?').get(creature)?.at as number | null) ?? undefined;
  }
  settingChanged(at: number, setting: string, was: unknown, became: unknown): void {
    this.db.prepare('INSERT INTO changes (at, setting, was, became) VALUES (?, ?, ?, ?)').run(Math.round(at), setting, JSON.stringify(was), JSON.stringify(became));
  }
  /** Every setting that the owner has ever changed. */
  touched(): Set<string> {
    return new Set(this.db.prepare('SELECT DISTINCT setting FROM changes').all().map((r) => r.setting as string));
  }
  /** The latest events, oldest first; only those with this creature in them, if one is named. */
  latest(most: number, who?: string): WorldEvent[] {
    const rows = who
      ? this.db.prepare("SELECT event FROM events WHERE who = ? OR event LIKE ? ORDER BY number DESC LIMIT ?").all(who, `%"whom":"${who}"%`, most)
      : this.db.prepare('SELECT event FROM events ORDER BY number DESC LIMIT ?').all(most);
    return rows.map((r) => JSON.parse(r.event as string) as WorldEvent).reverse();
  }

  /** The few events of these kinds since then, oldest first. */
  ofKinds(kinds: readonly EventKind[], since: number): WorldEvent[] {
    const rows = this.db.prepare(`SELECT event FROM events WHERE at > ? AND kind IN (${kinds.map(() => '?').join(', ')}) ORDER BY number`).all(since, ...kinds);
    return rows.map((r) => JSON.parse(r.event as string) as WorldEvent);
  }
  /** Everything after this event, oldest first; at most the last fifty thousand. */
  after(number: number): WorldEvent[] {
    const rows = this.db.prepare('SELECT event FROM events WHERE number > ? ORDER BY number DESC LIMIT 50000').all(number);
    return rows.map((r) => JSON.parse(r.event as string) as WorldEvent).reverse();
  }

  // ---- copies ----
  private copies(): string[] {
    return fs.readdirSync(path.join(this.folder, 'copies')).filter((f) => /^world-\d{4}-\d\d-\d\d\.sqlite$/.test(f)).sort();
  }
  lastCopy(): number | undefined {
    const last = this.copies().at(-1);
    return last === undefined ? undefined : Math.round(fs.statSync(path.join(this.folder, 'copies', last)).mtimeMs);
  }
  /** One copy for each day, such as `2026-12-23`. */
  copy(day: string): boolean {
    if (!/^\d{4}-\d\d-\d\d$/.test(day)) throw new Error(`${day} is not a day`);
    const file = path.join(this.folder, 'copies', `world-${day}.sqlite`);
    if (fs.existsSync(file)) return false;
    copyInto(this.db, file);
    copyInto(this.spending, path.join(this.folder, 'copies', 'spending.sqlite')); // one is enough: it is only ever added to
    // The eggs in reserve and what they cost. One copy is enough: files are only ever added there.
    const studio = path.join(this.folder, 'studio');
    if (fs.existsSync(studio)) fs.cpSync(studio, path.join(this.folder, 'copies', 'studio'), { recursive: true, filter: (f) => !/[/\\]busy$|\.new$/.test(f) });
    for (const old of this.copies().slice(0, -COPIES)) fs.rmSync(path.join(this.folder, 'copies', old));
    return true;
  }
  /**
   * Call it before the world is changed by new code: if other code was here last, there is a copy of how that left it. `mark` is
   * different for different code. Gives the name of the copy, or null if none was needed.
   */
  copyBefore(mark: string, now: number): string | null {
    const known = this.db.prepare('SELECT mark FROM code').get()?.mark;
    if (known === mark) return null;
    let name: string | null = null;
    if (this.db.prepare('SELECT 1 FROM state').get()) {
      const old = fs.readdirSync(path.join(this.folder, 'copies')).filter((f) => /^before-.*\.sqlite$/.test(f)).sort();
      name = `before-${stamp(now)}.sqlite`;
      copyInto(this.db, path.join(this.folder, 'copies', name));
      for (const f of old.slice(0, -(BEFORE - 1))) fs.rmSync(path.join(this.folder, 'copies', f));
    }
    this.db.prepare('INSERT INTO code VALUES (1, ?) ON CONFLICT (one) DO UPDATE SET mark = excluded.mark').run(mark);
    return name;
  }
  close(): void {
    this.spending.close();
    this.db.close();
  }
}
/** The whole file as it is now. Written under another name first, so a copy is whole or not there. */
export function copyInto(db: DatabaseSync, file: string): void {
  fs.rmSync(`${file}.new`, { force: true });
  db.prepare('VACUUM INTO ?').run(`${file}.new`);
  fs.renameSync(`${file}.new`, file);
}
/** Such as `2026-12-24T10-30-05`, for the name of a file. */
export const stamp = (at: number) => new Date(at).toISOString().slice(0, 19).replaceAll(':', '-');
