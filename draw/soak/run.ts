// The long soak test:   node draw/soak/run.ts [how many dice creatures]
// Everybody who was looked at, and many rolled with dice, in several settings. Takes some minutes.
import fs from 'node:fs';
import { must } from '../../shared/check.ts';
import { CreatureRecord } from '../../shared/creature.ts';
import { roll } from './dice.ts';
import { soak } from './soak.ts';

const dice = Number(process.argv[2] ?? 40);
const liked = JSON.parse(fs.readFileSync(new URL('../../spikes/creature-test/favourites.json', import.meta.url), 'utf8')).map((f: { record: unknown }) => must(CreatureRecord, f.record, 'a favourite'));
const all: CreatureRecord[] = [...liked, ...Array.from({ length: dice }, (_, i) => roll(1000 + i))];
let acts = 0,
  frames = 0,
  farthest = 0;
const problems: string[] = [],
  strays: number[] = [];
all.forEach((record, i) => {
  const settings = i % 5 === 3 ? { turn: 'round' as const } : i % 5 === 4 ? { speed: 1.3, softness: 1.6 } : {};
  const r = soak(record, all[(i + 5) % all.length], { settings });
  acts += r.acts;
  frames += r.frames;
  farthest = Math.max(farthest, r.farthest);
  strays.push(r.stray);
  problems.push(...r.problems);
  process.stdout.write(r.problems.length ? 'x' : '.');
});
strays.sort((a, b) => a - b);
const percent = (n: number) => `${(n * 100).toFixed(0)}%`;
console.log(`\n${all.length} creatures, ${acts} acts, ${frames} pictures. Farthest point ${farthest.toFixed(2)}.`);
console.log(`Two seconds after a hop, the liveliest ear or tail of a creature strays ${percent(strays[strays.length >> 1])} of its length; at worst ${percent(strays.at(-1)!)}.`);
console.log(problems.length ? `${problems.length} problems:\n${problems.join('\n')}` : 'No problems.');
process.exitCode = problems.length ? 1 : 0;
