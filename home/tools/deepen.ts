// AN EXPERIMENT: writes home/places/glade-deep.json, the lantern glade with more room behind. Nobody lives there: it is only
// for comparing, see home/README.md. Run it again when glade.json has changed.
//   node home/tools/deepen.ts
//
//   What is different: the low ground goes on behind the trees, which now stand in the middle of it, and behind that lies a
//   grassy bank, about as high as a creature's belly. One can hop up almost anywhere, walk up over the ledge, or come over
//   the stones in the pond. So it is one wide room and not two rails: they still walk forward and back wherever they like.
import fs from 'node:fs';
import { must } from '../../shared/check.ts';
import { Place } from '../../shared/place.ts';

const HIGH = 0.55; // as high as the ledge, so that the two are one floor
const BACK = -2.5; // how far the low ground goes back
const EDGE = -2.8; // where the bank begins
const file = (name: string) => new URL(`../places/${name}.json`, import.meta.url);
const glade = must(Place, JSON.parse(fs.readFileSync(file('glade'), 'utf8')), 'glade');
const corners = (...all: [number, number][]) => all.map(([x, z]) => ({ x, z }));
const stone = (id: string, x: number, z: number) => ({ id, height: 0.1, corners: Array.from({ length: 6 }, (_, i) => ({ x: x + 0.27 * Math.cos((i * Math.PI) / 3), z: z + 0.19 * Math.sin((i * Math.PI) / 3) })).map((c) => ({ x: +c.x.toFixed(2), z: +c.z.toFixed(2) })) });

const patches = glade.patches.map((p) => {
  if (p.id === 'glade') return { ...p, corners: corners([-13.4, -1.25], [-9.9, -1.25], [-9.5, -0.5], [-5.1, -0.5], [-4.7, -1.15], [-1, -1.15], [-0.8, BACK], [6.2, BACK], [6.4, -0.3], [8.9, -0.3], [9.3, BACK], [13.4, BACK], [13.4, 1.55], [-13.4, 1.55]) };
  if (p.id === 'ledge') return { ...p, corners: corners([6.6, -2.75], [8.1, -2.75], [8.1, -0.45], [6.6, -0.45]) };
  return p;
});
const up = (x: number) => ({ from: { patch: 'glade', x, z: BACK + 0.12 }, to: { patch: 'bank', x, z: EDGE - 0.15 }, by: 'hop' });
const hop = (a: string, ax: number, az: number, b: string, bx: number, bz: number) => ({ from: { patch: a, x: ax, z: az }, to: { patch: b, x: bx, z: bz }, by: 'hop' });
const block = (x: number, z: number, r: number) => ({ patch: 'glade', x, z, r });
const point = (id: string, kind: string, patch: string, x: number, z: number, text: string) => ({ id, kind, at: { patch, x, z }, text });

const deep = must(Place, {
  ...glade,
  id: 'glade-deep',
  name: 'The deep glade',
  patches: [
    ...patches,
    { id: 'bank', height: HIGH, corners: corners([-4.3, -4.7], [13.4, -4.7], [13.4, EDGE], [-0.9, EDGE], [-1.3, -3.35], [-4.3, -3.35]) },
    stone('stone-3', -6.75, -3.25), stone('stone-4', -5.45, -3.75),
  ],
  joins: [
    ...glade.joins, ...[-0.3, 1.1, 2.4, 3.7, 5.6, 9.8, 11.3, 12.8].map(up),
    { from: { patch: 'ledge', x: 7.35, z: -2.65 }, to: { patch: 'bank', x: 7.35, z: -2.9 }, by: 'walk' },
    hop('island', -7.75, -2.55, 'stone-3', -6.75, -3.22), hop('stone-3', -6.7, -3.28, 'stone-4', -5.45, -3.72), hop('stone-4', -5.4, -3.78, 'bank', -4.1, -4),
  ],
  // What stood behind everybody now stands among them: the trunks, the feet of the stone ring, the back posts of the tree house.
  blocks: [...glade.blocks, block(4.75, -1.75, 0.3), block(10.55, -1.95, 0.32), block(5.05, -1.4, 0.17), block(6.35, -1.4, 0.17), block(1.75, -1.3, 0.3), block(0.24, -1.12, 0.1)],
  points: [
    ...glade.points,
    point('behind-blossom', 'open', 'glade', 3.9, -2.15, 'the shady grass behind the blossom tree'),
    point('high-bank', 'view', 'bank', 2.2, -3.6, 'up on the grassy bank at the back, from where one sees everybody'),
    point('bank-middle', 'open', 'bank', 6, -3.9, 'the path along the top of the bank, behind the stone ring'),
    point('bank-right', 'open', 'bank', 11.6, -3.7, 'the far end of the bank, behind the autumn tree'),
  ],
}, 'the deep glade');
const lines = (all: object[]) => `[\n${all.map((one) => `    ${JSON.stringify(one)}`).join(',\n')}\n  ]`;
const { id, name } = deep;
fs.writeFileSync(file('glade-deep'), `{\n  "id": "${id}",\n  "name": "${name}",\n  "patches": ${lines(deep.patches)},\n  "joins": ${lines(deep.joins)},\n  "blocks": ${lines(deep.blocks)},\n  "points": ${lines(deep.points)}\n}\n`);
console.log(`${deep.patches.length} patches, ${deep.joins.length} joins, ${deep.points.length} points`);
