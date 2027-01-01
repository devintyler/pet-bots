// The small things inside the tree, drawn in the game's own ink like the scenery of the glade (home/scenery/landmarks.ts):
// each is one drawing that stands on y = 0 and is turned to whoever looks. Some are borrowed from the glade and the cave as
// they are (the lantern, the glowing mushrooms, the roots).
import { closedCurve, colourOf, mix, openCurve, oval, randomFrom, roughen, shade, sketch, strip } from '../../../draw/ink/index.ts';
import type { Colour, Corner, Drawing, Point, Shape } from '../../../draw/ink/index.ts';
import { CREAM, WARM_INK } from '../../scenery/plants.ts';

const BARK = colourOf('#7a5a45');
const PALE = colourOf('#a07a58');
const PLANK = colourOf('#b0855c');
const IRON = colourOf('#4f3a34');
const STONE = colourOf('#8f8790');
const stroke = (width: number, ...points: Point[]) => ({ points: openCurve(points), width });
const warm = (shapes: Shape[], line = 1): Drawing => sketch(shapes, { ink: WARM_INK, line });
const box = (l: number, b: number, r: number, t: number): Point[] => closedCurve([[l, b, 1], [r, b, 1], [r, t, 1], [l, t, 1]] as Corner[], 0.03);

/** A round basket bed with a cushion in the colour of the room's rug and a little blanket. */
export function bed(rug: Colour): Drawing {
  const cushion = mix(rug, colourOf('#fff4e0'), 0.35);
  return warm([
    { big: true, outline: closedCurve([[-0.42, 0.02], [-0.45, 0.14], [-0.38, 0.26], [0, 0.3], [0.38, 0.26], [0.45, 0.14], [0.42, 0.02], [0, -0.03]], 0.03), length: 0.3, color: shade(PLANK, -0.12), tip: PLANK, surface: 'wood' },
    { outline: closedCurve([[-0.36, 0.2], [-0.2, 0.3], [0.2, 0.31], [0.36, 0.2], [0.2, 0.15], [-0.2, 0.15]], 0.025), length: 0.3, color: cushion, tip: shade(cushion, 0.08), surface: 'fuzz' },
    { outline: closedCurve([[-0.43, 0.05], [-0.4, 0.15], [0, 0.18], [0.4, 0.15], [0.43, 0.05], [0, 0.0]], 0.03), length: 0.2, color: shade(PLANK, -0.04), tip: shade(PLANK, 0.06), surface: 'wood', lines: [-0.3, -0.15, 0, 0.15, 0.3].map((x) => stroke(0.6, [x, 0.02], [x * 1.05, 0.15])) },
    { outline: closedCurve([[0.05, 0.21], [0.2, 0.29], [0.34, 0.24], [0.28, 0.18]], 0.02), length: 0.1, color: shade(rug, -0.1), tip: rug, surface: 'knit' },
  ], 0.85);
}

/** A shelf on the wall with what the owner gave: a jar, a ball, a little book and a pot, in their own colours. */
export function shelf(seed: number): Drawing {
  const luck = randomFrom(seed), colours = ['#e8764f', '#6fb6e0', '#f2c14e', '#9a7ad8', '#6ac48f', '#f08fb0'].map(colourOf);
  const pick = () => colours[Math.floor(luck() * colours.length)];
  const things: Shape[] = [
    { outline: closedCurve([[-0.33, 0.04], [-0.34, 0.15], [-0.3, 0.2], [-0.22, 0.2], [-0.18, 0.15], [-0.19, 0.04]], 0.015), color: pick(), surface: 'glaze' },
    { outline: oval(-0.07, 0.1, 0.065, 0.065, 0.015), color: pick(), surface: 'smooth', lines: [stroke(0.5, [-0.13, 0.1], [-0.01, 0.1])] },
    { outline: box(0.05, 0.04, 0.12, 0.2), color: pick(), surface: 'knit' },
    { outline: box(0.12, 0.04, 0.18, 0.17), color: pick(), surface: 'knit' },
    { outline: closedCurve([[0.22, 0.04], [0.2, 0.11], [0.26, 0.16], [0.32, 0.11], [0.3, 0.04]], 0.015), color: pick(), surface: 'glaze' },
  ];
  return warm([
    { outline: box(-0.4, 0, 0.4, 0.045), color: PALE, surface: 'wood' },
    { outline: closedCurve([[-0.32, 0.0, 1], [-0.3, -0.1], [-0.27, 0.0, 1]], 0.02), color: shade(PALE, -0.1), surface: 'wood' },
    { outline: closedCurve([[0.27, 0.0, 1], [0.3, -0.1], [0.32, 0.0, 1]], 0.02), color: shade(PALE, -0.1), surface: 'wood' },
    ...things.map((t) => ({ ...t, y: 0.04 })),
  ], 0.75);
}

