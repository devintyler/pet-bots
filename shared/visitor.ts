// Visitors: small animals that come by, stay for a while and go again. They are nobody's and cannot be picked up. The world
// decides who comes and where it goes; the page draws the wings, the glow and the little detours.
import { id, list, maybe, moment, number, object, oneOf } from './check.ts';
import type { Typed } from './check.ts';

export const VISITOR_KINDS = ['butterfly', 'dragonfly', 'firefly', 'ladybird', 'frog', 'bat', 'leaf', 'bubble'] as const; // `leaf`: a falling leaf, a petal, or in winter a clump of snow
export type VisitorKind = (typeof VISITOR_KINDS)[number];

/** A point in the air or on the ground. Unlike a `Spot` it has a height of its own, and needs no ground below it. */
export const AirPoint = object({ x: number(-210, 210), y: number(-1, 12), z: number(-30, 30) });
export type AirPoint = Typed<typeof AirPoint>;

/**
 * Where it is going, in the same way as an `Act`: along `path` at one even pace, from `starts` to `arrives`, and then it
 * stays at the end. With `on` it sits on that creature's head, and `path` only says where it came from.
 */
export const VisitorNow = object({
  id: id(), // its kind and a number, such as "butterfly-12"
  kind: oneOf(VISITOR_KINDS),
  path: list(AirPoint, { least: 1, most: 12 }),
  starts: moment(),
  arrives: moment(),
  on: maybe(id()),
});
export type VisitorNow = Typed<typeof VisitorNow>;

/** Where it is at this moment. The world and the page both ask here, so that they always agree. */
export function visitorAt({ path, starts, arrives }: Pick<VisitorNow, 'path' | 'starts' | 'arrives'>, now: number): AirPoint {
  if (now >= arrives || path.length < 2) return path.at(-1)!;
  const long = (i: number) => Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, path[i].z - path[i - 1].z);
  let whole = 0;
  for (let i = 1; i < path.length; i++) whole += long(i);
  let left = Math.max(0, (now - starts) / (arrives - starts)) * whole;
  for (let i = 1; i < path.length; i++) {
    const d = long(i);
    if (left > d) {
      left -= d;
      continue;
    }
    const k = d ? left / d : 1, a = path[i - 1], b = path[i];
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
  }
  return path.at(-1)!;
}
/** "butterfly-12" is a butterfly, also long after it has left. Null for anybody else. */
export const visitorKind = (name: string | undefined): VisitorKind | null => VISITOR_KINDS.find((k) => name !== undefined && new RegExp(`^${k}-\\d+$`).test(name)) ?? null;
