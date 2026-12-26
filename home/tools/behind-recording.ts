// Writes home/recordings/behind.json: creatures that stand and walk behind things, in the glade and in the cave, for looking
// at the see-through windows (home/through.ts). One of them hides, and one naps in a burrow: those two stay unseen.
//   node home/tools/behind-recording.ts
// Glade: one goes to and fro behind the blossom tree, one stands behind the toadstool, one sits in the hollow of the old tree,
// one hides behind the bush, and an egg lies behind the blossom tree. Cave (&area=cave): the burrows, the boulder, the crystals.
import fs from 'node:fs';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import { FORMAT, Recording } from '../../shared/messages.ts';
import { Place } from '../../shared/place.ts';
import type { Spot } from '../../shared/place.ts';
import { startingSettings } from '../../shared/settings.ts';
import { walkSeconds } from '../../shared/verbs.ts';
import { findPath } from '../../world/walk.ts';

const read = (file: string) => JSON.parse(fs.readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'));
const place = must(Place, read('home/places/glade-deep.json'), 'the deep glade');
const creature = (name: string) => must(CreatureFile, read(`shared/examples/creatures/${name}.json`), name).record;
const start = Date.UTC(2026, 11, 23, 14, 0);
const spot = (patch: string, x: number, z: number): Spot => ({ patch, x, z });

/** Where each of them begins. The cave gets the same four again: it is never seen together with the glade. */
const who: [id: string, name: string, at: Spot, stance?: 'sit' | 'nap'][] = [
  ['walker', 'steepwell', spot('glade', 3.8, -2.3)],
  ['stander', 'beware', spot('glade', 2.5, -1.15)],
  ['sitter', 'thunderpuff', spot('hollow', -2.8, -2.5), 'sit'],
  ['hider', 'selvedge', spot('glade', 0.95, -0.98)],
  ['napper', 'steepwell', spot('burrow-left', 93.1, -1.95), 'nap'],
  ['indoors', 'beware', spot('burrow-right', 108.9, -1.95)],
  ['roamer', 'selvedge', spot('cave', 104.2, -1.15)],
];
const creatures = who.map(([id, name, at, stance]) => ({ id, record: creature(name), at, ...(stance && { stance }) }));
const news: unknown[] = [{
  kind: 'welcome', number: 1, when: start, format: FORMAT, page: 'page-1', may: 'act', hour: 14, place,
  feel: { ...startingSettings().feel, view: 'yours' }, creatures, things: [],
  eggs: [{ id: 'egg', at: spot('glade', 4.75, -2.3), main: '#c9b6e4', accent: '#f6d98b', ready: false }],
}];

const acts: { when: number; act: object }[] = [];
let number = 0;
const act = (id: string, when: number, what: { do: string } & Record<string, unknown>, seconds: number, path: Spot[] = []) => {
  const long = path.slice(1).reduce((sum, b, i) => sum + Math.hypot(b.x - path[i].x, b.z - path[i].z), 0);
  const arrives = when + Math.round(walkSeconds(long, creatures.find((c) => c.id === id)!.record, 0.7) * 1000), ends = arrives + seconds * 1000;
  acts.push({ when, act: { act: ++number, who: id, path, starts: when, arrives, ends, ...what } });
  return ends;
};
/** To and fro between two spots, until the recording is over. */
const roam = (id: string, from: Spot, to: Spot, pause: number) => {
  let when = start + 6000;
  for (let i = 0; when < start + 60_000; i++) {
    const [a, b] = i % 2 ? [to, from] : [from, to];
    when = act(id, when, { do: 'look' }, pause, findPath(place, a, b)!) + 300;
  }
};
act('hider', start + 500, { do: 'hide', feel: 'shy' }, 60);
roam('walker', spot('glade', 3.8, -2.3), spot('glade', 6.0, -2.2), 2);
roam('roamer', spot('cave', 104.2, -1.15), spot('cave', 105.2, -0.85), 3);
acts.sort((a, b) => a.when - b.when);
for (const a of acts) news.push({ kind: 'act', number: news.length + 1, when: a.when - 50, act: a.act });

const recording = { about: 'Some stand behind things, to look through the scenery at them.', news };
must(Recording, recording, 'behind');
fs.writeFileSync(new URL('../recordings/behind.json', import.meta.url), `${JSON.stringify(recording)}\n`);
console.log(`${acts.length} acts`);
