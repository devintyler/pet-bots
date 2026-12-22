// The creatures: some of the owner's favourites from the creature test, under short names a scene can use.
import fs from 'node:fs';
const FAVOURITES = JSON.parse(fs.readFileSync(new URL('../creature-test/favourites.json', import.meta.url), 'utf8'));
const NAMES = {
  thunderpuff: 'Thunderpuff', fathom: 'Fathom', steepwell: 'Steepwell', gale: 'Pocket Gale', loom: 'Grandmother Loom',
  prickle: 'Sergeant Prickle', marzipan: 'Marzipan', tide: 'Low Tide', selvedge: 'Selvedge', gustav: 'Gustav',
  plink: 'Plink', dapple: 'Dapple', upsadaisy: 'Upsadaisy', beware: 'Beware', yoohoo: 'Yoohoo', stirling: 'Stirling',
};
export const RECORDS = Object.fromEntries(
  Object.entries(NAMES).map(([id, name]) => [id, FAVOURITES.find((f) => f.record.name === name).record]),
);
