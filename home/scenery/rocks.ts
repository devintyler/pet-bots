// What a cave is made of: pillars, stalactites, ledges, burrows, crystals and mushrooms that shine. Like the plants and
// landmarks, each is one drawing that stands on y = 0 (or hangs from it).
import { closedCurve, colourOf, openCurve, oval, randomFrom, roughen, shade, sketch, strip } from '../../draw/ink/index.ts';
import type { Corner, Drawing, Point, Shape } from '../../draw/ink/index.ts';
import { CREAM, WARM_INK, moss } from './plants.ts';

export const ROCK = colourOf('#8b7682'); // a warm, mauve grey
const DARK = colourOf('#4a3f5c');
const BARK = colourOf('#7a5a45');
const PLANK = colourOf('#a97f58');
const stroke = (width: number, ...points: Point[]) => ({ points: openCurve(points), width });
const warm = (shapes: Shape[], line = 1): Drawing => sketch(shapes, { ink: WARM_INK, line });

/** A pillar from the floor to the ceiling, with a waist, and long soft folds like dripped wax. */
export function pillar(high: number, wide: number, seed: number): Drawing {
  const luck = randomFrom(seed), w = wide / 2, n = 7;
  const side = (s: number): Corner[] => Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), waist = 0.5 + 1.9 * (t - 0.45) ** 2 + (luck() - 0.5) * 0.16;
    return [s * w * waist, high * t];
  });
  const folds = Array.from({ length: Math.max(2, Math.round(wide * 4)) }, () => {
    const x = (luck() * 2 - 1) * w * 0.38, from = luck() * 0.35, to = 0.55 + luck() * 0.4;
    return stroke(0.5 + luck() * 0.35, [x * 1.5, high * from], [x, high * (from + to) / 2], [x * 1.4, high * to]);
  });
  return warm([{ big: true, outline: roughen(closedCurve([...side(-1), ...side(1).reverse()], 0.08), 'facets', 0.022, seed), length: high, color: shade(ROCK, -0.06), tip: shade(DARK, 0.03), surface: 'stone', lines: folds }], 0.8);
}
/** Cones that hang from y = 0. */
export function stalactites(long: number, seed: number): Drawing {
  const luck = randomFrom(seed);
  return warm(Array.from({ length: 3 }, (_, i): Shape => {
    const high = long * (i === 1 ? 1 : 0.4 + luck() * 0.35), w = high * (0.17 + luck() * 0.05), x = (i - 1) * long * 0.27;
    return { big: i === 1, x, layer: i === 1 ? 5 : i, outline: roughen(closedCurve([[-w * 1.5, 0.1], [-w * 0.8, -high * 0.22], [-w * 0.34, -high * 0.65], [0, -high, 1], [w * 0.3, -high * 0.6], [w * 0.85, -high * 0.2], [w * 1.5, 0.1]], 0.05), 'facets', 0.014, seed + i), length: high, color: shade(ROCK, -0.12), tip: shade(ROCK, -0.05), surface: 'stone', lines: [stroke(0.6, [-w * 0.3, -high * 0.1], [-w * 0.1, -high * 0.6])] };
  }), 1.2);
}
/** A piece of the ceiling, `wide` from side to side, whose lower edge lies around y = 0. */
export function ceiling(wide: number, seed: number): Drawing {
  const luck = randomFrom(seed), h = wide / 2, n = 7;
  const under: Corner[] = Array.from({ length: n }, (_, i) => [h - (i / (n - 1)) * wide, (i % (n - 1) ? (luck() - 0.6) * 0.75 : 0.35)]);
  return warm([{ big: true, outline: roughen(closedCurve([[-h, 2.6, 1], [h, 2.6, 1], ...under], 0.08), 'facets', 0.035, seed), length: 2.6, color: shade(ROCK, -0.17), tip: shade(DARK, -0.06), surface: 'stone', lines: [stroke(1, [-h * 0.6, 0.6], [-h * 0.2, 0.9], [h * 0.1, 0.5]), stroke(0.8, [h * 0.3, 1.1], [h * 0.7, 0.7])] }], 1.4);
}
/** A round-shouldered rock, larger than a stone. */
export function boulder(s: number, seed: number, mossy = true): Drawing {
  const luck = randomFrom(seed);
  const corners: Corner[] = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * 2 * Math.PI, r = s * (0.86 + luck() * 0.24);
    return [Math.cos(a) * r, Math.max(-0.04, Math.sin(a) * r * 0.82 + s * 0.5)];
  });
  return warm([
    { big: true, outline: roughen(closedCurve(corners, 0.05), 'facets', 0.03, seed), length: s * 1.4, color: shade(ROCK, -0.14), tip: shade(ROCK, 0.03), surface: 'stone', lines: [stroke(0.8, [-s * 0.35, s * 0.9], [-s * 0.1, s * 0.62], [s * 0.05, s * 0.6]), stroke(0.7, [s * 0.4, s * 0.55], [s * 0.6, s * 0.3])] },
    ...(mossy ? [moss([[-0.85, 0.85], [-0.35, 1.28], [0.35, 1.26], [0.8, 0.9], [0.45, 0.86], [0.15, 1.0], [-0.2, 0.78], [-0.5, 0.9]].map(([x, y]): Corner => [x * s, y * s]), s * 1.3, seed)] : []),
  ], 1.2);
}
/** The front of a step in the ground: rock below, and a lip of moss at the top. */
export function drop(wide: number, high: number, seed: number): Drawing {
  const luck = randomFrom(seed), h = wide / 2;
  return warm([
    { big: true, outline: closedCurve([[-h, -0.05, 1], [-h, high, 1], [h, high, 1], [h, -0.05, 1]], 0.06), length: high, color: shade(ROCK, -0.2), tip: shade(ROCK, -0.07), surface: 'stone' },
    ...Array.from({ length: Math.round(wide * 2.4) }, (_, i): Shape => {
      const r = 0.09 + luck() * 0.09, x = -h + ((i + 0.5) / 2.4) * 1 + (luck() - 0.5) * 0.12, y = 0.03 + luck() * high * 0.5;
      return { outline: roughen(oval(x, y, r * 1.4, r, 0.02), 'facets', 0.012, seed + i), length: 0.3, color: shade(ROCK, -0.12 + luck() * 0.07), tip: shade(ROCK, 0.04), surface: 'stone' };
    }),
    moss([[-h - 0.03, high - 0.08], [-h - 0.03, high + 0.03], [0, high + 0.04], [h + 0.03, high + 0.03], [h + 0.03, high - 0.08], [h * 0.55, high - 0.18], [h * 0.15, high - 0.07], [-h * 0.3, high - 0.21], [-h * 0.7, high - 0.08]], 1.2, seed),
  ]);
}
/** One step of a stair, seen from the front: `high` at its top. */
export function slab(wide: number, high: number, seed: number): Drawing {
  const h = wide / 2;
  return warm([
    { big: true, outline: roughen(closedCurve([[-h, -0.03, 1], [-h, high, 1], [h, high, 1], [h, -0.03, 1]], 0.05), 'facets', 0.012, seed), length: high, color: shade(ROCK, -0.1), tip: shade(ROCK, 0.05), surface: 'stone', lines: [stroke(0.7, [-h * 0.5, high - 0.05], [-h * 0.42, high - 0.13]), stroke(0.7, [h * 0.35, high - 0.04], [h * 0.4, high - 0.11])] },
    moss([[-h - 0.02, high - 0.05], [-h, high + 0.025], [-h * 0.55, high + 0.03], [-h * 0.45, high - 0.03], [-h * 0.75, high - 0.09]], 0.5, seed),
  ]);
}
/** A shelf of rock to stand on, flat at y = 0, that grows out of the wall and narrows downwards by `deep`. */
export function shelf(wide: number, deep: number, seed: number): Drawing {
  const h = wide / 2;
  return warm([
    { big: true, outline: roughen(closedCurve([[-h - 0.1, -0.03], [-h - 0.04, 0.01, 1], [h + 0.04, 0.01, 1], [h + 0.1, -0.03], [h * 0.92, -deep * 0.35], [h * 0.45, -deep * 0.72], [0, -deep], [-h * 0.5, -deep * 0.7], [-h * 0.95, -deep * 0.32]], 0.04), 'facets', 0.02, seed), length: 0.8, color: shade(ROCK, -0.09), tip: shade(ROCK, 0.05), surface: 'stone', lines: [stroke(0.8, [-h * 0.6, -deep * 0.2], [-h * 0.3, -deep * 0.45], [-h * 0.05, -deep * 0.5]), stroke(0.7, [h * 0.3, -deep * 0.15], [h * 0.5, -deep * 0.38])] },
    moss([[-h - 0.08, -0.06], [-h - 0.03, 0.04], [0, 0.05], [h + 0.03, 0.04], [h + 0.08, -0.06], [h * 0.6, -0.15], [h * 0.2, -0.06], [-h * 0.25, -0.18], [-h * 0.6, -0.07]], 1, seed),
  ], 1.1);
}

