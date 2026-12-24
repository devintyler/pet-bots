// Puts together who writes the scenes, where the eggs come from, and what may be spent. The only place in `world/` that
// knows of models, and the only one that decides whether they are real. Without `paid`, nothing in here can cost money:
// no key is read, and no code that could call a model is even loaded.
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ModelName, Settings } from '../shared/settings.ts';
import type { Asker } from '../mind/ask/question.ts';
import { Mind } from '../mind/mind.ts';
import { MODELS } from '../mind/models.ts';
import { Ledger, carryOver } from '../mind/money.ts';
import { pretend } from '../mind/pretend/model.ts';
import type { Incubator } from '../studio/incubator.ts';
import type { Model } from '../studio/model.ts';
import type { Studio } from '../studio/studio.ts';
import type { Tailor } from '../studio/tailor.ts';
import { FilePurse } from '../studio/money.ts';
import { Shelf } from '../studio/shelf.ts';
import type { ServerOptions } from './server.ts';
import { MINUTE } from './state.ts';
import type { World } from './state.ts';
import type { Store } from './store.ts';

/** What the server may pay for. `scenes`: everyday scenes and the look back at night. `away`: what happens
 * while nobody watches; `wishes`: things to wish for, thought up by a model. Both go with `scenes`. `eggs`: new creatures by Opus.
 * `forms`: new forms by Opus for those who live here. */
export const PAYABLE = ['scenes', 'away', 'wishes', 'eggs', 'forms'] as const;
export type Payable = (typeof PAYABLE)[number];

export type Choice = {
  paid: readonly Payable[];
  keys: string; // the .env file. It is read only for what is paid
  store: Store;
  world: World;
  clock?: () => number;
  offset?: (at: number) => number; // minutes that the clock on the wall is ahead of UTC
  models?: Partial<Record<ModelName, Asker>>; // for tests: instead of the real ones
  practice?: boolean; // forms by a pretend model: free, and only for a home of its own, never the owner's (main.ts sees to that)
  drawing?: { model: Model; studio: Studio }; // for tests: who designs forms, and draws them
};
export const wallOffset = (at: number) => -new Date(at).getTimezoneOffset();

export async function connect({ paid, keys, store, world, clock = Date.now, offset = wallOffset, models, practice = false, drawing }: Choice): Promise<Pick<ServerOptions, 'mind' | 'away' | 'wishes' | 'shelf' | 'incubator' | 'tailor' | 'spending'> & { purse: FilePurse }> {
  const settings = (): Settings => world.settings;
  const folder = path.join(store.folder, 'studio');

  // Two logs, one budget: scenes and nights are written down in data/spending.sqlite, new creatures in data/studio/. Each lock
  // counts what the other log holds. Neither is part of the saved world, so a copy that is put back forgets nothing.
  carryOver(store.db, store.spending);
  const purse: FilePurse = new FilePurse(path.join(folder, 'spending.jsonl'), () => {
    const { money } = settings(), { day, month } = ledger.own;
    return { ...money, perDay: money.perDay - day, perMonth: money.perMonth - month };
  }, { clock });
  const wall = () => new Date(clock() + offset(clock()) * MINUTE);
  const ledger = new Ledger(store.spending, () => settings().money, wall, Infinity, () => purse.spent());

  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  let mind: Mind;
  if (paid.includes('scenes')) {
    models ??= (await import('../mind/ask/real.ts')).realModels(keys);
    mind = new Mind({ db: store.db, settings, clock, offset, seed, models, purse: { db: store.spending }, elsewhere: () => purse.spent(), called: () => world.called });
  } else {
    // The pretend model keeps its memory and its play money to itself: nothing of it may stay in the creatures' heads, or
    // in the spending log, when a real one takes over.
    const play = pretend(seed, { clock });
    mind = new Mind({ db: new DatabaseSync(':memory:'), settings, clock, offset, seed, models: { haiku: play, deepseek: play }, called: () => world.called });
  }

  let incubator: Incubator | undefined;
  if (paid.includes('eggs')) {
    const [{ Incubator }, { Opus, readKey }, { firefoxStudio }] = await Promise.all([import('../studio/incubator.ts'), import('../studio/model.ts'), import('../studio/studio.ts')]);
    incubator = new Incubator({ folder, purse, studio: firefoxStudio, model: new Opus(MODELS.opus.model, readKey(keys)), clock, log: (line) => console.log(line) });
  }
  let tailor: Tailor | undefined;
  if (paid.includes('forms') || practice) {
    const [{ Tailor }, { firefoxStudio }] = await Promise.all([import('../studio/tailor.ts'), import('../studio/studio.ts')]);
    let model = drawing?.model;
    if (!model && practice) model = new (await import('../studio/pretend-forms.ts')).PretendTailor({ seed });
    if (!model) {
      const { Opus, readKey } = await import('../studio/model.ts');
      model = new Opus(MODELS.opus.model, readKey(keys));
    }
    // What a pretend model "costs" is not written down beside the real money.
    const own = practice ? new FilePurse(path.join(folder, 'practice.jsonl'), () => ({ ...settings().money, perDay: 1000, perMonth: 1000 }), { clock }) : purse;
    tailor = new Tailor({ folder, purse: own, studio: drawing?.studio ?? firefoxStudio, model, clock, log: (line) => console.log(line) });
  }
  const eggErrors = () => {
    const day = (at: number) => new Date(at + offset(at) * MINUTE).toISOString().slice(0, 10);
    return [...(incubator?.mistakes ?? []), ...(tailor?.mistakes ?? [])].filter((m) => day(m.at) === day(clock())).length;
  };
  return {
    mind,
    away: paid.includes('away') || !paid.includes('scenes'), // a real model needs a word of its own for this; the pretend one is free
    wishes: paid.includes('wishes'), // the pretend model has none: then they come from the list in making.ts
    purse,
    shelf: new Shelf(folder, clock),
    incubator,
    tailor,
    // Only real money, also while the pretend model plays.
    spending: () => ({ spentToday: ledger.today, spentThisMonth: ledger.thisMonth, modelErrorsToday: ledger.errorsToday + eggErrors(), resting: paid.includes('scenes') ? mind.health().resting : [] }),
  };
}