/**
 * In the game: a shelf of two boards on the wall, empty, for what the owner really gave (the game puts each thing on it as
 * the drawing it is in the glade). Four places a board; the boards' tops are at y = SHELF_ROWS[0] and [1], 0.9 wide.
 */
export const SHELF_ROWS = [0.045, 0.335] as const;
export const SHELF_WIDE = 0.9;
export function shelves(): Drawing {
  const board = (y: number): Shape[] => [
    { outline: box(-SHELF_WIDE / 2, y, SHELF_WIDE / 2, y + 0.045), color: PALE, tip: shade(PALE, 0.08), surface: 'wood' },
    { outline: closedCurve([[-0.36, y, 1], [-0.34, y - 0.09], [-0.31, y, 1]], 0.02), color: shade(PALE, -0.1), surface: 'wood' },
    { outline: closedCurve([[0.31, y, 1], [0.34, y - 0.09], [0.36, y, 1]], 0.02), color: shade(PALE, -0.1), surface: 'wood' },
  ];
  return warm([...board(0), ...board(SHELF_ROWS[1] - 0.045)], 0.75);
}

/** A small chest on the floor, for rooms whose wall is too low for a shelf. */
export function chest(): Drawing {
  return warm([
    { outline: box(-0.2, 0, 0.2, 0.18), color: shade(PLANK, -0.08), tip: PLANK, surface: 'wood', lines: [stroke(0.6, [-0.2, 0.09], [0.2, 0.09])] },
    { outline: closedCurve([[-0.21, 0.17], [-0.19, 0.25], [0, 0.28], [0.19, 0.25], [0.21, 0.17]], 0.02), color: PLANK, surface: 'wood' },
    { outline: box(-0.03, 0.13, 0.03, 0.2), color: colourOf('#e2b04a'), surface: 'metal' },
  ], 0.8);
}

/** A lamp on a short post: the glade's post and lantern, made small. Its paper takes the room's lamp colour. */
export function lampPost(paper: Colour, lit: boolean): Drawing {
  const glass = paper;
  return warm([
    { outline: strip([0.03, 0.025, 0.02], 0.62), length: 0.62, color: shade(BARK, -0.08), tip: PALE, surface: 'wood' },
    { outline: strip([0.016, 0.014, 0.012], 0.2), y: 0.58, lean: 90, length: 0.2, color: PALE, surface: 'wood' },
    { outline: strip([0.006, 0.006], 0.06), x: 0.19, y: 0.5, length: 0.06, color: IRON },
    {
      x: 0.19, y: 0.31, outline: closedCurve([[-0.07, 0.02, 1], [-0.09, 0.1], [-0.065, 0.19, 1], [0.065, 0.19, 1], [0.09, 0.1], [0.07, 0.02, 1]], 0.015), length: 0.2,
      color: glass, tip: shade(glass, 0.1), ...(lit && { surface: 'glow' as const }), lines: [stroke(0.6, [0, 0.02], [0, 0.19])],
    },
    { x: 0.19, y: 0.5, outline: closedCurve([[-0.1, 0.0, 1], [-0.05, 0.05], [0.05, 0.05], [0.1, 0.0, 1]], 0.015), color: IRON, surface: 'metal' },
    { x: 0.19, y: 0.31, outline: closedCurve([[-0.08, 0.03, 1], [-0.06, 0], [0.06, 0], [0.08, 0.03, 1]], 0.015), color: IRON, surface: 'metal' },
    { outline: closedCurve([[-0.09, 0], [-0.06, 0.05], [0.06, 0.05], [0.09, 0]], 0.02), color: shade(BARK, -0.1), surface: 'wood' },
  ], 0.8);
}

