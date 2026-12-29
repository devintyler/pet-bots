// Works out the shapes of the whole place ahead (draw/ink/made.ts) and writes them, compressed, into one file. The server
// runs this as a process of its own when a phone asks and there is none for the code as it is now (tools/made.ts).
//
//   node home/tools/make-surfaces.ts winter FILE
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { made, pack } from '../../draw/ink/made.ts';
import { must } from '../../shared/check.ts';
import { Place, areasOf, onlyArea } from '../../shared/place.ts';
import { SEASONS } from '../../shared/season.ts';
import { TREE } from '../../shared/tree.ts';
import { buildCave } from '../scenery/cave.ts';
import { buildGlade } from '../scenery/glade.ts';
import { paintFor } from '../scenery/season.ts';

/** Everything that building both areas in this season puffs up, as the file keeps it. */
export function makeSurfaces(season: (typeof SEASONS)[number]): Uint8Array {
  const place = must(Place, JSON.parse(fs.readFileSync(new URL('../places/glade-deep.json', import.meta.url), 'utf8')), 'the deep glade');
  made.keep = new Map();
  try {
    for (const area of areasOf(place)) {
      if (area.id === TREE.area) continue; // the inside of the old tree is a few shapes, made on the page (home/tree/)
      paintFor(area.roof ? 'summer' : season); // under the ground it is always the same (scenery.ts)
      const steps = (area.roof ? buildCave : buildGlade)(onlyArea(place, area));
      while (!steps.next().done);
    }
    return pack(made.keep);
  } finally {
    made.keep = null;
  }
}

if (import.meta.main) {
  const [season, file] = process.argv.slice(2);
  const known = SEASONS.find((s) => s === season);
  if (!known || !file) {
    console.error('usage: node home/tools/make-surfaces.ts spring|summer|autumn|winter FILE');
    process.exit(2);
  }
  // Under another name first, so that a file is whole or not there.
  fs.writeFileSync(`${file}.part`, gzipSync(makeSurfaces(known)));
  fs.renameSync(`${file}.part`, file);
}
