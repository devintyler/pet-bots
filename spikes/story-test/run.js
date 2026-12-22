// node run.js --practice   everything, with dice playing the models. Free.
// node run.js --paid       the real thing, and puts the page online at the end. At most $1 in total, however often
//                          it is started; a stopped run goes on where it was.
import './hooks.js';
import fs from 'node:fs';
import path from 'node:path';
import { ADDRESS, CAP, MODELS, WEB } from './settings.js';
import { Ledger, OverBudget } from './money.js';
import { DeepSeek, Fake, Haiku, readKey } from './models.js';
import { promptsFile } from './prompts-file.js';
import { build } from './publish.js';
const { SITUATIONS } = await import('./situations.js');
const { RECORDS } = await import('./cast.js');
const { rollScene } = await import('./dice.js');
const { Stopped, Writer } = await import('./write.js');

const HERE = import.meta.dirname,
  paid = process.argv.includes('--paid');
if (paid === process.argv.includes('--practice')) {
  console.log(`Say which:\n  node run.js --practice   free, dice instead of models\n  node run.js --paid       real, at most $${CAP}`);
  process.exit(1);
}
if (paid && fs.readFileSync(path.join(HERE, 'PROMPTS.md'), 'utf8') !== promptsFile()) {
  console.log('PROMPTS.md is not what would be sent. Make it again (node prompts-file.js), read it, then start this again.');
  process.exit(1);
}
const dir = path.join(HERE, paid ? 'out' : 'out-practice');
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
process.on('exit', () => fs.rmSync(lock, { force: true }));
for (const s of ['SIGINT', 'SIGTERM'])
  process.on(s, () => {
    console.log('\nStopped. Start it again to go on from here; a call that was under way counts at its worst case.');
    process.exit(130);
  });

const ledger = new Ledger(path.join(dir, 'spent.jsonl'));
const pretend = () => new Fake((user, n) => {
  const s = SITUATIONS.find((x) => user.includes(x.text));
  return rollScene(s, RECORDS, 9000 + n, 57);
});
try {
  const models = paid
    ? { deepseek: new DeepSeek(readKey(MODELS.deepseek.key)), haiku: new Haiku(readKey(MODELS.haiku.key)) }
    : { deepseek: pretend(), haiku: pretend() };
  await new Writer({ dir, models, ledger, records: RECORDS, situations: SITUATIONS, wait: paid ? 20000 : 0 }).run();
  console.log(`\nAll ${SITUATIONS.length} pairs are ready. ${paid ? 'Spent' : 'It would have cost'} $${ledger.spent.toFixed(3)}.`);
  if (paid) {
    build(WEB, dir);
    console.log(`Judge them here: ${ADDRESS}\nDo not look into ${dir} before that: it says who wrote what.`);
  }
} catch (e) {
  console.log(`\nStopped: ${e.message}\nSpent so far: $${ledger.spent.toFixed(3)}. What is finished is kept; starting again goes on from here.`);
  if (!(e instanceof Stopped || e instanceof OverBudget)) console.log(e.stack);
  process.exitCode = 1;
}
