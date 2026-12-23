// Where a creature is while it follows a path. The server gives the corners and the times, and this works out the rest:
// it is always at the right spot in time, and hops fit in between.
import { clamp, lerp, smooth } from '../ink/maths.ts';

/** A corner of the path. `ground` is the height of the patch there, `hop` says that one jumps to get here. */
export type Corner = { x: number; z: number; ground: number; hop?: boolean };
export type Where = {
  x: number;
  z: number;
  ground: number;
  lift: number; // above the ground, in a hop
  flying: boolean;
  crouch: number; // 0 to 1: winding up for the next hop
  going: boolean;
};
export type Gait =
  | { kind: 'walk' }
  | { kind: 'hops'; count: number; height: number } // many hops, one after the other
  | { kind: 'leap'; height: number; share: number }; // one leap over the whole path, `share` of the time in the air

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

  constructor(corners: Corner[], starts: number, arrives: number, gait: Gait) {
    this.corners = corners;
    this.starts = starts;
    this.arrives = arrives;
    this.gait = gait;
    for (let i = 1; i < corners.length; i++) this.#along.push(this.#along[i - 1] + Math.hypot(corners[i].x - corners[i - 1].x, corners[i].z - corners[i - 1].z));
    this.length = this.#along.at(-1)!;
  }

  at(now: number): Where {
    const time = this.arrives - this.starts,
      u = time > 0 ? clamp((now - this.starts) / time, 0, 1) : 1,
      going = u > 0 && u < 1;
    const g = this.gait;
    if (g.kind === 'walk') {
      // one even pace, as the server counts it. Only the first and last steps are a little slower
      const r = Math.min(0.12, 160 / Math.max(time, 1)),
        pace = 1 / (1 - r);
      const s = u < r ? (pace * u * u) / (2 * r) : u > 1 - r ? 1 - (pace * (1 - u) ** 2) / (2 * r) : pace * (u - r / 2);
      return { ...this.#spot(s), going, crouch: 0 };
    }
    const count = g.kind === 'hops' ? g.count : 1,
      air = g.kind === 'hops' ? AIR : g.share,
      wind = g.kind === 'hops' ? WIND : Math.min(0.15, 1 - air);
    const n = Math.min(count - 1, Math.floor(u * count)),
      part = u * count - n; // which hop, and how far into it
    const q = clamp((part - wind) / air, 0, 1),
      flying = going && q > 0 && q < 1;
    const spot = this.#spot((n + q) / count);
    return { ...spot, lift: spot.lift + g.height * 4 * q * (1 - q), flying: flying || spot.flying, going, crouch: going && part < wind ? smooth(0, wind, part) : 0 };
  }
  /** Which way it goes at this moment: -1 left, 1 right, 0 towards the watcher or away. */
  side(now: number): number {
    const here = this.at(now),
      soon = this.at(now + Math.max(120, (this.arrives - this.starts) * 0.1));
    const dx = (soon.going ? soon : this.corners.at(-1)!).x - here.x;
    return Math.abs(dx) > 0.02 ? Math.sign(dx) : 0;
  }
  /** The spot at a part of its length, 0 to 1. */
  #spot(s: number): { x: number; z: number; ground: number; lift: number; flying: boolean } {
    const want = s * this.length;
    let i = 1;
    while (i < this.corners.length - 1 && this.#along[i] < want) i++;
    const a = this.corners[i - 1],
      b = this.corners[i];
    const t = clamp((want - this.#along[i - 1]) / (this.#along[i] - this.#along[i - 1] || 1), 0, 1);
    const up = b.ground - a.ground,
      jump = b.hop || Math.abs(up) > 0.12; // too high for a step
    return {
      x: lerp(a.x, b.x, t),
      z: lerp(a.z, b.z, t),
      ground: a.ground + up * (jump ? smooth(0.15, 0.85, t) : t),
      lift: jump ? (0.12 + Math.abs(up) * 0.3) * 4 * t * (1 - t) : 0,
      flying: !!jump && t > 0.02 && t < 0.98,
    };
  }
}
