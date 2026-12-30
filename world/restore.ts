// Puts a copy of the world back. By hand this goes wrong easily: `world.sqlite` has companions (-wal, -shm) that belong to the
// old file, and a server that is running would write into the new one. The tool for the owner is tools/restore.ts.
//
// What does NOT go back, because it is no part of the world:
//   - what was spent (spending.sqlite, studio/spending.jsonl), and the money settings with the pause switch;
//   - the owner's key, and the eggs that the studio has finished.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { carryOver } from '../mind/money.ts';
import type { World } from './state.ts';
import { Refused, copyInto, openAlone, stamp } from './store.ts';

export type Copy = { name: string; at: number; who: string[] }; // at: the time in that world

const worldIn = (db: DatabaseSync) => JSON.parse(db.prepare('SELECT world FROM state').get()!.world as string) as World;
const inCopies = (folder: string, name: string) => path.join(folder, 'copies', name);

/** Reads a copy without changing it. Throws if it is damaged or no world at all. */
function look(folder: string, name: string): Copy {
  const db = new DatabaseSync(inCopies(folder, name), { readOnly: true });
  try {
    const { integrity_check: found } = db.prepare('PRAGMA integrity_check').get()!;
    if (found !== 'ok') throw new Error(String(found));
    const world = worldIn(db);
    return { name, at: world.now, who: world.creatures.map((c) => c.record.name) };
  } finally {
    db.close();
  }
}
/** Every copy that can be put back, the newest world first. */
export function copiesIn(folder: string): Copy[] {
  const names = fs.existsSync(path.join(folder, 'copies')) ? fs.readdirSync(path.join(folder, 'copies')).filter((f) => /^(world|before|replaced|fetched)-.*\.sqlite$/.test(f)) : [];
  return names
    .flatMap((name) => {
      try {
        return [look(folder, name)];
      } catch {
        return []; // damaged: better not offered
      }
    })
    .sort((a, b) => b.at - a.at);
}

/** Puts this copy in the place of the world, and gives the name under which the world of now is kept. */
export function restore(folder: string, name: string, clock: number): { copy: Copy; kept: string | null } {
  if (path.basename(name) !== name || !fs.existsSync(inCopies(folder, name))) throw new Refused(`There is no copy named ${name}.`);
  let copy: Copy;
  try {
    copy = look(folder, name);
  } catch (error) {
    throw new Refused(`The copy ${name} is damaged (${(error as Error).message}). Nothing was changed.`);
  }
  const file = path.join(folder, 'world.sqlite'), next = `${file}.new`, companions = [`${file}-wal`, `${file}-shm`];
  fs.rmSync(next, { force: true });
  fs.copyFileSync(inCopies(folder, name), next);

  // Only if the whole folder was lost: what was spent comes back from its own copy.
  const spending = path.join(folder, 'spending.sqlite');
  if (!fs.existsSync(spending) && fs.existsSync(inCopies(folder, 'spending.sqlite'))) fs.copyFileSync(inCopies(folder, 'spending.sqlite'), spending);

  let now: DatabaseSync | null = null, kept: string | null = null;
  if (fs.existsSync(file)) {
    // First the files just as they lie there: if the world of now cannot be read, opening it may already change something.
    const raw = `broken-${stamp(clock)}.sqlite`, files = ['', '-wal', '-shm'].filter((end) => fs.existsSync(file + end));
    const forget = () => files.forEach((end) => fs.rmSync(inCopies(folder, raw + end), { force: true }));
    for (const end of files) fs.copyFileSync(file + end, inCopies(folder, raw + end));
    try {
      now = openAlone(file); // stays ours until the new one is in its place
      keepMoney(folder, now, next, clock);
      kept = `replaced-${stamp(clock)}.sqlite`;
      copyInto(now, inCopies(folder, kept));
      now.exec('PRAGMA journal_mode = DELETE'); // takes in -wal and removes both companions
      forget();
    } catch (error) {
      now?.close();
      now = null;
      if (error instanceof Refused) {
        forget();
        fs.rmSync(next);
        throw error;
      }
      kept = raw; // it cannot be read, and that may be why a copy is wanted
    }
  }
  for (const f of companions) fs.rmSync(f, { force: true });
  fs.renameSync(next, file); // in one step: there is always a world, the old one or the new one
  now?.close();
  return { copy, kept };
}
function keepMoney(folder: string, now: DatabaseSync, next: string, clock: number): void {
  const spending = new DatabaseSync(path.join(folder, 'spending.sqlite'));
  carryOver(now, spending); // if the new code never ran here, all of it is still in the old world
  spending.close();
  if (!now.prepare('SELECT 1 FROM state').get()) return;
  const db = new DatabaseSync(next), { money } = worldIn(now).settings, world = worldIn(db), was = world.settings.money;
  if (JSON.stringify(money) !== JSON.stringify(was)) {
    world.settings.money = money;
    db.prepare('UPDATE state SET world = ?').run(JSON.stringify(world));
    db.prepare('INSERT INTO changes (at, setting, was, became) VALUES (?, ?, ?, ?)').run(Math.round(clock), 'money', JSON.stringify(was), JSON.stringify(money));
  }
  db.close();
}
