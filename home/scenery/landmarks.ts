// The big things one remembers a place by. Like the plants, each is one drawing that stands on y = 0.
import { closedCurve, colourOf, openCurve, oval, randomFrom, roughen, shade, sketch, strip } from '../../draw/ink/index.ts';
import type { Colour, Corner, Drawing, Point, Shape } from '../../draw/ink/index.ts';
import { CREAM, GREEN, STONE, WARM_INK, moss } from './plants.ts';
import { SHELF_BOARDS, SHELF_WIDE } from '../../shared/furniture.ts';
import { now } from './season.ts';

const BARK = colourOf('#7a5a45');
const PALE_BARK = colourOf('#9a7557');
const PLANK = colourOf('#a97f58');
const IRON = colourOf('#6b4a3a');
const stroke = (width: number, ...points: Point[]) => ({ points: openCurve(points), width });
const warm = (shapes: Shape[], line = 1): Drawing => sketch(shapes, { ink: WARM_INK, line });

/** The door of the hollow, from the left foot over the top to the right foot. `by`: how much narrower and lower. */
export const arch = (by = 0): Corner[] => [[-0.6 + by, -0.03, 1], [-0.64 + by, 0.55], [-0.47 + by * 0.8, 1.2 - by * 0.6], [0, 1.52 - by], [0.47 - by * 0.8, 1.2 - by * 0.6], [0.64 - by, 0.55], [0.6 - by, -0.03, 1]];
/** Everything between two arches: a wall with a door in it. */
const wall = (outer: Corner[], inner: Corner[]): Point[] => closedCurve([...outer, ...inner.toReversed()], 0.04);

