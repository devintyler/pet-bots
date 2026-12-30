// How calm is it? Lets a home run for two watched hours of daytime, with scenes by dice as the running game asks for them,
// and counts how long they stay with things. Also what happens after a hatching. Free: no model is asked.
//
//   node world/tools/pace.ts                       three creatures, three runs with different dice
//   node world/tools/pace.ts --creatures 10
//   node world/tools/pace.ts --calm 0 --minutes-between 3     as it was before there was a `pace.calm`
//   node world/tools/pace.ts --no-scenes           habits alone
import { parseArgs } from 'node:util';
import { loadCreature, makeLife } from '../begin.ts';
import { rollScene } from '../dice/roll.ts';
import { openEgg, tendNest } from '../eggs.ts';
import { afterOn } from '../after.ts';
import { asleep, half, walking, whereNow } from '../life.ts';
import type { Life } from '../life.ts';
import { before, covers } from '../room.ts';
import { ownerWatches } from '../owner.ts';
import { advance } from '../run.ts';
import { startScene } from '../scenes.ts';
import { HOUR, MINUTE, SECOND, addCreature } from '../state.ts';
import { apart } from '../walk.ts';
import { areaAt } from '../../shared/place.ts';

const PLACE = 'home/places/glade-deep.json';
const THREE = ['steepwell', 'selvedge', 'beware'];
const MORNING = Date.UTC(2027, 0, 1, 9);
const STEP = 500; // how often the home is looked at, in ms

export type Choice = { creatures?: number; seed?: number; calm?: number; sceneMinutes?: number; scenes?: boolean; hours?: number };

/** A home of so many, watched. More than the examples are copies of them under other names. */
export function makeHome({ creatures = 3, seed = 1, calm, sceneMinutes, scenes = true }: Choice): Life {
  const life = makeLife({ now: MORNING, seed, place: PLACE, creatures: creatures >= 3 ? THREE : THREE.slice(0, creatures) });
  const w = life.world, more = [...THREE, 'thunderpuff'];
  for (let i = 3; i < creatures; i++) {
    const file = loadCreature(more[(i + 0) % more.length]);
    addCreature(w, { ...file, id: `${file.id}-${i}`, record: { ...file.record, name: `${file.record.name} ${i}` } });
  }
  w.settings.world.creatures = Math.min(12, Math.max(w.settings.world.creatures, creatures + 1));
  if (calm !== undefined) w.settings.pace.calm = calm;
  if (sceneMinutes !== undefined) w.settings.pace.sceneMinutes = sceneMinutes;
  if (scenes) life.onScene = (s) => void startScene(life, rollScene(s, w.count.scene + seed));
  ownerWatches(life, true);
  return life;
}

export type Pace = {
  ideaHalf: number; // seconds: half of all ideas are shorter
  ideaNine: number; // seconds: nine in ten are shorter
  aMinute: number; // share of ideas that last a minute or more
  threeMinutes: number; // and three minutes or more
  newPerHour: number; // new ideas, for each creature
  somethingEvery: number; // seconds: somewhere in the home something new begins
  breath: number; // share of the time with nothing in mind
  walking: number;
  still: number; // sitting or lying by its own choice
  actsPerMinute: number; // for each creature
  inScene: number; // in a scene, or watching one
  plain: number; // share of the time of plain waiting: standing or sitting and doing nothing in particular
  plainLong: number; // share of the time in plain waiting that has gone on for longer than a moment
  hidden: number; // share of the time in which a creature that stands somewhere has more than its edge behind or before another
};

/** Plain waiting that goes on for longer than this many seconds is what gets boring to watch. */
const A_MOMENT = 10;
/** Acts that are nothing to see beyond a turn of the head, or a creature that only stands or sits there. */
const PLAIN_ACTS = ['wait', 'sit', 'look', 'attend', 'go'];
/** These go on being seen after they have ended (draw/acts/index.ts). */
const STILL_SEEN = ['guard', 'hide', 'sulk'];

/** Is there nothing to see in what it does? Not asked of somebody who walks, sleeps, or has a part in a scene. */
export function waitsPlainly(life: Life, id: string): boolean {
  const c = life.creature(id)!, { now } = life.world, act = c.act;
  if (walking(c, now) || asleep(c) || c.stance === 'nap' || c.carried) return false;
  if (!act) return true;
  if (now >= act.ends) return !STILL_SEEN.includes(act.do);
  return PLAIN_ACTS.includes(act.do);
}

/** Chores that are a part of the idea around them. */
const CHORES = ['comes out', 'climbs out'];

