// A drawing of you, made by the creature whose room it is, pinned to the wall of that room from eight hearts with you (I46).
// Drawn by code like everything else, and drawn as a small child draws: a big round head, a smile, a dress or a shirt in
// one of its own colours, hair scribbled in another, and itself, small, beside you; a heart between you. The pencil goes
// over the outlines and the crayon does not quite keep inside them.
//
// Every creature draws you differently, and always the same way: the dice are its id. What changes from one to the other:
// which side it puts itself on, whether you wave or hold its paw, your hair, a dress or a shirt, the colours it picks out
// of its own, a sun, a flower or stars in the corner, one heart or three, how crooked the paper hangs, tape or a pin.
//
// `pictureShapes` is plain data (so that a test can compare two creatures without a screen); `pictureOfYou` is the drawing.
import { closedCurve, colourOf, mix, oval, randomFrom, sketch } from '../../../draw/ink/index.ts';
import type { Colour, Corner, Drawing, Line, Point, Shape } from '../../../draw/ink/index.ts';
import type { CreatureRecord } from '../../../shared/creature.ts';
import { WARM_INK } from '../../scenery/plants.ts';

/** From this many hearts with you its drawing of you hangs in its room. */
export const DRAWN_FROM = 8;
export const drawsYou = (hearts: number): boolean => hearts >= DRAWN_FROM;

/** The paper, in the drawing's own measure: it stands on y = 0, its middle at x = 0. */
export const PAPER = { wide: 0.56, high: 0.66 } as const;

const PAPER_WHITE = colourOf('#fbf5e6');
const FACE = colourOf('#f9d9bf');
const CHEEK = colourOf('#f59aa6');
const RED = colourOf('#ec5a6e');
const SUN = colourOf('#f6c945');
const GRASS = colourOf('#7fc36b');
const DARK = colourOf('#2d2630');
const TAPE = colourOf('#efe3b4');
const PIN = colourOf('#e2574c');