/** The old tree. Its door is a real hole: what is seen in it (`hollow`) stands behind, and so does whoever goes in. */
export function oldTree(): Drawing {
  const trunk: Corner[] = [
    [-1.85, -0.02], [-1.38, 0.16], [-1.13, 0.52], [-0.98, 1.15], [-0.95, 1.7],
    [-1.25, 1.95], [-1.9, 1.98], [-2.55, 2.08], [-2.72, 2.2], [-2.5, 2.25, 1], [-1.5, 2.24], [-0.95, 2.4], // the low branch
    [-0.8, 2.9], [-0.72, 3.6], [-0.7, 4.4],
    [-0.95, 4.68], [-1.6, 4.75], [-2.1, 4.88], [-2.24, 5], [-1.9, 5.01, 1], [-1.2, 4.98], [-0.68, 5.12], // the high branch
    [-0.55, 5.5], [-0.58, 5.92, 1], [0.52, 5.92, 1], [0.5, 5.3], [0.55, 4.4], [0.72, 3.85],
    [1.1, 3.7], [2.4, 3.67], [3.9, 3.7, 1], [4.15, 3.6], [3.9, 3.46], [2.4, 3.34], [1.4, 3.24], // the long branch
    [0.92, 2.9], [0.86, 2.1], [0.9, 1.2], [1.04, 0.6], [1.28, 0.24], [1.75, 0.05], [1.82, -0.03], [1.1, -0.05],
  ];
  const grain: Point[][] = [
    [[-0.82, 0.5], [-0.74, 1.1], [-0.68, 2], [-0.6, 2.9]], [[-0.36, 1.75], [-0.3, 2.3], [-0.42, 2.8]], [[0.72, 0.9], [0.62, 1.5], [0.6, 2.4], [0.82, 3.2], [1.6, 3.48], [2.8, 3.54]],
    [[0.12, 1.85], [0.18, 2.6], [0.08, 3.4]], [[-1.3, 0.12], [-1.02, 0.3], [-0.9, 0.66]], [[1.4, 0.12], [1.1, 0.3], [0.86, 0.56]], [[0.28, 2.05], [0.36, 2.7], [0.26, 3.5], [0.3, 4.6]],
    [[-0.45, 3.2], [-0.42, 4.1], [-0.55, 4.7], [-1.3, 4.86]], [[-0.1, 4], [-0.06, 4.8], [-0.12, 5.6]], [[-0.8, 2], [-1.3, 2.1], [-2.1, 2.14]],
  ];
  const frame: Corner[] = [[-0.77, -0.03, 1], [-0.8, 0.55], [-0.6, 1.3], [0, 1.69], [0.6, 1.3], [0.8, 0.55], [0.77, -0.03, 1]];
  return warm([
    { big: true, outline: closedCurve([...trunk, ...arch().toReversed(), [-1.1, -0.05]], 0.05), length: 5.9, color: shade(BARK, -0.09), tip: shade(BARK, 0.03), surface: 'wood', lines: grain.map((g) => stroke(1.5, ...g)) },
    { big: true, outline: wall(frame, arch()), length: 1.5, color: PALE_BARK, tip: shade(PALE_BARK, 0.04), surface: 'wood' },
    // small things to find on it: a round window, a knot, a shelf of mushrooms, and a heart that somebody once cut
    { outline: oval(-0.02, 2.36, 0.17, 0.18, 0.03), color: shade(PALE_BARK, 0.02), surface: 'wood' },
    { outline: oval(-0.02, 2.36, 0.12, 0.13, 0.025), color: colourOf('#ffd07a'), tip: colourOf('#ffb65a'), surface: 'glow', lines: [stroke(0.9, [-0.02, 2.23], [-0.02, 2.49]), stroke(0.9, [-0.14, 2.36], [0.1, 2.36])] },
    { outline: oval(-0.7, 2.02, 0.075, 0.11, 0.02), color: shade(BARK, -0.17), surface: 'wood', lines: [stroke(0.6, [-0.72, 1.96], [-0.68, 2.02], [-0.71, 2.08])] },
    ...[[0.62, 2.9, 0.13], [0.6, 3.06, 0.1]].map(([x, y, r]): Shape => ({ outline: closedCurve([[x - r, y, 1], [x - r * 0.6, y + r * 0.5], [x + r * 0.5, y + r * 0.5], [x + r, y, 1], [x, y - r * 0.18]], 0.02), length: 0.2, color: colourOf('#c9764a'), tip: colourOf('#e2a467') })),
    { outline: closedCurve([[0.5, 2, 1], [0.44, 2.07], [0.47, 2.12], [0.5, 2.095, 1], [0.53, 2.12], [0.56, 2.07]], 0.01), color: shade(PALE_BARK, 0.08) },
    moss([[-0.84, 1.2], [-0.5, 1.6], [0, 1.82], [0.5, 1.62], [0.86, 1.2], [0.7, 1.14], [0.42, 1.44], [0.08, 1.6], [-0.1, 1.58], [-0.42, 1.42], [-0.68, 1.08]], 3.6, 5),
    moss([[-1.72, 0], [-1.32, 0.2], [-1.12, 0.48], [-0.92, 0.42], [-0.96, 0.18], [-1.2, 0.02]], 3.6, 8),
    moss([[1.02, 0.5], [1.26, 0.28], [1.68, 0.08], [1.42, 0], [1.08, 0.12], [0.94, 0.34]], 3.6, 12),
  ], 1.7);
}
/** The mossy front of a branch, `wide` long, with its top at y = 0: it hides the edge of the floor that one stands on. */
export function limb(wide: number, seed: number): Drawing {
  const h = wide / 2, luck = randomFrom(seed);
  const under: Corner[] = Array.from({ length: Math.round(wide / 0.4) }, (_, i): Corner => [h * 0.9 - (i / (Math.round(wide / 0.4) - 1)) * wide * 0.9, -0.17 - luck() * 0.06]);
  return warm([
    { big: true, outline: closedCurve([[-h - 0.06, -0.06], [-h, 0.01], [h, 0.01], [h + 0.06, -0.06], ...under], 0.05), length: 0.3, color: shade(BARK, -0.1), tip: shade(BARK, 0.04), surface: 'wood', lines: [stroke(0.8, [-h * 0.7, -0.1], [-h * 0.1, -0.12], [h * 0.4, -0.09])] },
    moss([[-h - 0.03, -0.03], [-h, 0.045], [-h * 0.3, 0.05], [h * 0.4, 0.045], [h, 0.045], [h + 0.03, -0.03], [h * 0.6, -0.09], [h * 0.15, -0.04], [-h * 0.3, -0.11], [-h * 0.7, -0.04]], 0.8, seed),
  ], 1.1);
}
/** A mushroom that grows out of the trunk like a shelf, flat on top at y = 0. */
export function bracket(wide: number): Drawing {
  const h = wide / 2, c = colourOf('#d98a4e');
  return warm([
    { big: true, outline: closedCurve([[-h * 0.7, -0.1], [-h * 0.35, -0.26], [0, -0.32], [h * 0.35, -0.26], [h * 0.7, -0.1]], 0.03), length: 0.3, color: shade(CREAM, -0.14), tip: CREAM, lines: [-0.4, -0.13, 0.13, 0.4].map((x) => stroke(0.5, [x * h, -0.24], [x * h * 1.3, -0.12])) },
    { big: true, outline: closedCurve([[-h, -0.05], [-h * 0.95, 0.01], [0, 0.03], [h * 0.95, 0.01], [h, -0.05], [h * 0.5, -0.13], [0, -0.15], [-h * 0.5, -0.13]], 0.03), length: 0.2, color: shade(c, -0.07), tip: shade(c, 0.07), over: [[-0.5, 0.09], [0.1, 0.11], [0.6, 0.07]].map(([x, r]) => ({ outline: oval(x * h, -0.05, r * h * 2, 0.022, 0.015), color: CREAM })) },
  ]);
}
/** The front of the lookout in the top of the tree: low boards, a small flag. The floor is at y = 0. */
export function lookout(wide: number): Drawing {
  const h = wide / 2, n = Math.round(wide / 0.15);
  return warm([
    { outline: strip([0.025, 0.02, 0.018], 1.75), x: h - 0.02, length: 1.75, color: shade(BARK, -0.05), tip: PALE_BARK, surface: 'wood', layer: -1 },
    { outline: closedCurve([[h - 0.02, 1.72, 1], [h + 0.42, 1.58], [h - 0.02, 1.42, 1]], 0.03), length: 1.7, color: colourOf('#e8764f'), tip: colourOf('#f6a14c'), surface: 'petal', layer: -0.5 },
    ...Array.from({ length: n }, (_, i): Shape => ({ x: -h + ((i + 0.5) * wide) / n, y: -0.16, length: 0.36, outline: strip([wide / n / 2.1, wide / n / 2.1, wide / n / 2.2], 0.32 + 0.04 * ((i * 3) % 2)), color: shade(PLANK, -0.12 + 0.03 * ((i * 5) % 3)), tip: PLANK, surface: 'wood', layer: i * 0.1 })),
    { outline: closedCurve([[-h - 0.05, -0.06, 1], [h + 0.05, -0.06, 1], [h + 0.05, 0.01, 1], [-h - 0.05, 0.01, 1]], 0.05), color: shade(BARK, 0), surface: 'wood', layer: 8 },
  ]);
}
/**
 * The room inside the old tree, as pieces to put one behind the other: two bends of the wall, then the far wall with a
 * shelf. Each is a little narrower than the one before it, so the room gets deep as soon as the camera moves.
 */