/** A hammer and a saw lying by a heap of planks: a room that is being built. */
export function tools(): Drawing {
  return warm([...heap(), ...sawShapes()], 0.8);
}
const heap = () => [0, 1, 2].map((i): Shape => ({ outline: box(-0.36 + i * 0.03, 0.03 * i, 0.3 + i * 0.03, 0.03 * i + 0.035), color: shade(PLANK, 0.05 - i * 0.05), surface: 'wood' }));
const sawShapes = (): Shape[] => [
  { outline: closedCurve([[0.02, 0.1, 1], [0.32, 0.12], [0.36, 0.2, 1], [0.06, 0.2, 1]], 0.02), color: colourOf('#b9c0c8'), surface: 'metal', lines: Array.from({ length: 7 }, (_, i) => stroke(0.4, [0.07 + i * 0.04, 0.2], [0.08 + i * 0.04, 0.18])) },
  { outline: closedCurve([[-0.06, 0.1], [0.04, 0.1], [0.05, 0.22], [-0.07, 0.22]], 0.015), color: colourOf('#c98a4e'), surface: 'wood' },
];
/** The same planks and the same saw, each on its own and where it is in `tools`: for when they wake up (raising.ts). */
export const planks = (): Drawing => warm(heap(), 0.8);
export const saw = (): Drawing => warm(sawShapes(), 0.8);
/** The middle of the saw in its drawing: what it turns round. */
export const SAW_MIDDLE = { x: 0.15, y: 0.15 } as const;
/** The hammer alone, held at its handle's end (y = 0) so that it can swing. */
export function hammer(): Drawing {
  return warm([
    { outline: strip([0.016, 0.015, 0.014], 0.3), length: 0.3, color: colourOf('#c98a4e'), surface: 'wood' },
    { y: 0.27, outline: box(-0.07, 0, 0.08, 0.06), color: colourOf('#8f969e'), surface: 'metal' },
  ], 0.8);
}

/** One stone of the fire's ring. */
export function stone(seed: number, s = 0.2): Drawing {
  const luck = randomFrom(seed), c = shade(STONE, (luck() - 0.5) * 0.12);
  return warm([{ big: true, outline: roughen(closedCurve([[-s, 0.01], [-s * 1.05, s * 0.4], [-s * 0.5, s * 0.82], [s * 0.2, s * 0.9], [s * 0.9, s * 0.55], [s * 1.02, 0.01]], 0.03), 'facets', 0.012, seed), length: s, color: shade(c, -0.08), tip: shade(c, 0.08), surface: 'stone', lines: [stroke(0.6, [-s * 0.4, s * 0.25], [-s * 0.1, s * 0.55])] }], 0.9);
}

/**
 * The logs of the fire, as two drawings: those behind the flames, leaning in, and those in front, lying across, with their
 * cut ends pale and ringed and their ends in the fire charred. No glowing oval any more: through the lens it showed as a
 * pink blob at the foot of the flames (round 4).
 */
export function logs(front: boolean): Drawing {
  const wood = colourOf('#5b3a26'), burnt = colourOf('#2a1a14'), cut = colourOf('#8a6440'); // a cut end tan-brown: lit by the fire, a paler one turned peach
  const log = (x: number, y: number, lean: number, long: number, thick: number, colour: Colour) =>
    ({ outline: strip([thick, thick * 1.05, thick * 0.95], long, { base: 'round' }), x, y, lean, length: long, color: colour, tip: burnt, surface: 'wood' as const, lines: [stroke(0.5, [-thick * 0.3, long * 0.15], [-thick * 0.2, long * 0.6]), stroke(0.5, [thick * 0.35, long * 0.3], [thick * 0.3, long * 0.75])] });
  const end = (x: number, y: number, r: number) => [
    { outline: oval(x, y, r * 0.8, r, 0.02), length: r, color: cut, tip: shade(cut, 0.1), surface: 'wood' as const, lines: [{ points: closedCurve([[x - r * 0.4, y], [x, y + r * 0.5], [x + r * 0.4, y], [x, y - r * 0.5]], 0.02), width: 0.5 }] },
  ];
  if (!front) return warm([log(-0.36, 0.06, 58, 0.62, 0.065, shade(wood, -0.06)), log(0.36, 0.06, -58, 0.62, 0.065, shade(wood, -0.03)), log(-0.05, 0.12, 30, 0.42, 0.055, shade(wood, 0.02))], 0.9);
  return warm([
    log(-0.42, 0.1, 78, 0.66, 0.08, wood),
    log(0.42, 0.1, -78, 0.66, 0.08, shade(wood, 0.05)),
    log(-0.34, 0.05, 90, 0.66, 0.085, shade(wood, 0.1)), ...end(-0.34, 0.05, 0.085),
  ], 0.9);
}

