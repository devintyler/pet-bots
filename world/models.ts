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
import { pretendTalk } from '../mind/pretend/talk.ts';
import { pretendRoom } from '../mind/pretend/room.ts';
import { Chooser } from '../mind/room.ts';
import { Talker } from '../mind/talk.ts';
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

/** What the server may pay for. `rooms`: Haiku says why a creature takes the colour of its room, once for each. `scenes`: everyday scenes and the look back at night. `away`: what happens
 * while nobody watches; `wishes`: things to wish for, thought up by a model. Both go with `scenes`. `eggs`: new creatures by Opus.
 * `forms`: new forms by Opus for those who live here. `talk`: Haiku answers when you talk with one at nine hearts. */
export const PAYABLE = ['scenes', 'away', 'wishes', 'eggs', 'forms', 'talk', 'rooms'] as const;
/**
 * A test home (`--test-hearts`) may pay for talking and for nothing else, so that the owner can hear real answers there; with these
 * limits of its own, in its own spending log, besides the day and the month of the settings. Dollars.
 */
export const TEST_TALK_MONEY = { perDay: 2, ever: 20 };
/**
 * Why a test home (`--test-hearts`) may not start so, or null. Hearts set by hand are for a home to try things in: never the running
 * game, which has the default data and port 8802; and nothing paid but talking (with its own small limits, TEST_TALK_MONEY).
 * (A folder called `data` is where the running game lives, in this checkout or in the main one.)
 */
export function testHomeRefused({ paid, data, home, port }: { paid: readonly string[]; data: string; home: string; port: number }): string | null {
  const own = path.resolve(data) !== path.resolve(home) && path.basename(path.resolve(data)) !== 'data' && port !== 8802;
  if (own && paid.every((p) => p === 'talk')) return null;
  return '--test-hearts needs a --data FOLDER of its own (not one called data), another port than the running game, and nothing paid but --paid talk.';
}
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
  testHome?: boolean; // `--test-hearts`: the pretend model talks there for free, and real talking has its own small limits
};
export const wallOffset = (at: number) => -new Date(at).getTimezoneOffset();

export async function connect({ paid, keys, store, world, clock = Date.now, offset = wallOffset, models, practice = false, drawing, testHome = false }: Choice): Promise<Pick<ServerOptions, 'mind' | 'away' | 'wishes' | 'shelf' | 'incubator' | 'tailor' | 'spending' | 'talk' | 'chooser'> & { purse: FilePurse }> {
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

  // Talking at nine hearts: Haiku only with `--paid talk`; in a test home without it, the pretend model, for nothing. Elsewhere
  // nobody talks (the card keeps its line to say something). The key is read only for this, and only Haiku is asked.
  let talk: Talker | undefined;
  if (paid.includes('talk')) {
    const ask = models?.haiku ?? (await import('../mind/ask/claude.ts')).claude((await import('../mind/ask/key.ts')).readKey('PETS_CLAUDE_KEY', keys));
    // A test home: its own small limits, also below the settings' day and month, so a slip there cannot spend much. And its own
    // log beside the world: a test home's world is often a copy, and what the real home spent must not count against it.
    const own = testHome ? new Ledger(new DatabaseSync(path.join(store.folder, 'test-talk.sqlite')), () => ({ ...settings().money, perDay: Math.min(settings().money.perDay, TEST_TALK_MONEY.perDay) }), wall, TEST_TALK_MONEY.ever) : ledger;
    talk = new Talker({ ask, ledger: own, clock });
  } else if (testHome) {
    talk = new Talker({ ask: pretendTalk(seed, { wait: 900 }), ledger: new Ledger(new DatabaseSync(':memory:'), () => settings().money, wall), clock });
  }

  // Why it takes that colour for its room: the same. Without `--paid rooms` the game has plain words of its own (world/choosing.ts).
  let chooser: Chooser | undefined;
  if (paid.includes('rooms')) {
    const ask = models?.haiku ?? (await import('../mind/ask/claude.ts')).claude((await import('../mind/ask/key.ts')).readKey('PETS_CLAUDE_KEY', keys));
    chooser = new Chooser({ ask, ledger, clock, wall });
  } else if (testHome) chooser = new Chooser({ ask: pretendRoom(seed, { wait: 900 }), ledger: new Ledger(new DatabaseSync(':memory:'), () => settings().money, wall), clock, wall });

  let incubator: Incubator | undefined;
  if (paid.includes('eggs')) {
    const [{ Incubator }, { Opus, readKey }, { firefoxStudio }] = await Promise.all([import('../studio/incubator.ts'), import('../studio/model.ts'), import('../studio/studio.ts')]);
    incubator = new Incubator({ folder, purse, studio: firefoxStudio, model: new Opus(MODELS.opus.model, readKey(keys)), clock, log: (line) => console.error(line) });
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
    tailor = new Tailor({ folder, purse: own, studio: drawing?.studio ?? firefoxStudio, model, clock, log: (line) => console.error(line) });
  }
  const eggErrors = () => {
    const day = (at: number) => new Date(at + offset(at) * MINUTE).toISOString().slice(0, 10);
    return [...(incubator?.mistakes ?? []), ...(tailor?.mistakes ?? [])].filter((m) => day(m.at) === day(clock())).length;
  };
  return {
    mind,
    talk,
    chooser,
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