const door = (by = 0): Corner[] => [[-0.56 + by, -0.03, 1], [-0.58 + by, 0.55], [-0.42 + by * 0.8, 1.05 - by * 0.6], [0, 1.3 - by], [0.42 - by * 0.8, 1.05 - by * 0.6], [0.58 - by, 0.55], [0.56 - by, -0.03, 1]];
/** A mound with a real hole in it: whoever goes in is seen in there. */
export function burrow(seed: number): Drawing {
  const mound: Corner[] = [[-1.35, -0.02], [-1.2, 0.7], [-0.95, 1.45], [-0.5, 2.05], [0.05, 2.3], [0.6, 2], [1, 1.4], [1.2, 0.65], [1.4, -0.02]];
  return warm([
    { big: true, outline: closedCurve([...mound, ...door().toReversed()], 0.05), length: 2.3, color: shade(ROCK, -0.09), tip: shade(ROCK, -0.02), surface: 'stone', lines: [stroke(1.1, [-1.05, 0.3], [-0.85, 1], [-0.55, 1.55]), stroke(1, [1.05, 0.35], [0.8, 1.05], [0.62, 1.5]), stroke(0.8, [-0.2, 1.62], [0.1, 1.9], [0.35, 1.72])] },
    moss([[-0.75, 1.75], [-0.45, 2.1], [0.05, 2.36], [0.6, 2.06], [0.85, 1.72], [0.5, 1.8], [0.2, 2.05], [-0.1, 1.95], [-0.4, 1.78]], 2.4, seed),
    moss([[-1.42, 0], [-1.28, 0.36], [-1, 0.24], [-0.8, 0]], 1.2, seed + 1),
  ], 1.4);
}
/**
 * The room in a mound: two bends of its wall with the door in them, and behind them the far wall, which is wider than the door.
 * So there is rock wherever one looks in from, also from far to the side.
 */
