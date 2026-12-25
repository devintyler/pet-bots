// The drawing of an item: up to eight simple forms on top of each other, on one short ribbon so that it can be squashed.
import type { ItemRecord } from '../../shared/item.ts';
import { DEG, Drawing, INK_WIDTH, KIND, Ribbon, SURFACE_LOOK, box, colourOf, house, inkMaterial, shade, towards } from '../ink/index.ts';
import type { Outline, Point } from '../ink/index.ts';
import { FORMS } from './forms.ts';

export class ItemDrawing {
  readonly drawing: Drawing;
  /** From its middle to its lowest point: a flat pebble does not lie as high as a ball. */
  readonly low: number;
  /** For a picture with all of it in it, its outline too: parts of a thing may stick out far beyond its `size`. */
  readonly frame: { x: number; y: number; half: number };
  readonly #ribbon: Ribbon;
  readonly #size: number;
  #drawn = NaN; // the stretch it was last drawn with

  constructor(record: ItemRecord) {
    const S = (this.#size = record.size);
    this.#ribbon = new Ribbon(S * 2, 1);
    const outlines = record.layers.map((l): Outline => {
      const c = Math.cos(l.rot * DEG),
        s = Math.sin(l.rot * DEG);
      return FORMS[l.form].map(([fx, fy]): Point => {
        const x = fx * l.w * S,
          y = fy * (l.h ?? l.w) * S;
        return [x * c + y * s + l.x * S, -x * s + y * c + l.y * S + S]; // the ribbon begins at its foot, so everything goes up by S
      });
    });
    this.low = Math.max(0.02, S - Math.min(...outlines.map((o) => box(o).low)));
    const all = outlines.map(box), [left, right, low, high] = [Math.min(...all.map((b) => b.left)), Math.max(...all.map((b) => b.right)), Math.min(...all.map((b) => b.low)), Math.max(...all.map((b) => b.high))];
    this.frame = { x: (left + right) / 2, y: (low + high) / 2 - S, half: Math.max(right - left, high - low, S) / 2 + INK_WIDTH * 1.6 };
    const ink = towards(shade(house(colourOf(record.layers[0].color)), -0.5, 0.6), 262, 0.4, 0.1);
    const material = inkMaterial();
    material.uniforms.uInk.value.fromArray(ink);
    if (record.light) material.uniforms.uOwnGlow.value = 0.15;
    this.drawing = new Drawing(
      record.layers.map((l, i) => ({
        ribbon: this.#ribbon, layer: i * 0.35, kind: KIND.other, still: true,
        fills: [{ outline: outlines[i], color: shade(colourOf(l.color), -0.05), tip: shade(colourOf(l.color), 0.05), surface: SURFACE_LOOK[l.surface] }],
      })),
      material,
      { ink, inkWidth: INK_WIDTH * 0.85, size: 0.8 },
    );
    this.show(1);
  }
  /** `stretch` below 1 is flatter and wider. Its middle stays where it is. */
  show(stretch: number): void {
    // Most things lie still, and there may be many: working one out again, and sending it to the graphics, costs a phone.
    if (stretch === this.#drawn) return;
    this.#drawn = stretch;
    const R = this.#ribbon;
    R.py[0] = -this.#size * stretch;
    R.py[1] = this.#size * stretch;
    R.smooth().wide.fill(stretch ** -0.7);
    this.drawing.redraw();
  }
}
