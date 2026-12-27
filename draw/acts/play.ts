// What a script for an act gets to work with.
import type { Season } from '../../shared/season.ts';
import type { Act } from '../../shared/messages.ts';
import type { Place } from '../../shared/place.ts';
import type { Mover } from '../motion/mover.ts';
import type { Vec } from '../motion/pose.ts';
import type { Layer, Script } from '../motion/script.ts';
import type { Thing } from '../things/thing.ts';

/** Who and what is around. The stage answers these. */
export type Cast = {
  mover(id: string | undefined): Mover | null;
  thing(id: string | undefined): Thing | null;
  /** Where to look for somebody or something: a head, the middle of a thing, a point of the place. */
  point(id: string | undefined): Vec | null;
  nearest(m: Mover): Mover | null;
  heldBy(m: Mover): Thing | null;
  /** Can one stand here, on the ground this creature is on? */
  free(m: Mover, x: number, z: number): boolean;
  /** What happens to whoever hops where it stands: a springy toadstool, a puddle, a heap of leaves. */
  gives(m: Mover): Place['points'][number]['gives'] | null;
  /** What lies in the heap of leaves at this time of the year. */
  season(): Season;
  /** Is this creature under the ground, such as in the cave? */
  roofed(m: Mover): boolean;
  /** Where the watcher is, seen from this creature. */
  watcher(m: Mover): Vec;
  now(): number;
};
export type Play = {
  m: Mover;
  layer: Layer;
  act: Act;
  cast: Cast;
  /** Seconds that are left until the act ends, in the creature's own time. Long acts fill them, short ones wait. */
  left(): number;
  /** Where the one it is about is now, if it is about somebody or something. */
  to: () => Vec | null;
};
export type Performance = (p: Play) => Script;
