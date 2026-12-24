// Where a creature is while it follows a path. The server gives the corners and the times, and this works out the rest:
// it is always at the right spot in time, and hops fit in between.
import { clamp, lerp, smooth } from '../ink/maths.ts';
import { isLeap, stepLength } from '../../shared/place.ts';

/** A corner of the path. `ground` is the height of the patch there, `hop` says that one jumps to get here. */
export type Corner = { x: number; z: number; ground: number; hop?: boolean; wet?: boolean }; // wet: it swims here
export type Where = {
  x: number;
  z: number;
  ground: number;
  lift: number; // above the ground, in a hop
  flying: boolean;
  crouch: number; // 0 to 1: winding up for the next hop
  going: boolean;
  gone?: number; // in a portal: 0 all there, 1 halfway between the two sides, where nobody sees it
};
export type Gait =
  | { kind: 'walk' }
  | { kind: 'hops'; count: number; height: number } // many hops, one after the other
  | { kind: 'leap'; height: number; share: number }; // one leap over the whole path, `share` of the time in the air

/** A stretch of the way: one jump from corner to corner, or everything between two jumps. `hops`: in how many, 0 for a walk. */
type Stretch = { from: number; to: number; jump?: { a: Corner; b: Corner }; portal?: true; hops: number };
/**
 * How long a jump may last, in ms at the usual speed of 0.7. The server only knows an even pace, and somebody slow would sail
 * through the air as if on the moon: so it waits at the edge, ducks, jumps in its own time, and stands for a moment.
 */
const airTime = (up: number, long: number) => 430 + 330 * Math.sqrt(Math.abs(up)) + 170 * long;

// how a hop divides its time: winding up, in the air, landing
const WIND = 0.3,
  AIR = 0.5;

export class Course {
  readonly corners: Corner[];
  readonly starts: number;
  readonly arrives: number;
  readonly gait: Gait;
  readonly length: number;
  readonly #along: number[] = [0];

  readonly #stretches: Stretch[] = [];

  constructor(corners: Corner[], starts: number, arrives: number, gait: Gait) {
    this.corners = corners;
    this.starts = starts;
    this.arrives = arrives;
    this.gait = gait;
    for (let i = 1; i < corners.length; i++) this.#along.push(this.#along[i - 1] + stepLength(corners[i], corners[i - 1]));
    this.length = this.#along.at(-1)!;
    if (gait.kind === 'leap') return;
    for (let i = 1; i < corners.length; i++) {
      const [a, b] = [corners[i - 1], corners[i]],
        [from, to] = [this.#along[i - 1], this.#along[i]],
        last = this.#stretches.at(-1),
        swims = !!(a.wet && b.wet);
      if (isLeap(a, b)) this.#stretches.push({ from, to, jump: { a, b }, portal: true, hops: 0 });
      else if (b.hop || Math.abs(b.ground - a.ground) > 0.12) this.#stretches.push({ from, to, jump: { a, b }, hops: 0 }); // too high for a step
      else if (last && !last.jump && last.hops < 0 === swims) last.to = to;
      else this.#stretches.push({ from, to, hops: swims ? -1 : 0 });
    }
    for (const s of this.#stretches) s.hops = gait.kind === 'hops' && !s.jump && s.hops === 0 ? Math.max(1, Math.round((gait.count * (s.to - s.from)) / (this.length || 1))) : 0;
  }

  at(now: number): Where {
    const time = this.arrives - this.starts,
      u = time > 0 ? clamp((now - this.starts) / time, 0, 1) : 1,
      going = u > 0 && u < 1;
    const g = this.gait;
    if (g.kind === 'leap') {
      const wind = Math.min(0.15, 1 - g.share),
        q = clamp((u - wind) / g.share, 0, 1);
      return { ...this.#spot(q), lift: g.height * 4 * q * (1 - q), flying: going && q > 0 && q < 1, going, crouch: going && u < wind ? smooth(0, wind, u) : 0 };
    }
    // One even pace, as the server counts it. Only the first and last steps of a walk are a little slower.
    const r = g.kind === 'walk' ? Math.min(0.12, 160 / Math.max(time, 1)) : 0,
      pace = 1 / (1 - r);
    const even = this.length * (u < r ? (pace * u * u) / (2 * r) : u > 1 - r ? 1 - (pace * (1 - u) ** 2) / (2 * r || 1) : pace * (u - r / 2));
    const s = this.#stretches.find((q) => even <= q.to) ?? this.#stretches.at(-1);
    if (!s) return { ...this.#spot(1), lift: 0, flying: false, going, crouch: 0 };
    const long = s.to - s.from,
      part = long ? clamp((even - s.from) / long, 0, 1) : 1;
    if (s.jump && s.portal) {
      // Into the ring and out of the other one: it stays on one side until nobody can see it, and then it is on the other.
      const { a, b } = s.jump, { x, z, ground } = part < 0.5 ? a : b;
      return { x, z, ground, lift: 0, flying: false, going, crouch: 0, gone: 1 - Math.abs(2 * part - 1) };
    }
    if (s.jump) {
      const { a, b } = s.jump,
        up = b.ground - a.ground,
        air = Math.min(1, airTime(up, long) / Math.max(1, (time * long) / (this.length || 1))),
        wait = (1 - air) * 0.6;
      const t = clamp((part - wait) / air, 0, 1),
        flying = going && t > 0.02 && t < 0.98;
      return {
        x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), ground: a.ground + up * smooth(0.15, 0.85, t), lift: (0.12 + Math.abs(up) * 0.3) * 4 * t * (1 - t),
        flying, going, crouch: going && part < wait ? smooth(0, wait, part) : 0,
      };
    }
    if (g.kind !== 'hops' || !s.hops) return { ...this.#spot(even / (this.length || 1)), lift: 0, flying: false, going, crouch: 0 };
    const n = Math.min(s.hops - 1, Math.floor(part * s.hops)),
      into = part * s.hops - n; // which hop, and how far into it
    const q = clamp((into - WIND) / AIR, 0, 1),
      quick = clamp(((time * long) / (this.length || 1) / s.hops) / (time / g.count), 0.3, 1); // a short stretch has quicker, lower hops
    return {
      ...this.#spot((s.from + ((n + q) / s.hops) * long) / (this.length || 1)), lift: g.height * quick ** 2 * 4 * q * (1 - q),
      flying: going && q > 0 && q < 1, going, crouch: going && into < WIND ? smooth(0, WIND, into) : 0,
    };
  }
  /** Which way it goes at this moment: -1 left, 1 right, 0 towards the watcher or away. */
  side(now: number): number {
    const here = this.at(now),
      soon = this.at(now + Math.max(120, (this.arrives - this.starts) * 0.1));
    const dx = (soon.going ? soon : this.corners.at(-1)!).x - here.x;
    return Math.abs(dx) > 0.02 && !isLeap(here, { x: here.x + dx }) ? Math.sign(dx) : 0;
  }
  /** The spot at a part of its length, 0 to 1. */
  #spot(s: number): { x: number; z: number; ground: number } {
    const want = s * this.length;
    let i = 1;
    while (i < this.corners.length - 1 && this.#along[i] < want) i++;
    const a = this.corners[i - 1],
      b = this.corners[i];
    const t = clamp((want - this.#along[i - 1]) / (this.#along[i] - this.#along[i - 1] || 1), 0, 1);
    return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), ground: lerp(a.ground, b.ground, t) };
  }
}
