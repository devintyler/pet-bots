// What building the place costs on this machine: a few basic operations, the drawing steps that use them, and each step of
// the two builders. No page and no graphics card: the page (bench.ts) runs it on a phone, and `node home/bench/measure.ts`
// gives the same numbers for this machine, to compare with.
import { Still, bakeLamps, colourOf, made, oval, shade, sketch } from '../../draw/ink/index.ts';
import { toSurface } from '../../draw/ink/surface.ts';
import { areasOf, onlyArea } from '../../shared/place.ts';
import type { Place } from '../../shared/place.ts';
import { buildCave } from '../scenery/cave.ts';
import { buildGlade } from '../scenery/glade.ts';
import type { Built } from '../scenery/glade.ts';
import { paintFor } from '../scenery/season.ts';

let kept = 0; // the results go here, so that no work can be left out as needless
const outline = (i: number) => oval(0, 0.3, 0.2 + (i % 5) * 0.02, 0.3);

export const OPERATIONS: [name: string, run: () => void][] = [
  ['sums over a grid', () => {
    const h = new Float32Array(1024);
    for (let round = 0; round < 3000; round++) for (let k = 33; k < 990; k++) h[k] += 1.72 * ((h[k - 1] + h[k + 1] + h[k - 32] + h[k + 32] + 1) / 4 - h[k]);
    kept += h[500];
  }],
  ['pairs taken apart', () => {
    const o = outline(1);
    for (let n = 0; n < 40_000; n++) for (let j = 0; j < 8; j++) {
      const [x, y] = o[(n + j) % o.length];
      kept += x - y;
    }
  }],
  ['pairs by index', () => {
    const o = outline(1);
    for (let n = 0; n < 40_000; n++) for (let j = 0; j < 8; j++) {
      const p = o[(n + j) % o.length];
      kept += p[0] - p[1];
    }
  }],
  ['Math.hypot', () => {
    for (let n = 1; n < 300_000; n++) kept += Math.hypot(n, n + 1, n + 2);
  }],
  ['Math.sqrt', () => {
    for (let n = 1; n < 300_000; n++) kept += Math.sqrt(n * n + (n + 1) * (n + 1) + (n + 2) * (n + 2));
  }],
  ['colours', () => {
    for (let n = 0; n < 4000; n++) kept += shade([0.3, (n % 7) / 10, 0.2], 0.05)[0];
  }],
  ['shapes puffed up', () => {
    for (let i = 0; i < 100; i++) kept += toSurface(outline(i)).triangles.length;
  }],
  ['drawings', () => {
    for (let i = 0; i < 100; i++) sketch([{ outline: outline(i), color: [0.2, 0.4, 0.2] }]).dispose();
  }],
  ['copies merged', () => {
    const drawing = sketch([{ outline: outline(1), color: [0.2, 0.4, 0.2] }]), still = new Still();
    for (let i = 0; i < 400; i++) still.add(drawing, { x: i, y: 0, z: 0 });
    kept += still.mesh().geometry.attributes.position.count;
    drawing.dispose();
  }],
  ['lamp light', () => {
    bakeLamps(Array.from({ length: 30 }, (_, i) => ({ x: i - 15 + kept * 1e-30, y: 1, z: 0, reach: 4, color: colourOf('#ffb869') })));
    bakeLamps([]);
  }],
];

const ms = (since: number) => Math.round(performance.now() - since);

/** One after the other, with a `yield` after each, so that a page can show how far it is. */
export function* measure(place: Place): Generator<string, object> {
  const operations: Record<string, number[]> = {};
  for (const [name, run] of OPERATIONS) {
    operations[name] = [1, 2].map(() => {
      const t = performance.now();
      run();
      return ms(t);
    }); // twice: the second time the machine has seen it
    yield name;
  }
  paintFor('winter');
  made.found = made.missed = 0; // from here on: how many of the place's shapes came ready
  const areas: Record<string, { steps: number[]; all: number }> = {};
  for (const [i, area] of areasOf(place).entries()) {
    const steps = (i ? buildCave : buildGlade)(onlyArea(place, area)) as Generator<void, Built>, each: number[] = [], began = performance.now();
    for (let done = false; !done; ) {
      const t = performance.now();
      done = !!steps.next().done;
      each.push(ms(t));
      yield `building the ${area.id}, step ${each.length}`;
    }
    areas[area.id] = { steps: each, all: ms(began) };
  }
  return { operations, areas, ready: { found: made.found, missed: made.missed }, webAssembly: typeof WebAssembly !== 'undefined', kept: kept > 0 };
}

if (typeof process !== 'undefined' && import.meta.main) {
  const { loadPlace } = await import('../../world/begin.ts');
  const run = measure(loadPlace('home/places/glade-deep.json'));
  let step = run.next();
  while (!step.done) step = run.next();
  console.log(JSON.stringify(step.value));
}
