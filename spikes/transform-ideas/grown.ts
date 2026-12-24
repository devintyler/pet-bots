// What growing up (world/growth.ts) would make of two creatures, for the page: the same rules as in the world, months at once.
import { must } from '../../shared/check.ts';
import { CreatureRecord } from '../../shared/creature.ts';
import { grownRecord, oneNight } from '../../world/growth.ts';
import type { Growth, Lived } from '../../world/growth.ts';
import { loadRecord } from './ideas.ts';

const record = (file: string) => must(CreatureRecord, loadRecord(file), file);
const example = (name: string) => record(`shared/examples/creatures/${name}.json`);

/** `nights` with this life: first only you, and from the tenth night on a close friend too. */
function after(born: CreatureRecord, nights: number, you: Lived['shares'], who: string, friend: CreatureRecord): CreatureRecord {
  let g: Growth = { born, nights: 0, traits: { bold: 0, cheer: 0, curious: 0, bounce: 0, tempo: 0, awake: 0 }, counted: 0 };
  for (let i = 0; i < nights; i++) g = oneNight(g, { you: Math.min(0.9, 0.2 + i * 0.02), shares: you, ...(i >= 10 && { friend: { who, record: friend, bond: 0.8 } }) });
  return grownRecord(g);
}
const stroked = { strokes: 0.8, games: 0.2, presents: 0, teasing: 0 }, played = { strokes: 0.2, games: 0.8, presents: 0, teasing: 0 };
const [selvedge, steepwell, beware, rustlewhirl] = [example('selvedge'), example('steepwell'), example('beware'), record('docs/keepers/rustlewhirl.json')];
export const GROWN = {
  'grown-selvedge': [selvedge, after(selvedge, 24, stroked, 'steepwell', steepwell), after(selvedge, 80, stroked, 'steepwell', steepwell)],
  'grown-beware': [beware, after(beware, 24, played, 'rustlewhirl', rustlewhirl), after(beware, 80, played, 'rustlewhirl', rustlewhirl)],
};