export function measure(choice: Choice = {}): Pace {
  const hours = choice.hours ?? 2, life = makeHome(choice), w = life.world;
  advance(life, w.now + 2 * MINUTE); // they have said hello
  life.news = [];
  const lasted: number[] = [], spell = new Map<string, { idea: string; since: number }>();
  let starts = 0, breath = 0, walks = 0, still = 0, acts = 0, inScene = 0, samples = 0, plain = 0, plainLong = 0, hidden = 0, standing = 0;
  const waiting = new Map<string, number>(); // since when
  const end = w.now + hours * HOUR, began = w.now;
  while (w.now < end) {
    advance(life, w.now + STEP);
    for (const n of life.news) if (n.kind === 'act') acts++;
    life.news = [];
    life.events = [];
    const stand = w.creatures.filter((c) => !c.carried && !walking(c, w.now));
    for (const c of stand) {
      standing++;
      if (stand.some((o) => o !== c && covers(w, whereNow(c, w.now).at, whereNow(o, w.now).at, half(c) + half(o)))) hidden++;
    }
    for (const c of w.creatures) {
      samples++;
      const playing = w.playing, area = areaAt(w.place, whereNow(c, w.now).at.x)?.id;
      const scene = !!playing && (playing.cast.includes(c.id) || playing.area === area);
      if (scene) inScene++;
      if (!scene && waitsPlainly(life, c.id)) {
        const since = waiting.get(c.id) ?? (waiting.set(c.id, w.now), w.now);
        plain++;
        if (w.now - since >= A_MOMENT * SECOND) plainLong++;
      } else waiting.delete(c.id);
      if (walking(c, w.now)) walks++;
      else if (!scene && (c.stance === 'sit' || c.stance === 'nap')) still++;
      const idea = c.plan?.idea, was = spell.get(c.id);
      if (!idea && !scene && !asleep(c) && !walking(c, w.now)) breath++;
      if (was && was.idea !== idea) {
        if (was.since > began) lasted.push((w.now - was.since) / SECOND);
        spell.delete(c.id);
      }
      if (idea && !CHORES.includes(idea) && !spell.has(c.id)) {
        spell.set(c.id, { idea, since: w.now });
        starts++;
      }
    }
  }
  lasted.sort((a, b) => a - b);
  const at = (share: number) => lasted[Math.floor(share * (lasted.length - 1))] ?? 0;
  const atLeast = (seconds: number) => lasted.filter((x) => x >= seconds).length / Math.max(1, lasted.length);
  const n = w.creatures.length;
  return {
    ideaHalf: at(0.5), ideaNine: at(0.9), aMinute: atLeast(60), threeMinutes: atLeast(180),
    newPerHour: starts / n / hours, somethingEvery: (hours * 3600) / Math.max(1, starts),
    breath: breath / samples, walking: walks / samples, still: still / samples, actsPerMinute: acts / n / (hours * 60), inScene: inScene / samples, plain: plain / samples, plainLong: plainLong / samples, hidden: hidden / Math.max(1, standing),
  };
}

export type Hatching = {
  welcome: number; // seconds from the hatching until the welcome is over
  firstLeaves: number; // seconds after the hatching until somebody is farther from the nest than a few steps; 600: nobody did
  firstIdea: number; // seconds until the newcomer has an ordinary idea of its own; 600: none
  moment: number; // seconds that what follows lasts, afterglow included
  farAfterOne: number; // how far from the nest the farthest one is after a minute (beyond its seat, where that was more than a few steps out)
  before: number; // share of the time from the tap to the end of the welcome in which somebody stands before the egg or the newcomer
};
const WATCH = 600, FEW_STEPS = 4;
/** What happens after an egg has opened. */
export function measureHatching(choice: Choice = {}): Hatching {
  const life = makeHome({ ...choice, scenes: choice.scenes ?? true }), w = life.world;
  w.settings.world.creatures = 12;
  w.nest = { egg: { id: 'egg-1', creature: loadCreature('thunderpuff') }, given: ['thunderpuff'], foundAt: w.now, hatchedAt: null, stretch: 1 };
  advance(life, w.now + 5 * MINUTE);
  tendNest(life, () => []);
  openEgg(life, 'egg-1');
  const nest = w.place.points.find((p) => p.kind === 'nest')!.at, far = (id: string) => apart(whereNow(life.creature(id)!, w.now).at, nest);
  let watched = 0, inFront = 0;
  const looks = () => {
    if (!w.opening) return;
    watched++;
    if (w.creatures.some((c) => c.id !== 'thunderpuff' && !walking(c, w.now) && before(w, whereNow(c, w.now).at, half(c)))) inFront++;
  };
  while (!life.creature('thunderpuff')) advance(life, w.now + STEP), looks();
  const hatched = w.now, others = w.creatures.filter((c) => c.id !== 'thunderpuff').map((c) => c.id);
  // Off: a few steps away, or farther than its seat if that was farther out (with many at home the seats reach 5.5 m).
  const seat = new Map(others.map((id) => [id, far(id)])), off = (id: string) => far(id) > Math.max(FEW_STEPS, seat.get(id)! + 1.5);
  const out: Hatching = { welcome: WATCH, firstLeaves: WATCH, firstIdea: WATCH, moment: WATCH, farAfterOne: 0, before: 0 };
  while (w.now - hatched < WATCH * SECOND) {
    advance(life, w.now + STEP);
    looks();
    life.news = [];
    life.events = [];
    const t = (w.now - hatched) / SECOND, newcomer = life.creature('thunderpuff')!;
    if (!w.opening && out.welcome === WATCH) out.welcome = t;
    if (!w.opening && !afterOn(w) && out.moment === WATCH) out.moment = t;
    if (out.firstLeaves === WATCH && others.some(off)) out.firstLeaves = t;
    if (out.firstIdea === WATCH && !w.opening && !afterOn(w) && newcomer.plan && newcomer.plan.idea !== 'new here' && !asleep(newcomer)) out.firstIdea = t;
    if (t >= 60 && !out.farAfterOne) out.farAfterOne = Math.max(...others.map((id) => far(id) - Math.max(0, seat.get(id)! - FEW_STEPS)));
  }
  out.before = inFront / Math.max(1, watched);
  return out;
}

