// Everything that can be seen starts as a closed outline: a list of points, going round against the clock.
import { TAU, clamp, lerp, randomFrom } from './maths.ts';

export type Point = [x: number, y: number];
/** A point to draw a curve through. With a 1 behind it, it is a sharp corner. */
export type Corner = Point | [x: number, y: number, sharp: 1];
export type Outline = Point[];

// One piece of a smooth curve (Catmull-Rom): from b to c, with a and d deciding how it leaves and arrives.
function curvePiece(a: Corner, b: Corner, c: Corner, d: Corner, n: number, out: Point[]): void {
  const f = (p: number, q: number, r: number, s: number, t: number) =>
    0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
  for (let i = 0; i < n; i++) out.push([f(a[0], b[0], c[0], d[0], i / n), f(a[1], b[1], c[1], d[1], i / n)]);
}
const beyond = (p: Corner, q: Corner): Point => [2 * p[0] - q[0], 2 * p[1] - q[1]]; // q mirrored in p: a straight start

export function closedCurve(corners: Corner[], step = 0.03): Outline {
  const n = corners.length;
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    const b = corners[i],
      c = corners[(i + 1) % n];
    const length = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (length < 1e-6) continue;
    const a = b[2] ? beyond(b, c) : corners[(i - 1 + n) % n];
    const d = c[2] ? beyond(c, b) : corners[(i + 2) % n];
    curvePiece(a, b, c, d, Math.max(1, Math.round(length / step)), out);
  }
  return againstClock(out);
}
export function openCurve(points: Point[], step = 0.03): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const b = points[i],
      c = points[i + 1];
    const n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    curvePiece(points[i - 1] ?? beyond(b, c), b, c, points[i + 2] ?? beyond(c, b), n, out);
  }
  out.push([...points[points.length - 1]]);
  return out;
}

export function area(o: Outline): number {
  let sum = 0;
  o.forEach((p, i) => {
    const q = o[(i + 1) % o.length];
    sum += p[0] * q[1] - q[0] * p[1];
  });
  return sum / 2;
}
export const againstClock = (o: Outline): Outline => (area(o) < 0 ? o.slice().reverse() : o);

export function inside(o: Outline, x: number, y: number): boolean {
  let odd = false;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
    const a = o[i],
      b = o[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
  }
  return odd;
}
export function edgeDistance(o: Outline, x: number, y: number): number {
  let best = Infinity;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
    const [ax, ay] = o[j];
    const bx = o[i][0] - ax,
      by = o[i][1] - ay;
    const t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1e-9), 0, 1);
    const dx = x - ax - t * bx,
      dy = y - ay - t * by;
    best = Math.min(best, dx * dx + dy * dy);
  }
  return Math.sqrt(best);
}
/** For every point, the direction that leads straight out. */
export function outward(o: Outline): Point[] {
  return o.map((_, i) => {
    const a = o[(i - 1 + o.length) % o.length],
      b = o[(i + 1) % o.length];
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy) || 1;
    return [dy / l, -dx / l];
  });
}
export function box(o: Outline): { left: number; right: number; low: number; high: number } {
  const b = { left: Infinity, right: -Infinity, low: Infinity, high: -Infinity };
  for (const [x, y] of o) {
    b.left = Math.min(b.left, x);
    b.right = Math.max(b.right, x);
    b.low = Math.min(b.low, y);
    b.high = Math.max(b.high, y);
  }
  return b;
}
/** Where a line from (x, y) leaves the outline. `angle` is in radians, 0 is straight up, to the right is positive. */
export function leaves(o: Outline, x: number, y: number, angle: number): Point {
  const sx = Math.sin(angle),
    sy = Math.cos(angle),
    step = 0.01;
  let r = 0;
  while (r < 2 && inside(o, x + sx * (r + step), y + sy * (r + step))) r += step;
  return [x + sx * r, y + sy * r];
}

/** The same outline with a point every `step`, so that long straight edges can bend too. */
export function withPointsEvery(o: Outline, step: number): Outline {
  const out: Point[] = [];
  o.forEach((p, i) => {
    const q = o[(i + 1) % o.length];
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
    for (let k = 0; k < n; k++) out.push([lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)]);
  });
  return againstClock(out);
}

// ---- ready-made outlines -----------------------------------------------------------------------------------------------

