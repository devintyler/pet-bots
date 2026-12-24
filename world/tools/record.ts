// Saves a real piece of life as a `Recording`, for building the page without a server.
//
//   node world/tools/record.ts FILE --about "Ten minutes of ..." [--minutes 10] [--seed 1] [--hour 10] [--with selvedge] [--dice]
//   ... --egg thunderpuff        an egg lies in the nest, and is tapped after eight seconds
//   ... --goodbye beware         you say goodbye to somebody after four seconds
//   ... --area cave              everybody begins in the cave, and that is where you look
//   ... --after 300              begins five minutes into its life
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { must } from '../../shared/check.ts';
import { Recording } from '../../shared/messages.ts';
import { loadCreature, makeLife } from '../begin.ts';
import { rollScene } from '../dice/roll.ts';
import { openEgg, tendNest } from '../eggs.ts';
import { sayGoodbye } from '../farewell.ts';
import { ownerWatches } from '../owner.ts';
import { advance } from '../run.ts';
import { startScene } from '../scenes.ts';
import { MINUTE, SECOND, somewhere } from '../state.ts';
import { areaAt } from '../../shared/place.ts';
import { freeSpot } from '../walk.ts';
import { welcome } from '../welcome.ts';

const { values: ask, positionals: [file] } = parseArgs({
  allowPositionals: true,
  options: { area: { type: 'string' }, about: { type: 'string' }, minutes: { type: 'string', default: '10' }, seed: { type: 'string', default: '1' }, hour: { type: 'string', default: '10' }, place: { type: 'string', default: 'home/places/glade-deep.json' }, with: { type: 'string', multiple: true, default: [] }, dice: { type: 'boolean', default: false }, egg: { type: 'string' }, goodbye: { type: 'string' }, after: { type: 'string', default: '0' } },
});
if (!file || !ask.about) {
  console.error('usage: node world/tools/record.ts FILE --about "What it shows"');
  process.exit(2);
}
const life = makeLife({ now: Date.UTC(2027, 0, 1, Number(ask.hour)), seed: Number(ask.seed), place: ask.place, creatures: ['steepwell', ...ask.with!] });
const w = life.world;
if (ask.dice) life.onScene = (situation) => void startScene(life, rollScene(situation, w.count.scene + 1));
ownerWatches(life, true, ask.area);
if (ask.area) for (const c of w.creatures) c.at = freeSpot(w.place, somewhere(w, w.place.points.filter((p) => areaAt(w.place, p.at.x)?.id === ask.area)[0].at.x), w.creatures.map((o) => ({ ...o.at, r: 0.7, flat: 2 })));
if (ask.egg) {
  const creature = loadCreature(ask.egg);
  w.settings.world.creatures = Math.max(w.settings.world.creatures, w.creatures.length + 1);
  w.nest = { egg: { id: 'egg-1', creature }, given: [creature.id], foundAt: w.now, hatchedAt: null, stretch: 1 };
  tendNest(life, () => []);
  life.news = [];
}
// Life before the recording begins, for instance until something worth seeing is near.
advance(life, w.now + Number(ask.after) * SECOND);
life.news = [];
const first = welcome(life, 'page-1', 'act');
w.count.news = first.number;
const until = w.now + Number(ask.minutes) * MINUTE;
if (ask.egg) {
  advance(life, w.now + 8 * SECOND);
  openEgg(life, 'egg-1');
}
if (ask.goodbye) {
  advance(life, w.now + 4 * SECOND);
  sayGoodbye(life, ask.goodbye);
}
advance(life, until);
const recording = must(Recording, JSON.parse(JSON.stringify({ about: ask.about, news: [first, ...life.news] })), file);
// One line for each news: short, and still possible to read and compare.
fs.writeFileSync(file, `{\n"about": ${JSON.stringify(recording.about)},\n"news": [\n${recording.news.map((n) => JSON.stringify(n)).join(',\n')}\n]\n}\n`);
console.log(`${file}: ${recording.news.length} news, ${(fs.statSync(file).size / 1024).toFixed(0)} kB`);
