// Many drawings that never change shape, melted into one mesh: a meadow of grass costs as much as one creature.
// They can still sway in the wind, because the graphics card does that by itself.
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import type { ShaderMaterial } from 'three';
import type { Colour } from './colour.ts';
import type { Drawing } from './drawing.ts';
import { inkMaterial } from './material.ts';
import type { InkOptions } from './material.ts';

export type Put = {
  x: number;
  y: number;
  z: number;
  size?: number;
  flip?: boolean;
  loose?: number; // how much it sways: 0 a stone, 0.2 a bush, 1 tall grass
  hangs?: boolean; // held at its top, such as a branch with leaves
  tint?: Colour; // multiplies its colours, so that no two bushes are the same green
};

/** A list of numbers that grows, kept the way the graphics wants it: plain lists of this length are slow to fill and to copy. */
class Numbers {
  #all = new Float32Array(4096);
  #length = 0;
  push(...values: number[]): void {
    if (this.#length + values.length > this.#all.length) {
      const more = new Float32Array((this.#all.length + values.length) * 2);
      more.set(this.#all);
      this.#all = more;
    }
    for (let i = 0; i < values.length; i++) this.#all[this.#length++] = values[i];
  }
  all(): Float32Array {
    return this.#all.slice(0, this.#length);
  }
}

export class Still {
  #position = new Numbers();
  #slope = new Numbers();
  #rest = new Numbers();
  #color = new Numbers();
  #surface = new Numbers();
  #sway = new Numbers();
  #pieces: { z: number; first: number; index: ArrayLike<number> }[] = [];
  #count = 0;

  /** Copies a drawing to this spot. The drawing itself is not kept: use it again, or dispose of it. */
  add(drawing: Drawing, { x, y, z, size = 1, flip = false, loose = 0, hangs = false, tint = [1, 1, 1] }: Put): this {
    const g = drawing.mesh.geometry.attributes,
      side = flip ? -1 : 1,
      shift = Math.abs(Math.sin(x * 12.9 + z * 78.2)) * 7; // another piece of the texture for each
    const count = g.position.count;
    const get = (name: string) => g[name].array;
    const [p, s, r, c, m] = ['position', 'aSlope', 'aRest', 'aColor', 'aSurface'].map(get);
    for (let i = 0; i < count; i++) {
      const up = p[3 * i + 1] * size,
        isInk = r[4 * i + 3];
      this.#position.push(x + p[3 * i] * side * size, y + up, z + p[3 * i + 2] * size);
      this.#slope.push(s[2 * i] * side, s[2 * i + 1]);
      this.#rest.push(r[4 * i] + shift, r[4 * i + 1], r[4 * i + 2] * size, isInk);
      for (let k = 0; k < 3; k++) this.#color.push(c[3 * i + k] * (isInk ? 1 : tint[k]));
      this.#surface.push(m[4 * i], m[4 * i + 1], m[4 * i + 2], m[4 * i + 3]);
      this.#sway.push(x, z, hangs ? Math.max(0, 0.9 - up * 0.2) : Math.max(0, up), loose);
    }
    this.#pieces.push({ z, first: this.#count, index: drawing.mesh.geometry.index!.array });
    this.#count += count;
    return this;
  }
  /** The one mesh. `far` leaves out shadows and lamps, for whatever is well behind the creatures. */
  mesh(options: Pick<InkOptions, 'far' | 'uniforms'> = {}): Mesh<BufferGeometry, ShaderMaterial> {
    const index: number[] = [];
    // nearest first, so that the graphics card can skip what is hidden
    for (const p of this.#pieces.sort((a, b) => b.z - a.z)) for (let i = 0; i < p.index.length; i++) index.push(p.index[i] + p.first);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.#position.all(), 3));
    g.setAttribute('aSlope', new BufferAttribute(this.#slope.all(), 2));
    g.setAttribute('aRest', new BufferAttribute(this.#rest.all(), 4));
    g.setAttribute('aColor', new BufferAttribute(this.#color.all(), 3));
    g.setAttribute('aSurface', new BufferAttribute(this.#surface.all(), 4));
    g.setAttribute('aSway', new BufferAttribute(this.#sway.all(), 4));
    g.setIndex(index);
    return new Mesh(g, inkMaterial({ ...options, sway: true }));
  }
}
