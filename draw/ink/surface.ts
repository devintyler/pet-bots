// Turns an outline into triangles that can be lit as if the shape were softly blown up.
import Delaunator from 'delaunator';
import { keyOf, made } from './made.ts';
import type { Inside } from './made.ts';
import { clamp } from './maths.ts';
import { box, edgeDistance, inside, outward } from './outline.ts';
import type { Outline, Point } from './outline.ts';

export type Surface = {
  points: Point[]; // the first `rim` of them are the outline itself
  rim: number;
  edge: number[]; // how far each point is from the outline
  slope: Point[]; // which way the surface leans there, as x and y of its normal
  triangles: number[];
};

/**
 * Asks how far a rubber sheet, pinned down along the outline, would puff up (a Poisson equation, on a small grid). Its
 * slope is smooth and balloon-like for ANY outline. That is what lets light fall across a flat drawing.
 */
function blowUp(o: Outline, puff: number): (x: number, y: number) => Point {
  const b = box(o);
  const cell = Math.max(b.right - b.left, b.high - b.low) / 30;
  const W = Math.ceil((b.right - b.left) / cell) + 3,
    H = Math.ceil((b.high - b.low) / cell) + 3;
  const within = new Uint8Array(W * H),
    height = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) within[j * W + i] = inside(o, b.left + (i - 1) * cell, b.low + (j - 1) * cell) ? 1 : 0;
  // Only the points inside are worked on, row by row: listed once, or every round would look at all of them again.
  const list: number[] = [];
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) if (within[j * W + i]) list.push(j * W + i);
  const cells = Int32Array.from(list);
  for (let round = 0; round < 90; round++)
    for (let n = 0; n < cells.length; n++) {
      const k = cells[n];
      height[k] += 1.72 * ((height[k - 1] + height[k + 1] + height[k - W] + height[k + W] + 1) / 4 - height[k]);
    }
  const at = (x: number, y: number) => {
    const fx = clamp((x - b.left) / cell + 1, 0, W - 1.001),
      fy = clamp((y - b.low) / cell + 1, 0, H - 1.001);
    const i = fx | 0,
      j = fy | 0,
      u = fx - i,
      v = fy - j,
      k = j * W + i;
    return (height[k] * (1 - u) + height[k + 1] * u) * (1 - v) + (height[k + W] * (1 - u) + height[k + W + 1] * u) * v;
  };
  return (x, y) => {
    const e = cell * 0.9,
      g = puff / Math.sqrt(Math.max(at(x, y), 0.15));
    const nx = (-(at(x + e, y) - at(x - e, y)) / 1.8) * g,
      ny = (-(at(x, y + e) - at(x, y - e)) / 1.8) * g;
    const l = Math.hypot(nx, ny, 1);
    return [nx / l, ny / l];
  };
}

/**
 * `cell` is the distance between points: small bends need small cells. `puff` is how round it looks. The outline itself is
 * quickly done; what lies inside it may have been worked out ahead (made.ts).
 */
export function toSurface(o: Outline, { cell = 0.06, puff = 0.85 } = {}): Surface {
  const rim = o.length,
    out = outward(o),
    key = made.known.size || made.keep ? keyOf(o, cell, puff) : '';
  let inner = made.known.get(key);
  if (inner) made.found++;
  else {
    made.missed++;
    inner = fill(o, out, cell, puff);
  }
  made.keep?.set(key, inner);
  const points: Point[] = o.slice(),
    edge = o.map(() => 0),
    slope = out.map(([x, y]): Point => [x * 0.93, y * 0.93]),
    n = inner.numbers;
  for (let i = 0; i < n.length; i += 5) {
    points.push([n[i], n[i + 1]]);
    edge.push(n[i + 2]);
    slope.push([n[i + 3], n[i + 4]]);
  }
  return { points, rim, edge, slope, triangles: Array.from(inner.triangles) };
}

/** The points inside an outline and the triangles between all of them: the slow part. */
function fill(o: Outline, out: Point[], cell: number, puff: number): Inside {
  const rim = o.length,
    points: Point[] = o.slice(),
    numbers: number[] = [];
  const lean = blowUp(o, puff);
  const add = (x: number, y: number, least: number) => {
    if (!inside(o, x, y)) return;
    const e = edgeDistance(o, x, y);
    if (e <= least) return;
    points.push([x, y]);
    numbers.push(x, y, e, ...lean(x, y));
  };
  // one ring just inside the outline keeps the light along the edge even
  const ring = cell * 0.55;
  for (let i = 0; i < rim; i += 2) add(o[i][0] - out[i][0] * ring, o[i][1] - out[i][1] * ring, ring * 0.8);
  // the rest: rows that are shifted by half a cell, like bricks
  const b = box(o);
  for (let y = b.low, row = 0; y <= b.high; y += cell * 0.87, row++) for (let x = b.left + (row & 1 ? cell / 2 : 0); x <= b.right; x += cell) add(x, y, ring * 1.7);

  const all = new Delaunator(Float64Array.from(points.flat())).triangles;
  const kept: { corners: [number, number, number]; y: number }[] = [];
  for (let i = 0; i < all.length; i += 3) {
    const [p, q, r] = [all[i], all[i + 1], all[i + 2]];
    const x = (points[p][0] + points[q][0] + points[r][0]) / 3,
      y = (points[p][1] + points[q][1] + points[r][1]) / 3;
    const onlyRim = p < rim && q < rim && r < rim; // such a triangle may bridge a dent, outside the shape
    if (!onlyRim || inside(o, x, y)) kept.push({ corners: [p, r, q], y });
  }
  kept.sort((a, c) => a.y - c.y); // root first, so that a curled horn draws its tip over its base
  // Rounded as a file keeps them, so that what is made here and what comes ready are the same to the last bit.
  return { numbers: Float32Array.from(numbers), triangles: Uint16Array.from(kept.flatMap((t) => t.corners)) };
}
