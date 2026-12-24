// The little shop of the snail, and the bathtub: pieces to put one behind the other, so that there is room in between, for what
// lies on the counter and for whoever sits in the foam. Where they stand is in the place (home/places/glade-deep.json).
import { closedCurve, colourOf, openCurve, oval, roughen, shade, sketch, strip } from '../../draw/ink/index.ts';
import type { Corner, Drawing, Point, Shape } from '../../draw/ink/index.ts';
import type { Place } from '../../shared/place.ts';
import type { Garden } from './garden.ts';
import type { Kit } from './glade.ts';
import { WARM_INK } from './plants.ts';
import { now } from './season.ts';

const PLANK = colourOf('#a97f58'), BARK = colourOf('#7a5a45'), CREAM = colourOf('#fbf0dc'), RED = colourOf('#d9604f'), FOAM = colourOf('#f7fbff'), TUB = colourOf('#b98a5c'), HOOP = colourOf('#8f9aa6');
const warm = (shapes: Shape[], line = 1): Drawing => sketch(shapes, { ink: WARM_INK, line });
const stroke = (width: number, ...points: Point[]) => ({ points: openCurve(points), width });
const box = (left: number, low: number, right: number, high: number, step = 0.05) => closedCurve([[left, low, 1], [right, low, 1], [right, high, 1], [left, high, 1]], step);

