// Makes the page of ideas: films every creature with the studio, and puts films, words and fonts into one folder of plain files.
//   node spikes/transform-ideas/page.ts FOLDER            films that are there already are kept; --again films anew
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { visit } from '../../draw/look/firefox.ts';
import type { CreatureRecord } from '../../shared/creature.ts';
import type { Film } from '../../studio/page/clip.ts';
import { afterOf, beforeOf } from './after.ts';
import { GROWN } from './grown.ts';

const folder = path.resolve(process.argv[2]), again = process.argv.includes('--again');
const FRAMES = 144, COLUMNS = 12, EVERY = 42; // six seconds

async function shoot(name: string, records: CreatureRecord[], fit: CreatureRecord[], width = 480, height = 480): Promise<void> {
  const out = (end: string) => path.join(folder, 'films', `${name}.${end}`);
  if (!again && fs.existsSync(out('mp4')) && fs.existsSync(out('jpg'))) return;
  const film: Film = { records, fit, width, height, frames: FRAMES, columns: COLUMNS, every: EVERY };
  const { png, error } = await visit(`/studio/page/clip.html#${encodeURIComponent(JSON.stringify(film))}`, 400);
  if (!png) throw new Error(`${name}: ${error}`);
  const sheet = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'film-')), 'sheet.png');
  fs.writeFileSync(sheet, Buffer.from(png.split(',')[1], 'base64'));
  const cut = `untile=${COLUMNS}x${FRAMES / COLUMNS}`, run = (...rest: string[]) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', sheet, ...rest]);
  run('-vf', `${cut},setpts=N/(1000/${EVERY})/TB`, '-r', String(1000 / EVERY), '-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out('mp4'));
  run('-vf', cut, '-frames:v', '1', '-q:v', '3', out('jpg'));
  fs.rmSync(path.dirname(sheet), { recursive: true });
  console.log(`filmed ${name}`);
}

fs.mkdirSync(path.join(folder, 'films'), { recursive: true });
for (const id of ['second-egg', 'treasure', 'journey', 'feeling']) {
  const [before, after] = [beforeOf(id), afterOf(id)];
  await shoot(`${id}-before`, [before], [after]);
  await shoot(`${id}-after`, [after], [before]);
}
const pair = ['pair-steepwell', 'pair-selvedge'], [were, are] = [pair.map(beforeOf), pair.map(afterOf)];
await shoot('pair-before', were, are, 640, 400);
await shoot('pair-after', are, were, 640, 400);
for (const [id, stages] of Object.entries(GROWN)) for (const [i, record] of stages.entries()) await shoot(`${id}-${i}`, [record], [...stages]);

for (const font of ['kiwi-maru-latin-500-normal', 'zen-maru-gothic-latin-500-normal', 'zen-maru-gothic-latin-700-normal']) fs.copyFileSync(path.join(import.meta.dirname, `../../home/fonts/${font}.woff2`), path.join(folder, `${font}.woff2`));
for (const licence of ['LICENSE-kiwi-maru.txt', 'LICENSE-zen-maru-gothic.txt']) fs.copyFileSync(path.join(import.meta.dirname, `../../home/fonts/${licence}`), path.join(folder, licence));
fs.copyFileSync(path.join(import.meta.dirname, 'page.html'), path.join(folder, 'index.html'));
console.log(`The page is in ${folder}.`);
