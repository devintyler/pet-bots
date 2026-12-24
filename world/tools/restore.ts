// Puts a copy of the world back. Stop the home first; while it runs, this refuses.
//
//   node world/tools/restore.ts                    shows the copies, and changes nothing
//   node world/tools/restore.ts 2026-12-23         puts back the nightly copy of that day
//   node world/tools/restore.ts before-….sqlite    any other name from the list
//     --data FOLDER                                another folder than data/
//
// The world of now is kept among the copies, so this can be undone the same way. What was spent, the money limits and the
// owner's link stay as they are now.
import path from 'node:path';
import { parseArgs } from 'node:util';
import { copiesIn, restore } from '../restore.ts';
import { Refused } from '../store.ts';

const { values: { data }, positionals: [wanted] } = parseArgs({ allowPositionals: true, options: { data: { type: 'string', default: path.resolve(import.meta.dirname, '../../data') } } });
const day = (at: number) => new Date(at).toString().slice(0, 21);
if (!wanted) {
  const copies = copiesIn(data!);
  for (const { name, at, who } of copies) console.log(`${name.padEnd(36)} the world at ${day(at)}, with ${who.join(', ') || 'nobody'}`);
  console.log(copies.length ? '\nTo put one back: stop the home, then  node world/tools/restore.ts NAME' : `There are no copies in ${data}.`);
} else {
  try {
    const { copy, kept } = restore(data!, /^\d{4}-\d\d-\d\d$/.test(wanted) ? `world-${wanted}.sqlite` : wanted, Date.now());
    console.log(`Done. The world is back at ${day(copy.at)}, with ${copy.who.join(', ') || 'nobody'}. Start the home as always; it works out the time since.`);
    if (kept) console.log(`The world as it was a moment ago is kept as copies/${kept}.${kept.startsWith('broken') ? ' It could not be read, so the money settings are those of the copy: look at them in the admin panel.' : ''}`);
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    console.error(`Nothing was changed. ${error.message}`);
    process.exit(1);
  }
}