export function hollow(): Drawing[] {
  const bend = (by: number, light: number) => warm([{ big: true, outline: wall([[-0.86, -0.03, 1], [-0.88, 0.6], [-0.7, 1.4], [0, 1.72], [0.7, 1.4], [0.88, 0.6], [0.86, -0.03, 1]], arch(by)), length: 1.6, color: shade(colourOf('#b06a3c'), light), tip: shade(colourOf('#7a4530'), light), surface: 'wood' }], 0.9);
  const back = warm([
    { big: true, outline: closedCurve([[-0.8, -0.03, 1], [-0.82, 0.6], [-0.6, 1.35], [0, 1.6], [0.6, 1.35], [0.82, 0.6], [0.8, -0.03, 1]], 0.05), length: 1.5, color: colourOf('#ffb964'), tip: colourOf('#8a4f34') },
    // a shelf with two pots, high enough to be seen over whoever stands there, and a picture of somebody
    { outline: closedCurve([[-0.32, 1.02, 1], [0.32, 1.02, 1], [0.32, 1.06, 1], [-0.32, 1.06, 1]]), color: BARK, surface: 'wood' },
    { outline: closedCurve([[-0.23, 1.06], [-0.24, 1.16], [-0.12, 1.16], [-0.13, 1.06]], 0.02), color: colourOf('#8fa7d8'), surface: 'glaze' },
    { outline: closedCurve([[0.06, 1.06], [0.04, 1.14], [0.1, 1.21], [0.16, 1.14], [0.14, 1.06]], 0.02), color: colourOf('#c85f5a'), surface: 'glaze' },
    { outline: closedCurve([[0.27, 0.56, 1], [0.49, 0.58, 1], [0.48, 0.82, 1], [0.26, 0.8, 1]]), color: PALE_BARK, surface: 'wood' },
    { outline: oval(0.375, 0.69, 0.07, 0.08, 0.02), color: colourOf('#9fc4d8') },
  ]);
  return [bend(0.05, -0.05), bend(0.1, 0.03), back];
}
/** How large the door to the homes is drawn in the back wall of the hollow, against the arch at its mouth. */
export const DOOR_SIZE = 0.72;
/** The arch of that door: the planks' own outline (home/tree/hollow/outside.ts `door`), as large as it is drawn. */
export const doorArch = (): Corner[] => arch(0.06).map((c): Corner => (c.length > 2 ? [c[0] * DOOR_SIZE, c[1] * DOOR_SIZE, 1] : [c[0] * DOOR_SIZE, c[1] * DOOR_SIZE]));
/**
 * The far wall of the hollow when the homes are in the tree: the same wall as in `hollow`, without its shelf, and with the
 * door's hole in it (the door hangs in the hole: home/tree/door.ts). Behind the hole, a little farther back, the warm light
 * of the way in, seen when the door swings open. Two pieces, front first.
 */