/** A tapering strip that stands on y = 0, from its half-widths. Ears, tails, horns, leaves: most parts are one. */
export function strip(widths: number[], length: number, { tip = 'round', step = 0.03, base = 'cut' }: { tip?: 'round' | 'point'; step?: number; base?: 'cut' | 'round' } = {}): Outline {
  const last = widths.length - 1;
  const right: Corner[] = [],
    left: Corner[] = [];
  widths.forEach((w, i) => {
    if (i === last && tip === 'point') return;
    const y = ((length * i) / last) * (tip === 'round' ? 0.93 : 1);
    right.push([w, y]);
    left.unshift([-w, y]);
  });
  const top: Corner = tip === 'point' ? [0, length, 1] : [0, length];
  const bottom: Corner[] = base === 'round' ? [[0, -widths[0] * 0.6]] : [];
  return closedCurve([...right, top, ...left, ...bottom], step);
}
export function oval(x: number, y: number, rx: number, ry: number, step = 0.03): Outline {
  const n = Math.max(10, Math.round((TAU * Math.max(rx, ry)) / step));
  return Array.from({ length: n }, (_, i): Point => [x + Math.cos((i / n) * TAU) * rx, y + Math.sin((i / n) * TAU) * ry]);
}
/** A star with rounded points. `inner` is how deep it is cut in, `round` how blunt the points are. */
export function star(x: number, y: number, r: number, { points = 5, inner = 0.55, round = 0.25 } = {}): Outline {
  const p = Array.from({ length: points * 2 }, (_, i): Point => {
    const a = Math.PI / 2 + (i * Math.PI) / points,
      k = i % 2 ? r * inner : r;
    return [x + Math.cos(a) * k, y + Math.sin(a) * k];
  });
  const cut = p.flatMap((b, i): Point[] => {
    if (i % 2) return [b];
    const a = p[(i - 1 + p.length) % p.length],
      c = p[(i + 1) % p.length];
    return [
      [lerp(b[0], a[0], round), lerp(b[1], a[1], round)],
      [lerp(b[0], c[0], round), lerp(b[1], c[1], round)],
    ];
  });
  return closedCurve(cut, 0.02);
}
export function spiral(x: number, y: number, r: number, turns: number, start: number): Point[] {
  const n = Math.ceil(turns * 14);
  return Array.from({ length: n + 1 }, (_, i): Point => {
    const t = i / n,
      a = start - t * turns * TAU,
      k = r * (1 - 0.86 * t);
    return [x + Math.cos(a) * k, y + Math.sin(a) * k];
  });
}

// ---- the "hand" of a skin ------------------------------------------------------------------------------------------------
// Tufts of fur, billows of cloud and the flat faces of stone are changes to the outline itself. So they stay crisp and
// move with the soft body.
export type Edge = 'tufts' | 'billows' | 'facets';

export function roughen(o: Outline, edge: Edge, size: number, seed: number): Outline {
  const random = randomFrom(seed);
  const out = outward(o),
    n = o.length;
  const along = [0]; // how far it is along the outline to every point
  o.forEach((p, i) => along.push(along[i] + Math.hypot(o[(i + 1) % n][0] - p[0], o[(i + 1) % n][1] - p[1])));
  const total = along[n];
  return edge === 'facets' ? facets() : waves();

  function facets(): Outline {
    const count = Math.max(6, Math.round(total / (size * 9.5)));
    const shift = random() * 0.5;
    let k = 0;
    const corners = Array.from({ length: count }, (_, c): Point => {
      const s = ((c + shift + (random() - 0.5) * 0.45) / count) * total;
      while (k < n - 1 && along[k + 1] < s) k++;
      const j = random() * size * 0.2;
      return [o[k][0] + out[k][0] * j, o[k][1] + out[k][1] * j];
    });
    // cut the corners a little: chunky, not sharp
    const cut = corners.flatMap((p, i): Point[] => {
      const q = corners[(i + 1) % count];
      return [
        [lerp(p[0], q[0], 0.22), lerp(p[1], q[1], 0.22)],
        [lerp(p[0], q[0], 0.78), lerp(p[1], q[1], 0.78)],
      ];
    });
    return withPointsEvery(cut, 0.03);
  }

  function waves(): Outline {
    const billows = edge === 'billows';
    const count = Math.max(5, Math.round(total / (size * (billows ? 5.2 : 4.2))));
    const phase = random();
    const bounds = Array.from({ length: count }, (_, c) => ((c + phase * 0.5 + (random() - 0.5) * 0.4) / count) * total).sort((a, b) => a - b);
    const heights = bounds.map(() => (billows ? 0.75 + random() * 0.5 : random() < 0.5 ? 0 : 0.55 + random() * 0.6)); // half the tufts are left out
    const steps = 8;
    const result: Point[] = [];
    let k = 0;
    for (let c = 0; c < count; c++) {
      const from = bounds[c],
        to = c + 1 < count ? bounds[c + 1] : bounds[0] + total;
      for (let i = 0; i < steps; i++) {
        const t = i / steps,
          s = (from + (to - from) * t + total) % total;
        while (k < n - 1 && along[k + 1] < s) k++;
        while (k > 0 && along[k] > s) k--;
        const f = (s - along[k]) / (along[k + 1] - along[k] || 1),
          next = (k + 1) % n;
        const nx = lerp(out[k][0], out[next][0], f),
          ny = lerp(out[k][1], out[next][1], f);
        const u = nx > 0 ? 1 - t : t; // tips of fur lean down on both sides
        const h = billows ? Math.sin(t * Math.PI) ** 0.6 : u < 0.8 ? (u / 0.8) ** 1.7 : 1 - (u - 0.8) * 4.6;
        result.push([lerp(o[k][0], o[next][0], f) + nx * h * size * heights[c], lerp(o[k][1], o[next][1], f) + ny * h * size * heights[c]]);
      }
    }
    return againstClock(result);
  }
}
