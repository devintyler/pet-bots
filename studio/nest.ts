// The nest: when an egg turns up, when it can be opened, and who is in it. Rules only, for `world/` to use: plain data in,
// plain data out, no clock, no files, no model. The world keeps a `Nest` in its saved state.
//
//   The first three days: one egg waits when the home opens. The next one comes on the morning after a hatching, so a
//   day that you skip costs nothing. After three, an egg is found every `eggDays` days or so.
//   One egg lies in the nest at a time. If the home is full it rests there until there is room, and never spoils.
import type { CreatureFile } from '../shared/creature.ts';
import type { EggNow } from '../shared/messages.ts';
import { FIRST } from './limits.ts';

export type Nest = {
  /** Lies in the nest. The world shows the page only `shown(...)`: who is inside stays a secret of the server. */
  egg: { id: string; creature: CreatureFile } | null;
  /** The ids of all creatures that ever lay here. The incubator hands out none of them again. */
  given: string[];
  /** When the last one was found and when it hatched: milliseconds. */
  foundAt: number | null;
  hatchedAt: number | null;
  /** 0.7 to 1.3: how much longer or shorter than `eggDays` it takes this time. */
  stretch: number;
};
export const newNest = (): Nest => ({ egg: null, given: [], foundAt: null, hatchedAt: null, stretch: 1 });

export type Moment = {
  now: number;
  offset: number; // minutes that the clock on the wall is ahead of UTC
  morning: number; // the hour from which an egg can be found: settings.world.nightTo
  eggDays: number; // settings.world.eggDays
};

const DAY = 86_400_000;
const wall = ({ offset }: Moment, at: number) => at + offset * 60_000;
const dayOf = (m: Moment, at: number) => Math.floor(wall(m, at) / DAY);

/** Is it time for an egg? */
export function due(nest: Nest, m: Moment): boolean {
  if (nest.egg) return false;
  if (nest.foundAt === null) return true; // the very first
  if (nest.hatchedAt === null) return false;
  const nextDay = dayOf(m, m.now) > dayOf(m, nest.hatchedAt) && (wall(m, m.now) % DAY) / 3_600_000 >= m.morning % 24;
  if (nest.given.length < FIRST) return nextDay;
  return nextDay && m.now >= nest.foundAt + m.eggDays * nest.stretch * DAY;
}

/**
 * Call it now and then, with the finished creatures the incubator has. Gives the nest with an egg in it, or null if
 * nothing changes. `luck` is a number from 0 to 1 from the world's own dice.
 */
export function find(nest: Nest, shelf: readonly CreatureFile[], m: Moment, luck: number): Nest | null {
  if (!due(nest, m)) return null;
  const left = shelf.filter((c) => !nest.given.includes(c.id));
  // The first egg waits until all three are finished, so that none of the first days can be late.
  if (!left.length || (nest.foundAt === null && left.length < FIRST)) return null;
  return lay(nest, left[0], m.now, luck);
}
/** This one lies in the nest from now on: found, or bought. */
export const lay = (nest: Nest, creature: CreatureFile, now: number, luck: number): Nest => ({ egg: { id: `egg-${nest.given.length + 1}`, creature }, given: [...nest.given, creature.id], foundAt: now, hatchedAt: nest.hatchedAt, stretch: 0.7 + 0.6 * luck });

/** What the page may know: two colours, and whether it can be opened. */
export function shown({ egg }: Nest, at: EggNow['at'], home: { creatures: number; most: number }): EggNow | null {
  if (!egg) return null;
  const { main, accent } = egg.creature.record.colors;
  return { id: egg.id, at, main, accent, ready: home.creatures < home.most };
}

/** The owner tapped it. */
export function open(nest: Nest, id: string, home: { creatures: number; most: number }, now: number): { nest: Nest; creature: CreatureFile } | { why: string } {
  if (nest.egg?.id !== id) return { why: 'there is no such egg' };
  if (home.creatures >= home.most) return { why: 'the home is full; the egg rests until there is room' };
  return { nest: { ...nest, egg: null, hatchedAt: now }, creature: nest.egg.creature };
}