export function doorWall(): Drawing[] {
  const outer: Corner[] = [[-0.8, -0.03, 1], [-0.82, 0.6], [-0.6, 1.35], [0, 1.6], [0.6, 1.35], [0.82, 0.6], [0.8, -0.03, 1]];
  return [
    warm([{ big: true, outline: wall(outer, doorArch()), length: 1.5, color: colourOf('#f0a865'), tip: colourOf('#b0653c'), surface: 'wood' }], 0.9),
    warm([{ big: true, outline: closedCurve(outer, 0.05), length: 1.5, color: colourOf('#ffc070'), tip: colourOf('#ff9a45'), surface: 'glow' }]),
  ];
}
/** A slender leaning tree; its blossom is added by the place. */
export function blossomTree(): Drawing {
  return warm([
    {
      big: true, length: 3.2, surface: 'wood', color: shade(BARK, -0.05), tip: shade(BARK, 0.08),
      outline: closedCurve([[-0.5, -0.02], [-0.2, 0.14], [-0.13, 0.7], [-0.3, 1.5], [-0.62, 2.1], [-1.2, 2.5], [-1.18, 2.64], [-0.6, 2.4], [-0.22, 2.1], [-0.2, 2.9], [-0.02, 3.1], [0.06, 2.3], [0.5, 2.8], [1.1, 3], [1.12, 2.86], [0.62, 2.5], [0.16, 1.8], [0.14, 0.8], [0.26, 0.16], [0.6, -0.02], [0, -0.05]], 0.045),
      lines: [stroke(1.2, [-0.03, 0.2], [0, 0.9], [-0.08, 1.6]), stroke(1, [0.08, 0.5], [0.07, 1.2], [0.12, 1.7])],
    },
  ], 1.4);
}
/** A willow with a crooked trunk; its hanging branches are added by the place. */
export function willow(): Drawing {
  return warm([
    {
      big: true, length: 3, surface: 'wood', color: shade(BARK, -0.07), tip: shade(BARK, 0.06),
      outline: closedCurve([[-0.62, -0.02], [-0.3, 0.16], [-0.24, 0.7], [-0.34, 1.35], [-0.5, 1.95], [-1, 2.55], [-0.94, 2.68], [-0.4, 2.3], [-0.12, 2.1], [-0.1, 2.9], [0.08, 2.9], [0.14, 2.05], [0.5, 2.4], [0.95, 2.6], [1, 2.46], [0.56, 2.05], [0.24, 1.5], [0.2, 0.8], [0.34, 0.18], [0.7, -0.02], [0, -0.05]], 0.045),
      lines: [stroke(1.2, [-0.12, 0.2], [-0.06, 0.9], [-0.16, 1.7]), stroke(1, [0.08, 0.4], [0.03, 1.1], [0.1, 1.8]), stroke(0.8, [-0.02, 0.62], [0.04, 0.7], [-0.02, 0.78], [-0.07, 0.7], [-0.02, 0.62])],
    },
    moss([[-0.62, 0], [-0.36, 0.14], [-0.2, 0.24], [0, 0.12], [0.2, 0.2], [0.42, 0.12], [0.7, 0], [0.2, -0.04]], 3, 31),
  ], 1.4);
}
/** A heap of fallen leaves to jump into, `wide` from side to side and `high` in the middle. */
export function leafPile(wide: number, high: number, seed: number): Drawing {
  const luck = randomFrom(seed), w = wide / 2;
  const { fallen } = now.look, colours = [...fallen, fallen[1]].map((c, i) => shade(colourOf(c), i === 3 ? -0.08 : 0)); // leaves, petals or snow
  const heap: Corner[] = [[-w, 0], [-w * 0.72, high * 0.45], [-w * 0.25, high * 0.92], [w * 0.2, high], [w * 0.68, high * 0.5], [w, 0]];
  return warm([
    { big: true, outline: roughen(closedCurve(heap, 0.04), 'tufts', 0.04, seed), length: high * 1.2, color: shade(colours[3], -0.08), tip: colours[0], surface: 'leaf' },
    ...Array.from({ length: Math.round(wide * high * 150) + 26 }, (_, i): Shape => {
      const x = (luck() * 2 - 1) * w * 0.98, top = high * (1 - (Math.abs(x) / w) ** 1.7), c = colours[i % 4];
      return {
        x, y: top * luck() - 0.01, lean: luck() * 360, length: 0.11, layer: 1 + i * 0.12, color: shade(c, -0.05), tip: shade(c, 0.05), surface: 'leaf',
        outline: closedCurve([[0, 0, 1], [0.032, 0.03], [0.026, 0.075], [0, 0.11, 1], [-0.026, 0.075], [-0.032, 0.03]], 0.012), lines: [stroke(0.4, [0, 0.01], [0, 0.085])],
      };
    }),
  ], 0.6);
}
/** A fallen trunk to climb on, with its cut end to the right. Its top is at `high`. */
export function log(long: number, high: number): Drawing {
  const w = long / 2, r = high / 2;
  return warm([
    {
      big: true, length: high * 1.6, color: shade(BARK, -0.12), tip: shade(BARK, 0.03), surface: 'wood',
      outline: closedCurve([[-w, 0.02], [-w - 0.03, r], [-w + 0.02, high, 1], [-w * 0.4, high + 0.01], [w * 0.4, high - 0.005], [w - 0.04, high, 1], [w - 0.04, -0.01, 1], [0, -0.02]], 0.04),
      lines: [stroke(0.8, [-w * 0.8, high * 0.7], [-w * 0.2, high * 0.64], [w * 0.3, high * 0.72]), stroke(0.7, [-w * 0.5, high * 0.34], [w * 0.1, high * 0.4], [w * 0.62, high * 0.3])],
    },
    { outline: oval(w - 0.03, r - 0.005, 0.085, r, 0.02), color: shade(PALE_BARK, 0.06), surface: 'wood', lines: [stroke(0.6, [w - 0.03, r * 0.5], [w + 0.01, r], [w - 0.03, r * 1.5], [w - 0.07, r], [w - 0.03, r * 0.5])] },
    moss([[-w * 0.95, high * 0.92], [-w * 0.6, high + 0.03], [0, high + 0.025], [w * 0.35, high + 0.015], [w * 0.1, high * 0.72], [-w * 0.3, high * 0.8], [-w * 0.62, high * 0.55]], 1.2, 41),
    { outline: strip([0.03, 0.025, 0.02], 0.2), x: -w * 0.45, y: high * 0.85, lean: -28, length: 0.2, color: shade(BARK, -0.05), tip: PALE_BARK, surface: 'wood' },
  ], 1.1);
}
export function farTrunk(): Drawing {
  return warm([{ big: true, outline: strip([0.24, 0.15, 0.13, 0.15], 5, { step: 0.08 }), length: 5, color: shade(BARK, -0.05), tip: BARK, surface: 'wood', lines: [stroke(1.2, [-0.05, 0.3], [-0.02, 2], [-0.06, 4]), stroke(1.2, [0.07, 1], [0.05, 3])] }], 1.4);
}

