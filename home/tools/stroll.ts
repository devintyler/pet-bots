// Writes home/recordings/stroll.json: one creature walks through the glade and visits every point, up and down every
// height. Only for looking at the place; no habits and no story, those come from `world/`.
//   node home/tools/stroll.ts
import fs from 'node:fs';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import { ItemRecord } from '../../shared/item.ts';
import { FORMAT, Recording } from '../../shared/messages.ts';
import { Place } from '../../shared/place.ts';
import type { Spot } from '../../shared/place.ts';
import { startingSettings } from '../../shared/settings.ts';
import { walkSeconds } from '../../shared/verbs.ts';
import { VISITOR_KINDS } from '../../shared/visitor.ts';
import { findPath } from '../../world/walk.ts';

const read = (file: string) => JSON.parse(fs.readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'));
const place = must(Place, read('home/places/glade-deep.json'), 'the deep glade');
const { id: who, record } = must(CreatureFile, read('shared/examples/creatures/steepwell.json'), 'steepwell');
const start = Date.UTC(2026, 11, 23, 21, 0);
const news: unknown[] = [];
let number = 0;
let when = start + 2500;
let here: Spot = { patch: 'glade', x: 0.2, z: 0.35 };

news.push({
  kind: 'welcome', number: ++number, when: start, format: FORMAT, page: 'page-1', may: 'act', hour: 17, place, feel: startingSettings().feel,
  creatures: [{ id: who, record, at: here }],
  things: [{ id: 'plum', record: must(ItemRecord, read('shared/examples/items/bouncing-plum.json'), 'plum'), at: { patch: 'glade', x: 1.7, z: 0.6 } }],
  // one of each, side by side over the middle of the path
  visitors: VISITOR_KINDS.map((kind, i) => ({ id: `${kind}-${i + 1}`, kind, path: [{ x: -1 + i * 0.6, y: { frog: 0, ladybird: 0.02 }[kind as string] ?? 0.75, z: 0.9 }], starts: start, arrives: start })),
  eggs: [{ id: 'egg', at: place.points.find((p) => p.kind === 'nest')!.at, main: '#c9b6e4', accent: '#f6d98b', ready: true }],
});
const act = (what: { do: string } & Record<string, unknown>, seconds: number, path: Spot[] = []) => {
  const long = path.slice(1).reduce((sum, b, i) => sum + Math.hypot(b.x - path[i].x, b.z - path[i].z), 0);
  const arrives = when + Math.round(walkSeconds(long, record, 0.7) * 1000);
  const ends = arrives + seconds * 1000;
  news.push({ kind: 'act', number: ++number, when: when - 50, act: { act: number, who, path, starts: when, arrives, ends, ...what } });
  when = ends + 400;
};
const way = (to: Spot): Spot[] => {
  const path = findPath(place, here, to)!; // as the world does it
  here = to;
  return path;
};
const order = ['puddle', 'willow', 'leaf-pile', 'log', 'island', 'toadstool', 'moss-bed', 'nest', 'stone-ring', 'lookout', 'gate', 'lamp-post', 'flowers', 'gift-stone', 'bush', 'loft', 'hollow', 'mossy-stone', 'low-branch', 'long-branch', 'high-branch', 'tree-top', 'shelf', 'high-bank', 'bank-right', 'behind-blossom', 'jetty-end', 'shore', 'middle'];
const does: Record<string, [{ do: string } & Record<string, unknown>, number]> = {
  log: [{ do: 'look', to: 'butterfly-1', feel: 'curious' }, 4], nest: [{ do: 'think', about: 'egg', mark: 'ask', feel: 'curious' }, 3], bush: [{ do: 'hide', feel: 'shy' }, 4], 'mossy-stone': [{ do: 'hide', feel: 'shy' }, 4],
  hollow: [{ do: 'nap', feel: 'sleepy' }, 6], 'jetty-end': [{ do: 'say', words: 'wata go plip plip?', feel: 'curious' }, 4], gate: [{ do: 'wave' }, 2], loft: [{ do: 'say', words: 'me so BIG!', feel: 'proud' }, 3],
};
for (const id of order) {
  const [what, seconds] = place.points.find((p) => p.id === id)!.gives ? [{ do: 'hop', to: id, feel: 'joy' }, 6] as const : does[id] ?? [{ do: 'look' }, 2];
  act(what, seconds, way(place.points.find((p) => p.id === id)!.at));
}
const recording = { about: 'Steepwell walks through the whole glade, for looking at the place.', news };
must(Recording, recording, 'the stroll');
fs.writeFileSync(new URL('../recordings/stroll.json', import.meta.url), `${JSON.stringify(recording)}\n`);
console.log(`${order.length} points, ${Math.round((when - start) / 1000)} seconds`);
