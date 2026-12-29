// A gust of wind, yours or a storm's. Everything in its path feels it a little: what lies about shifts (light things
// farther), who is up and free is pushed a short way, a small one leaves the ground and lands, a heavy bold one only
// stands against it, and each then makes of it what its temperament says. It gets to one after the other, as it blows.
// Who sleeps stirs and sleeps on; who is busy with something that matters more only braces. Nobody is moved into anybody,
// into water, or out of its part of the place.
import { areaAt, canStand, isDoorway, isWater } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import type { GustHit } from '../shared/messages.ts';
import { inWind } from '../shared/wind.ts';
import type { Line } from '../shared/wind.ts';
import { begin, makeWay, others } from './acts.ts';
import { asleep, half, walking, whereNow, whereTo } from './life.ts';
import type { Life } from './life.ts';
import { between, chance, one } from './luck.ts';
import type { Luck } from './luck.ts';
import { busy, glance } from './pace.ts';
import { SECOND, nearThings } from './state.ts';
import type { Creature, Step, Thing } from './state.ts';
import { free } from './touched.ts';
import { apart, findPath } from './walk.ts';
import { View } from './ideas.ts';

/** Light enough to be taken along: it rolls, floats or is small. */
export const light = (t: Thing) => !!t.at && !t.wrapped && (t.record.rolls || t.record.floats || t.record.size <= 0.14);

const round = (x: number) => Math.round(x * 1000) / 1000;
/** How long the wind takes for one step of the ground, and how much the moment varies by chance, in ms. */
const PER_STEP = 140, JITTER = 260;

/** Small or light enough to leave the ground. */
const flies = (c: Creature) => c.record.moves.weight < 0.25 || (c.record.body.size < 0.95 && c.record.moves.weight < 0.6);
const stands = (c: Creature) => c.record.moves.weight > 0.6 && c.record.mind.bold > 0.55;
/** Something it has begun is about to come of it, such as a thing changing hands. */
const midway = (life: Life, c: Creature) => !!c.act && life.world.later.some((l) => l.by?.who === c.id && l.by.act === c.act!.act);

export type Blown = { things: Thing[]; reached: Creature[] };

/** `strength` 1 is your own gust. `by` whom it is told. `line`: how high it blows; without one, at every height. */
export function blow(life: Life, from: number, to: number, by: 'owner' | 'weather', strength: number, luck: Luck, line?: Line): Blown {
  const ground = (s: Spot) => w.place.patches.find((p) => p.id === s.patch)?.height ?? 0;
  const felt = (s: Spot, tall: number) => inWind(line ?? {}, ground(s), tall, s.z);
  const w = life.world, sign = to >= from ? 1 : -1, least = Math.min(from, to) - 0.5, most = Math.max(from, to) + 0.5;
  const area = areaAt(w.place, from)?.id;
  const inPath = (s: Spot) => s.x >= least && s.x <= most && areaAt(w.place, s.x)?.id === area;
  // Downwind first: whoever is farthest along makes way for who comes after.
  const downwind = <T>(all: T[], at: (x: T) => Spot) => [...all].sort((a, b) => sign * (at(b).x - at(a).x));
  const may = (s: Spot) => canStand(w.place, s) && !isDoorway(w.place, s.patch) && !isWater(w.place, s.patch) && areaAt(w.place, s.x)?.id === area;

  const things: Thing[] = [];
  for (const t of downwind(w.things.filter((t) => t.at && inPath(t.at) && felt(t.at, t.record.size)), (t) => t.at!)) {
    const far = strength * (light(t) ? between(luck, 0.7, 1.2) : between(luck, 0.12, 0.3));
    const taken = [...nearThings(w, t.id), ...w.creatures.map((c) => ({ ...whereTo(c), r: half(c) + t.record.size, flat: 2 }))];
    for (const share of [1, 0.7, 0.45, 0.2]) {
      const there = { ...t.at!, x: round(t.at!.x + sign * far * share) };
      if (!may(there) || taken.some((o) => o.patch === there.patch && apart(there, o, o.flat) < o.r && apart(t.at!, o, o.flat) >= o.r)) continue;
      t.at = there;
      things.push(t);
      life.tellThing(t);
      break;
    }
  }

  // Indoors, in the hollow of the old tree, there is no wind.
  const reached = downwind(w.creatures.filter((c) => !c.carried && inPath(whereNow(c, w.now).at) && felt(whereNow(c, w.now).at, half(c) * 2) && whereNow(c, w.now).at.patch !== 'hollow'), (c) => whereNow(c, w.now).at);
  const taken: (Spot & { r: number })[] = [];
  const hits = reached.map((c) => {
    const at = whereNow(c, w.now).at;
    const when = Math.round(w.now + 100 + Math.abs(at.x - (sign > 0 ? least : most)) * PER_STEP + between(luck, 0, JITTER));
    let how: GustHit = asleep(c) ? 'stirs' : !free(life, c) || midway(life, c) || walking(c, w.now) || stands(c) ? 'braces' : flies(c) ? 'lifted' : 'pushed';
    let goal: Spot | undefined;
    if (how === 'pushed' || how === 'lifted') {
      const far = strength * (how === 'lifted' ? 0.8 : 0.45) * (1.25 - 0.6 * c.record.moves.weight);
      for (const share of [1, 0.6, 0.3]) {
        const there = { ...at, x: round(at.x + sign * far * share) };
        const space = (o: Spot, r: number) => o.patch !== there.patch || apart(there, o, 2) >= r || apart(there, o, 2) >= apart(at, o, 2);
        if (may(there) && w.creatures.every((o) => o === c || space(whereTo(o), (half(c) + half(o)) * 0.9)) && taken.every((o) => space(o, half(c) + o.r))) {
          goal = there;
          break;
        }
      }
      // A small one is lifted all the same, and lands where it was.
      if (!goal && how === 'pushed') how = 'braces';
    }
    taken.push({ ...(goal ?? at), r: half(c) });
    if (how !== 'stirs') life.later({ when, kind: 'blown', who: c.id, how, from: sign, ...(goal && { to: goal }) });
    return { who: c.id, how, when };
  });
  life.tell({ kind: 'gusted', from, to, by, hits, ...line });
  return { things, reached };
}