/** A number from the creature's id, the same every time. */
function seedOf(id: string): number {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
/** A crayon does not stay inside the lines: a colour from its record, a little brighter, as crayons are. */
const crayon = (hex: string): Colour => mix(colourOf(hex), colourOf('#ffffff'), 0.12);
/** How far from grey a colour is. */
const colourful = (c: Colour) => Math.max(...c) - Math.min(...c);

/** What the picture is made of, for this creature. Plain data: the same id and record always give the same shapes. */
export function pictureShapes(id: string, record: CreatureRecord): Shape[] {
  const r = randomFrom(seedOf(id));
  const pick = <T>(...xs: T[]): T => xs[Math.floor(r() * xs.length)];
  const wob = (v: number, by = 0.006) => v + (r() - 0.5) * 2 * by;
  /** A pencil line through these points, a little shaky. */
  const pencil = (width: number, ...points: Point[]): Line => ({ points: points.map(([x, y]) => [wob(x, 0.003), wob(y, 0.003)] as Point), width });
  /** A ring drawn twice round, not quite closing, as a child draws a circle. */
  const circle = (x: number, y: number, rx: number, ry: number, width = 1.1): Line[] => {
    const from = r() * Math.PI * 2;
    const go = (a0: number, turn: number, grow: number) => ({
      points: Array.from({ length: 22 }, (_, i): Point => {
        const a = a0 + (i / 21) * turn;
        return [x + Math.cos(a) * rx * grow, y + Math.sin(a) * ry * grow];
      }),
      width,
    });
    return [go(from, Math.PI * 2.1, 1), go(from + 2.2, Math.PI * 0.9, 1.06)];
  };
  /** A blob of crayon, a little off from where the pencil goes. */
  const blob = (x: number, y: number, rx: number, ry: number, color: Colour) => ({ outline: oval(wob(x, 0.008), wob(y, 0.008), rx, ry, 0.012), color, surface: 'knit' as const });
  const heart = (x: number, y: number, s: number): Corner[] => [[x, y - s, 1], [x - s * 1.1, y + s * 0.15], [x - s * 0.55, y + s * 0.85], [x, y + s * 0.45, 1], [x + s * 0.55, y + s * 0.85], [x + s * 1.1, y + s * 0.15]];

  const { main, second, accent } = record.colors;
  // a child takes the bright crayons: its two most colourful colours, one for your clothes and one for your hair
  const own = [main, accent, second].map(crayon).sort((a, b) => colourful(b) - colourful(a));
  const swap = r() < 0.5, dress = own[swap ? 1 : 0], hair = own[swap ? 0 : 1];
  const side = r() < 0.5 ? -1 : 1; // where it puts you; itself on the other side
  const fx = side * 0.085, cx = -side * 0.14;
  const waves = r() < 0.4; // you wave with your other hand; otherwise both hands down, one in its paw
  const shirt = r() < 0.45;
  const hairStyle = pick('spikes', 'curls', 'bob', 'tuft');
  const corner = pick('sun', 'sun', 'flower', 'stars');
  const hearts = r() < 0.3 ? 3 : 1;
  const lean = wob(0, 7); // how crooked it hangs, degrees
  const taped = r() < 0.6;
  const { wide: W, high: H } = PAPER;

  // ---- the crayon, under the pencil ----
  const colours: NonNullable<Shape['over']> = [];
  // grass along the bottom, a wavy band
  const grass: Corner[] = [[-W / 2 + 0.03, 0.035, 1], [W / 2 - 0.03, 0.035, 1]];
  for (let i = 8; i >= 0; i--) grass.push([-W / 2 + 0.03 + ((W - 0.06) * i) / 8, 0.085 + (i % 2 ? 0.022 : 0) + wob(0, 0.008)]);
  colours.push({ outline: closedCurve(grass, 0.012), color: GRASS, surface: 'knit' });
  // in the corner, away from the heart
  const sx = -side * 0.17, sy = 0.555;
  if (corner === 'sun') colours.push(blob(sx, sy, 0.045, 0.045, SUN));
  if (corner === 'flower') {
    for (let i = 0; i < 5; i++) colours.push(blob(sx + Math.cos(i * 1.257) * 0.03, 0.15 + Math.sin(i * 1.257) * 0.03, 0.02, 0.02, crayon(accent)));
    colours.push(blob(sx, 0.15, 0.016, 0.016, SUN));
  }
  if (corner === 'stars') for (const [x, y] of [[sx, sy], [sx + side * 0.07, sy + 0.04], [sx - side * 0.02, sy - 0.07]] as Point[]) colours.push(blob(x, y, 0.014, 0.014, SUN));
  // you: a dress (a triangle) or a shirt, the face, cheeks, hair
  const neck = 0.345, hem = 0.175;
  colours.push({ outline: closedCurve(shirt ? [[fx - 0.055, hem + 0.03, 1], [fx + 0.055, hem + 0.03, 1], [fx + 0.05, neck, 1], [fx - 0.05, neck, 1]] : [[fx - 0.085, hem, 1], [fx + 0.085, hem, 1], [fx + 0.012, neck, 1], [fx - 0.012, neck, 1]], 0.012), color: dress, surface: 'knit' });
  const head = { x: fx, y: 0.435, r: 0.088 };
  colours.push(blob(head.x, head.y, head.r * 0.92, head.r * 0.9, FACE));
  colours.push(blob(head.x - 0.045, head.y - 0.025, 0.016, 0.011, CHEEK), blob(head.x + 0.045, head.y - 0.025, 0.016, 0.011, CHEEK));
  const top = head.y + head.r;
  if (hairStyle === 'bob') colours.push({ outline: closedCurve([[fx - head.r * 1.08, head.y - 0.02], [fx - head.r * 0.9, top - 0.005], [fx, top + 0.022], [fx + head.r * 0.9, top - 0.005], [fx + head.r * 1.08, head.y - 0.02], [fx + head.r * 0.7, head.y + 0.04], [fx - head.r * 0.7, head.y + 0.04]], 0.012), color: hair, surface: 'knit' });
  if (hairStyle === 'curls') for (let i = 0; i < 6; i++) colours.push(blob(fx + Math.cos(0.35 + i * 0.49) * head.r * 0.98, head.y + Math.sin(0.35 + i * 0.49) * head.r * 0.98, 0.026, 0.024, hair));
  if (hairStyle === 'spikes') for (let i = 0; i < 5; i++) {
    const a = 0.55 + i * 0.51, bx = fx + Math.cos(a) * head.r * 0.85, by = head.y + Math.sin(a) * head.r * 0.85;
    colours.push({ outline: closedCurve([[bx - 0.018, by, 1], [bx + Math.cos(a) * 0.05, by + Math.sin(a) * 0.05, 1], [bx + 0.018, by, 1]], 0.01), color: hair, surface: 'knit' });
  }
  if (hairStyle === 'tuft') colours.push({ outline: closedCurve([[fx - 0.03, top - 0.01, 1], [fx - 0.012, top + 0.05], [fx + 0.02, top + 0.035], [fx + 0.03, top - 0.01, 1]], 0.01), color: hair, surface: 'knit' });
  // itself, small, in its own colours, on the grass
  const me = { x: cx, y: 0.155, rx: 0.062, ry: 0.058 };
  colours.push(blob(me.x, me.y, me.rx, me.ry, crayon(main)), blob(me.x, me.y - 0.015, me.rx * 0.55, me.ry * 0.5, crayon(second)));
  // eyes are dots pressed hard: plain, so that the crayon's grain does not cross them out
  const dot = (x: number, y: number) => ({ outline: oval(x, y, 0.012, 0.014, 0.005), color: DARK, surface: 'smooth' as const });
  colours.push(dot(me.x - 0.022, me.y + 0.016), dot(me.x + 0.022, me.y + 0.016)); // its eyes
  colours.push(dot(head.x - 0.032, head.y + 0.01), dot(head.x + 0.032, head.y + 0.01)); // yours
  // the heart (or three), over its own head: it is the one who loves you
  const hx = cx + side * 0.01, hy = 0.3;
  const heartAt: [number, number, number][] = hearts === 3 ? [[hx, hy, 0.034], [hx - side * 0.04, hy + 0.075, 0.022], [hx + side * 0.02, hy + 0.14, 0.016]] : [[hx, hy, 0.04]];
  for (const [x, y, s] of heartAt) colours.push({ outline: closedCurve(heart(wob(x), wob(y), s), 0.01), color: RED, surface: 'knit' });

  // ---- the pencil ----
  const lines: Line[] = [...circle(head.x, head.y, head.r, head.r * 0.97)];
  lines.push(pencil(0.9, [head.x - 0.04, head.y - 0.035], [head.x - 0.015, head.y - 0.055], [head.x + 0.015, head.y - 0.055], [head.x + 0.04, head.y - 0.035])); // your smile
  if (shirt) lines.push(pencil(1, [fx - 0.05, neck], [fx - 0.055, hem + 0.03], [fx + 0.055, hem + 0.03], [fx + 0.05, neck]));
  else lines.push(pencil(1, [fx - 0.012, neck], [fx - 0.085, hem], [fx + 0.085, hem], [fx + 0.012, neck]));
  const legTop = shirt ? hem + 0.03 : hem;
  for (const s of [-1, 1]) lines.push(pencil(1, [fx + s * 0.025, legTop], [fx + s * 0.03, 0.085], [fx + s * 0.055, 0.083]));
  // arms: the one towards it holds its paw; the other waves, or hangs
  const shoulder = neck - 0.02, toward = -side;
  lines.push(pencil(1, [fx + toward * 0.045, shoulder], [fx + toward * 0.11, shoulder - 0.08], [me.x + side * me.rx * 0.9, me.y + 0.02]));
  lines.push(waves ? pencil(1, [fx - toward * 0.045, shoulder], [fx - toward * 0.11, shoulder + 0.05], [fx - toward * 0.13, shoulder + 0.11]) : pencil(1, [fx - toward * 0.045, shoulder], [fx - toward * 0.1, shoulder - 0.06], [fx - toward * 0.12, shoulder - 0.12]));
  if (waves) for (let i = 0; i < 3; i++) lines.push(pencil(0.6, [fx - toward * (0.13 + 0.02 * Math.cos(i - 1)), shoulder + 0.11], [fx - toward * (0.13 + 0.045 * Math.cos(i - 1)), shoulder + 0.11 + 0.035 * Math.sin(i - 1 + 1.57)])); // fingers spread
  lines.push(...circle(me.x, me.y, me.rx, me.ry, 1));
  lines.push(pencil(0.8, [me.x - 0.018, me.y - 0.012], [me.x, me.y - 0.022], [me.x + 0.018, me.y - 0.012])); // its smile
  for (const s of [-1, 1]) lines.push(pencil(0.9, [me.x + s * 0.03, me.y + me.ry * 0.8], [me.x + s * 0.045, me.y + me.ry + 0.03])); // ears, of a sort
  if (corner === 'sun') for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    lines.push(pencil(0.7, [sx + Math.cos(a) * 0.058, sy + Math.sin(a) * 0.058], [sx + Math.cos(a) * 0.085, sy + Math.sin(a) * 0.085]));
  }
  if (corner === 'flower') lines.push(pencil(0.9, [sx, 0.13], [sx + 0.006, 0.07]));
  for (const [x, y, s] of heartAt) lines.push({ points: closedCurve(heart(x, y, s), 0.012).concat([[x, y - s]]), width: 0.8 });

  // ---- the paper, and what holds it up ----
  const paper: Corner[] = [[-W / 2, 0, 1], [W / 2 + wob(0, 0.01), wob(0.004, 0.004), 1], [W / 2, H, 1], [-W / 2 + wob(0, 0.01), H + wob(0, 0.006), 1]];
  // the pencil and what holds the paper lie above all the crayon (each `over` lies a little above the one before)
  const pinned = { x: 0, y: 0, lean }, above = { ...pinned, layer: Math.ceil(colours.length * 0.1) + 2 };
  const shapes: Shape[] = [{ ...pinned, outline: closedCurve(paper, 0.03), length: 1, color: PAPER_WHITE, tip: mix(PAPER_WHITE, colourOf('#efe2c4'), 0.6), surface: 'petal', big: true, over: colours }];
  if (taped) {
    const tape = (x: number, y: number, turn: number): Corner[] => {
      const c = Math.cos(turn), s = Math.sin(turn), at = ([u, v]: Point): Corner => [x + u * c - v * s, y + u * s + v * c, 1];
      return [[-0.06, -0.018], [0.06, -0.018], [0.06, 0.018], [-0.06, 0.018]].map((p) => at(p as Point));
    };
    shapes.push({ ...above, outline: closedCurve(tape(-W / 2 + 0.035, H - 0.02, 0.7), 0.01), color: TAPE, surface: 'jelly', lines });
    shapes.push({ ...above, outline: closedCurve(tape(W / 2 - 0.035, H - 0.02, -0.7), 0.01), color: TAPE, surface: 'jelly' });
  } else shapes.push({ ...above, outline: oval(wob(0, 0.03), H - 0.035, 0.02, 0.02, 0.008), color: PIN, surface: 'glaze', lines });
  return shapes;
}

/** The drawing, to be hung on the wall. Its size: PAPER, in its own measure. */
export function pictureOfYou(id: string, record: CreatureRecord): Drawing {
  return sketch(pictureShapes(id, record), { ink: WARM_INK, line: 0.8 });
}
