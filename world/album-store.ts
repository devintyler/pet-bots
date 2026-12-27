// The kept moments on disk: `moments.sqlite` in the data folder. A file of its own, so that nothing that goes wrong with it
// can touch the saved world, and so that putting back an older world (restore.ts) does not lose what you have kept.
//
// What is kept of a moment: how things stood (a welcome) and the news that followed, packed with gzip. The place, which is
// the largest part and hardly ever changes, is stored once and shared.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { gunzipSync, gzipSync } from 'node:zlib';
import type { MomentCard, MomentKind } from '../shared/moments.ts';
import { choose } from './album-choose.ts';
import type { Ranked } from './album-choose.ts';
import { copyInto } from './store.ts';

/** How many days can be looked back through, today included. */
export const DAYS = 5;
const CANDIDATES = 200; // at most this many of one day are held until the day is over: a busy day has some forty
export const MOST_KEPT = 200;

export type Moment = Ranked & {
  day: number;
  line: string;
  faces: MomentCard['faces'];
  hour: number;
  cave: boolean;
  away: boolean;
  absence?: number; // it happened while you were away: since when
  kept: boolean;
  format: number; // of the news, so that old ones can still be read
  news: string[]; // each as JSON; the first is the welcome, without its place
  place: string; // as JSON
};
export type Row = Omit<Moment, 'news' | 'place'>;

const pack = (text: string) => gzipSync(text);
const unpack = (data: unknown) => gunzipSync(data as Uint8Array).toString('utf8');

export class AlbumStore {
  db: DatabaseSync;
  constructor(folder: string) {
    this.db = new DatabaseSync(path.join(folder, 'moments.sqlite'));
    // `auto_vacuum` has to be set before the first table: then the file shrinks again when old ones are cleared.
    this.db.exec(`
      PRAGMA auto_vacuum = INCREMENTAL; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA journal_size_limit = 1000000; PRAGMA busy_timeout = 100;
      CREATE TABLE IF NOT EXISTS moments (id TEXT PRIMARY KEY, day INTEGER NOT NULL, at INTEGER NOT NULL, kind TEXT NOT NULL, score REAL NOT NULL, kept INTEGER NOT NULL, row TEXT NOT NULL, place TEXT NOT NULL, news BLOB NOT NULL);
      CREATE TABLE IF NOT EXISTS places (mark TEXT PRIMARY KEY, data BLOB NOT NULL);
      CREATE TABLE IF NOT EXISTS about (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
    fs.chmodSync(path.join(folder, 'moments.sqlite'), 0o600);
  }
  get(key: string): string | undefined {
    return this.db.prepare('SELECT value FROM about WHERE key = ?').get(key)?.value as string | undefined;
  }
  set(key: string, value: string): void {
    this.db.prepare('INSERT INTO about VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(key, value);
  }
  add(m: Moment): void {
    const { news, place, ...row } = m;
    const mark = createHash('sha256').update(place).digest('hex').slice(0, 16);
    this.db.prepare('INSERT OR IGNORE INTO places VALUES (?, ?)').run(mark, pack(place));
    this.db.prepare('INSERT OR REPLACE INTO moments VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(m.id, m.day, m.at, m.kind, m.score, m.kept ? 1 : 0, JSON.stringify(row), mark, pack(`[${news.join(',')}]`));
    // A very busy day: the least of them go at once.
    const loose = this.rows('day = ? AND kept = 0', m.day);
    if (loose.length > CANDIDATES) {
      const stay = new Set(choose(loose).map((x) => x.id));
      const least = loose.filter((x) => !stay.has(x.id)).sort((a, b) => a.score - b.score || a.at - b.at);
      for (const x of least.slice(0, loose.length - CANDIDATES)) this.remove(x.id);
    }
  }
  /** What is known of them without unpacking: a damaged line is skipped. */
  rows(where = '1', ...values: (number | string)[]): Row[] {
    return this.db.prepare(`SELECT kept, row FROM moments WHERE ${where} ORDER BY at`).all(...values).flatMap((r) => {
      try {
        return [{ ...(JSON.parse(r.row as string) as Row), kept: !!r.kept }];
      } catch {
        return [];
      }
    });
  }
  /** The news and the place of one; null if it is not there. Throws if it is damaged. */
  read(id: string): { format: number; news: unknown[]; place: unknown } | null {
    const r = this.db.prepare('SELECT row, news, data FROM moments JOIN places ON places.mark = moments.place WHERE id = ?').get(id);
    if (!r) return null;
    return { format: (JSON.parse(r.row as string) as Row).format, news: JSON.parse(unpack(r.news)), place: JSON.parse(unpack(r.data)) };
  }
  keep(id: string, on: boolean): void {
    this.db.prepare('UPDATE moments SET kept = ? WHERE id = ?').run(on ? 1 : 0, id);
  }
  remove(id: string): void {
    this.db.prepare('DELETE FROM moments WHERE id = ?').run(id);
  }
  /**
   * Is it still one that would be shown if nobody had asked to keep it? A day that is not over still holds everything.
   */
  stays(id: string, today: number): boolean {
    const row = this.rows('id = ?', id)[0];
    if (!row || row.day <= today - DAYS) return false;
    if (row.day >= today) return true;
    const window = this.rows('kept = 1 OR day > ?', today - DAYS).map((m) => (m.id === id ? { ...m, kept: false } : m));
    return this.pick(window, today).some((m) => m.id === id);
  }
  /** The five best of each day of the window, all that are kept, which count for none of the five, and see `pick`. */
  shown(today: number): Row[] {
    return this.pick(this.rows('kept = 1 OR day > ?', today - DAYS), today);
  }
  /**
   * From the time you were away last (`back`), and the one that is going on (`away`), one is shown in any case, also if the
   * day had five better ones: the best of that time, until you are away for long again.
   */
  private pick(all: Row[], today: number): Row[] {
    const recent = all.filter((m) => m.day > today - DAYS);
    const out = [...new Set(recent.map((m) => m.day))].flatMap((day) => choose(recent.filter((m) => m.day === day && !m.kept)));
    out.push(...all.filter((m) => m.kept));
    for (const since of [this.get('away'), this.get('back')]) {
      if (!since) continue;
      const theirs = recent.filter((m) => m.absence === Number(since));
      if (theirs.length && !theirs.some((m) => out.includes(m))) out.push(choose(theirs, 1)[0]);
    }
    return out;
  }
  /** Clears what is over: older than the window, and of the days that are over all that is not shown. Kept ones stay. */
  clear(today: number): void {
    this.db.prepare('DELETE FROM moments WHERE kept = 0 AND day <= ?').run(today - DAYS);
    const stay = new Set(this.shown(today).map((m) => m.id));
    for (const m of this.rows('kept = 0 AND day < ?', today)) if (!stay.has(m.id)) this.remove(m.id);
    this.db.exec('DELETE FROM places WHERE mark NOT IN (SELECT place FROM moments); PRAGMA incremental_vacuum;');
  }
  copy(file: string): void {
    copyInto(this.db, file);
  }
  close(): void {
    this.db.close();
  }
}
export type { MomentKind };