const AIMS: [keyof Pace, string, string, (x: number) => string][] = [
  ['ideaHalf', 'half of all ideas are shorter than', '60 s or more', (x) => `${x.toFixed(0)} s`],
  ['ideaNine', 'nine in ten are shorter than', '(one in ten lasts 180 s)', (x) => `${x.toFixed(0)} s`],
  ['aMinute', 'ideas that last a minute', 'half', percent],
  ['threeMinutes', 'ideas that last three minutes', '10 % or more', percent],
  ['newPerHour', 'new ideas an hour, each', '20 to 30', (x) => x.toFixed(0)],
  ['somethingEvery', 'something new somewhere every', '40 to 60 s', (x) => `${x.toFixed(0)} s`],
  ['breath', 'nothing in mind', 'part of the idea', percent],
  ['walking', 'walking', 'under 20 %', percent],
  ['still', 'sitting or lying by its own choice', '20 to 33 %', percent],
  ['actsPerMinute', 'acts a minute, each', '3 to 4', (x) => x.toFixed(1)],
  ['inScene', 'in a scene, or watching one', 'about 17 %', percent],
  ['plain', 'plain waiting: nothing to see', 'under 20 %', percent],
  ['plainLong', 'of it, going on for over 10 seconds', 'under 5 %', percent],
  ['hidden', 'standing where one hides another', 'as little as may be', percent],
];
function percent(x: number) { return `${Math.round(x * 100)} %`; }
const span = (values: number[], show: (x: number) => string) => {
  const [a, b] = [Math.min(...values), Math.max(...values)].map(show);
  return a === b ? a : `${a} to ${b}`;
};

if (process.argv[1] === import.meta.filename) {
  const { values: ask } = parseArgs({ options: { creatures: { type: 'string', default: '3' }, calm: { type: 'string' }, 'minutes-between': { type: 'string' }, 'no-scenes': { type: 'boolean', default: false }, seeds: { type: 'string', default: '1,2,3' } } });
  const choice: Choice = { creatures: Number(ask.creatures), ...(ask.calm !== undefined && { calm: Number(ask.calm) }), ...(ask['minutes-between'] && { sceneMinutes: Number(ask['minutes-between']) }), scenes: !ask['no-scenes'] };
  const seeds = ask.seeds!.split(',').map(Number);
  const runs = seeds.map((seed) => measure({ ...choice, seed }));
  console.log(`${choice.creatures} at home, two watched hours, ${seeds.length} runs\n`);
  console.log(`${''.padEnd(38)}${'measured'.padEnd(20)}aim`);
  for (const [key, label, aim, show] of AIMS) console.log(`${label.padEnd(38)}${span(runs.map((r) => r[key]), show).padEnd(20)}${aim}`);
  const after = seeds.map((seed) => measureHatching({ ...choice, seed }));
  const seconds = (x: number) => (x >= WATCH ? 'not in 10 minutes' : `${x.toFixed(0)} s`);
  console.log('\nAfter a hatching');
  for (const [key, label, aim] of [['welcome', 'the welcome is over after', ''], ['moment', 'what follows lasts', '240 to 360 s'], ['firstLeaves', 'somebody is a few steps away after', 'not before 180 s'], ['firstIdea', "the newcomer's first ordinary idea", 'after its nap']] as const)
    console.log(`${label.padEnd(38)}${span(after.map((r) => r[key]), seconds).padEnd(20)}${aim}`);
  console.log(`${'somebody before the egg or newcomer'.padEnd(38)}${span(after.map((r) => r.before), percent)}`);
  console.log(`${'farthest from the nest after a minute'.padEnd(38)}${span(after.map((r) => r.farAfterOne), (x) => `${x.toFixed(1)} steps`)}`);
}
