// Draws the "after" forms with the studio, as Opus would get them, and lets them go through every movement. Free.
//   node spikes/transform-ideas/look.ts FOLDER [id]
import fs from 'node:fs';
import path from 'node:path';
import { firefoxStudio } from '../../studio/studio.ts';
import { afterOf, beforeOf } from './after.ts';
import { JOBS } from './ideas.ts';

const [folder, only] = process.argv.slice(2);
fs.mkdirSync(folder, { recursive: true });
for (const { id } of JOBS.filter((j) => !only || j.id === only)) {
  const { png, problems } = await firefoxStudio.draw(afterOf(id), beforeOf(id));
  fs.writeFileSync(path.join(folder, `${id}.png`), png);
  console.log(id, problems.length ? problems : 'goes through every movement');
}