export function burrowRoom(): Drawing[] {
  const bend = (by: number, light: number) => warm([{ big: true, outline: closedCurve([[-1.12, -0.03, 1], [-1.06, 0.7], [-0.82, 1.35], [0, 1.85], [0.82, 1.35], [1.06, 0.7], [1.12, -0.03, 1], ...door(by).toReversed()], 0.05), length: 1.7, color: shade(colourOf('#8a5a40'), light), tip: shade(colourOf('#5a3b40'), light), surface: 'stone' }], 0.9);
  return [bend(0.03, 0.02), bend(0.07, -0.03), bend(0.1, -0.07), burrowBack()];
}
/** A nest of rock that sticks out of a wall or a pillar, for crystals and mushrooms to grow in. Its rim is at y = 0. */
export function outcrop(wide: number, seed: number): Drawing {
  const h = wide / 2;
  return warm([
    { big: true, outline: roughen(closedCurve([[-h, 0.02], [-h * 0.4, 0.1], [h * 0.3, 0.07], [h, 0.03], [h * 0.8, -h * 0.55], [h * 0.25, -h * 1.05], [-h * 0.35, -h * 0.95], [-h * 0.85, -h * 0.45]], 0.04), 'facets', 0.018, seed), length: h, color: shade(ROCK, -0.13), tip: shade(ROCK, 0.0), surface: 'stone', lines: [stroke(0.7, [-h * 0.4, -h * 0.2], [-h * 0.1, -h * 0.5]), stroke(0.6, [h * 0.4, -h * 0.15], [h * 0.45, -h * 0.4])] },
    moss([[-h - 0.02, 0.0], [-h * 0.5, 0.13], [0.0, 0.1], [h * 0.45, 0.12], [h + 0.02, 0.01], [h * 0.5, -0.07], [0, -0.02], [-h * 0.5, -0.09]], 0.5, seed),
  ], 1);
}
/** Rock that hangs down from the ceiling, for what grows there: its lower end is a little below y = 0 and hides the roots. */
export function boss(wide: number, high: number, seed: number): Drawing {
  const h = wide / 2;
  return warm([{ big: true, outline: roughen(closedCurve([[-h * 1.75, high, 1], [h * 1.75, high, 1], [h * 1.3, high * 0.5], [h, high * 0.14], [h * 0.55, -0.1], [0, -0.17], [-h * 0.6, -0.09], [-h, high * 0.16], [-h * 1.25, high * 0.55]], 0.06), 'facets', 0.028, seed), length: high, color: shade(ROCK, -0.12), tip: shade(ROCK, -0.17), surface: 'stone', lines: [stroke(0.9, [-h * 0.6, high * 0.7], [-h * 0.35, high * 0.25]), stroke(0.8, [h * 0.5, high * 0.6], [h * 0.3, high * 0.2])] }], 1.3);
}
/** Five crystals in a row, from low to high, on a stone: they ring when somebody jumps beside them. */
export function chimes(): Drawing {
  const row = ['#6fc8f0', '#b49af0', '#ffb765', '#f0a8d0', '#8fe6cf'].map((c, i) => prism(c, -0.72 + i * 0.36, (i - 2) * 3, 1.12 - i * 0.15, 0.125, 2 + i * 0.2));
  return warm([
    ...row,
    { big: true, layer: 5, outline: roughen(closedCurve([[-1.02, -0.02], [-0.98, 0.16], [-0.5, 0.24], [0, 0.2], [0.5, 0.25], [0.96, 0.17], [1.04, -0.02]], 0.05), 'facets', 0.02, 12), length: 0.4, color: shade(ROCK, -0.12), tip: shade(ROCK, 0.05), surface: 'stone' },
    { ...moss([[-1, 0.12], [-0.7, 0.24], [-0.2, 0.25], [0.3, 0.26], [0.9, 0.2], [0.6, 0.12], [0.1, 0.17], [-0.5, 0.1]], 0.5, 6), layer: 6 },
  ], 0.9);
}
/**
 * The stone that says everything again: an old mossy face with shut eyes and an open mouth, as if it were just calling back. Nobody
 * should take it for a way to somewhere: the first one, a dark round hole, looked like a second portal. Its mouth is at y = 0.33.
 */
