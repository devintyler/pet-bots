// The body and head shapes a record can name: half-widths from the feet up.
import type { SHAPES as WORDS } from '../../shared/creature.ts';
import { clamp, closedCurve, lerp, openCurve, withPointsEvery } from '../ink/index.ts';
import type { Outline, Point } from '../ink/index.ts';

export const SHAPES: Record<(typeof WORDS)[number], number[]> = {
  pear: [0.8, 1, 0.97, 0.82, 0.68, 0.46],
  egg: [0.66, 0.94, 1, 0.93, 0.76, 0.46],
  round: [0.58, 0.9, 1, 1, 0.9, 0.58],
  gumdrop: [0.94, 1, 0.98, 0.93, 0.82, 0.54],
  drop: [0.7, 1, 0.92, 0.66, 0.36, 0.13],
  loaf: [0.92, 1, 1, 1, 0.98, 0.84],
  bell: [1, 0.93, 0.78, 0.72, 0.66, 0.44],
  onion: [0.62, 1, 0.98, 0.7, 0.3, 0.13],
  pumpkin: [0.68, 1, 1, 0.94, 0.62],
  triangle: [1, 1, 0.86, 0.66, 0.46, 0.26],
  topheavy: [0.5, 0.7, 0.88, 1, 1, 0.72],
  peanut: [0.84, 1, 0.86, 0.74, 0.86, 0.66],
  cheeky: [0.82, 1, 0.97, 0.86, 0.6],
  wide: [0.62, 0.96, 1, 0.94, 0.62],
  square: [0.9, 1, 1, 1, 0.9],
  peach: [0.7, 1, 1, 0.84, 0.5],
};

/** A name from the list, or widths of its own; the widest place counts as 1. */
export function widthsOf(shape: keyof typeof SHAPES | number[]): number[] {
  if (!Array.isArray(shape)) return SHAPES[shape];
  const widest = Math.max(...shape);
  return shape.map((w) => w / widest);
}

/** Draws the widths as a body: a dome on top, and a flatter base like a cushion. `standsOn` 0.62 is flat, 0.9 is round. */
export function bodyOutline(widths: number[], half: number, height: number, standsOn: number): Outline {
  const n = widths.length;
  const curve = openCurve([[-0.5, widths[0]], ...widths.map((w, i): Point => [i, w]), [n - 0.5, widths[n - 1]]], 0.2);
  const widthAt = (t: number) => {
    const x = t * n - 0.5;
    const i = curve.findIndex((p, k) => k > 0 && p[0] >= x);
    if (i < 0) return widths[n - 1];
    const [a, b] = [curve[i - 1], curve[i]];
    return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0] || 1), 0, 1));
  };
  const top = clamp((widths[n - 1] * half * 0.95) / height, 0.06, 0.5),
    base = clamp((widths[0] * half * standsOn) / height, 0.06, 0.4);
  const right = Array.from({ length: 25 }, (_, i): Point => {
    const t = 0.5 - 0.5 * Math.cos((Math.PI * (i + 1)) / 26);
    let k = 1;
    if (t > 1 - top) k = Math.sqrt(Math.max(0, 1 - ((t - 1 + top) / top) ** 2));
    if (t < base) k = Math.max(0, 1 - ((base - t) / base) ** 2.6) ** (1 / 2.6);
    return [widthAt(t) * k * half, t * height];
  });
  const left = right.map(([x, y]): Point => [-x, y]).reverse();
  return withPointsEvery(closedCurve([[0, 0], ...right, [0, height], ...left], 0.02), 0.028);
}
