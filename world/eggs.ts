// Eggs in the home: one turns up in the nest, rests there while the home is full, and hatches when you tap it. When it is
// time for one is decided in studio/nest.ts. No model and no files are needed here: the creature moves in with its egg.
import type { CreatureFile } from '../shared/creature.ts';
import type { Answer, EggNow } from '../shared/messages.ts';
import type { Spot } from '../shared/place.ts';
import { due, find, newNest, open, shown } from '../studio/nest.ts';
import type { Nest } from '../studio/nest.ts';
import { asNow, asleep, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { roll } from './luck.ts';
import { SECOND, addCreature } from './state.ts';
import type { World } from './state.ts';
import { apart, freeSpot } from './walk.ts';

/** How long hatching takes on the page, at speed 1: HATCH_SECONDS in draw/things/hatching.ts. A test compares the two. */
export const HATCHES = 9;

/** A world that was saved before there were eggs has no nest yet. */
export const nestOf = (w: World): Nest => (w.nest ??= newNest());

const home = (w: World) => ({ creatures: w.creatures.length, most: w.settings.world.creatures });
const nestSpot = (w: World): Spot => (w.place.points.find((p) => p.kind === 'nest') ?? w.place.points[0]).at;

/** Call it with every tick, after `advance`. `shelf`: the finished creatures that the incubator has. */
export function tendNest(life: Life, shelf: () => readonly CreatureFile[]): void {
  const w = life.world;
  const { nightTo, eggDays } = w.settings.world;
  const moment = { now: w.now, offset: w.offset, morning: nightTo, eggDays };
  if (due(nestOf(w), moment)) {
    const creatures = shelf();
    const next = creatures.length ? find(nestOf(w), creatures, moment, roll(w.luck)) : null;
    if (next) {
      w.nest = next;
      life.note({ kind: 'egg-found', from: 'world', thing: next.egg!.id });
    }
  }
  // Tells the page about a new egg, and also when it can be opened now, or not any more, or when the nest has moved.
  const now = shown(nestOf(w), nestSpot(w), home(w)),
    before: EggNow | undefined = w.eggs[0];
  if (now && JSON.stringify(now) !== JSON.stringify(before)) {
    w.eggs = [now];
    life.tell({ kind: 'egg', egg: now });
  }
}

/** The owner tapped an egg: the word `open-egg`. */
export function openEgg(life: Life, id: string): Answer {
  const w = life.world,
    opened = open(nestOf(w), id, home(w), w.now);
  if ('why' in opened) return { ok: false, why: opened.why, lines: [] };
  w.nest = opened.nest;
  w.eggs = [];
  const c = addCreature(w, opened.creature);
  const others = w.creatures.filter((o) => o !== c).map((o) => ({ ...o.at, r: 0.7, flat: 2 }));
  c.at = freeSpot(w.place, { ...nestSpot(w), z: nestSpot(w).z + 0.35 }, others);
  c.freeAt = c.hatches = Math.round(w.now + ((HATCHES + 2) / w.settings.feel.speed) * SECOND); // it comes out first, and then has a look around
  const because = life.note({ kind: 'hatched', from: 'owner', who: c.id, thing: id });
  life.tell({ kind: 'hatch', egg: id, creature: asNow(c, w.now) });
  // Whoever is near and awake comes to see what is cracking there.
  for (const o of w.creatures)
    if (o !== c && !o.carried && !asleep(o) && !w.playing?.cast.includes(o.id) && apart(whereNow(o, w.now).at, c.at) < 6)
      o.plan = { idea: 'somebody hatches', because, steps: [{ do: 'look', to: c.id, feel: 'curious', stay: 7, main: true }] };
  return { ok: true, lines: [] };
}