export function echoStone(): Drawing {
  const dark = colourOf('#54404a'), pale = shade(ROCK, 0.13);
  const lid = (side: number): Shape => ({ outline: closedCurve([[side * 0.3 - 0.15, 0.8], [side * 0.3, 0.88], [side * 0.3 + 0.15, 0.8], [side * 0.3, 0.755]], 0.02), length: 1, color: pale, surface: 'stone', lines: [stroke(1.5, [side * 0.3 - 0.13, 0.8], [side * 0.3, 0.755], [side * 0.3 + 0.13, 0.8])] });
  const brow = (side: number): Shape => ({ outline: roughen(closedCurve([[side * 0.13, 0.93], [side * 0.32, 1.03], [side * 0.52, 0.93], [side * 0.5, 0.87], [side * 0.32, 0.95], [side * 0.14, 0.87]], 0.03), 'facets', 0.01, 4 + side), length: 1, color: shade(ROCK, -0.02), tip: shade(ROCK, 0.06), surface: 'stone' });
  return warm([
    { big: true, outline: roughen(closedCurve([[-0.7, -0.03], [-0.76, 0.45], [-0.68, 0.95], [-0.38, 1.28], [0.05, 1.35], [0.45, 1.22], [0.7, 0.88], [0.75, 0.4], [0.7, -0.03]], 0.05), 'facets', 0.024, 7), length: 1.4, color: shade(ROCK, -0.05), tip: shade(ROCK, 0.05), surface: 'stone', lines: [stroke(0.8, [-0.6, 0.3], [-0.5, 0.18], [-0.52, 0.06]), stroke(0.7, [0.58, 0.62], [0.5, 0.5])] },
    lid(-1), lid(1), brow(-1), brow(1),
    { outline: roughen(closedCurve([[-0.1, 0.62], [-0.05, 0.84], [0.05, 0.84], [0.1, 0.62], [0, 0.585]], 0.03), 'facets', 0.008, 3), length: 0.9, color: shade(ROCK, 0), tip: shade(ROCK, 0.1), surface: 'stone' },
    { outline: oval(0, 0.33, 0.235, 0.22, 0.025), length: 0.6, color: pale, tip: shade(pale, 0.03), surface: 'stone' },
    { outline: oval(0, 0.33, 0.165, 0.155, 0.02), length: 0.5, color: dark, tip: shade(dark, -0.1), over: [{ outline: oval(0, 0.215, 0.09, 0.045, 0.015), color: colourOf('#b56a6e') }] },
    moss([[-0.62, 1.0], [-0.42, 1.27], [0.04, 1.4], [0.48, 1.25], [0.66, 0.96], [0.48, 1.06], [0.24, 1.14], [0.04, 1.08], [-0.2, 1.17], [-0.44, 1.04]], 1.4, 31),
    moss([[-0.8, 0], [-0.74, 0.22], [-0.58, 0.14], [-0.46, 0]], 0.8, 32), moss([[0.5, 0], [0.6, 0.17], [0.74, 0.12], [0.8, 0]], 0.8, 33),
  ], 1.2);
}
/** A little wooden cart that somebody has left here, full of crystals. */
export function cart(): Drawing {
  const wheel = (x: number): Shape => ({ outline: oval(x, 0.13, 0.13, 0.13, 0.02), layer: 6, color: shade(BARK, -0.05), tip: PLANK, surface: 'wood', over: [{ outline: oval(x, 0.13, 0.045, 0.045, 0.015), color: shade(PLANK, 0.08) }], lines: [stroke(0.6, [x - 0.1, 0.13], [x + 0.1, 0.13]), stroke(0.6, [x, 0.03], [x, 0.23])] });
  return warm([
    { ...prism('#6fc8f0', -0.2, -16, 0.42, 0.07, 0), y: 0.36 }, { ...prism('#ffb765', 0.2, 18, 0.38, 0.065, 0.4), y: 0.36 }, { ...prism('#b49af0', 0.02, 3, 0.52, 0.085, 0.8), y: 0.34 }, { ...prism('#f0a8d0', 0.33, 30, 0.26, 0.05, 1), y: 0.38 },
    { outline: closedCurve([[-0.42, 0.18, 1], [-0.5, 0.5, 1], [0.5, 0.5, 1], [0.42, 0.18, 1]], 0.04), layer: 3, length: 0.5, color: shade(PLANK, -0.12), tip: PLANK, surface: 'wood', lines: [stroke(0.8, [-0.46, 0.34], [0.46, 0.34]), stroke(0.7, [-0.2, 0.2], [-0.22, 0.48]), stroke(0.7, [0.18, 0.2], [0.2, 0.48])] },
    { outline: closedCurve([[-0.53, 0.47, 1], [-0.53, 0.53, 1], [0.53, 0.53, 1], [0.53, 0.47, 1]], 0.04), layer: 4, color: shade(BARK, 0.02), surface: 'wood' },
    wheel(-0.27), wheel(0.27),
  ], 0.9);
}
const burrowBack = (): Drawing => warm([{ big: true, outline: closedCurve([[-1.12, -0.03, 1], [-1.06, 0.7], [-0.8, 1.3], [0, 1.7], [0.8, 1.3], [1.06, 0.7], [1.12, -0.03, 1]], 0.05), length: 1.6, color: colourOf('#96603f'), tip: colourOf('#4a303c') }]);

