// Writes what the owner set on the voice tuning page into the creatures of a saved world, as `voice.tuned`. A creature
// keeps several records (as it is now, as it hatched, what hangs in its wardrobe): all of them get it, or an older one
// would bring the old voice back. The tool is tools/tune-voices.ts.
import fs from 'node:fs';
import path from 'node:path';
import { check } from '../shared/check.ts';
import { Tuned } from '../shared/creature.ts';
import { FORMAT } from '../shared/messages.ts';
import type { World } from './state.ts';
import { Refused, copyInto, openAlone, stamp } from './store.ts';

/** `voice-tune/settings.json`: only its `game:` entries are about creatures in a saved world. The page says `tune` for `melody`. */
export function tunedFrom(settings: unknown): Map<string, Tuned> {
  const all = new Map<string, Tuned>();
  for (const [key, knobs] of Object.entries((settings as { creatures?: object } | null)?.creatures ?? {})) {
    if (!key.startsWith('game:')) continue;
    const { tune, ...same } = knobs as Record<string, unknown>;
    const read = check(Tuned, { ...same, melody: tune });
    if (!read.ok) throw new Refused(`The settings of ${key} are not right: ${read.problems.join('; ')}`);
    all.set(key.slice('game:'.length), read.value);
  }
  return all;
}

/** Gives every record found in here the setting, however deep it lies. Returns how many. */
function give(where: unknown, tuned: Tuned | undefined): number {
  if (!where || typeof where !== 'object') return 0;
  const voice = (where as { voice?: { kind?: unknown; tuned?: Tuned } }).voice;
  if (voice && typeof voice === 'object' && typeof voice.kind === 'string') {
    if (tuned) voice.tuned = { ...tuned };
    else delete voice.tuned;
    return 1;
  }
  // `friend` in growth is a picture of somebody else's record.
  return Object.entries(where).reduce<number>((n, [key, inside]) => n + (key === 'friend' ? 0 : give(inside, tuned)), 0);
}

/**
 * Gives every record of one creature the setting (none: takes it away), also a form that is on its way to it. Null if nobody
 * of that id is or was here.
 */
export function everyRecord(world: World, id: string, tuned: Tuned | undefined): { name: string; records: number } | null {
  const f = world.forms;
  const living = world.creatures.find((c) => c.id === id) ?? (f?.wrapped?.creature.id === id ? f.wrapped.creature : undefined) ?? world.left?.find((l) => l.creature.id === id)?.creature;
  if (!living) return null;
  const coming = [
    f?.turning?.who === id && f.turning.file,
    f?.wrapped?.creature.id === id && f.wrapped.file,
    ...(f?.matching?.files.filter((_, i) => f.matching!.who[i] === id) ?? []),
    ...(f?.order?.records.filter((_, i) => f.order!.who[i] === id) ?? []),
  ];
  return { name: living.record.name, records: give(living, tuned) + give(coming, tuned) };
}

export type Done = { id: string; name: string; records: number };
/** Changes the world it is given. Creatures that are not named keep what they have. */
export function tune(world: World, settings: Map<string, Tuned>): Done[] {
  const done: Done[] = [];
  for (const [id, tuned] of settings) {
    const given = everyRecord(world, id, tuned);
    if (!given) continue;
    // What was set on the tuning page is now how its voice is.
    const c = world.creatures.find((x) => x.id === id);
    if (c) delete c.voiceWas;
    done.push({ id, ...given });
  }
  return done;
}

/**
 * Does it to the world saved in `folder`, while no server has it open, and keeps a copy of how it was first. The copy can
 * be put back with tools/restore.ts.
 */
export function tuneSaved(folder: string, settingsFile: string, clock: number): { copy: string; done: Done[]; missing: string[] } {
  const settings = tunedFrom(JSON.parse(fs.readFileSync(settingsFile, 'utf8')));
  const file = path.join(folder, 'world.sqlite');
  if (!fs.existsSync(file)) throw new Refused(`There is no saved world in ${folder}.`);
  const db = openAlone(file);
  try {
    const world = JSON.parse(db.prepare('SELECT world FROM state').get()!.world as string) as World & { madeBy?: number };
    if ((world.madeBy ?? 0) > FORMAT) throw new Refused(`The world was saved by newer code (format ${world.madeBy}, this code knows ${FORMAT}).`);
    const done = tune(world, settings);
    const copy = `replaced-voices-${stamp(clock)}.sqlite`; // a name that tools/restore.ts offers and never clears away
    fs.mkdirSync(path.join(folder, 'copies'), { recursive: true, mode: 0o700 });
    copyInto(db, path.join(folder, 'copies', copy));
    // Format 19 from here on, so that older code, which does not know `tuned`, will not take this world.
    db.prepare('UPDATE state SET world = ?').run(JSON.stringify({ ...world, madeBy: FORMAT }));
    return { copy, done, missing: [...settings.keys()].filter((id) => !done.some((d) => d.id === id)) };
  } finally {
    db.close();
  }
}