/** A hearth of river stones, round and flat, piled in a low ring. */
export function hearth(): Drawing {
  const luck = randomFrom(5), shapes: Shape[] = [];
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 6; i++) {
      const x = -0.55 + i * 0.22 + row * 0.11, y = row * 0.1, w = 0.13 + luck() * 0.03, c = shade(colourOf('#9a8f88'), (luck() - 0.5) * 0.15);
      shapes.push({ outline: oval(x, y + 0.07, w, 0.075, 0.02), length: 0.15, color: shade(c, -0.08), tip: shade(c, 0.07), surface: 'stone', layer: row * 10 + i });
    }
  return warm(shapes, 0.85);
}

/** A round iron bowl on three feet. */
export function bowl(): Drawing {
  return warm([
    { outline: strip([0.025, 0.02], 0.25), x: -0.3, lean: 15, length: 0.25, color: IRON, surface: 'metal' },
    { outline: strip([0.025, 0.02], 0.25), x: 0.3, lean: -15, length: 0.25, color: IRON, surface: 'metal' },
    { big: true, outline: closedCurve([[-0.5, 0.42], [-0.42, 0.28], [-0.2, 0.18], [0.2, 0.18], [0.42, 0.28], [0.5, 0.42]], 0.03), length: 0.3, color: shade(IRON, -0.05), tip: shade(IRON, 0.12), surface: 'metal', lines: [stroke(0.7, [-0.38, 0.33], [0, 0.27], [0.38, 0.33])] },
    { outline: oval(0, 0.42, 0.5, 0.05, 0.02), color: colourOf('#ff7a2a'), tip: colourOf('#ffc060'), surface: 'glow' },
  ], 0.9);
}

/** A knot in the floor of the tree, a hollow that glows from below. */
export function knot(): Drawing {
  return warm([
    { big: true, outline: closedCurve([[-0.55, 0.0], [-0.5, 0.1], [-0.2, 0.18], [0.2, 0.18], [0.5, 0.1], [0.55, 0.0], [0.2, -0.03], [-0.2, -0.03]], 0.03), length: 0.2, color: shade(BARK, -0.05), tip: PALE, surface: 'wood', lines: [stroke(0.7, [-0.45, 0.07], [-0.1, 0.12]), stroke(0.6, [0.15, 0.13], [0.42, 0.08])] },
    { outline: oval(0, 0.1, 0.36, 0.06, 0.02), color: colourOf('#ff9a40'), tip: colourOf('#ffe0a0'), surface: 'glow' },
  ], 0.9);
}

/** A copper hood hung high over the fire, with its pipe going up into the dark: it catches the smoke. */
export function hood(): Drawing {
  const copper = colourOf('#b8693e');
  return warm([
    { outline: strip([0.09, 0.09, 0.09], 5), y: 0.55, length: 5, color: shade(copper, -0.2), tip: shade(copper, -0.4), surface: 'metal', lines: [0.6, 1.3, 2.1].map((y) => stroke(0.8, [-0.09, y], [0.09, y])) },
    { big: true, outline: closedCurve([[-0.55, 0, 1], [0.55, 0, 1], [0.12, 0.6, 1], [-0.12, 0.6, 1]], 0.03), length: 0.6, color: shade(copper, -0.05), tip: shade(copper, 0.1), surface: 'metal', lines: [stroke(0.7, [-0.3, 0.08], [-0.06, 0.55]), stroke(0.7, [0.3, 0.08], [0.06, 0.55])] },
    { outline: box(-0.58, -0.04, 0.58, 0.03), color: shade(copper, -0.15), surface: 'metal' },
  ], 1);
}

