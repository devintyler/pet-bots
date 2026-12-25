// Everything small that grows. Each function gives one drawing that stands on y = 0; the place copies it many times.
// The recipes come from the corner of the visual test, which the owner liked.
import { PLANT_INK, closedCurve, colourOf, lerp, mix, openCurve, oval, randomFrom, roughen, shade, sketch, strip } from '../../draw/ink/index.ts';
import type { Colour, Corner, Drawing, Point, Random, Shape } from '../../draw/ink/index.ts';
import { GREEN, now } from './season.ts';

export { GREEN };
export const CREAM = colourOf('#f4ead2');
export const STONE = colourOf('#8d8f98');
export const WARM_INK: Colour = [0.05, 0.028, 0.03]; // for wood, stone and mushrooms

const stroke = (width: number, ...points: Point[]) => ({ points: openCurve(points), width });
const times = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));

export function tuft(luck: Random, high = 0.24, blades = 5): Drawing {
  return sketch(
    times(blades, (i): Shape => {
      const lean = lerp(-34, 34, i / (blades - 1)) + (luck() - 0.5) * 14;
      const length = high * (0.65 + luck() * 0.55) * (1 - Math.abs(lean) / 120);
      const color = mix(GREEN.mid, GREEN.light, luck());
      return {
        outline: strip([0.018, 0.021, 0.015, 0], length, { tip: 'point', step: 0.05 }),
        length, joints: 3, lean: lean * 0.55, curl: lean, x: lean * 0.0008, layer: i % 2 ? i : -i,
        color: shade(color, -0.12), tip: shade(color, 0.06),
      };
    }),
    { line: 0.62 },
  );
}
export function fern(luck: Random, high = 0.6): Drawing {
  return sketch(
    times(6, (i): Shape => {
      const lean = lerp(-62, 62, i / 5) + (luck() - 0.5) * 10;
      const length = high * (1 - Math.abs(lean) / 170) * (0.85 + luck() * 0.3);
      const right: Corner[] = [];
      const left: Corner[] = [];
      for (let k = 0; k < 8; k++) {
        const t = 0.12 + (0.84 * k) / 8;
        const wide = 0.176 * high * Math.sin(Math.PI * (0.22 + 0.74 * t));
        right.push([0.012, length * t], [wide, length * (t + 0.075), 1]);
        left.unshift([-wide, length * (t + 0.075), 1], [-0.012, length * t]);
      }
      return {
        outline: closedCurve([[0.01, 0], ...right, [0, length, 1], ...left, [-0.01, 0]], 0.03),
        length, joints: 5, lean: lean * 0.6, curl: lean * 0.95, layer: 3 - Math.abs(i - 2.5),
        color: shade(GREEN.deep, -0.02), tip: GREEN.mid, surface: 'leaf', lines: [stroke(0.5, [0, 0], [0, length * 0.92])], paleLines: true,
      };
    }),
    { line: 0.62 },
  );
}
export function broad(luck: Random, high = 0.45, green = GREEN.teal): Drawing {
  const k = high / 0.45;
  return sketch(
    times(5, (i): Shape => {
      const lean = lerp(-70, 70, i / 4) + (luck() - 0.5) * 12;
      const length = high * (1.05 - Math.abs(lean) / 200);
      const veins = [0.35, 0.55].flatMap((t) => [-1, 1].map((side) => stroke(0.45, [0, length * t], [side * 0.07 * k, length * (t + 0.16)])));
      return {
        outline: strip([0.02, 0.09 * k, 0.12 * k, 0.08 * k, 0], length, { tip: 'point' }),
        length, joints: 4, lean: lean * 0.7, curl: lean * 0.7, layer: 3 - Math.abs(i - 2),
        color: green, tip: shade(green, 0.12, 1, -20), surface: 'leaf', lines: [stroke(0.7, [0, 0.02], [0, length * 0.86]), ...veins], paleLines: true,
      };
    }),
    { line: 0.75 },
  );
}
export function clover(luck: Random): Drawing {
  const shapes: Shape[] = [];
  for (let k = 0; k < 4; k++) {
    const x = (luck() - 0.5) * 0.2;
    const high = 0.05 + luck() * 0.05;
    const turn = luck() * 60;
    const color = shade(GREEN.mid, (luck() - 0.5) * 0.08);
    shapes.push({ x, outline: strip([0.006, 0.006, 0.006], high), length: high, color: GREEN.deep, tip: GREEN.mid, layer: k });
    for (let i = 0; i < 3; i++)
      shapes.push({
        x, y: high, lean: turn + i * 120, length: 0.045, layer: k + 0.4,
        outline: strip([0.006, 0.02, 0.026, 0.014], 0.045, { step: 0.02 }), color: shade(color, -0.05), tip: shade(color, 0.07), surface: 'leaf',
      });
  }
  return sketch(shapes, { line: 0.5 });
}
/** Petals around a middle, on a stem. */
export function flower(luck: Random, { color = '#fbf3e2', middle = '#f6c14c', petals = 9, high = 0.3, long = 0.074, wide = 0.0175 } = {}): Drawing {
  const lean = (luck() - 0.5) * 10;
  const c = colourOf(color);
  const top = { x: Math.sin((lean * Math.PI) / 180) * high, y: Math.cos((lean * Math.PI) / 180) * high };
  return sketch(
    [
      { outline: strip([0.011, 0.009, 0.008], high), length: high, lean, color: GREEN.deep, tip: GREEN.mid },
      { outline: strip([0.008, 0.026, 0], high * 0.4, { tip: 'point' }), length: high * 0.4, joints: 2, y: high * 0.18, lean: 48, curl: 24, color: GREEN.deep, tip: GREEN.mid, layer: 0.4 },
      ...times(petals, (i): Shape => ({
        ...top, lean: (i / petals) * 360 + 8, length: long, layer: 2 + (i % 2) * 0.3,
        outline: strip([wide * 0.4, wide, wide * 0.95], long, { step: 0.02 }), color: shade(c, -0.05), tip: c, surface: 'petal',
      })),
      { x: top.x, y: top.y - 0.024, length: 0.05, layer: 4, outline: oval(0, 0.024, 0.024, 0.022, 0.014), color: colourOf(middle) },
    ],
    { line: 0.4 },
  );
}
export const daisy = (luck: Random, color?: string, high?: number) => flower(luck, { color, high });
export const poppy = (luck: Random, color = '#e8764f', high = 0.32) => flower(luck, { color, middle: '#54304a', petals: 5, high, long: 0.078, wide: 0.036 });
/** Bells along a bent stem. */
export function bell(_: Random, color = '#8f8fe0', high = 0.36): Drawing {
  const c = colourOf(color);
  const cup = [[0.016, 0], [0.034, 0.045], [0.052, 0.088, 1], [0.022, 0.078], [0, 0.094, 1], [-0.022, 0.078], [-0.052, 0.088, 1], [-0.034, 0.045], [-0.016, 0]];
  return sketch(
    [
      { outline: strip([0.012, 0.026, 0], high * 0.55, { tip: 'point' }), length: high * 0.55, joints: 3, lean: -18, curl: -34, color: GREEN.deep, tip: GREEN.mid, layer: -1 },
      { outline: strip([0.01, 0.009, 0.007], high), length: high, joints: 4, lean: -4, curl: 74, color: GREEN.deep, tip: GREEN.mid },
      ...times(4, (i): Shape => {
        const t = 0.5 + i * 0.16;
        const angle = ((-4 + 74 * t) * 0.5 * Math.PI) / 180;
        const k = 1 - i * 0.12;
        return {
          x: Math.sin(angle) * high * t + 0.012, y: Math.cos(angle) * high * t - 0.005, lean: 168 + i * 4, length: 0.09 * k,
          outline: closedCurve(cup.map(([x, y, sharp]) => (sharp ? [x * k, y * k, 1] : [x * k, y * k]) as Corner), 0.02), color: shade(c, 0.04), tip: shade(c, -0.06), surface: 'petal',
        };
      }),
    ],
    { line: 0.6 },
  );
}
export function mushroom(luck: Random, color = '#d9694f', high = 0.2): Drawing {
  const c = colourOf(color);
  const w = high * (0.62 + luck() * 0.2);
  const dots = [[-0.42, 0.22, 0.14], [0.1, 0.34, 0.15], [0.55, 0.14, 0.11]];
  return sketch(
    [
      { outline: strip([0.24 * high, 0.17 * high, 0.17 * high], high * 0.8, { base: 'round' }), length: high, color: shade(CREAM, -0.1), tip: CREAM },
      {
        y: high * 0.66, length: high * 0.6,
        outline: closedCurve([[-w, 0], [-w * 0.74, high * 0.34], [0, high * 0.52], [w * 0.74, high * 0.34], [w, 0], [w * 0.5, -high * 0.07], [-w * 0.5, -high * 0.07]], 0.025),
        color: shade(c, -0.05), tip: shade(c, 0.07), over: dots.map(([x, y, r]) => ({ outline: oval(x * w, y * high, r * w, r * w * 0.7, 0.014), color: CREAM })),
      },
    ],
    { line: 0.75, ink: WARM_INK },
  );
}
export function stone(luck: Random, s = 0.3, mossy = true): Drawing {
  const corners = times(9, (i): Corner => {
    const angle = (i / 9) * 2 * Math.PI;
    const r = s * (0.85 + luck() * 0.25);
    return [Math.cos(angle) * r * 1.15, Math.max(-0.02, Math.sin(angle) * r * 0.75 + s * 0.42)];
  });
  const color = shade(STONE, (luck() - 0.5) * 0.1);
  const shapes: Shape[] = [
    {
      big: true, outline: roughen(closedCurve(corners, 0.03), 'facets', 0.02, 3 + luck() * 9), length: s * 1.3, color: shade(color, -0.09), tip: shade(color, 0.06), surface: 'stone',
      lines: [stroke(0.7, [-s * 0.3, s * 0.75], [-s * 0.05, s * 0.52], [s * 0.05, s * 0.5]), stroke(0.6, [s * 0.4, s * 0.45], [s * 0.55, s * 0.25])],
    },
  ];
  if (mossy) {
    const cap: Corner[] = [[-0.95, 0.72], [-0.4, 1.18], [0.35, 1.16], [0.78, 0.86], [0.42, 0.8], [0.2, 0.92], [-0.15, 0.7], [-0.5, 0.8]];
    shapes.push(moss(cap.map(([x, y]): Corner => [x * s, y * s]), s * 1.3, 4));
  }
  return sketch(shapes, { ink: WARM_INK });
}
/** A cushion of moss with a tufty edge, to lay over wood and stone. */
export const moss = (corners: Corner[], length: number, seed: number): Shape => ({
  outline: roughen(closedCurve(corners, 0.035), 'tufts', length > 1 ? 0.045 : 0.02, seed), length, color: shade(GREEN.moss, -0.08), tip: shade(GREEN.moss, 0.04), surface: 'fuzz' as const,
});
/** Snow that lies on top of something round: `wide` to each side, `high` where it is thickest, its lower edge around y. */
const cap = (x: number, y: number, wide: number, high: number, seed: number, layer?: number): Shape => ({
  big: wide > 0.2, layer, length: high * 2, surface: 'fuzz', color: colourOf('#cfdded'), tip: colourOf('#fbfdff'),
  outline: roughen(closedCurve([[x - wide, y - high * 0.25], [x - wide * 0.7, y + high * 0.55], [x, y + high], [x + wide * 0.7, y + high * 0.55], [x + wide, y - high * 0.25], [x + wide * 0.55, y + high * 0.02], [x + wide * 0.2, y - high * 0.3], [x - wide * 0.2, y + high * 0.05], [x - wide * 0.6, y - high * 0.22]], 0.03), 'billows', high * 0.09, seed),
});
/** A mound of snow that has been blown together. */
export const drift = (wide: number, high: number, seed: number): Drawing => sketch([{ big: true, length: high * 1.1, surface: 'fuzz', color: colourOf('#c3d3e8'), tip: colourOf('#fafdff'), outline: roughen(closedCurve([[-wide, -0.02], [-wide * 0.6, high * 0.5], [-wide * 0.1, high], [wide * 0.45, high * 0.72], [wide, -0.02], [0, -0.04]], 0.05), 'billows', 0.02, seed) }], { line: 0.8 });
/** Icicles along an edge at y = 0: in small groups with gaps between them, most of them short, and now and then a long one. */
export function icicles(wide: number, long: number, seed: number): Drawing {
  const luck = randomFrom(seed), all: { x: number; high: number }[] = [];
  for (let x = -wide / 2 + luck() * 0.1; x < wide / 2; ) {
    all.push({ x, high: long * (0.16 + 0.84 * luck() ** 2.4) });
    x += luck() < 0.28 ? 0.17 + luck() * 0.26 : 0.045 + luck() * 0.075;
  }
  all[Math.floor(luck() * all.length)].high = long; // one that everybody notices
  return sketch(all.map(({ x, high }, i): Shape => {
    const w = 0.014 + high * (0.045 + luck() * 0.03);
    return { x, layer: i * 0.1, length: high, surface: 'gem', color: colourOf('#b9d8ef'), tip: colourOf('#eef8ff'), outline: closedCurve([[-w, 0.01], [-w * 0.45, -high * 0.6], [0, -high, 1], [w * 0.45, -high * 0.6], [w, 0.01]], 0.02) };
  }), { line: 0.5 });
}
/** An evergreen in tiers, `high` at its top; with snow on every tier in winter. */
export function fir(luck: Random, high: number): Drawing {
  const n = 5, wide = high * 0.3, snow = now.season === 'winter', dark = colourOf(snow ? '#3f6a62' : '#3d6b4c');
  return sketch([
    { outline: strip([high * 0.035, high * 0.028], high * 0.3), length: high * 0.3, color: colourOf('#6a4c3c'), tip: colourOf('#7d5b47'), surface: 'wood' },
    ...times(n, (i): Shape[] => {
      const t = i / n, y = high * (0.14 + 0.72 * t), w = wide * (1 - t * 0.78), tall = high * 0.33 * (1 - t * 0.3), color = shade(dark, 0.02 * i + (luck() - 0.5) * 0.02);
      const teeth: Corner[] = times(7, (k): Corner => [w * (1 - k / 3), y - (k % 2 ? 0.02 : 0.075) * high * (1 - t * 0.5)]);
      return [
        { big: true, layer: 1 + i, length: high, color: shade(color, -0.07), tip: shade(color, 0.08), surface: 'leaf', outline: roughen(closedCurve([[0, y + tall, 1], [w * 0.42, y + tall * 0.36], ...teeth, [-w * 0.42, y + tall * 0.36]], 0.05), 'tufts', high * 0.008, i + 2) },
        ...(snow ? [cap(0, y + tall * 0.28, w * 0.66, tall * (i === n - 1 ? 0.72 : 0.42), i + 5, 1.5 + i)] : []),
      ];
    }).flat(),
  ], { line: 1.1 });
}
/** Something ripe that hangs in a tree, with its leaf. y = 0 is the twig. */
export function fruit(color: string, r = 0.09, long = false): Drawing {
  const c = colourOf(color), y = -r * (long ? 1.7 : 1.45);
  return sketch([
    { outline: strip([0.008, 0.007], r * 0.8), lean: 172, length: r, color: colourOf('#6a4c3c'), surface: 'wood' },
    { outline: long ? closedCurve([[0, y + r * 1.15], [r * 0.5, y + r * 0.7], [r, y - r * 0.35], [0, y - r * 1.05], [-r, y - r * 0.35], [-r * 0.5, y + r * 0.7]], 0.02) : closedCurve([[0, y + r * 0.78], [r * 0.7, y + r * 0.88], [r * 1.02, y], [r * 0.55, y - r * 0.86], [0, y - r * 0.78], [-r * 0.55, y - r * 0.86], [-r * 1.02, y], [-r * 0.7, y + r * 0.88]], 0.02), length: r * 3, color: shade(c, -0.06), tip: shade(c, 0.05), surface: 'glaze' },
    { y: -r * 0.35, lean: 62, length: r * 1.1, outline: strip([0.01, r * 0.32, 0], r * 1.1, { tip: 'point' }), color: GREEN.mid, tip: GREEN.light, surface: 'leaf' },
  ], { ink: WARM_INK, line: 0.75 });
}
/** Three balls of snow, with a scarf and a leaf for a hat. `stage`: how far somebody has got with it, from 1 to 4. */
export function snowman(stage = 4): Drawing {
  const ball = (y: number, r: number): Shape => ({ big: true, outline: oval(0, y, r, r * 0.94, 0.03), length: r * 3, color: colourOf('#c9d8ec'), tip: colourOf('#fcfeff'), surface: 'fuzz' });
  const dot = (x: number, y: number, r: number, color: string): Shape => ({ outline: oval(x, y, r, r, 0.01), color: colourOf(color) });
  const arm = (side: number): Shape => ({ x: side * 0.17, y: 0.46, lean: side * 58, curl: side * -20, joints: 3, length: 0.3, outline: strip([0.014, 0.011, 0.007], 0.3), color: colourOf('#6a4c3c'), surface: 'wood', layer: -1 });
  return sketch([
    ball(0.2, 0.25),
    ...(stage > 1 ? [arm(-1), arm(1), ball(0.52, 0.185)] : []),
    ...(stage > 2 ? [ball(0.78, 0.14)] : []),
    ...(stage > 3 ? ([
    { outline: closedCurve([[-0.14, 0.7], [0, 0.66], [0.14, 0.7], [0.15, 0.63], [0.1, 0.6], [0.13, 0.44, 1], [0.05, 0.42, 1], [0.03, 0.59], [-0.13, 0.63]], 0.02), length: 0.7, color: colourOf('#c8485a'), tip: colourOf('#dd6a6a'), surface: 'knit' },
    dot(-0.05, 0.82, 0.016, '#2e2630'), dot(0.055, 0.82, 0.016, '#2e2630'), dot(0, 0.5, 0.015, '#54404a'), dot(0.005, 0.4, 0.015, '#54404a'),
    { outline: closedCurve([[0, 0.795], [0.14, 0.765, 1], [0, 0.755]], 0.015), color: colourOf('#ee8f3c') },
    { x: 0.01, y: 0.9, lean: -22, length: 0.16, outline: strip([0.012, 0.05, 0.045, 0], 0.16, { tip: 'point' }), color: colourOf('#8c5a3c'), tip: colourOf('#b9743f'), surface: 'leaf' },
    ] satisfies Shape[]) : []),
  ], { ink: WARM_INK, line: 0.9 });
}
export function bush(luck: Random, s = 0.7, green = GREEN.mid, berries?: string): Drawing {
  const snow = now.season === 'winter';
  const balls = [[-0.55, 0.22, 0.52, -0.09], [0.6, 0.2, 0.5, -0.08], [0, 0.48, 0.66, -0.02], [-0.32, 0.12, 0.42, 0.04], [0.3, 0.1, 0.42, 0.05]];
  return sketch(
    balls.flatMap(([x, y, r, light], i): Shape[] => {
      const color = shade(green, light + (luck() - 0.5) * 0.02);
      const some = (n: number) => times(n, (): Point => [x * s + (luck() - 0.5) * r * s, y * s + r * s * (0.15 + luck() * 0.55)]);
      return [{
        layer: i, big: true, outline: roughen(oval(x * s, Math.max(y, 0.1) * s + r * s * 0.35, r * s, r * s * 0.72), 'billows', 0.055 * s, 3 + luck() * 50), length: s * 1.3,
        color: shade(color, -0.11), tip: shade(color, 0.05), surface: 'leaf',
        lines: some(5).map(([a, b]) => stroke(0.55, [a - 0.05 * s, b], [a, b + 0.035 * s], [a + 0.05 * s, b])),
        over: berries ? some(3).map(([a, b]) => ({ outline: oval(a, b, 0.034 * s, 0.034 * s, 0.014), color: colourOf(berries) })) : [],
      }, ...(snow ? [cap(x * s, Math.max(y, 0.1) * s + r * s * 0.72, r * s * 0.8, r * s * 0.42, i + 3, i + 0.5)] : [])];
    }),
    { line: 1.05 },
  );
}
/** A bunch of leaves around the end of a branch. With a `color` for blossom it becomes a cloud of petals. */
export function leaves(luck: Random, s = 0.6, green: Colour = GREEN.mid, snow = false): Drawing {
  const middle: Shape = { outline: roughen(oval(0, 0, s * 0.36, s * 0.27), 'billows', 0.05 * s, 3), length: s, layer: -1, color: shade(green, -0.13), tip: shade(green, -0.07), surface: 'leaf' };
  return sketch(
    // An outer ring of large leaves, and a loose heap of smaller ones over the middle: one ring alone looks like a flower.
    [middle, ...times(24, (i): Shape => {
      const inner = i >= 13;
      const lean = inner ? (i - 13) * 137 + luck() * 30 : (i / 13) * 360 + luck() * 20;
      const length = s * (inner ? 0.22 + luck() * 0.1 : 0.32 + luck() * 0.24);
      const out = inner ? 0.02 + 0.2 * ((i - 13) / 11) : 0.26;
      return {
        x: Math.sin((lean * Math.PI) / 180) * s * out, y: Math.cos((lean * Math.PI) / 180) * s * out * 0.65,
        lean, curl: (luck() - 0.5) * 40 + 20, joints: 3, length, layer: inner ? 21 - i * 0.4 : luck() * 9,
        outline: strip([0.02 * s, 0.1 * s, 0.12 * s, 0.07 * s, 0].map((w) => (inner ? w * 0.75 : w)), length, { tip: 'point' }),
        color: shade(green, (inner ? -0.05 : -0.1) + luck() * 0.05), tip: shade(green, 0.02 + luck() * 0.08), surface: 'leaf', lines: [stroke(0.5, [0, 0.02], [0, length * 0.8])], paleLines: true,
      };
    }), ...(snow ? [cap(0, s * 0.2, s * 0.42, s * 0.26, 4, 30), cap(-s * 0.26, -s * 0.05, s * 0.2, s * 0.13, 6, 31), cap(s * 0.27, -s * 0.03, s * 0.19, s * 0.12, 7, 31)] : [])],
    { line: 0.8 },
  );
}
/** One leaf that lies on the ground. */
export const fallenLeaf = (c: Colour): Drawing => sketch([{ outline: closedCurve([[-0.05, 0.012], [-0.01, 0.036], [0.05, 0.022, 1], [0.012, 0]], 0.012), length: 0.05, color: shade(c, -0.05), tip: c, surface: 'leaf' }], { line: 0.45 });
export function reeds(luck: Random, high = 0.8): Drawing {
  const shapes = times(6, (i): Shape => {
    const lean = lerp(-16, 16, i / 5) + (luck() - 0.5) * 6;
    const length = high * (0.7 + luck() * 0.4);
    return { x: (i - 2.5) * 0.045, outline: strip([0.016, 0.018, 0.012, 0], length, { tip: 'point', step: 0.05 }), length, joints: 4, lean, curl: lean * 1.3, color: shade(GREEN.teal, -0.04), tip: GREEN.light };
  });
  for (const [x, lean, k] of [[-0.05, -5, 1], [0.07, 6, 0.84]]) {
    const length = high * 1.05 * k;
    shapes.push({ x, lean, outline: strip([0.008, 0.007, 0.006], length), length, color: GREEN.deep, tip: GREEN.mid, layer: 7 });
    const at = (lean * Math.PI) / 180;
    shapes.push({ x: x + Math.sin(at) * length * 0.86, y: Math.cos(at) * length * 0.86, lean, outline: strip([0.026, 0.032, 0.026], 0.17, { base: 'round' }), length: 0.17, color: colourOf('#7a4a34'), tip: colourOf('#9a6242'), surface: 'fuzz', layer: 8 });
  }
  return sketch(shapes, { line: 0.6 });
}
/** Floating leaves with one water lily, seen from low above the water. */
export function lily(luck: Random, blooms = true): Drawing {
  const pad = (x: number, y: number, r: number, layer: number): Shape => ({
    x, y, layer, length: r * 0.5, surface: 'leaf', color: shade(GREEN.teal, 0.02 + luck() * 0.05), tip: shade(GREEN.mid, 0.05),
    outline: closedCurve([[-r, 0], [-r * 0.6, -r * 0.2], [r * 0.5, -r * 0.21], [r, 0], [r * 0.6, r * 0.18], [r * 0.12, r * 0.2, 1], [0, r * 0.03, 1], [-r * 0.2, r * 0.21, 1], [-r * 0.7, r * 0.15]], 0.03),
  });
  const shapes = [pad(-0.2, 0.05, 0.2, 0), pad(0.2, 0.03, 0.24, 1), pad(0, 0, 0.17, 2)];
  if (blooms)
    for (let i = 0; i < 7; i++) {
      const lean = lerp(-70, 70, i / 6);
      shapes.push({ x: 0.16, y: 0.05, lean, length: 0.12, layer: 4 - Math.abs(i - 3) * 0.4, outline: strip([0.012, 0.03, 0.024, 0], 0.12, { tip: 'point' }), color: colourOf('#f0a9c4'), tip: colourOf('#fde8ee'), surface: 'petal' });
    }
  return sketch(shapes, { line: 0.7, ink: PLANT_INK });
}
