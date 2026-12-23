// The files a new world is made from. Creatures come in only through `CreatureFile`, which refuses one that nobody has
// looked at.
import fs from 'node:fs';
import path from 'node:path';
import { must } from '../shared/check.ts';
import { CreatureFile } from '../shared/creature.ts';
import { ItemRecord } from '../shared/item.ts';
import { Place } from '../shared/place.ts';
import { startingSettings } from '../shared/settings.ts';
import { Life } from './life.ts';
import { newWorld } from './state.ts';

const EXAMPLES = path.resolve(import.meta.dirname, '../shared/examples');
const read = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'));
/** A bare name means one of the examples; anything with a slash or a dot is a file. */
const find = (folder: string, name: string) => (/[/.]/.test(name) ? name : path.join(EXAMPLES, folder, `${name}.json`));

export const loadPlace = (name: string) => must(Place, read(find('places', name)), `the place ${name}`);
export const loadCreature = (name: string) => must(CreatureFile, read(find('creatures', name)), `the creature ${name}`);
export const loadThing = (id: string) => ({ id, record: must(ItemRecord, read(find('items', ITEMS[id] ?? id)), `the thing ${id}`) });
const ITEMS: Record<string, string> = { plum: 'bouncing-plum', rock: 'very-good-rock', boat: 'paper-boat', jar: 'jar-of-evening', star: 'borrowed-star', biscuit: 'moon-biscuit' };
/** What lies about on the first day: something that rolls, something that floats, something that glows, and a rock. */
export const THINGS = ['plum', 'rock', 'boat', 'jar'];

export type Choice = { now: number; offset?: number; seed?: number; place?: string; creatures?: string[]; things?: string[] };
export function makeLife({ now, offset = 0, seed = 1, place = 'corner', creatures = ['steepwell'], things = THINGS }: Choice): Life {
  return new Life(newWorld({ now, offset, seed, place: loadPlace(place), settings: startingSettings(), creatures: creatures.map(loadCreature), things: things.map(loadThing) }));
}
