// Draws everything that the shop can have on one picture, to look at it before it goes in. Needs Firefox.
//   node world/tools/goods-page.ts goods.png
import fs from 'node:fs';
import { visit } from '../../draw/look/firefox.ts';
import { loadCreature } from '../begin.ts';
import { FOOD, ODD, pictureOfEgg } from '../goods.ts';

const records = [...[...FOOD, ...ODD].map((g) => g.record), pictureOfEgg(loadCreature('selvedge').record), pictureOfEgg(loadCreature('steepwell').record)];
const { png, error } = await visit(`/draw/look/things.html#${encodeURIComponent(JSON.stringify(records))}`);
if (!png) throw new Error(error ?? 'no picture');
const file = process.argv[2] ?? 'goods.png';
fs.writeFileSync(file, Buffer.from(png.split(',')[1], 'base64'));
console.log(`${records.length} things in ${file}`);
