// Writes the voices that the owner tuned into a saved world. Stop the home first; while it runs, this refuses.
//
//   node world/tools/tune-voices.ts voice-tune/settings.json --data data
//
// The world as it was is kept among the copies first (node world/tools/restore.ts puts it back).
import path from 'node:path';
import { parseArgs } from 'node:util';
import { Refused } from '../store.ts';
import { tuneSaved } from '../tune-voices.ts';

const { values: { data }, positionals: [settings] } = parseArgs({ allowPositionals: true, options: { data: { type: 'string' } } });
if (!settings || !data) {
  console.error('usage: node world/tools/tune-voices.ts SETTINGS.json --data FOLDER');
  process.exit(2);
}
try {
  const { copy, done, missing } = tuneSaved(path.resolve(data), path.resolve(settings), Date.now());
  console.log(`The world as it was is kept as ${path.join(data, 'copies', copy)}.`);
  for (const { name, records } of done) console.log(`${name}: tuned (${records} record${records === 1 ? '' : 's'})`);
  if (missing.length) console.log(`Not found in this world, so left out: ${missing.join(', ')}`);
} catch (error) {
  if (!(error instanceof Refused)) throw error;
  console.error(`Nothing was changed. ${error.message}`);
  process.exit(1);
}
