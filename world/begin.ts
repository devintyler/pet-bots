// The files a new world is made from. Creatures come in only through `CreatureFile`, which refuses one that nobody has
// looked at.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { check, must } from '../shared/check.ts';
import { CreatureFile } from '../shared/creature.ts';
import { ItemRecord } from '../shared/item.ts';
import { Place, canStand } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import { Settings, changeSetting, startingSettings } from '../shared/settings.ts';
import { beginAgain, carryHearts, countHearts, setHearts } from './bonds.ts';
import { moveEgg } from './forms.ts';
import { Life } from './life.ts';
import { DAY, HOUR, behindCover, nearThings, newShop, newSky, newWorld } from './state.ts';
import type { World } from './state.ts';
import { whereNow } from './life.ts';
import { freeSpot } from './walk.ts';
import { openAtOnce, waitForOpenings } from './tree.ts';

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

/** `hearts`: for tests, everybody has so many hearts with you from the start, and a room if that is enough (a new creature has none, and is shy: shy.ts). */
export type Choice = { now: number; offset?: number; seed?: number; place?: string; creatures?: string[]; things?: string[]; hearts?: number };
export function makeLife({ now, offset = 0, seed = 1, place = 'corner', creatures = ['steepwell'], things = THINGS, hearts }: Choice): Life {
  const life = new Life(newWorld({ now, offset, seed, place: loadPlace(place), settings: startingSettings(), creatures: creatures.map(loadCreature), things: things.map(loadThing) }));
  if (hearts !== undefined) {
    for (const c of life.world.creatures) setHearts(life, c, hearts);
    openAtOnce(life);
  }
  return life;
}

// ---- a saved world and newer code ------------------------------------------------------------------------------------

/**
 * Time in the world never goes back. Started once with a clock that is far ahead, it would live through all of that time and then
 * stand still until the real clock gets there. So before anything happens: can this clock be right? If not, says why.
 */
export function wrongClock(saved: number, now: number, sure = false): string | null {
  const day = (at: number) => new Date(at).toString().slice(0, 21);
  if (saved - now > HOUR)
    return `The saved world is at ${day(saved)}, but the clock of this computer says ${day(now)}.
If the clock is wrong: set it, and start again. If it is right, it was wrong when the world last ran: put back a copy from
before that (node world/tools/restore.ts), or start again when that time has come.`;
  if (now - saved > 60 * DAY && !sure)
    return `The world was last saved at ${day(saved)}, and the clock of this computer says ${day(now)}: ${Math.round((now - saved) / DAY)} days later.
If the clock is wrong: set it, and start again. If it really was that long: start with --clock-is-right.`;
  return null;
}
const CODE = ['shared', 'world', 'mind', 'studio', 'home/places'];
/** Changes whenever the code that works on the saved world does. */
export function codeMark(root = path.resolve(import.meta.dirname, '..')): string {
  const hash = crypto.createHash('sha256');
  for (const folder of CODE)
    for (const name of (fs.readdirSync(path.join(root, folder), { recursive: true }) as string[]).sort())
      if (/\.(ts|json)$/.test(name) && !name.endsWith('.test.ts')) hash.update(`${folder}/${name}\0`).update(fs.readFileSync(path.join(root, folder, name)));
  return hash.digest('hex').slice(0, 16);
}