/** One faceted crystal. */
const prism = (color: string, x: number, lean: number, high: number, w: number, layer?: number): Shape => {
  const c = colourOf(color);
  return {
    x, lean, layer, length: high, big: high > 1, surface: 'glow', color: shade(c, -0.12), tip: shade(c, 0.05),
    outline: closedCurve([[-w * 0.85, 0, 1], [-w, high * 0.74, 1], [-w * 0.1, high, 1], [w, high * 0.68, 1], [w * 0.85, 0, 1]], 0.05),
    over: [{ outline: closedCurve([[-w * 0.2, 0.01, 1], [-w * 0.25, high * 0.66, 1], [-w * 0.1, high * 0.97, 1], [w * 0.92, high * 0.67, 1], [w * 0.78, 0.01, 1]], 0.05), color: shade(c, -0.03), tip: shade(c, 0.1), surface: 'glow' }],
    lines: [stroke(0.7, [-w * 0.2, 0.03], [-w * 0.25, high * 0.66], [-w * 0.1, high * 0.94]), stroke(0.6, [-w * 0.95, high * 0.73], [-w * 0.25, high * 0.66], [w * 0.9, high * 0.68])],
  };
};
/** The great crystal in the middle of the cave, three times as tall as anybody. */
export function greatCrystal(): Drawing {
  return sketch([
    prism('#c9b8f2', -0.62, -31, 1.5, 0.2, 0), prism('#f2c7dc', 0.66, 33, 1.45, 0.2, 0.5), prism('#dcd0ff', -0.42, -17, 2.15, 0.25, 1), prism('#ffe3c2', 0.46, 19, 2, 0.24, 2),
    prism('#fff0e2', 0, 1, 3, 0.36, 3), prism('#c4e4ff', -0.26, -9, 1.25, 0.2, 4), prism('#e8c9f5', 0.28, 10, 1.1, 0.18, 5), prism('#ffd9b8', -0.7, -46, 0.8, 0.14, 6), prism('#cfe8ff', 0.78, 48, 0.75, 0.13, 6.5),
  ], { ink: [0.16, 0.09, 0.2], line: 1.1 });
}
/** A bunch of crystals. */
export function bunch(color: string, seed: number): Drawing {
  const luck = randomFrom(seed);
  const all = [[-0.2, -34, 0.42, 0.075], [0.2, 36, 0.38, 0.07], [-0.09, -14, 0.68, 0.1], [0.12, 16, 0.56, 0.09], [0.01, 2, 0.85, 0.12], [-0.13, -24, 0.26, 0.06], [0.16, 24, 0.24, 0.055]];
  return sketch(all.map(([x, lean, high, w], i) => prism(color, x, lean + (luck() - 0.5) * 8, high * (0.85 + luck() * 0.3), w, i)), { ink: [0.03, 0.05, 0.12], line: 0.9 });
}
/** A mushroom whose cap shines. */
export function glowcap(color: string, high: number, seed: number): Drawing {
  const luck = randomFrom(seed), c = colourOf(color), w = high * (0.5 + luck() * 0.14), lean = (luck() - 0.5) * 12;
  return warm([
    { outline: strip([0.13 * high, 0.09 * high, 0.1 * high], high * 0.8, { base: 'round' }), length: high, lean, joints: 2, color: shade(CREAM, -0.12), tip: CREAM },
    {
      x: Math.sin((lean * Math.PI) / 180) * high * 0.7, y: high * 0.68, length: high * 0.5, surface: 'glow', color: shade(c, -0.08), tip: shade(c, 0.06),
      outline: closedCurve([[-w, 0], [-w * 0.78, high * 0.26], [0, high * 0.42], [w * 0.78, high * 0.26], [w, 0], [w * 0.5, -high * 0.06], [-w * 0.5, -high * 0.06]], 0.03),
      over: [[-0.45, 0.17, 0.12], [0.08, 0.28, 0.15], [0.55, 0.12, 0.1]].map(([x, y, r]) => ({ outline: oval(x * w, y * high, r * w, r * w * 0.7, 0.014), color: shade(c, 0.17), surface: 'glow' as const })),
    },
  ], 0.9);
}
/** Mushrooms like shelves on a wall, that shine a little. They grow close together out of a cushion of moss, one over the other. */
export function wallCaps(color: string, seed: number): Drawing {
  const luck = randomFrom(seed), c = colourOf(color);
  return warm([
    { ...moss([[-0.3, -0.12], [-0.36, 0.2], [-0.24, 0.56], [-0.02, 0.8], [0.2, 0.62], [0.33, 0.28], [0.28, -0.08], [0, -0.2]], 0.8, seed), layer: 0 },
    ...[[0, 0, 0.34], [0.1, 0.2, 0.28], [-0.1, 0.38, 0.23], [0.05, 0.55, 0.16]].flatMap(([x, y, r], i): Shape[] => {
      const w = r * (0.92 + luck() * 0.16), layer = 8 - i * 2;
      return [
        { x, y, layer, length: 0.14, color: shade(CREAM, -0.16), tip: CREAM, outline: closedCurve([[-w * 0.8, 0.02], [-w * 0.42, -w * 0.4], [0, -w * 0.62], [w * 0.42, -w * 0.4], [w * 0.8, 0.02]], 0.02), lines: [-0.4, 0, 0.4].map((k) => stroke(0.4, [k * w * 0.5, -w * 0.4], [k * w * 1.4, -0.01])) },
        { x, y, layer: layer + 0.5, length: 0.18, surface: 'glow', color: shade(c, -0.08), tip: shade(c, 0.06), outline: closedCurve([[-w, -0.01], [-w * 0.72, w * 0.36], [0, w * 0.52], [w * 0.72, w * 0.36], [w, -0.01], [w * 0.4, -w * 0.12], [-w * 0.4, -w * 0.12]], 0.02) },
      ];
    }),
  ], 0.8);
}
/** The railing of the bridge: a low arch on posts, with its foot at y = 0. */
export function railing(wide: number, high: number): Drawing {
  const h = wide / 2, up = (x: number) => high * (0.72 + 0.28 * (1 - (x / h) ** 2));
  const beam = (low: number, thick: number, layer: number): Shape => ({
    big: true, layer, length: high, color: shade(BARK, -0.04), tip: shade(PLANK, -0.04), surface: 'wood',
    outline: closedCurve([...[-1, -0.5, 0, 0.5, 1].map((t): Corner => [t * h, up(t * h) - low]), ...[1, 0.5, 0, -0.5, -1].map((t): Corner => [t * h, up(t * h) - low - thick])], 0.05),
  });
  const posts = [-1, -0.5, 0, 0.5, 1].map((t): Shape => {
    const end = Math.abs(t) === 1, tall = up(t * h) + (end ? 0.12 : 0);
    return { x: t * h, layer: end ? 6 : 1, length: tall, outline: strip([end ? 0.06 : 0.03, end ? 0.055 : 0.028, end ? 0.055 : 0.028], tall), color: shade(BARK, -0.08), tip: shade(PLANK, -0.02), surface: 'wood' };
  });
  const knobs = [-1, 1].map((t): Shape => ({ outline: oval(t * h, up(h) + 0.15, 0.08, 0.06, 0.02), layer: 7, color: PLANK, surface: 'wood' }));
  return warm([...posts, beam(0, 0.06, 3), beam(high * 0.4, 0.04, 2), ...knobs], 0.95);
}
/** Drops of water that have made a stone grow: stands on the ground. */
export function stalagmite(high: number, seed: number): Drawing {
  const w = high * 0.27;
  return warm([{ big: true, outline: roughen(closedCurve([[-w * 1.3, -0.02], [-w * 0.7, high * 0.3], [-w * 0.3, high * 0.75], [0, high], [w * 0.32, high * 0.72], [w * 0.75, high * 0.28], [w * 1.3, -0.02]], 0.04), 'facets', 0.018, seed), length: high, color: shade(ROCK, -0.13), tip: shade(ROCK, 0.05), surface: 'stone', lines: [stroke(0.6, [-w * 0.3, high * 0.12], [-w * 0.08, high * 0.6])] }], 1.1);
}