/** Two posts and a wall of boards with a shelf, behind the counter. */
function back(wide: number, high: number): Drawing {
  const h = wide / 2, n = Math.round(wide / 0.2);
  const jar = (x: number, color: string, tall: number): Shape => ({ outline: closedCurve([[x - 0.06, 1.0], [x - 0.065, 1.0 + tall * 0.8], [x - 0.03, 1.0 + tall], [x + 0.03, 1.0 + tall], [x + 0.065, 1.0 + tall * 0.8], [x + 0.06, 1.0]], 0.02), color: colourOf(color), surface: 'glaze', layer: 8 });
  return warm([
    ...Array.from({ length: n }, (_, i): Shape => ({ big: true, x: -h + ((i + 0.5) * wide) / n, length: high, outline: strip([wide / n / 1.95, wide / n / 1.95, wide / n / 2], high), color: shade(PLANK, -0.2 + 0.03 * ((i * 5) % 3)), tip: shade(PLANK, -0.13), surface: 'wood', layer: i * 0.1 })),
    { outline: box(-h * 0.86, 0.96, h * 0.86, 1.0), color: shade(PLANK, 0.02), surface: 'wood', layer: 7 },
    jar(-h * 0.6, '#8fa7d8', 0.17), jar(-h * 0.32, '#e3b04a', 0.13), jar(h * 0.1, '#8fbcae', 0.19), jar(h * 0.42, '#c97fa0', 0.14), jar(h * 0.66, '#e98f6e', 0.17),
    ...[-h, h].map((x): Shape => ({ x, big: true, length: high + 0.12, outline: strip([0.055, 0.045, 0.045], high + 0.12), color: shade(BARK, -0.04), tip: BARK, surface: 'wood', layer: 9 })),
  ], 1.1);
}
/** The front of the counter, with its top at `high`, and a sign on it: a star, because sparks are what one pays with. */
function counter(wide: number, high: number): Drawing {
  const h = wide / 2, n = Math.round(wide / 0.17), low = high - 0.07;
  const star: Point[] = Array.from({ length: 10 }, (_, i): Point => { const a = (i * Math.PI) / 5, r = i % 2 ? 0.05 : 0.11; return [Math.sin(a) * r, high * 0.5 + Math.cos(a) * r]; });
  return warm([
    ...Array.from({ length: n }, (_, i): Shape => ({ big: true, x: -h + ((i + 0.5) * wide) / n, y: -0.02, length: low, outline: strip([wide / n / 1.95, wide / n / 1.95, wide / n / 1.95], low + 0.02), color: shade(PLANK, -0.08 + 0.035 * ((i * 7) % 3)), tip: shade(PLANK, 0.02), surface: 'wood', layer: i * 0.1 })),
    { big: true, outline: closedCurve([[-h - 0.06, low, 1], [h + 0.06, low, 1], [h + 0.07, high, 1], [-h - 0.07, high, 1]], 0.05), color: shade(PLANK, 0.04), tip: shade(PLANK, 0.1), surface: 'wood', layer: 9, lines: [stroke(0.7, [-h * 0.7, high - 0.03], [-h * 0.2, high - 0.04]), stroke(0.7, [h * 0.2, high - 0.035], [h * 0.8, high - 0.03])] },
    { outline: oval(0, high * 0.5, 0.2, 0.17, 0.03), color: CREAM, layer: 10 },
    { outline: closedCurve(star.map(([x, y]): Corner => [x, y, 1]), 0.02), color: colourOf('#f6b93a'), tip: colourOf('#ffd76a'), layer: 11 },
  ], 1.1);
}
/** A striped cloth on top, with a scalloped edge that hangs down in front. `y` = 0 is where the edge ends. */
function awning(wide: number): Drawing {
  const h = wide / 2 + 0.12, n = 8, w = (h * 2) / n;
  return warm([
    ...Array.from({ length: n }, (_, i): Shape => {
      const a = -h + i * w, b = a + w, up = (x: number) => x * 0.9, c = i % 2 ? CREAM : RED;
      return { big: true, outline: closedCurve([[a, 0.1, 1], [a + w * 0.12, 0.02], [a + w / 2, -0.01], [b - w * 0.12, 0.02], [b, 0.1, 1], [up(b), 0.4, 1], [up(a), 0.4, 1]], 0.03), length: 0.4, color: shade(c, -0.05), tip: c, surface: 'petal', layer: i * 0.05 };
    }),
    { outline: closedCurve([[-h * 0.93, 0.38, 1], [h * 0.93, 0.38, 1], [h * 0.92, 0.44, 1], [-h * 0.92, 0.44, 1]], 0.05), color: BARK, surface: 'wood', layer: 2 },
    ...(now.season === 'winter' ? [{ big: true, outline: roughen(closedCurve([[-h * 0.94, 0.39], [-h * 0.6, 0.36], [-h * 0.2, 0.4], [h * 0.25, 0.35], [h * 0.7, 0.39], [h * 0.94, 0.38], [h * 0.9, 0.5], [h * 0.3, 0.55], [-h * 0.4, 0.54], [-h * 0.9, 0.49]], 0.04), 'billows', 0.012, 5), length: 0.2, color: colourOf('#e6f0f8'), tip: colourOf('#ffffff'), surface: 'cloud', layer: 3 } satisfies Shape] : []),
  ], 1.1);
}
/** Whose shop it is. Nobody has ever seen it move, but every morning there is something new. */
function snail(): Drawing {
  const skin = colourOf('#d9c39a'), shell = colourOf('#b887b8'), cap = colourOf('#4f7f8f');
  const spiral: Point[] = Array.from({ length: 22 }, (_, i): Point => { const a = i * 0.52, r = 0.012 + i * 0.0062; return [-0.07 + Math.cos(a) * r, 0.2 + Math.sin(a) * r]; });
  const stalk = (x: number, lean: number): Shape => ({ x, y: 0.2, lean, outline: strip([0.016, 0.013, 0.02], 0.13), length: 0.13, color: shade(skin, -0.04), layer: 1 });
  return warm([
    { big: true, outline: closedCurve([[-0.33, 0.0], [-0.2, 0.06], [0.08, 0.07], [0.14, 0.18], [0.22, 0.27], [0.33, 0.25], [0.36, 0.16], [0.3, 0.05], [0.2, -0.01], [-0.1, -0.015]], 0.03), length: 0.3, color: shade(skin, -0.06), tip: skin, lines: [stroke(0.9, [0.24, 0.185], [0.265, 0.172], [0.29, 0.185]), stroke(0.7, [0.27, 0.12], [0.295, 0.11], [0.32, 0.125])] }, // asleep, and content
    { big: true, outline: oval(-0.07, 0.2, 0.185, 0.175, 0.03), length: 0.4, color: shade(shell, -0.07), tip: shade(shell, 0.05), surface: 'glaze', layer: 2, lines: [stroke(1, ...spiral)] },
    stalk(0.25, 8), stalk(0.31, 24),
    { outline: closedCurve([[0.17, 0.3, 1], [0.19, 0.36], [0.25, 0.385], [0.31, 0.35], [0.33, 0.28, 1], [0.39, 0.265], [0.33, 0.262], [0.24, 0.275]], 0.015), color: shade(cap, -0.03), tip: shade(cap, 0.06), layer: 4 },
  ], 0.9);
}

