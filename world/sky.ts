// The sky over the home: rain and snow now and then, gusts of wind, and the snowman that they build out of the winter's snow.
// It is one more thing in the world that acts on a creature and that it answers to. What a creature then does about it, unasked,
// stands in ideas.ts. Dice of its own, so that the weather changes nothing else in what happens.
import { actOver } from './pace.ts';
import { areaAt } from '../shared/place.ts';
import { seasonNow } from '../shared/season.ts';
import { SNOWMAN_DONE } from '../shared/sky.ts';
import type { SkyNow, Weather } from '../shared/sky.ts';
import { blow } from './wind.ts';
import { unpacks } from './baskets.ts';
import { hasBath, soil } from './care.ts';
import { asleep, hatching, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { between, chance, one } from './luck.ts';
import { HOUR, MINUTE, SECOND } from './state.ts';
import type { Creature, World } from './state.ts';

export const skyNow = ({ sky }: World): SkyNow => ({ weather: sky.weather, snowman: sky.snowman });
export const isWinter = (w: World): boolean => seasonNow(w.settings.feel.season, w.now) === 'winter';
/** Is it out in the weather? Not under the ground, and not in the room inside the old tree. */
export function outside(life: Life, c: Creature): boolean {
  const { at } = whereNow(c, life.world.now);
  return !areaAt(life.world.place, at.x)?.roof && at.patch !== 'hollow';
}
const tell = (life: Life) => life.tell({ kind: 'sky', sky: skyNow(life.world) });
/** Who may be interrupted: awake, on its feet, and not in the middle of something that matters more. */
const free = (life: Life, c: Creature) =>
  !asleep(c) && !c.carried && !c.enjoys && !c.owed && !unpacks(c) && !hasBath(c) && !hatching(c, life.world.now) && !life.world.playing?.cast.includes(c.id) && !life.world.opening && !life.world.farewell;
/** It notices something, and answers as soon as what it does is over (REPLIES in ideas.ts). */
function notices(life: Life, c: Creature, what: string): void {
  const w = life.world;
  c.owed = { to: what, until: w.now + 40 * SECOND };
  c.freeAt = Math.max(actOver(c), Math.min(c.freeAt, w.now + between(w.sky.luck, 300, 4000)));
}
const everybodyOutside = (life: Life, what: string) => {
  for (const c of life.world.creatures) if (free(life, c) && outside(life, c)) notices(life, c, what);
};

// ---- the weather -----------------------------------------------------------------------------------------------------

/** How long it stays dry, and how long a spell of weather lasts, in minutes. */
const DRY: [number, number] = [35, 130], WET: [number, number] = [6, 16];

/** Call it now and then while somebody looks. It turns the weather when its time has come. */
export function skyTurns(life: Life): void {
  const w = life.world, { sky } = w, winter = isWinter(w);
  if (!winter && sky.snowman) {
    sky.snowman = 0;
    tell(life);
  }
  // A finished one has had its day: it slumps, and there is something to build again.
  if (sky.snowman === SNOWMAN_DONE && w.now - sky.snowmanSince > 20 * HOUR) {
    sky.snowman = 0;
    tell(life);
  }
  const wrong = sky.weather !== 'clear' && (!w.settings.world.weather || (sky.weather === 'snow') === !winter && sky.weather !== 'storm');
  if (!wrong && (w.now < sky.until || !w.seen)) return;
  if (sky.weather !== 'clear' || !w.settings.world.weather) return clearUp(life);
  const spring = seasonNow(w.settings.feel.season, w.now) !== 'summer';
  if (!spring && !chance(sky.luck, 0.5)) return void (sky.until = w.now + between(sky.luck, ...DRY) * MINUTE); // summers are drier
  begins(life, chance(sky.luck, 0.3) ? 'storm' : winter ? 'snow' : 'rain');
}
export function begins(life: Life, weather: Exclude<Weather, 'clear'>, minutes?: number): void {
  const w = life.world, { sky } = w;
  Object.assign(sky, { weather, until: w.now + (minutes ?? between(sky.luck, ...WET)) * MINUTE });
  tell(life);
  everybodyOutside(life, `${weather === 'storm' ? 'storm' : weather} begins`);
  w.later = w.later.filter((l) => l.kind !== 'gust');
  if (weather === 'storm') life.later({ when: w.now + between(sky.luck, 8, 18) * SECOND, kind: 'gust' });
}
export function clearUp(life: Life): void {
  const w = life.world, { sky } = w, was = sky.weather;
  Object.assign(sky, { weather: 'clear' as const, until: w.now + between(sky.luck, ...DRY) * MINUTE });
  w.later = w.later.filter((l) => l.kind !== 'gust');
  if (was === 'clear') return;
  // A storm may take the scarf and the face off a finished snowman. Somebody will have to see to that.
  const blown = was === 'storm' && sky.snowman === SNOWMAN_DONE && chance(sky.luck, 0.5);
  if (blown) sky.snowman--;
  tell(life);
  everybodyOutside(life, blown ? 'snowman blown' : 'it clears');
}

/** In a storm, now and then a gust gets hold of a part of the glade, gently: half as strong as yours (wind.ts). */
export function gust(life: Life): void {
  const w = life.world, { sky } = w;
  if (sky.weather !== 'storm' || !w.seen) return;
  life.later({ when: w.now + between(sky.luck, 40, 100) * SECOND, kind: 'gust' });
  const out = w.creatures.filter((c) => !c.carried && outside(life, c));
  if (!out.length) return;
  const { x } = whereNow(one(sky.luck, out), w.now).at;
  blow(life, round(x - between(sky.luck, 1.5, 3)), round(x + between(sky.luck, 1.5, 3)), 'weather', 0.5, sky.luck); // from the left, as the leaves fly
}
const round = (x: number) => Math.round(x * 100) / 100;

/** Rain washes: whoever stands in it gets cleaner. */
export function rainedOn(life: Life, c: Creature, hours: number): void {
  const w = life.world;
  if ((w.sky.weather === 'rain' || (w.sky.weather === 'storm' && !isWinter(w))) && c.dirt > 0 && outside(life, c)) soil(life, c, -Math.min(c.dirt, 2.5 * hours));
}

// ---- the snowman -----------------------------------------------------------------------------------------------------

/** Whether one can be built on just now. */
export const canBuild = (w: World): boolean => !!w.place.snowman && isWinter(w) && w.sky.weather !== 'storm' && w.sky.snowman < SNOWMAN_DONE;
/** Somebody has patted on the next piece. */
export function built(life: Life, c: Creature): void {
  const w = life.world, { sky } = w;
  if (!canBuild(w)) return;
  sky.snowman++;
  sky.snowmanSince = w.now;
  tell(life);
  life.note({ kind: 'did', from: 'habit', who: c.id, verb: 'make', works: true });
  if (sky.snowman < SNOWMAN_DONE) return;
  for (const o of w.creatures) if (o !== c && free(life, o) && outside(life, o)) notices(life, o, 'snowman done');
}
