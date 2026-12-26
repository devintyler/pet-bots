// A drawing is a set of flat shapes, each hung on a ribbon, melted into ONE mesh. Creatures, items, eggs and plants are
// all drawings, which is why they share one line and one light.
//
// After the ribbons have moved, `redraw` bends every shape along its ribbon and draws the outline again. So the line keeps
// its thickness, however much a body squashes.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh } from 'three';
import type { ShaderMaterial } from 'three';
import { mix, shade } from './colour.ts';
import type { Colour } from './colour.ts';
import { clamp, smooth } from './maths.ts';
import { Numbers } from './numbers.ts';
import { box } from './outline.ts';
import type { Outline, Point } from './outline.ts';
import { SEGMENTS } from './ribbon.ts';
import type { Ribbon } from './ribbon.ts';
import { toSurface } from './surface.ts';
import type { SurfaceLook } from './surfaces.ts';

export const INK_WIDTH = 0.0125;
/** Layers lie this far apart in depth: enough to tell them apart, too little to see. */
export const LAYER = 0.0045;

/** What the shader needs to know about where a point belongs. Patterns and the face depend on it. */
export const KIND = { body: 0, limb: 2, other: 3, bodyWithFace: 4, headWithFace: 5 } as const;

export type Fill = {
  outline: Outline;
  color: Colour;
  tip?: Colour; // the colour at the far end
  mix?: Point; // from where to where along the ribbon the one becomes the other, 0 to 1
  colorAt?: (x: number, y: number) => Colour; // instead of the three above
  surface: SurfaceLook;
  inked?: boolean; // the first fill of a piece always gets an outline; the others only with this
};
export type Line = { points: Point[]; width: number; crack?: boolean }; // crack: the light inside an egg shines through

export type Piece = {
  ribbon: Ribbon;
  layer: number; // higher is nearer to the watcher
  kind: number; // from KIND
  fills: Fill[];
  lines?: Line[];
  big?: boolean; // a body or a head: large cells, a full line
  limb?: boolean; // its root melts into what it hangs on
  far?: boolean; // on the side we do not see
  inkLayer?: number; // left out: just behind its own fills
  open?: number; // the outline is left away up to here, so that the piece grows out of what lies under it
  rootColor?: Colour;
  sameSkin?: SurfaceLook; // a fill with this surface wears the pattern of the body
  still?: boolean; // its texture is not shifted. For things that are made of one piece
  paleLines?: boolean; // veins of a leaf
  planar?: boolean; // gets narrower in the "round" turn
  curled?: boolean; // so far curled that its tip must lie over its own root
  mirrored?: boolean; // drawn with y pointing down, as arms and legs are
};

type Hung = { piece: Piece; first: number; count: number; layer: number; x: Float32Array; y: Float32Array; segment: Uint8Array; part: Float32Array; tilt: number };
type HungFill = Hung & { slopeX: Float32Array; slopeY: Float32Array };
export type HungLine = Hung & { closed: boolean; width: Float32Array };

export class Drawing {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  /** Every point that is drawn, three numbers each. The soak test looks through them for impossible ones. */
  readonly positions: Float32Array;
  readonly fills: HungFill[] = [];
  readonly lines: HungLine[] = [];
  #slopes: Float32Array;