/** The half of the tub that is behind whoever sits in it: the inside, and foam. */
function tubBack(): Drawing {
  return warm([
    { big: true, outline: closedCurve([[-0.56, 0.1], [-0.6, 0.42], [-0.35, 0.47], [0, 0.485], [0.35, 0.47], [0.6, 0.42], [0.56, 0.1], [0, 0.05]], 0.04), length: 0.5, color: shade(TUB, -0.2), tip: shade(TUB, -0.12), surface: 'wood' },
    foam([[-0.44, 0.44, 0.09], [-0.28, 0.48, 0.11], [-0.1, 0.47, 0.09], [0.08, 0.49, 0.1], [0.26, 0.47, 0.11], [0.43, 0.44, 0.09]], 0.3),
  ], 1.1);
}
/** Its front: staves with two hoops, and foam that comes over the edge. */
function tubFront(): Drawing {
  const n = 9, top = 0.38;
  return warm([
    ...[-0.4, 0.4].map((x): Shape => ({ outline: oval(x, 0.0, 0.075, 0.055, 0.02), color: shade(BARK, -0.06), surface: 'wood', layer: -1 })),
    ...Array.from({ length: n }, (_, i): Shape => {
      const a = i / n - 0.5, b = (i + 1) / n - 0.5, bulge = (x: number) => 0.035 * (1 - 4 * x * x);
      return { big: true, outline: closedCurve([[a * 1.0, 0.03 - bulge(a), 1], [b * 1.0, 0.03 - bulge(b), 1], [b * 1.22, top - bulge(b), 1], [a * 1.22, top - bulge(a), 1]], 0.05), length: top, color: shade(TUB, -0.07 + 0.03 * ((i * 5) % 3)), tip: shade(TUB, 0.04), surface: 'wood', layer: i * 0.05 };
    }),
    ...[0.11, 0.27].map((y): Shape => { const w = 0.5 + 0.11 * (y / top) + 0.012; return { outline: closedCurve([[-w, y, 1], [-w * 0.5, y - 0.027], [0, y - 0.036], [w * 0.5, y - 0.027], [w, y, 1], [w + 0.004, y + 0.035, 1], [w * 0.5, y + 0.01], [0, y], [-w * 0.5, y + 0.01], [-w - 0.004, y + 0.035, 1]], 0.04), color: shade(HOOP, -0.06), tip: HOOP, surface: 'metal', layer: 2 }; }),
    foam([[-0.5, 0.385, 0.06], [-0.4, 0.4, 0.075], [-0.27, 0.385, 0.085], [-0.13, 0.4, 0.065], [0, 0.385, 0.08], [0.13, 0.4, 0.07], [0.27, 0.385, 0.09], [0.41, 0.4, 0.07], [0.5, 0.38, 0.055], [0.3, 0.3, 0.06], [-0.33, 0.31, 0.05], [-0.31, 0.24, 0.035]], 3),
  ], 1.1);
}
/** Round heaps of foam as one shape: where they meet there is no line. */
function foam(balls: [x: number, y: number, r: number][], layer: number): Shape {
  // Seen from the middle, the farthest edge of any of them in every direction.
  const mx = balls.reduce((s, [x]) => s + x, 0) / balls.length, my = balls.reduce((s, [, y]) => s + y, 0) / balls.length - 0.02, points: Point[] = [];
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2, [ux, uy] = [Math.cos(a), Math.sin(a)];
    let far = 0.03;
    for (const [x, y, r] of balls) {
      const along = (x - mx) * ux + (y - my) * uy, off = (x - mx) * uy - (y - my) * ux, left = r * r - off * off;
      if (left > 0) far = Math.max(far, along + Math.sqrt(left));
    }
    points.push([mx + ux * far, my + uy * far]);
  }
  return { big: true, outline: points, length: 0.5, color: shade(FOAM, -0.05), tip: FOAM, surface: 'cloud', layer, lines: balls.filter((_, i) => i % 2).map(([x, y, r]) => stroke(0.5, [x - r * 0.4, y + r * 0.1], [x - r * 0.1, y + r * 0.35], [x + r * 0.3, y + r * 0.25])) };
}

/** Stands whatever of it this place has. */
export function putStallAndTub(g: Garden, place: Place, kit: Kit): void {
  const c = place.counter;
  if (c) {
    const wide = c.wide + 0.2;
    g.put(back(wide, 1.32), c.x, c.z - 0.3).put(counter(wide, c.height), c.x, c.z).put(awning(wide), c.x, c.z + 0.1, { y: 1.28 }).put(snail(), c.x + 0.34, c.z + 0.05, { y: 1.7, size: 0.95 });
    for (const [dx, k] of [[-0.78, 0], [0.8, 2]]) g.put(kit.mushroom[k], c.x + dx, c.z + 0.12, { size: 0.8 });
    for (const dx of [-0.6, -0.2, 0.3, 0.66]) g.put(g.pick(kit.tuft), c.x + dx, c.z + 0.06, { size: 0.62, loose: 0.4 });
  }
  const tub = place.points.find((p) => p.kind === 'bath')?.at;
  if (!tub) return;
  g.put(tubBack(), tub.x, tub.z - 0.16).put(tubFront(), tub.x, tub.z + 0.17);
  for (const dx of [-0.66, 0.68]) g.put(g.pick(kit.tuft), tub.x + dx, tub.z + 0.12, { size: 0.8, loose: 0.4 });
}
