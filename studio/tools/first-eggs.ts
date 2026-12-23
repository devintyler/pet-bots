// Makes the first real eggs with Opus. THIS COSTS MONEY, so it needs the owner's go first: read studio/PROMPTS.md.
//
//   node studio/tools/first-eggs.ts                             says what it would do; free
//   node studio/tools/first-eggs.ts --model NAME --paid         does it: at most $3, no matter how often it is started
//
//   --model NAME      the exact name of the model; the locks count with the price in limits.ts, so it must be that model's
//   --folder FOLDER   where the eggs are kept (data/studio of this checkout)
//   --with FILE       a creature file of somebody who lives there already (can be given more than once)
//
// It says nothing about who is in the eggs: that is a surprise. Whoever peeks into the folder spoils it.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import { startingSettings } from '../../shared/settings.ts';
import { Incubator } from '../incubator.ts';
import { FIRST, FIRST_EGGS_CAP, PRICE } from '../limits.ts';
import { Opus, readKey } from '../model.ts';
import { FilePurse } from '../money.ts';
import { firefoxStudio } from '../studio.ts';
import { promptsPage } from './prompts-page.ts';

const { values: ask } = parseArgs({ options: { paid: { type: 'boolean', default: false }, model: { type: 'string' }, folder: { type: 'string' }, with: { type: 'string', multiple: true, default: [] } } });
const folder = path.resolve(ask.folder ?? path.join(import.meta.dirname, '../../data/studio'));
const stop = (why: string): never => (console.error(why), process.exit(2));

if (fs.readFileSync(new URL('../PROMPTS.md', import.meta.url), 'utf8') !== promptsPage()) stop('PROMPTS.md does not show what would be sent. Make it again, and let the owner read it.');
// The owner's limits can only be lower than these, never higher.
const start = startingSettings().money;
const purse = new FilePurse(path.join(folder, 'spending.jsonl'), () => ({ ...start, perDay: FIRST_EGGS_CAP, perCreature: 1 }), { cap: FIRST_EGGS_CAP });
console.log(`${FIRST} eggs into ${folder}. At most $${FIRST_EGGS_CAP.toFixed(2)} in all, $${purse.spent().ever.toFixed(2)} of it is used. Counted with $${PRICE.input} in and $${PRICE.output} out for a million tokens.`);
if (!ask.paid) stop('Nothing was asked and nothing was spent. It needs the owner\'s go, and then: --model NAME --paid');
if (!ask.model) stop('Which model? --model NAME');
if (!ask.folder && folder.includes(`${path.sep}worktrees${path.sep}`)) stop('This checkout is a worktree and will be removed, and the eggs with it. Run it in the main checkout, or name a --folder.');

const neighbours = ask.with!.map((f) => must(CreatureFile, JSON.parse(fs.readFileSync(f, 'utf8')), f).record);
const incubator = new Incubator({ folder, model: new Opus(ask.model!, readKey()), studio: firefoxStudio, purse, log: (line) => console.log(line) });
incubator.tend({ given: [], residents: neighbours });
await incubator.working;
const ready = incubator.shelf([]).length;
console.log(`${ready} of ${FIRST} eggs are ready. Spent so far: $${purse.spent().ever.toFixed(2)}.`);
if (ready < FIRST) {
  console.log('Not finished. Start it again to go on where it stopped.');
  process.exitCode = 1;
}
