// The parts a record describes by itself: the way out of the lists. One description can become a whole row or a fan.
import type { CreatureRecord } from '../../../shared/creature.ts';
import { clamp, lerp } from '../../ink/index.ts';
import type { FillData, PartData } from './types.ts';

type Own = CreatureRecord['own'][number];

/** The shapes that can sit on the tip. `r` is their radius, `y` the end of the strip. */
const TIPS = {
  ball: (r: number, y: number) => ({ oval: [0, y, r, r] as [number, number, number, number] }),
  star: (r: number, y: number) => ({ star: [0, y, r * 1.35] as [number, number, number] }),
  diamond: (r: number, y: number) => ({ corners: [[0, y - 1.3 * r], [0.85 * r, y], [0, y + 1.3 * r], [-0.85 * r, y]] as [number, number][] }),
  heart: (r: number, y: number) => ({
    curve: ([[0, -1, 1], [1, 0.1], [0.9, 0.75], [0.45, 0.95], [0, 0.55, 1], [-0.45, 0.95], [-0.9, 0.75], [-1, 0.1]] as [number, number, 1?][]).map(
      ([a, b, sharp]): [number, number] | [number, number, 1] => (sharp ? [a * r, y + b * r, 1] : [a * r, y + b * r]),
    ),
  }),
};

/** Its two colours are called `accent` (the strip) and `second` (the tip); whoever builds it fills them in. */
export function ownParts(o: Own, unit: number): PartData[] {
  const onFace = o.on === 'face',
    front = onFace || !o.behind,
    step = o.count > 1 ? (o.spread ?? 25 * (o.count - 1)) / (o.count - 1) : 0;
  const tip = o.tip === 'round' || o.tip === 'point' ? null : TIPS[o.tip];
  const fills: FillData[] = [{ strip: o.widths, tip: o.tip === 'point' ? 'point' : undefined, color: 'accent', end: tip ? ['accent', 0.03] : 'second', surface: o.mat }];
  if (tip) fills.push({ ...tip(clamp(o.tipSize ?? 0.16, 0.02 / unit, 0.3 / unit), o.len), color: 'second', surface: o.tipMat, inked: true });

  return Array.from({ length: o.count }, (_, i): PartData => {
    const around = o.at + (i - (o.count - 1) / 2) * step,
      layer = (front ? 1.5 : -1.8) + i * 0.12;
    return {
      on: o.on === 'body' ? 'body' : 'head',
      around,
      ...(onFace ? { at: [o.both ? 0.14 : 0, 0] } : o.on === 'head' ? { sink: 0.08 } : {}),
      both: o.both || undefined,
      layer,
      nearLayer: layer,
      depth: onFace ? 0.9 : front ? 0.2 : -0.1,
      lean: onFace ? 180 - around : around,
      curl: onFace ? -o.curl : o.curl,
      length: o.len,
      joints: clamp(Math.round(3 + Math.abs(o.curl) / 45), 2, 12),
      firm: lerp(12, 2.2, o.wobble),
      rigid: o.wobble < 0.12 || undefined,
      fills,
    };
  });
}
