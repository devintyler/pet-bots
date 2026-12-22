// node run.js --practice   everything, with dice instead of a model. Free.
// node run.js --paid       the real thing. Costs money, at most $8 in total, however often it is started.
import fs from 'node:fs';
import path from 'node:path';
import { CAP } from './settings.js';
import { Ledger, OverBudget } from './money.js';
import { FakeModel, RealModel, readKey } from './model.js';
import { Studio } from './studio.js';
import { Stopped, Writer } from './write.js';
import { promptsFile } from './prompts-file.js';
import { HERE } from './static.js';

const paid = process.argv.includes('--paid');
if (paid === process.argv.includes('--practice')) {
  console.log('Say which:\n  node run.js --practice   free, dice instead of a model\n  node run.js --paid       real, at most $' + CAP);
  process.exit(1);
}
if (paid && fs.readFileSync(path.join(HERE, 'PROMPTS.md'), 'utf8') !== promptsFile()) {
  console.log('PROMPTS.md is not what would be sent. Make it again (node prompts-file.js), read it, then start this again.');
  process.exit(1);
}
const dir = path.join(HERE, paid ? 'out' : 'out-fake');
if (!paid) fs.rmSync(dir, { recursive: true, force: true }); // practice always starts over
fs.mkdirSync(dir, { recursive: true });

// One run at a time: two would each count only their own calls.
const lock = path.join(dir, 'running');
try {
  fs.writeFileSync(lock, String(process.pid), { flag: 'wx' });
} catch {
  console.log(`Another run seems to be busy (process ${fs.readFileSync(lock, 'utf8')}). If it is not, delete ${lock}.`);
  process.exit(1);
}
const studio = new Studio(),
  tidy = async () => {
    fs.rmSync(lock, { force: true });
    await studio.close();
  };
for (const s of ['SIGINT', 'SIGTERM'])
  process.on(s, async () => {
    await tidy();
    console.log('\nStopped. Start it again to go on from here; a call that was under way counts at its worst case.');
    process.exit(130);
  });

const ledger = new Ledger(path.join(dir, 'spent.jsonl'));
try {
  await studio.open();
  await studio.draw({ name: 'Try', note: '', body: {}, colors: {} }); // fail here, before any money, if drawing does not work
  const model = paid ? new RealModel(readKey()) : new FakeModel(),
    eggs = await new Writer({ dir, model, studio, ledger, wait: paid ? 20000 : 0 }).run();
  const cut = eggs.filter((e) => e.cut).length;
  console.log(
    `\nAll ${eggs.length} creatures are ready${cut ? ` (${cut} had fewer looks than planned)` : ''}. ${paid ? 'Spent' : 'It would have cost'} $${ledger.spent.toFixed(2)}.` +
      `\nNow look at them: node ${path.relative(process.cwd(), path.join(HERE, 'serve.js'))}${paid ? '' : ' --practice'}`,
  );
} catch (e) {
  console.log(`\nStopped: ${e.message}\nSpent so far: $${ledger.spent.toFixed(2)}. What is finished is kept; starting again goes on from here.`);
  if (!(e instanceof Stopped || e instanceof OverBudget)) console.log(e.stack);
  process.exitCode = 1;
} finally {
  await tidy();
}
