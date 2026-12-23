// Eggs in the world. This file is meant to move to `world/eggs.ts` as it is (see WIRING.md); it waits here because
// `world/` belonged to another session when it was written. The tests in studio/tests/ run it with the real world.
import type { CreatureFile } from '../../shared/creature.ts';
import type { Answer, EggNow } from '../../shared/messages.ts';
import type { Spot } from '../../shared/place.ts';
import { HATCH_SECONDS } from '../../draw/things/hatching.ts';
import { asNow } from '../../world/life.ts';
import type { Life } from '../../world/life.ts';
import { roll } from '../../world/luck.ts';
import { SECOND, addCreature } from '../../world/state.ts';
import type { World } from '../../world/state.ts';
import { freeSpot } from '../../world/walk.ts';
import { due, find, newNest, open, shown } from '../nest.ts';
import type { Nest } from '../nest.ts';

/** `nest` becomes an ordinary field of `World`. It may be missing in a world that was saved before there were eggs. */
type WithNest = World & { nest?: Nest };
export const nestOf = (w: World): Nest => ((w as WithNest).nest ??= newNest());
const setNest = (w: World, nest: Nest) => void ((w as WithNest).nest = nest);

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
      setNest(w, next);
      life.note({ kind: 'egg-found', from: 'world', thing: next.egg!.id });
    }
  }
  // Tells the page about a new egg, and also when it can be opened now, or not any more, because the home has changed.
  const now = shown(nestOf(w), nestSpot(w), home(w)),
    before: EggNow | undefined = w.eggs[0];
  if (now && (now.id !== before?.id || now.ready !== before.ready)) {
    w.eggs = [now];
    life.tell({ kind: 'egg', egg: now });
  }
}

/** The owner tapped an egg: the word `open-egg`. */
export function openEgg(life: Life, id: string): Answer {
  const w = life.world,
    opened = open(nestOf(w), id, home(w), w.now);
  if ('why' in opened) return { ok: false, why: opened.why, lines: [] };
  setNest(w, opened.nest);
  w.eggs = [];
  const c = addCreature(w, opened.creature);
  const others = w.creatures.filter((o) => o !== c).map((o) => ({ ...o.at, r: 0.7, flat: 2 }));
  c.at = freeSpot(w.place, { ...nestSpot(w), z: nestSpot(w).z + 0.35 }, others);
  c.freeAt = w.now + ((HATCH_SECONDS + 2) / w.settings.feel.speed) * SECOND; // it comes out first, and then has a look around
  life.note({ kind: 'hatched', from: 'owner', who: c.id, thing: id });
  life.tell({ kind: 'hatch', egg: id, creature: asNow(c, w.now) });
  return { ok: true, lines: [] };
}
