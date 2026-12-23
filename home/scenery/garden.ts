// Collects many copies of drawings for a place, in strips from left to right, so that what is outside the picture is not
// drawn at all. Knows where nothing may grow: on the path, on water, and where creatures stand.
import { Still, randomFrom } from '../../draw/ink/index.ts';
import type { Drawing, Put, Random } from '../../draw/ink/index.ts';
import type { Mesh } from 'three';
import type { Place } from '../../shared/place.ts';
import { pathAt } from './grounds.ts';

const STRIP = 3; // how wide a strip is

export class Garden {
  readonly luck: Random;
  #strips = new Map<number, Still>();
  #place: Place;
  #water: ((x: number, z: number) => boolean) | undefined;

  constructor(place: Place, seed: number, water?: (x: number, z: number) => boolean) {
    this.#place = place;
    this.#water = water;
    this.luck = randomFrom(seed);
  }
  between = (from: number, to: number): number => from + this.luck() * (to - from);
  pick = <T>(all: T[]): T => all[Math.floor(this.luck() * all.length)];

  put(drawing: Drawing, x: number, z: number, more: Partial<Put> = {}): this {
    const strip = Math.floor(x / STRIP);
    if (!this.#strips.has(strip)) this.#strips.set(strip, new Still());
    this.#strips.get(strip)!.add(drawing, { x, z, y: -0.012, ...more });
    return this;
  }
  /** Tries `count` spots at random, and plants something on those that are free. */
  sow(count: number, area: { left: number; right: number; back: number; front: number }, what: (x: number, z: number) => [Drawing, Partial<Put>?] | null): void {
    // In clumps rather than evenly: first the middles of the clumps, then plants around them.
    const clumps = Array.from({ length: Math.ceil(count / 14) }, () => ({ x: this.between(area.left, area.right), z: this.between(area.back, area.front), r: this.between(0.25, 0.75) }));
    for (let i = 0; i < count; i++) {
      let x = this.between(area.left, area.right);
      let z = this.between(area.back, area.front);
      if (i % 5) {
        const c = clumps[i % clumps.length];
        const angle = this.luck() * 7;
        const r = Math.sqrt(this.luck()) * c.r;
        [x, z] = [c.x + Math.cos(angle) * r, c.z + Math.sin(angle) * r * 0.7];
      }
      if (!this.free(x, z)) continue;
      const [drawing, more] = what(x, z) ?? [];
      if (drawing) this.put(drawing, x, z, { flip: this.luck() < 0.5, ...more });
    }
  }
  free(x: number, z: number): boolean {
    const p = this.#place;
    if (Math.abs(z - pathAt(x)) < 0.6 || this.#water?.(x, z)) return false;
    // A little room before every point where somebody will stand: things behind and beside them are welcome.
    const near = (at: { x: number; z: number }) => Math.abs(at.x - x) < 0.3 && z - at.z > -0.05 && z - at.z < 0.4;
    if (p.points.some((q) => q.kind !== 'hide' && near(q.at)) || p.joins.some((j) => near(j.from) || near(j.to))) return false;
    // Nothing grows on a floor: not in the room inside the old tree, nor in its door.
    if (p.patches.some((q) => q.id === 'hollow' && Math.abs(x - mean(q.corners.map((c) => c.x))) < 0.75 && z < Math.max(...q.corners.map((c) => c.z)) + 0.2)) return false;
    return p.blocks.every((b) => Math.hypot(b.x - x, b.z - z) > b.r * 0.8);
  }
  meshes(): Mesh[] {
    return [...this.#strips.values()].map((s) => s.mesh());
  }
}
const mean = (all: number[]) => all.reduce((sum, n) => sum + n, 0) / all.length;
