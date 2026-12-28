// Many drawings that never change shape, melted into one mesh: a meadow of grass costs as much as one creature.
// They can still sway in the wind, because the graphics card does that by itself.
import { Box3, BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three';
import type { ShaderMaterial } from 'three';
import type { Colour } from './colour.ts';
import type { Drawing } from './drawing.ts';
import { inkMaterial } from './material.ts';
import { Numbers } from './numbers.ts';
import { THRIFT } from './thrift.ts';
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
  large?: boolean; // a tree or a house: it may turn see-through in front of somebody (through.ts). The rest stays solid
};

const CORNER = new Vector3();

export class Still {
  #position = new Numbers();
  #slope = new Numbers();
  #rest = new Numbers();
  #color = new Numbers();
  #surface = new Numbers();
  #sway = new Numbers();
  #large = new Numbers();
  /** Round the large ones only; null: there is none. */
  #room: Box3 | null = null;
  #pieces: { z: number; first: number; index: ArrayLike<number> }[] = [];
  #count = 0;

  /** Copies a drawing to this spot. The drawing itself is not kept: use it again, or dispose of it. */
  add(drawing: Drawing, { x, y, z, size = 1, flip = false, loose = 0, hangs = false, tint = [1, 1, 1], large = false }: Put): this {
    const g = drawing.mesh.geometry.attributes,
      side = flip ? -1 : 1,
      shift = Math.abs(Math.sin(x * 12.9 + z * 78.2)) * 7; // another piece of the texture for each
    const count = g.position.count;
    const get = (name: string) => g[name].array;
    const [p, s, r, c, m] = ['position', 'aSlope', 'aRest', 'aColor', 'aSurface'].map(get);
    // Room for the whole drawing at once, and then straight into the arrays: this runs a million times when a place is built.
    let at3 = this.#position.room(3 * count), at2 = this.#slope.room(2 * count), at4 = this.#rest.room(4 * count);
    this.#color.room(3 * count); // lies like the position
    this.#surface.room(4 * count); // and these two like the rest
    this.#sway.room(4 * count);
    let at1 = this.#large.room(count);
    const flags = this.#large.all;
    const position = this.#position.all, slope = this.#slope.all, rest = this.#rest.all, color = this.#color.all, surface = this.#surface.all, sway = this.#sway.all;
    const [red, green, blue] = tint;
    for (let i = 0; i < count; i++, at3 += 3, at2 += 2, at4 += 4) {
      const up = p[3 * i + 1] * size,
        isInk = r[4 * i + 3];
      position[at3] = x + p[3 * i] * side * size;
      position[at3 + 1] = y + up;
      position[at3 + 2] = z + p[3 * i + 2] * size;
      slope[at2] = s[2 * i] * side;
      slope[at2 + 1] = s[2 * i + 1];
      rest[at4] = r[4 * i] + shift;
      rest[at4 + 1] = r[4 * i + 1];
      rest[at4 + 2] = r[4 * i + 2] * size;
      rest[at4 + 3] = isInk;
      color[at3] = c[3 * i] * (isInk ? 1 : red);
      color[at3 + 1] = c[3 * i + 1] * (isInk ? 1 : green);
      color[at3 + 2] = c[3 * i + 2] * (isInk ? 1 : blue);
      surface[at4] = m[4 * i];
      surface[at4 + 1] = m[4 * i + 1];
      surface[at4 + 2] = m[4 * i + 2];
      surface[at4 + 3] = m[4 * i + 3];
      sway[at4] = x;
      sway[at4 + 1] = z;
      sway[at4 + 2] = hangs ? Math.max(0, 0.9 - up * 0.2) : Math.max(0, up);
      sway[at4 + 3] = loose;
      flags[at1++] = large ? 1 : 0;
      if (large) (this.#room ??= new Box3()).expandByPoint(CORNER.fromArray(position, at3));
    }
    this.#pieces.push({ z, first: this.#count, index: drawing.mesh.geometry.index!.array });
    this.#count += count;
    return this;
  }
  /**
   * The one mesh. `far` leaves out shadows and lamps, for whatever is well behind the creatures. With THRIFT it leaves the
   * Still empty: what was collected is large, and a scene that holds on to the Still would hold all of it a second time.
   */
  mesh(options: Pick<InkOptions, 'far' | 'uniforms'> = {}): Mesh<BufferGeometry, ShaderMaterial> {
    // nearest first, so that the graphics card can skip what is hidden
    const pieces = this.#pieces.sort((a, b) => b.z - a.z);
    let corners = 0, highest = 0;
    for (const p of pieces) {
      corners += p.index.length;
      for (let i = 0; i < p.index.length; i++) highest = Math.max(highest, p.index[i] + p.first);
    }
    // two bytes a corner while they are enough, as three.js would choose itself (65535 is left out: the graphics read it as a break)
    const index = highest < 65535 ? new Uint16Array(corners) : new Uint32Array(corners);
    let at = 0;
    for (const p of pieces) for (let i = 0; i < p.index.length; i++) index[at++] = p.index[i] + p.first;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.#position.used(), 3));
    g.setAttribute('aSlope', new BufferAttribute(this.#slope.used(), 2));
    g.setAttribute('aRest', new BufferAttribute(this.#rest.used(), 4));
    g.setAttribute('aColor', new BufferAttribute(this.#color.used(), 3));
    g.setAttribute('aSurface', new BufferAttribute(this.#surface.used(), 4));
    g.setAttribute('aSway', new BufferAttribute(this.#sway.used(), 4));
    g.setAttribute('aLarge', new BufferAttribute(this.#large.used(), 1));
    g.setIndex(new BufferAttribute(index, 1));
    const mesh = new Mesh(g, inkMaterial({ ...options, sway: true }));
    mesh.userData.large = this.#room;
    if (!THRIFT.on) return mesh;
    [this.#position, this.#slope, this.#rest, this.#color, this.#surface, this.#sway, this.#large] = [new Numbers(), new Numbers(), new Numbers(), new Numbers(), new Numbers(), new Numbers(), new Numbers()];
    [this.#pieces, this.#count, this.#room] = [[], 0, null];
    return mesh;
  }
}