/** The doorway in the gap of the ring, as seen from inside: a step, two low posts, and the door ajar with light round it. */
export function doorway(): Drawing {
  return warm([
    { outline: box(-0.62, -0.02, 0.62, 0.08), color: PALE, tip: shade(PALE, 0.08), surface: 'wood', lines: [stroke(0.6, [-0.5, 0.04], [0.5, 0.04])] },
    { outline: strip([0.08, 0.075, 0.07], 0.55), x: -0.6, length: 0.55, color: shade(BARK, -0.05), tip: PALE, surface: 'wood' },
    { outline: strip([0.08, 0.075, 0.07], 0.55), x: 0.6, length: 0.55, color: shade(BARK, -0.05), tip: PALE, surface: 'wood' },
  ], 1.1);
}

/** A stand for the golden thing; it glows. */
export function stand(): Drawing {
  const gold = colourOf('#f2c14e');
  return warm([
    { outline: closedCurve([[-0.09, 0, 1], [-0.05, 0.16], [0.05, 0.16], [0.09, 0, 1]], 0.015), color: shade(PALE, -0.05), surface: 'wood' },
    { y: 0.16, outline: closedCurve([[0, 0], [0.07, 0.08], [0, 0.18], [-0.07, 0.08]], 0.015), color: gold, tip: shade(gold, 0.15), surface: 'gem' },
  ], 0.8);
}

/** A round window high up in the trunk, with daylight in it: the knothole that the light shaft comes through. */
export function knothole(): Drawing {
  return warm([
    { big: true, outline: closedCurve([[-0.5, 0], [-0.45, 0.5], [0, 0.85], [0.45, 0.5], [0.5, 0], [0.3, -0.3], [-0.3, -0.3]], 0.03), length: 1, color: shade(BARK, -0.15), tip: shade(BARK, -0.05), surface: 'wood' },
    { outline: oval(0, 0.25, 0.3, 0.38, 0.02), color: colourOf('#cfe8ff'), tip: colourOf('#fff2c8'), surface: 'glow' },
  ], 1.1);
}

/** A ledge of fungus on the trunk wall, a step for small feet going up. */
export function fungusStep(seed: number): Drawing {
  const luck = randomFrom(seed), c = shade(CREAM, -0.1 - luck() * 0.06), w = 0.38 + luck() * 0.12;
  return warm([
    { big: true, outline: closedCurve([[-w, 0], [-w * 0.95, 0.05], [0, 0.08], [w * 0.95, 0.05], [w, 0], [w * 0.6, -0.12], [0, -0.16], [-w * 0.6, -0.12]], 0.03), length: 0.2, color: shade(c, -0.1), tip: c, lines: [-0.5, 0, 0.5].map((x) => stroke(0.5, [x * w, -0.12], [x * w * 1.2, -0.02])) },
  ], 0.9);
}

/** A carved post where two rooms meet at the back of the ring: rings cut round it, a rounded cap, a little moss at its foot. */
export function post(high: number): Drawing {
  const w = 0.085;
  return warm([
    { big: true, outline: closedCurve([[-w, 0, 1], [-w * 0.92, high * 0.5], [-w, high - 0.06], [-w * 1.25, high - 0.02], [-w * 0.9, high + 0.06], [0, high + 0.09], [w * 0.9, high + 0.06], [w * 1.25, high - 0.02], [w, high - 0.06], [w * 0.92, high * 0.5], [w, 0, 1]], 0.03), length: high, color: shade(BARK, -0.04), tip: PALE, surface: 'wood', lines: [0.18, 0.24, high - 0.16].map((y) => stroke(0.8, [-w * 0.95, y], [0, y - 0.012], [w * 0.95, y])) },
  ], 1);
}

