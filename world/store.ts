// The saved world: one SQLite file. Events are only ever added (the file itself refuses anything else), and the state
// beside them is always the one that belongs to the last event, because both are written in one go.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { CreatureRecord } from '../shared/creature.ts';
import type { EventKind, WorldEvent } from '../shared/event.ts';
import type { World } from './state.ts';

const COPIES = 14; // nightly copies that are kept

export class Store {
  folder: string;
  db: DatabaseSync;
  constructor(folder: string) {
    this.folder = folder;
    fs.mkdirSync(path.join(folder, 'copies'), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path.join(folder, 'world.sqlite'));
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS state (one INTEGER PRIMARY KEY CHECK (one = 1), at INTEGER NOT NULL, world TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS events (number INTEGER PRIMARY KEY, at INTEGER NOT NULL, kind TEXT NOT NULL, who TEXT, event TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS events_at ON events (at);
      CREATE TABLE IF NOT EXISTS records (creature TEXT NOT NULL, version INTEGER NOT NULL, at INTEGER NOT NULL, record TEXT NOT NULL, PRIMARY KEY (creature, version));
      CREATE TABLE IF NOT EXISTS changes (number INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, setting TEXT NOT NULL, was TEXT NOT NULL, became TEXT NOT NULL);
      ${['events', 'records', 'changes'].flatMap((t) => ['UPDATE', 'DELETE'].map((what) => `CREATE TRIGGER IF NOT EXISTS ${t}_${what} BEFORE ${what} ON ${t} BEGIN SELECT RAISE(ABORT, 'history is only ever added to'); END;`)).join('\n')}
    `);
  }
  load(): World | null {
    const row = this.db.prepare('SELECT world FROM state').get();
    if (!row) return null;
    const world = JSON.parse(row.world as string) as World;
    if (world.version !== 1) throw new Error(`the saved world has version ${world.version}, and this code reads version 1`);
    return world;
  }
  save(world: World, events: WorldEvent[]): void {
    this.together(() => {
      const add = this.db.prepare('INSERT INTO events (number, at, kind, who, event) VALUES (?, ?, ?, ?, ?)');
      for (const e of events) add.run(e.number, e.when, e.kind, e.who ?? e.whom ?? null, JSON.stringify(e));
      this.db.prepare('INSERT INTO state VALUES (1, ?, ?) ON CONFLICT (one) DO UPDATE SET at = excluded.at, world = excluded.world').run(Math.round(world.now), JSON.stringify(world));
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
  /** One copy for each day, such as `2026-12-23`. Written under another name first, so a copy is whole or not there. */
  copy(day: string): boolean {
    if (!/^\d{4}-\d\d-\d\d$/.test(day)) throw new Error(`${day} is not a day`);
    const file = path.join(this.folder, 'copies', `world-${day}.sqlite`);
    if (fs.existsSync(file)) return false;
    fs.rmSync(`${file}.new`, { force: true });
    this.db.prepare('VACUUM INTO ?').run(`${file}.new`);
    fs.renameSync(`${file}.new`, file);
    // The eggs in reserve and what they cost. One copy is enough: files are only ever added there.
    const studio = path.join(this.folder, 'studio');
    if (fs.existsSync(studio)) fs.cpSync(studio, path.join(this.folder, 'copies', 'studio'), { recursive: true, filter: (f) => !/[/\\]busy$|\.new$/.test(f) });
    for (const old of this.copies().slice(0, -COPIES)) fs.rmSync(path.join(this.folder, 'copies', old));
    return true;
  }
  close(): void {
    this.db.close();
  }
}