  /** `size` is how large the whole thing is: 1 for a middling creature. Larger ones get larger cells. */
  constructor(pieces: Piece[], material: ShaderMaterial, { ink, inkWidth = INK_WIDTH, size = 1 }: { ink: Colour; inkWidth?: number; size?: number }) {
    const rest = new Numbers(), // x, y, distance to the edge, and 1 for ink (2 for a crack)
      color = new Numbers(),
      surface = new Numbers(), // texture, gloss, glow, kind
      index: number[] = [];
    let count = 0;
    const add = (x: number, y: number, edge: number, isInk: number, c: Colour, s: SurfaceLook, kind: number) => {
      let at = rest.room(4);
      rest.all[at] = x, rest.all[at + 1] = y, rest.all[at + 2] = edge, rest.all[at + 3] = isInk;
      at = color.room(3);
      color.all[at] = c[0], color.all[at + 1] = c[1], color.all[at + 2] = c[2];
      at = surface.room(4);
      surface.all[at] = s[0], surface.all[at + 1] = s[1], surface.all[at + 2] = s[2], surface.all[at + 3] = kind;
      return count++;
    };
    const NO_SURFACE: SurfaceLook = [0, 0, 0];

    pieces.forEach((piece, number) => {
      const length = piece.ribbon.length;
      const shift = piece.kind === KIND.other && !piece.still ? 0.13 * number : 0; // or every leaf would have the same spots
      piece.fills.forEach((fill, n) => {
        const { left, right } = box(fill.outline);
        const s = toSurface(fill.outline, {
          cell: piece.big ? 0.052 * Math.max(size, 0.9) : clamp((right - left) / 5, 0.016, 0.045),
          puff: piece.big ? 0.8 : piece.limb ? 0.7 : 0.75,
        });
        const colorAt = (x: number, y: number): Colour => {
          if (fill.colorAt) return fill.colorAt(x, y);
          const [from, to] = fill.mix ?? [0, 1];
          const c = mix(fill.color, fill.tip ?? fill.color, smooth(from, to, clamp(y / length, 0, 1)));
          return piece.rootColor && n === 0 ? mix(piece.rootColor, c, smooth(0.02, 0.5, y / length)) : c;
        };
        const kind = piece.kind === KIND.other && piece.sameSkin === fill.surface ? KIND.limb : piece.kind;
        const first = count;
        const slopeX: number[] = [],
          slopeY: number[] = [];
        s.points.forEach(([x, y], i) => {
          const melt = piece.limb && !piece.far ? smooth(-0.1, 0.42, y / length) : 1;
          add(x + shift, y, s.edge[i] + (1 - melt) * 0.12, 0, colorAt(x, y), fill.surface, kind);
          slopeX.push(s.slope[i][0] * melt);
          slopeY.push(s.slope[i][1] * melt);
        });
        for (const i of s.triangles) index.push(first + i);
        this.fills.push({ ...hang(piece, first, s.points, piece.layer + 0.12 * n), slopeX: Float32Array.from(slopeX), slopeY: Float32Array.from(slopeY) });

        if (n === 0 || fill.inked) {
          // the outline: a strip round the shape
          const rim = s.points.slice(0, s.rim),
            from = count,
            open = piece.open ?? 0;
          const width = rim.map(([, y]) => inkWidth * (open > 0 ? smooth(open * 0.35, open, y) : 1) * (piece.big || piece.limb ? 1 : 0.86));
          rim.forEach(() => (add(0, 0, 0, 1, ink, NO_SURFACE, KIND.other), add(0, 0, 0, 1, ink, NO_SURFACE, KIND.other)));
          rim.forEach((_, i) => {
            const next = (i + 1) % rim.length;
            if (width[i] + width[next] < 1e-5) return;
            const a = from + 2 * i,
              b = from + 2 * next;
            index.push(a, a + 1, b, b, a + 1, b + 1);
          });
          const layer = piece.inkLayer ?? piece.layer + (open > 0 ? 0.05 : -0.25);
          this.lines.push({ ...hang(piece, from, rim, layer), closed: true, width: Float32Array.from(width) });
        }
      });
      for (const line of piece.lines ?? []) {
        const from = count,
          last = line.points.length - 1;
        const under = piece.fills[0].color;
        const c = line.crack ? ink : piece.paleLines ? shade(under, 0.16, 0.7) : mix(ink, under, 0.18);
        const width = line.points.map((_, i) => inkWidth * 0.62 * line.width * (0.35 + 0.65 * Math.sin(Math.PI * clamp((i / last) * 0.8 + 0.18, 0, 1))));
        for (const [x, y] of line.points) for (let side = 0; side < 2; side++) add(x, y, 0, line.crack ? 2 : 1, c, NO_SURFACE, KIND.other);
        for (let i = 0; i < last; i++) {
          const a = from + 2 * i;
          index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
        }
        this.lines.push({ ...hang(piece, from, line.points, piece.layer + (line.crack ? 0.6 : 0.1)), closed: false, width: Float32Array.from(width) });
      }
    });

    const g = new BufferGeometry();
    this.positions = new Float32Array(count * 3);
    this.#slopes = new Float32Array(count * 2);
    g.setAttribute('position', new BufferAttribute(this.positions, 3).setUsage(DynamicDrawUsage));
    g.setAttribute('aSlope', new BufferAttribute(this.#slopes, 2).setUsage(DynamicDrawUsage));
    g.setAttribute('aRest', new BufferAttribute(rest.used(), 4));
    g.setAttribute('aColor', new BufferAttribute(color.used(), 3));
    g.setAttribute('aSurface', new BufferAttribute(surface.used(), 4));
    g.setIndex(index);
    this.mesh = new Mesh(g, material);
    this.mesh.frustumCulled = false; // its size changes all the time, and it is cheap to draw
    this.redraw();
  }

  /**
   * `fan` above 1 spreads the layers apart in depth, for the middle of a card flip. `narrow` below 1 squeezes the pieces
   * marked `planar` towards the line x = `axis`, for the "round" turn.
   */
  redraw(fan = 1, narrow = 1, axis = 0): void {
    const P = this.positions,
      S = this.#slopes,
      depth = LAYER * fan;
    if (narrow < 0.999) this.#squeeze(narrow, axis);
    for (const f of this.fills) {
      const { cx, cy, nx, ny, wide } = f.piece.ribbon,
        { x, y, slopeX, slopeY, segment, part } = f,
        up = f.piece.mirrored ? -1 : 1,
        z = f.layer * depth;
      let o = f.first * 3,
        q = f.first * 2;
      for (let j = 0; j < f.count; j++) {
        const i = segment[j],
          t = part[j],
          ax = nx[i] + (nx[i + 1] - nx[i]) * t,
          ay = ny[i] + (ny[i + 1] - ny[i]) * t,
          w = x[j] * (wide[i] + (wide[i + 1] - wide[i]) * t);
        P[o++] = cx[i] + (cx[i + 1] - cx[i]) * t + ax * w;
        P[o++] = cy[i] + (cy[i + 1] - cy[i]) * t + ay * w;
        P[o++] = z + y[j] * f.tilt * depth;
        S[q++] = slopeX[j] * ax - slopeY[j] * ay * up;
        S[q++] = slopeX[j] * ay + slopeY[j] * ax * up;
      }
    }
    for (const l of this.lines) this.#redrawLine(l, depth);
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.aSlope.needsUpdate = true;
  }
  #squeeze(narrow: number, axis: number): void {
    const done = new Set<Ribbon>();
    for (const { piece } of this.fills) {
      const r = piece.ribbon;
      if (!piece.planar || done.has(r)) continue;
      done.add(r);
      for (let s = 0; s <= SEGMENTS; s++) {
        r.cx[s] = axis + (r.cx[s] - axis) * narrow;
        r.nx[s] *= narrow;
      }
    }
  }
  #redrawLine(l: HungLine, depth: number): void {
    const { cx, cy, nx, ny, wide } = l.piece.ribbon,
      { x, y, segment, part, count, width } = l,
      P = this.positions,
      side = l.piece.mirrored ? -1 : 1;
    for (let j = 0; j < count; j++) {
      const i = segment[j],
        t = part[j],
        w = x[j] * (wide[i] + (wide[i + 1] - wide[i]) * t);
      X[j] = cx[i] + (cx[i + 1] - cx[i]) * t + (nx[i] + (nx[i + 1] - nx[i]) * t) * w;
      Y[j] = cy[i] + (cy[i + 1] - cy[i]) * t + (ny[i] + (ny[i + 1] - ny[i]) * t) * w;
    }
    let o = l.first * 3;
    for (let j = 0; j < count; j++) {
      const a = j ? j - 1 : l.closed ? count - 1 : 0,
        b = j + 1 < count ? j + 1 : l.closed ? 0 : count - 1;
      const dx = X[b] - X[a],
        dy = Y[b] - Y[a],
        length = Math.sqrt(dx * dx + dy * dy) || 1; // not Math.hypot, which some browsers work out far more slowly
      const ox = (dy / length) * side,
        oy = (-dx / length) * side,
        z = l.layer * depth + y[j] * l.tilt * depth;
      // an outline grows outwards only, and is a touch heavier underneath, like a brush pen
      const out = width[j] * (l.closed ? 1.02 - 0.24 * oy : 1),
        back = width[j] * (l.closed ? 0.35 : 1);
      P[o++] = X[j] - ox * back;
      P[o++] = Y[j] - oy * back;
      P[o++] = z;
      P[o++] = X[j] + ox * out;
      P[o++] = Y[j] + oy * out;
      P[o++] = z;
    }
  }

  /** Moves a piece to another layer: a far hand comes to the front to hold something. */
  moveTo(piece: Piece, layer: number): void {
    const by = layer - piece.layer;
    if (!by) return;
    piece.layer = layer;
    for (const list of [this.fills, this.lines]) for (const h of list) if (h.piece === piece) h.layer += by;
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
// room to work in, shared by all drawings
const X = new Float32Array(8000),
  Y = new Float32Array(8000);

/** Works out, once, on which segment of the ribbon every point hangs. */
function hang(piece: Piece, first: number, points: Point[], layer: number): Hung {
  const length = piece.ribbon.length,
    segment = new Uint8Array(points.length),
    part = new Float32Array(points.length);
  points.forEach(([, y], j) => {
    const u = (y / length) * SEGMENTS;
    segment[j] = clamp(Math.floor(u), 0, SEGMENTS - 1);
    part[j] = u - segment[j];
  });
  return {
    piece, first, count: points.length, layer, segment, part,
    x: Float32Array.from(points, (p) => p[0]),
    y: Float32Array.from(points, (p) => p[1]),
    tilt: piece.curled ? 0.9 / length : 0,
  };
}