/** A chain hanging down from y = 0 to y = -long: links one under the other. */
export function chain(long: number): Drawing {
  const links = Math.round(long / 0.07);
  return warm(Array.from({ length: links }, (_, i): Shape => ({ outline: oval(0, -i * 0.07 - 0.035, i % 2 ? 0.012 : 0.022, 0.04, 0.01), color: shade(IRON, (i % 2) * 0.06), surface: 'metal' })), 0.6);
}

/** The kinds of cushion to choose from on the page (round 4: the owner found the long pillow a tube). */
export const PILLOW_KINDS = ['round', 'square', 'cloud'] as const;
export type PillowKind = (typeof PILLOW_KINDS)[number];
/** Where a cushion's top is, in its drawing: the creature's feet go there (inside.ts lays the stage's ground to match). */
export const PILLOW_TOP = 0.3;

/**
 * A plump cushion on the rug, seen a little from above, that its creature sits on: about its size, with a simple body.
 * The drawing stands just behind the creature's feet, and its top (at PILLOW_TOP) is where they rest. `round` is a pouf
 * with a button sunk in its middle, `square` a cushion with four corners and a seam, `cloud` a soft round one with a
 * billowing edge.
 */
export function pillow(colour: Colour, kind: PillowKind = 'round'): Drawing {
  const top = shade(colour, 0.1), side = shade(colour, -0.14), dent = shade(colour, -0.22), y = PILLOW_TOP;
  const button = { outline: oval(0, y, 0.035, 0.02, 0.01), color: dent, surface: 'knit' as const };
  if (kind === 'square') {
    // a fat cushion, its corners plump, not pointed: its sides bulge out between them
    const body = closedCurve([[-0.5, 0.04], [-0.25, -0.01], [0, -0.01], [0.25, -0.01], [0.5, 0.04], [0.53, y - 0.06], [0.5, y + 0.12], [0.25, y + 0.15], [0, y + 0.15], [-0.25, y + 0.15], [-0.5, y + 0.12], [-0.53, y - 0.06]], 0.035);
    const face = closedCurve([[-0.46, y - 0.08], [0, y - 0.11], [0.46, y - 0.08], [0.48, y + 0.1], [0, y + 0.13], [-0.48, y + 0.1]], 0.04);
    return warm([
      { big: true, outline: body, length: 0.3, color: side, tip: colour, surface: 'fuzz', lines: [stroke(0.6, [-0.47, 0.13], [0, 0.09], [0.47, 0.13])] },
      { outline: face, length: 0.2, color: colour, tip: top, surface: 'fuzz', lines: [stroke(0.5, [-0.2, y + 0.02], [-0.05, y]), stroke(0.5, [0.05, y], [0.2, y + 0.02])] },
      button,
    ], 0.85);
  }
  // deeper from front to back than it was (round 5): its top an oval half as deep as it is wide
  const deep = 0.2;
  const outline = closedCurve([[-0.48, y + 0.02], [-0.51, 0.15], [-0.45, 0.04], [-0.25, -0.01], [0, -0.02], [0.25, -0.01], [0.45, 0.04], [0.51, 0.15], [0.48, y + 0.02], [0.34, y + deep * 0.8], [0, y + deep + 0.02], [-0.34, y + deep * 0.8]], 0.03);
  // creases from the edge of the top running in to the button, which sinks into a dent: a cushion, not a face
  const creases = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + 0.2, [c, d] = [Math.cos(a), Math.sin(a)];
    return stroke(0.55, [c * 0.07, y + d * 0.035], [c * 0.24, y + d * 0.1 + 0.005], [c * 0.38, y + d * deep * 0.82]);
  });
  return warm([
    { big: true, outline: kind === 'cloud' ? roughen(outline, 'billows', 0.03, 4) : outline, length: 0.3, color: side, tip: colour, surface: 'fuzz', lines: [stroke(0.6, [-0.45, 0.12], [0, 0.07], [0.45, 0.12])] },
    { outline: oval(0, y, 0.45, deep, 0.02), length: 0.2, color: colour, tip: top, surface: 'fuzz', lines: kind === 'round' ? creases : [] },
    ...(kind === 'round' ? [{ outline: oval(0, y, 0.09, 0.045, 0.01), color: shade(colour, -0.07), tip: colour, surface: 'fuzz' as const }, button] : []),
  ], 0.85);
}