/** What an older world does not know yet, so that a saved one always loads. */
export function fillIn(world: World): World {
  world.visitors ??= [];
  world.count.visitor ??= 0;
  world.stories ??= [];
  world.nextHappening ??= 0;
  world.farewell ??= null;
  world.left ??= [];
  world.reached ??= {};
  world.before ??= {};
  world.found ??= [];
  world.names ??= {};
  if (world.ceremony && world.ceremony.begins === undefined) delete world.ceremony; // from before it was told ahead of time
  world.called ??= [world.settings.world.callsYou].filter(Boolean);
  world.madeLately ??= world.things.filter((t) => t.made).map((t) => t.record.name);
  world.shop ??= newShop(world.luck.at);
  world.sky ??= newSky(world.luck.at, world.now);
  world.count.thing ??= 0;
  world.count.found ??= 0;
  for (const c of world.creatures) {
    c.misses ??= [];
    if (c.dirt === undefined) Object.assign(c, { dirt: 0.2, washing: 0, brushedAt: 0, meals: [], glow: 0 });
    if (c.longing !== undefined) continue;
    Object.assign(c, { longing: 0, past: {}, wish: null });
    // Whatever is put down at the stone for presents becomes one, so nobody collects things there any more.
    if (world.place.points.some((p) => p.id === c.project?.point && p.kind === 'gifts')) c.project = null;
  }
  world.pairs ??= {};
  if (!world.slowBonds) beginAgain(world);
  carryHearts(world);
  waitForOpenings(world); // a room built before there were ceremonies waits for its own
  countHearts(new Life(world));
  return world;
}
/** Our own places live in home/places/. If this one has been rebuilt since the world was saved, here is the new one. */
export function newestPlace(place: Place): Place {
  const file = path.resolve(import.meta.dirname, '../home/places', `${place.id}.json`);
  return fs.existsSync(file) ? loadPlace(file) : place;
}
/**
 * Everybody and everything moves into this place. If it is the old place, rebuilt, they stay where they are as far as they
 * can, and keep their favourite spots and their running story.
 */
export function moveInto(world: World, place: Place): void {
  if (JSON.stringify(place) === JSON.stringify(world.place)) return;
  const has = (id: string) => place.points.some((p) => p.id === id);
  const stay = (spot: Spot, others: Parameters<typeof freeSpot>[2]) => (canStand(place, spot) ? spot : freeSpot(place, spot, others));
  world.place = place;
  for (const c of world.creatures) {
    const { at, facing } = whereNow(c, world.now);
    Object.assign(c, { at: stay(at, []), facing, act: null, plan: null, freeAt: c.stance === 'sleep' ? c.freeAt : world.now + 1500 });
    if (c.project && !has(c.project.point)) c.project = null;
    const dear = place.points.find((p) => p.id === c.dear.point);
    if (!dear || behindCover(place, dear.at)) c.dear.point = place.points.find((p) => p.kind === 'view' || p.kind === 'open')?.id ?? place.points[0].id;
  }
  for (const t of world.things) if (t.at) t.at = stay(t.at, nearThings(world, t.id));
  moveEgg(world, (at) => stay(at, nearThings(world)));
  if (world.opening) delete world.opening.at; // it is looked up again
  delete world.after; // its spot may not be there any more
  Object.assign(world, { playing: null, later: [], visitors: [] });
}
/**
 * Settings that the owner has never touched follow the starting values, also when those change later. Money does not: what may be
 * spent changes only by the owner's hand, never because somebody edited a number in the code.
 */
export function followDefaults(settings: Settings, touched: ReadonlySet<string>): Settings {
  let now = settings;
  // Settings that stand side by side are changed together: when two models swap their jobs, neither step is allowed alone.
  const walk = (start: object, was: any, at: string): void => {
    const path = (key: string) => (at ? `${at}.${key}` : key);
    const own: [string, unknown][] = [];
    for (const [key, value] of Object.entries(start)) {
      if (typeof value === 'object') walk(value, was?.[key], path(key));
      else if (!touched.has(path(key)) && was?.[key] !== value && !(at === 'money' && was?.[key] !== undefined)) own.push([key, value]);
    }
    const together = structuredClone(now), group = at.split('.').reduce((g: any, key) => g?.[key], together);
    if (own.length && group) Object.assign(group, Object.fromEntries(own));
    const all = check(Settings, together);
    if (all.ok) return void (now = all.value);
    // Something of it does not go with what the owner chose. Theirs stays, and what does go with it is changed. A second
    // round, because one change may only be possible after another.
    for (const [key, value] of [...own, ...own]) {
      const next = changeSetting(now, path(key), value);
      if (next.ok) now = next.value;
    }
  };
  walk(startingSettings(), settings, '');
  return now;
}
