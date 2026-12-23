// Everything as it will be, only with a pretend Opus that rolls dice: real drawings, real soak tests, real rules of the
// world. Free, and takes some minutes.
//
//   node studio/tools/practice.ts
//
// The creatures are dice, that nobody has looked at. They stay in a temporary folder, and it is removed afterwards.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startingSettings } from '../../shared/settings.ts';
import { Incubator } from '../incubator.ts';
import { FilePurse } from '../money.ts';
import { PretendOpus } from '../pretend.ts';
import { firefoxStudio } from '../studio.ts';
import { firstDays } from './first-days.ts';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-practice-'));
const time = { now: Date.now() },
  log = (line: string) => console.log(line);
try {
  const purse = new FilePurse(path.join(folder, 'spending.jsonl'), () => startingSettings().money, { clock: () => time.now });
  const model = new PretendOpus({ seed: Number(process.argv[2] ?? 1), mishaps: { 2: 'busy', 4: 'half', 7: 'odd word', 9: 'fence' } });
  const incubator = new Incubator({ folder, model, studio: firefoxStudio, purse, clock: () => time.now, wait: async () => {}, log });
  const told = await firstDays({ incubator, time, log });
  const eggs = incubator.maker.eggs();
  for (const e of eggs) log(`egg ${e.number}: ${e.state}, ${e.versions.length} pictures, $${purse.spentOn(String(e.number)).toFixed(2)} in pretend money${e.why ? `, ${e.why}` : ''}; soak test: ${e.versions.map((v) => v.drawn?.problems.length ?? '-').join(' ')}`);
  log(`${told.hatched.length} hatched, on day ${told.hatched.map((h) => h.day).join(', ')}. ${told.reserve} in reserve. A full home made the next egg rest: ${told.rested ? 'yes' : 'no'}.`);
  if (told.hatched.length < 3 || !told.rested || !told.reserve) process.exitCode = 1;
} finally {
  fs.rmSync(folder, { recursive: true, force: true });
}