/** The front edge of a wooden floor, `wide` long, with its top at y = 0. */
export function plankEdge(wide: number, thick = 0.09): Drawing {
  const h = wide / 2;
  const joints = Array.from({ length: Math.max(1, Math.round(wide / 0.4)) - 1 }, (_, i): number => -h + ((i + 1) * wide) / Math.round(wide / 0.4));
  return warm([
    { big: true, outline: closedCurve([[-h, 0.012, 1], [h, 0.012, 1], [h + 0.02, -thick, 1], [-h - 0.02, -thick, 1]], 0.05), color: shade(PLANK, -0.05), tip: PLANK, length: 0.2, surface: 'wood', lines: joints.map((x) => stroke(0.8, [x, 0], [x + 0.005, -thick])) },
  ]);
}
/** One frame that carries the jetty: two legs that stand in the water, a beam, and a brace. Its deck is at `high`. */
export function trestle(wide: number, high: number, above = 0.42): Drawing {
  const h = wide / 2, low = -0.16;
  const leg = (x: number): Shape => ({ x, y: low, outline: strip([0.07, 0.058, 0.055], high + above - low), length: high + above - low, color: shade(BARK, -0.1), tip: PALE_BARK, surface: 'wood', lines: [stroke(0.7, [0.01, 0.12], [-0.01, 0.5])], layer: 3 });
  const brace = (side: number): Shape => ({ outline: closedCurve([[-h * side, 0.03, 1], [-h * side, 0.09, 1], [h * side, high - 0.1, 1], [h * side, high - 0.16, 1]], 0.05), color: shade(BARK, -0.14), tip: shade(BARK, -0.06), surface: 'wood', layer: side > 0 ? 0 : 1 });
  const cap = (x: number): Shape => ({ outline: oval(x, high + above, 0.075, 0.035, 0.02), color: shade(GREEN.moss, 0), surface: 'fuzz', layer: 5 });
  return warm([brace(1), brace(-1), leg(-h), leg(h), cap(-h), cap(h)], 0.9);
}
/** A thick step of wood, `high` at its top. */
export function step(wide: number, high: number): Drawing {
  const h = wide / 2;
  return warm([
    { outline: closedCurve([[-h, -0.02, 1], [-h, high, 1], [h, high, 1], [h, -0.02, 1]], 0.04), length: high, color: shade(PLANK, -0.14), tip: shade(PLANK, -0.06), surface: 'wood', lines: [stroke(0.7, [-h * 0.6, high * 0.45], [h * 0.2, high * 0.5])] },
    { outline: closedCurve([[-h - 0.03, high - 0.03, 1], [-h - 0.02, high + 0.03, 1], [h + 0.02, high + 0.03, 1], [h + 0.03, high - 0.03, 1]], 0.04), color: PLANK, tip: shade(PLANK, 0.05), surface: 'wood' },
  ]);
}
/** The back of the loft: a wall of boards with a round window, a leafy roof and a string of small flags. */
export function loftHut(wide: number, high: number): Drawing {
  const h = wide / 2, boards = Math.round(wide / 0.19);
  const board = (i: number): Shape => {
    const w = wide / boards;
    const x = -h + w * (i + 0.5);
    const color = shade(PLANK, -0.1 + 0.035 * ((i * 5) % 3));
    return { big: true, x, length: high, outline: strip([w * 0.52, w * 0.5, w * 0.5], high * (0.93 + 0.03 * ((i * 3) % 3)), { step: 0.06 }), color: shade(color, -0.05), tip: color, surface: 'wood', layer: i * 0.1 };
  };
  const window = high * 0.6;
  const roof: Corner[] = [[-h - 0.2, high * 0.86, 1], [-h * 0.5, high * 1.12], [0, high * 1.34, 1], [h * 0.5, high * 1.12], [h + 0.2, high * 0.86, 1], [h * 0.4, high * 0.99], [0, high * 1.08], [-h * 0.4, high * 0.99]];
  const flags = Array.from({ length: boards }, (_, i): Shape => {
    const t = (i + 0.5) / boards;
    const sag = Math.sin(t * Math.PI) * 0.1;
    return { x: -h + wide * t, y: high * 0.88 - sag, length: 0.12, outline: closedCurve([[-0.05, 0, 1], [0, -0.1, 1], [0.05, 0, 1]], 0.03), color: colourOf(['#e8764f', '#f6c14c', '#7fb7c9', '#e98fae'][i % 4]), surface: 'petal', layer: 12 };
  });
  return warm([
    { big: true, outline: closedCurve([[-h * 0.98, high * 0.8, 1], [-h * 0.98, high * 0.93, 1], [0, high * 1.22, 1], [h * 0.98, high * 0.93, 1], [h * 0.98, high * 0.8, 1]], 0.05), length: high, color: shade(PLANK, -0.16), surface: 'wood', layer: -1 },
    ...Array.from({ length: boards }, (_, i) => board(i)),
    { outline: oval(0, window, 0.21, 0.21, 0.03), color: shade(PLANK, 0.06), surface: 'wood', layer: 8 },
    { outline: oval(0, window, 0.16, 0.16, 0.03), color: colourOf('#ffd07a'), tip: colourOf('#ffb65a'), surface: 'glow', layer: 9, lines: [stroke(0.9, [0, window - 0.16], [0, window + 0.16]), stroke(0.9, [-0.16, window], [0.16, window])] },
    { big: true, outline: roughen(closedCurve(roof, 0.04), 'tufts', 0.035, 17), length: high * 1.3, color: shade(colourOf('#b5564f'), -0.02), tip: colourOf('#cf7a66'), surface: 'wood', layer: 10, lines: [-0.6, -0.3, 0.02, 0.33, 0.62].map((x) => stroke(0.7, [x * h * 1.3, high * (1.05 - Math.abs(x) * 0.1)], [x * h * 0.95, high * (1.24 - Math.abs(x) * 0.22)])) },
    { ...moss([[-h - 0.16, high * 0.9], [-h * 0.6, high * 1.1], [-0.1, high * 1.32], [0.12, high * 1.3], [-0.1, high * 1.2], [-h * 0.5, high * 1.02]], 2, 9), layer: 11 },
    ...flags,
  ], 1.1);
}
/** Leaves on strings that hang from an edge at y = 0. */
export function vine(long: number, seed: number): Drawing {
  const luck = randomFrom(seed);
  const n = Math.round(long / 0.07);
  return sketch([
    { outline: strip([0.008, 0.007, 0.004], long), lean: 180, length: long, color: shade(GREEN.deep, -0.04) },
    ...Array.from({ length: n }, (_, i): Shape => ({
      x: (luck() - 0.5) * 0.02, y: -(i + 0.4) * 0.07, lean: (i % 2 ? 1 : -1) * (95 + luck() * 45), length: 0.09, layer: 1 + i * 0.05,
      outline: strip([0.006, 0.03, 0.022, 0], 0.075 + luck() * 0.03, { tip: 'point', step: 0.02 }), color: shade(GREEN.mid, -0.04 + luck() * 0.1), tip: GREEN.light, surface: 'leaf',
    })),
  ], { line: 0.6 });
}
export function ladder(high: number): Drawing {
  const rail = (x: number): Shape => ({ outline: strip([0.03, 0.026, 0.026], high + 0.14), x, length: high, color: shade(PLANK, -0.12), tip: shade(PLANK, -0.04), surface: 'wood', layer: 5 });
  const rungs = Array.from({ length: Math.floor(high / 0.2) }, (_, i): Shape => ({ outline: closedCurve([[-0.17, -0.018], [0.17, -0.018], [0.17, 0.018], [-0.17, 0.018]], 0.04), y: 0.14 + i * 0.2, lean: i % 2 ? 2 : -2, color: PLANK, surface: 'wood', layer: i * 0.1 }));
  return warm([...rungs, rail(-0.16), rail(0.16)], 0.9);
}
export function post(high: number): Drawing {
  return warm([{ outline: strip([0.06, 0.045, 0.045], high), length: high, color: shade(BARK, -0.06), tip: PALE_BARK, surface: 'wood', lines: [stroke(0.7, [0.01, high * 0.15], [-0.01, high * 0.6])] }]);
}