/** What one makes of it, by temperament. */
function makesOfIt(life: Life, c: Creature): Step[] {
  const v = new View(life, c), { bold, cheer, curious } = c.record.mind;
  const does: Step[][] = [
    ...(bold < 0.4 ? [[{ do: 'look', how: 'secretly', stay: 1.5, feel: 'scared' } as Step]] : []),
    ...(cheer > 0.6 ? [[{ do: 'laugh', feel: 'joy' } as Step], [{ do: 'hop', feel: 'joy' } as Step]] : []),
    ...(cheer < 0.4 ? [[{ do: 'stomp', feel: 'cross' } as Step]] : []),
    ...(curious > 0.6 ? [[{ do: 'look', how: 'hard', feel: 'curious' } as Step]] : []),
  ];
  return [...(does.length ? one(life.world.luck, does) : [{ do: 'look', stay: 1, feel: 'surprised' } as Step]), ...(chance(life.world.luck, 0.35) ? v.say('blown', undefined, 2) : [])];
}

/** The wind has got to it (run.ts). `then`: it goes after what the wind has taken. */
export function isBlown(life: Life, who: string, how: GustHit, sign: number, to?: Spot, then?: Step[]): void {
  const w = life.world, c = life.creature(who);
  if (!c || asleep(c) || c.carried || !free(life, c) || midway(life, c)) return;
  const keeps = !then && busy(life, c), at = whereNow(c, w.now).at, faces = sign > 0 ? 'left' : 'right';
  const path = to ? findPath(w.place, at, to, others(life, c)) : null;
  if (path?.length === 2) {
    begin(life, c, { do: 'pushed', path, walk: 0.6 / w.settings.feel.speed, takes: how === 'lifted' ? 1.4 : 1, feel: 'surprised', faces });
    makeWay(life, c);
  } else if (!walking(c, w.now)) begin(life, c, { do: 'attend', takes: 1, feel: 'surprised', faces });
  else return; // on its way somewhere: it leans into it, as the page shows, and walks on
  const steps = then ?? makesOfIt(life, c); // whoever goes after something does not stop to make anything else of it
  if (keeps) c.plan!.steps.unshift(...glance(steps, c.id));
  else c.plan = { idea: 'answers: wind', steps };
  c.owed = null;
  c.freeAt = Math.max(c.act!.ends, w.now + SECOND);
}
