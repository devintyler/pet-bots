// Makes home/recordings/finger.json: two ordinary minutes in the deep glade where one can try your finger and your word
// without a server (the replay answers, see replay.ts). A frog sits by the puddle, and somebody wants a name for the rock.
//
//   node home/tools/finger-recording.ts
import fs from 'node:fs';
import { must } from '../../shared/check.ts';
import { FORMAT, Recording } from '../../shared/messages.ts';
import type { News } from '../../shared/messages.ts';

const at = (file: string) => new URL(`../recordings/${file}`, import.meta.url);
const deep = must(Recording, JSON.parse(fs.readFileSync(at('deep.json'), 'utf8')), 'deep');
const [welcome, ...rest] = deep.news;
if (welcome.kind !== 'welcome') throw new Error('deep.json does not begin with a welcome');
const start = welcome.when;
const place = JSON.parse(fs.readFileSync(new URL('../places/glade-deep.json', import.meta.url), 'utf8'));
const frog = (n: number, x: number, z: number) => ({ id: `frog-${n}`, kind: 'frog' as const, path: [{ x, y: 0.09, z }], starts: start, arrives: start });

const news: News[] = [
  { ...welcome, format: FORMAT, place, visitors: [...welcome.visitors, frog(1, -10.4, 1), frog(2, 1.9, 0.6)], names: [], saying: { left: 5, perDay: 5 }, nameWanted: { who: 'steepwell', what: 'rock' } },
  ...rest.filter((n) => n.when - start < 120_000),
].map((n, i) => ({ ...n, number: i + 1 }) as News);

const made = must(Recording, { about: 'Two minutes in the deep glade, to try touching the scenery, naming and saying. A recording: it answers as the home would.', news }, 'finger');
fs.writeFileSync(at('finger.json'), `${JSON.stringify(made)}\n`);