/** A toadstool with a flat cap to stand and bounce on. Its rim rises a little above `high`, so that it hides the feet. */
export function toadstool(high: number, wide: number, color = '#cf5f55'): Drawing {
  const cap = colourOf(color);
  const w = wide / 2;
  return warm([
    { big: true, outline: strip([w * 0.5, w * 0.38, w * 0.42], high * 0.85, { base: 'round' }), length: high, color: shade(CREAM, -0.14), tip: CREAM, lines: [stroke(0.6, [-0.06, 0.08], [-0.05, high * 0.5]), stroke(0.6, [0.07, 0.12], [0.06, high * 0.55])] },
    { outline: closedCurve([[-w * 0.94, high * 0.74], [0, high * 0.64], [w * 0.94, high * 0.74], [0, high * 0.86]], 0.04), color: shade(CREAM, -0.06), lines: [-0.6, -0.3, 0, 0.3, 0.6].map((x) => stroke(0.5, [x * w, high * 0.68], [x * w * 1.15, high * 0.78])) },
    {
      big: true, length: high, color: shade(cap, -0.06), tip: shade(cap, 0.06),
      outline: closedCurve([[-w, high * 0.76], [-w * 1.02, high * 0.9], [-w * 0.72, high * 1.06], [0, high * 1.14], [w * 0.72, high * 1.06], [w * 1.02, high * 0.9], [w, high * 0.76], [w * 0.5, high * 0.8], [-w * 0.5, high * 0.8]], 0.035),
      over: [[-0.66, 0.92, 0.1], [-0.2, 0.96, 0.14], [0.3, 0.91, 0.1], [0.72, 0.95, 0.08], [0.06, 1.07, 0.06], [-0.46, 1.06, 0.05]].map(([x, y, r]) => ({ outline: oval(x * w, y * high, r * w * 1.3, r * w * 0.62, 0.02), color: CREAM })),
    },
  ], 1.1);
}
export function nest(): Drawing {
  const straw = colourOf('#a9824f');
  const luck = randomFrom(5);
  return warm([
    { outline: closedCurve([[-0.44, 0.14], [-0.36, 0], [0, -0.03], [0.36, 0], [0.44, 0.14], [0.36, 0.2], [0, 0.13], [-0.36, 0.2]], 0.03), length: 0.3, color: shade(straw, -0.1), tip: straw, surface: 'wood' },
    ...Array.from({ length: 13 }, (_, i): Shape => ({
      x: -0.36 + (i / 12) * 0.72, y: 0.03 + luck() * 0.1, lean: (luck() - 0.5) * 70 + (i % 2 ? 80 : -80), curl: 40 * (luck() - 0.5), joints: 2, length: 0.22,
      outline: strip([0.011, 0.013, 0.006], 0.22), color: shade(straw, -0.04 + luck() * 0.1), tip: shade(straw, 0.08),
    })),
  ], 0.7);
}
/** Hangs from a hook at y = 0.82. */
export function lantern(paper = '#ffc766', lit = true): Drawing {
  const glass = colourOf(paper);
  return warm([
    { outline: strip([0.012, 0.012, 0.012], 0.42), length: 0.42, y: 0.4, color: IRON },
    {
      outline: closedCurve([[-0.13, 0.05, 1], [-0.17, 0.22], [-0.12, 0.38, 1], [0.12, 0.38, 1], [0.17, 0.22], [0.13, 0.05, 1]], 0.025), length: 0.4, color: glass, tip: shade(glass, 0.08), ...(lit && { surface: 'glow' as const }), // without its flame it is only paper
      lines: [stroke(1.1, [0, 0.05], [0, 0.38]), stroke(0.9, [-0.08, 0.05], [-0.1, 0.22], [-0.07, 0.38]), stroke(0.9, [0.08, 0.05], [0.1, 0.22], [0.07, 0.38])],
    },
    { outline: closedCurve([[-0.19, 0.37, 1], [-0.1, 0.47], [0, 0.52], [0.1, 0.47], [0.19, 0.37, 1]], 0.025), length: 0.5, color: IRON, tip: shade(IRON, 0.08), surface: 'metal' },
    { outline: closedCurve([[-0.16, 0.06, 1], [-0.12, 0], [0.12, 0], [0.16, 0.06, 1]], 0.025), length: 0.1, color: IRON, tip: shade(IRON, 0.05), surface: 'metal' },
  ]);
}
/** A post with a bent arm; a lantern hangs from its end, at x = 0.42, y = 1.62. */
export function lanternPost(): Drawing {
  return warm([
    { outline: strip([0.055, 0.042, 0.036, 0.03], 1.55), length: 1.55, color: shade(BARK, -0.08), tip: PALE_BARK, surface: 'wood', lines: [stroke(0.7, [0.01, 0.2], [-0.012, 0.9])] },
    { outline: strip([0.03, 0.026, 0.018], 0.58), y: 1.42, joints: 4, lean: 18, curl: 100, length: 0.58, color: PALE_BARK, surface: 'wood' },
    moss([[-0.09, 0], [-0.05, 0.16], [0.05, 0.11], [0.1, 0]], 0.4, 3),
  ]);
}

