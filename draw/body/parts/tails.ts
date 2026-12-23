import type { TAILS as WORDS } from '../../../shared/creature.ts';
import type { PartData } from './types.ts';

const TAIL = { on: 'body', at: [-0.5, 0.17], depth: -0.55, layer: -8, drive: 'tail' } satisfies Partial<PartData>;

export const TAILS: Record<(typeof WORDS)[number], PartData[]> = {
  puff: [{ ...TAIL, lean: -76, length: 0.4, joints: 2, firm: 5, fills: [{ oval: [0, 0.2, 0.27, 0.27], rough: ['tufts', 0.05, 9], color: 'cream', surface: 'fuzz' }] }],
  long: [{ ...TAIL, lean: -104, curl: 160, length: 1.7, joints: 8, firm: 2.6, grows: true, fills: [{ strip: [0.14, 0.12, 0.1, 0.09, 0.05], color: 'skin', end: 'second' }] }],
  curl: [{ ...TAIL, lean: -70, curl: 420, tight: 1, length: 1.5, joints: 10, firm: 5, fills: [{ strip: [0.13, 0.12, 0.1, 0.04], color: 'skin', end: 'second' }] }],
  leaf: [
    {
      ...TAIL, lean: -62, curl: 30, length: 1.6, joints: 6, firm: 2.8, paleLines: true,
      fills: [{ strip: [0.05, 0.1, 0.38, 0.46, 0.32, 0], tip: 'point', color: 'leaf', end: 'leafTip', surface: 'leaf' }],
      lines: [
        { line: [[0, 0.05], [0, 1.38]], width: 0.9 },
        ...[0.5, 0.75, 1].flatMap((y) => [-0.28, 0.28].map((x) => ({ line: [[0, y], [x, y + 0.26]] as [number, number][], width: 0.55 }))),
      ],
    },
  ],
  fish: [
    {
      ...TAIL, lean: -84, curl: 20, length: 1.2, joints: 5, firm: 3,
      fills: [
        {
          curve: [[0.12, 0], [0.1, 0.44], [0.24, 0.79], [0.52, 1.12, 1], [0.12, 1.08], [0, 0.97], [-0.12, 1.08], [-0.52, 1.12, 1], [-0.24, 0.79], [-0.1, 0.44], [-0.12, 0]],
          color: 'skin', end: 'accent',
        },
      ],
      lines: [-1, 1].map((d) => ({ line: [[0.08 * d, 0.7], [0.3 * d, 0.98]], width: 0.55 })),
    },
  ],
  lizard: [{ ...TAIL, lean: -112, curl: 66, length: 1.25, joints: 5, firm: 3.2, grows: true, fills: [{ strip: [0.4, 0.3, 0.19, 0.1, 0.03], color: 'skin' }] }],
  fox: [
    {
      ...TAIL, lean: -88, curl: 74, length: 1.55, joints: 6, firm: 2.5,
      fills: [{ strip: [0.1, 0.26, 0.4, 0.34, 0], tip: 'point', rough: ['tufts', 0.05, 7], color: 'skin', end: 'cream', mix: [0.62, 0.72], surface: 'fuzz' }],
    },
  ],
  flame: [
    {
      ...TAIL, lean: -70, curl: 40, length: 1.1, joints: 5, firm: 2.6,
      fills: [
        { curve: [[0.12, 0], [0.26, 0.3], [0.3, 0.56, 1], [0.16, 0.6], [0.06, 1.1, 1], [-0.12, 0.68], [-0.26, 0.74, 1], [-0.26, 0.36], [-0.1, 0]], color: 'accent', end: 'butter', surface: 'glow' },
      ],
    },
  ],
  star: [
    {
      ...TAIL, lean: -86, curl: 96, length: 0.95, joints: 6, firm: 2.4, grows: true,
      fills: [{ strip: [0.07, 0.05, 0.045], color: 'skin' }],
      then: [{ at: [0, 0.98], layer: 0.4, length: 0.5, fills: [{ star: [0, 0.06, 0.27], color: 'butter', surface: 'glow' }] }],
    },
  ],
  ribbon: [0, 1].map((i) => ({
    ...TAIL, layer: -8 - i * 0.4, lean: -70 - i * 34, curl: 40 + i * 40, length: 1.4, joints: 8, firm: 1.8, droop: 0.4,
    fills: [{ strip: [0.06, 0.12, 0.14, 0.1, 0], tip: 'point', color: 'accent', end: 'second', surface: 'petal' }],
  })),
};
