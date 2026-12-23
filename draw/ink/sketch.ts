// The simple way to draw something that has no springs: a list of shapes, back to front.
import type { Colour } from './colour.ts';
import { Drawing, INK_WIDTH, KIND } from './drawing.ts';
import type { Line } from './drawing.ts';
import { inkMaterial } from './material.ts';
import type { Outline } from './outline.ts';
import { Ribbon } from './ribbon.ts';
import { SURFACE_LOOK } from './surfaces.ts';
import type { SurfaceName } from './surfaces.ts';

type Paint = { color: Colour; tip?: Colour; surface?: SurfaceName };
export type Shape = Paint & {
  outline: Outline; // drawn upright, standing on y = 0
  x?: number;
  y?: number;
  lean?: number; // degrees; 0 is upright, to the right is positive
  length?: number; // how tall it is, for `curl` and for how `color` runs into `tip`. 1 if left out
  curl?: number; // degrees it bends over its length. Needs a few `joints`
  joints?: number;
  layer?: number; // left out: its place in the list
  big?: boolean; // for anything larger than a creature's head: fewer, larger cells
  open?: number; // no outline up to this height, so that it grows out of what lies under it
  over?: (Paint & { outline: Outline; inked?: boolean })[]; // painted on top, bending along
  lines?: Line[]; // see `openCurve` for their points
  paleLines?: boolean;
};

/** Plants and stones have an ink of their own: nearly black, a little green. */
export const PLANT_INK: Colour = [0.018, 0.035, 0.05];

export function sketch(shapes: Shape[], { ink = PLANT_INK, line = 1 }: { ink?: Colour; line?: number } = {}): Drawing {
  const look = (p: Paint) => ({ color: p.color, tip: p.tip, surface: SURFACE_LOOK[p.surface ?? 'smooth'] });
  const pieces = shapes.map((s, i) => ({
    ribbon: new Ribbon(s.length ?? 1, s.joints ?? 1).lay(s.x ?? 0, s.y ?? 0, s.lean, s.curl),
    layer: (s.layer ?? i) * 1.2,
    kind: KIND.other,
    big: s.big,
    open: s.open,
    paleLines: s.paleLines,
    fills: [{ outline: s.outline, ...look(s) }, ...(s.over ?? []).map((o) => ({ outline: o.outline, inked: o.inked, ...look(o) }))],
    lines: s.lines,
  }));
  const material = inkMaterial();
  material.uniforms.uInk.value.fromArray(ink);
  return new Drawing(pieces, material, { ink, inkWidth: INK_WIDTH * line });
}
