// Saves a real piece of life as a `Recording`, for building the page without a server.
//
//   node world/tools/record.ts FILE --about "Ten minutes of ..." [--minutes 10] [--seed 1] [--hour 10] [--with selvedge] [--dice]
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { must } from '../../shared/check.ts';
import { Recording } from '../../shared/messages.ts';
import { makeLife } from '../begin.ts';
import { rollScene } from '../dice/roll.ts';
import { ownerWatches } from '../owner.ts';
import { advance } from '../run.ts';
import { startScene } from '../scenes.ts';
import { MINUTE } from '../state.ts';
import { welcome } from '../welcome.ts';

const { values: ask, positionals: [file] } = parseArgs({
  allowPositionals: true,
  options: { about: { type: 'string' }, minutes: { type: 'string', default: '10' }, seed: { type: 'string', default: '1' }, hour: { type: 'string', default: '10' }, place: { type: 'string', default: 'corner' }, with: { type: 'string', multiple: true, default: [] }, dice: { type: 'boolean', default: false } },
});
if (!file || !ask.about) {
  console.error('usage: node world/tools/record.ts FILE --about "What it shows"');
  process.exit(2);
}
const life = makeLife({ now: Date.UTC(2027, 0, 1, Number(ask.hour)), seed: Number(ask.seed), place: ask.place, creatures: ['steepwell', ...ask.with!] });
const w = life.world;
if (ask.dice) life.onScene = (situation) => void startScene(life, rollScene(situation, w.count.scene + 1));
ownerWatches(life, true);
const first = welcome(w, 'page-1', 'act');
w.count.news = first.number;
advance(life, w.now + Number(ask.minutes) * MINUTE);
const recording = must(Recording, JSON.parse(JSON.stringify({ about: ask.about, news: [first, ...life.news] })), file);
// One line for each news: short, and still possible to read and compare.
fs.writeFileSync(file, `{\n"about": ${JSON.stringify(recording.about)},\n"news": [\n${recording.news.map((n) => JSON.stringify(n)).join(',\n')}\n]\n}\n`);
console.log(`${file}: ${recording.news.length} news, ${(fs.statSync(file).size / 1024).toFixed(0)} kB`);