/** A rocky ledge, `wide` long and flat on top at `high`, with a round burrow in it. */
export function ledge(wide: number, high: number): Drawing {
  const w = wide / 2;
  const grey = shade(STONE, -0.02);
  return warm([
    {
      big: true, length: high * 1.4, color: shade(grey, -0.12), tip: shade(grey, 0.05), surface: 'stone',
      outline: closedCurve([[-w - 0.24, -0.03], [-w - 0.1, high * 0.55], [-w + 0.05, high, 1], [-w * 0.3, high + 0.015], [w * 0.4, high], [w - 0.03, high, 1], [w + 0.12, high * 0.5], [w + 0.28, -0.03]], 0.04),
      lines: [stroke(0.9, [-w * 0.86, high * 0.8], [-w * 0.72, high * 0.45], [-w * 0.8, high * 0.2]), stroke(0.8, [w * 0.62, high * 0.88], [w * 0.7, high * 0.5], [w * 0.6, high * 0.3]), stroke(0.7, [-w * 0.1, high * 0.9], [0, high * 0.75], [w * 0.16, high * 0.78])],
    },
    { big: true, outline: closedCurve([[-0.28, 0, 1], [-0.27, 0.22], [0, 0.4], [0.27, 0.22], [0.28, 0, 1]], 0.03), x: -w * 0.12, length: 0.5, color: colourOf('#4a3540'), tip: colourOf('#2e2230') },
    moss([[-w - 0.02, high - 0.03], [-w * 0.6, high + 0.035], [w * 0.1, high + 0.03], [w * 0.5, high + 0.03], [w * 0.42, high - 0.08], [w * 0.1, high - 0.05], [-w * 0.3, high - 0.13], [-w * 0.7, high - 0.07]], 2, 7),
  ], 1.2);
}
/** Glowing crystals, for beside the ledge. */
export function crystals(color = '#8fd8e8'): Drawing {
  const c = colourOf(color);
  const one = (x: number, lean: number, high: number, w: number): Shape => ({
    x, lean, length: high, outline: closedCurve([[-w, 0, 1], [-w * 1.15, high * 0.7, 1], [0, high, 1], [w * 1.15, high * 0.74, 1], [w, 0, 1]], 0.03), color: shade(c, -0.08), tip: shade(c, 0.06), surface: 'glow',
    lines: [stroke(0.7, [w * 0.2, 0.03], [w * 0.25, high * 0.72])],
  });
  return sketch([one(-0.1, -20, 0.28, 0.045), one(0.12, 22, 0.24, 0.04), one(0, 2, 0.42, 0.06), one(0.05, 12, 0.16, 0.035)], { line: 0.8 });
}
/** An old ring of stone, half overgrown. The light in it is in portal.ts. */
export function stoneRing(): Drawing {
  const grey = shade(STONE, 0.02);
  const blocks = Array.from({ length: 11 }, (_, i): Shape => {
    const from = -114 + i * 20.8;
    const bent = (r: number, d: number): Corner => [Math.sin((d * Math.PI) / 180) * r, Math.cos((d * Math.PI) / 180) * r, 1];
    const outline = closedCurve([bent(0.62, from + 1), bent(0.62, from + 19), bent(0.86 + 0.03 * (i % 3), from + 18.5), bent(0.86 + 0.02 * (i % 2), from + 1.5)], 0.04);
    return { y: 0.6, outline: roughen(outline, 'facets', 0.014, i + 2), length: 1, color: shade(grey, -0.08 + 0.03 * (i % 3)), tip: shade(grey, 0.03), surface: 'stone' };
  });
  return warm([...blocks, moss([[-0.86, 0.98], [-0.66, 1.24], [-0.36, 1.43], [-0.1, 1.5], [-0.02, 1.44], [-0.16, 1.4], [-0.2, 1.3], [-0.36, 1.34], [-0.5, 1.2], [-0.62, 1.16], [-0.72, 1.0]], 2, 21), moss([[0.5, 1.34], [0.68, 1.22], [0.8, 1.02], [0.74, 1.0], [0.64, 1.14], [0.54, 1.16]], 2, 24), moss([[-0.86, 0], [-0.8, 0.26], [-0.52, 0.2], [-0.4, 0]], 1.2, 22), moss([[0.86, 0], [0.84, 0.36], [0.62, 0.24], [0.46, 0]], 1.2, 23)], 1.1);
}
/** A low flat stone, where things can be laid out. The top is at 0.2. */
export function flatStone(wide = 0.9): Drawing {
  const w = wide / 2;
  return warm([
    { big: true, outline: closedCurve([[-w, 0], [-w * 1.02, 0.12], [-w * 0.86, 0.2, 1], [w * 0.88, 0.2, 1], [w * 1.03, 0.11], [w, 0]], 0.035), length: 0.3, color: shade(STONE, -0.08), tip: shade(STONE, 0.07), surface: 'stone', lines: [stroke(0.7, [w * 0.3, 0.19], [w * 0.38, 0.1], [w * 0.34, 0.03])] },
    moss([[-w, 0.01], [-w * 0.98, 0.13], [-w * 0.7, 0.1], [-w * 0.55, 0.01]], 0.5, 14),
  ]);
}
/** A shelf with two boards between two posts, under a small roof. What is shown off on it is drawn by the stage (shared/furniture.ts). */
export function shelf(): Drawing {
  const half = SHELF_WIDE / 2, post = half - 0.05;
  const board = (top: number): Shape => ({ outline: closedCurve([[-half, 0, 1], [half, 0, 1], [half, 0.05, 1], [-half, 0.05, 1]], 0.05), y: top - 0.05, color: PLANK, tip: shade(PLANK, 0.07), surface: 'wood', layer: 3 });
  const side = (x: number, lean: number): Shape => ({ outline: strip([0.045, 0.038, 0.038], 1.18), x, lean, length: 1.18, color: shade(BARK, -0.05), tip: PALE_BARK, surface: 'wood', layer: 4 });
  // a back of dim boards, so that what stands on it is seen well
  const back: Shape = { outline: closedCurve([[-post, 0.2, 1], [post, 0.2, 1], [post, 1.16, 1], [-post, 1.16, 1]], 0.05), color: shade(PLANK, -0.24), tip: shade(PLANK, -0.18), surface: 'wood', layer: -1, lines: [0.45, 0.66, 0.9].map((y) => stroke(0.6, [-post * 0.94, y], [post * 0.94, y])) };
  const roof: Shape = { outline: closedCurve([[-half - 0.13, 0, 1], [-half - 0.02, 0.13], [0, 0.25], [half + 0.02, 0.13], [half + 0.13, 0, 1], [0, 0.08]], 0.04), y: 1.12, length: 0.25, color: colourOf('#b5564f'), tip: colourOf('#cf7a66'), surface: 'wood', layer: 5, lines: [-0.45, -0.17, 0.13, 0.42].map((x) => stroke(0.6, [x, 0.06], [x * 0.9, 0.2])) };
  return warm([back, side(-post, 1), side(post, -1), board(SHELF_BOARDS[0]), board(SHELF_BOARDS[1]), roof]);
}
const STRAW = colourOf('#c59a58');
/** The far side of your basket: the handle and the dark inside. What is in it lies between this and the front. */
export function basketBack(): Drawing {
  return warm([
    { outline: closedCurve([[-0.29, 0.22, 1], [-0.25, 0.5], [0, 0.66], [0.25, 0.5], [0.29, 0.22, 1], [0.235, 0.22, 1], [0.2, 0.47], [0, 0.605], [-0.2, 0.47], [-0.235, 0.22, 1]], 0.04), length: 0.5, color: shade(STRAW, -0.14), tip: shade(STRAW, 0), surface: 'wood', layer: -1 },
    { outline: oval(0, 0.23, 0.33, 0.085, 0.03), color: shade(BARK, -0.2), tip: shade(BARK, -0.13), surface: 'wood' },
  ], 1.1);
}
export function basketFront(): Drawing {
  const weave = [0.06, 0.12, 0.18].map((y) => stroke(0.8, [-0.3, y + 0.012], [-0.15, y - 0.014], [0, y + 0.012], [0.15, y - 0.014], [0.3, y + 0.012]));
  return warm([
    { big: true, outline: closedCurve([[-0.33, 0.23, 1], [-0.17, 0.165], [0, 0.148], [0.17, 0.165], [0.33, 0.23, 1], [0.27, 0.03], [0.14, -0.015], [-0.14, -0.015], [-0.27, 0.03]], 0.035), length: 0.25, color: shade(STRAW, -0.12), tip: shade(STRAW, 0.04), surface: 'wood', lines: weave },
    { outline: closedCurve([[-0.35, 0.235, 1], [-0.17, 0.165], [0, 0.148], [0.17, 0.165], [0.35, 0.235, 1], [0.17, 0.215], [0, 0.198], [-0.17, 0.215]], 0.035), length: 0.1, color: STRAW, tip: shade(STRAW, 0.1), surface: 'wood', layer: 2 },
  ], 1);
}
/** A garden gate that stands open: here the path leaves the glade. */
export function gate(): Drawing {
  const color = shade(CREAM, -0.08);
  const slat = (x: number, high: number): Shape => ({ x, outline: strip([0.045, 0.045, 0.045, 0.02], high), length: high, color: shade(color, -0.06), tip: color, surface: 'wood' });
  const rail = (y: number, lean: number): Shape => ({ y, lean, x: -0.36, length: 0.72, outline: strip([0.024, 0.024, 0.024], 0.72), color: shade(color, -0.1), surface: 'wood' });
  return warm([rail(0.18, 88), rail(0.48, 92), slat(-0.36, 0.72), slat(-0.18, 0.62), slat(0, 0.58), slat(0.18, 0.62), slat(0.36, 0.72), moss([[-0.46, 0], [-0.42, 0.14], [-0.3, 0.1], [-0.24, 0]], 0.4, 2)], 0.9);
}
/** Rocks with a lip, from which water runs. The water itself moves: see water.ts. */
export function spring(high = 1.3): Drawing {
  const rock = (corners: Corner[], light: number, seed: number): Shape => ({ big: true, outline: roughen(closedCurve(corners, 0.04), 'facets', 0.03, seed), length: high, color: shade(STONE, light - 0.1), tip: shade(STONE, light), surface: 'stone' });
  return warm([
    rock([[-1.1, 0], [-1, 0.7], [-0.5, high], [0.1, high + 0.1], [0.55, high * 0.86], [1, 0.6], [1.15, 0]], -0.05, 3),
    rock([[-1.25, 0], [-1.2, 0.35], [-0.8, 0.62], [-0.38, 0.42], [-0.3, 0]], 0.02, 5),
    rock([[0.3, 0], [0.34, 0.34], [0.7, 0.55], [1.2, 0.36], [1.3, 0]], 0, 6),
    moss([[-1, 0.72], [-0.6, high * 0.98], [-0.2, high * 1.06], [-0.24, high * 0.92], [-0.6, 0.8], [-0.86, 0.6]], 1.5, 15),
    moss([[0.24, high * 1.02], [0.58, high * 0.86], [0.94, 0.66], [0.8, 0.58], [0.46, high * 0.74]], 1.5, 16),
  ], 1.1);
}
export const tinted = (light: number): Colour => [light, light, light];
