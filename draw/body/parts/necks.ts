import type { NECKS as WORDS } from '../../../shared/creature.ts';
import { DEG } from '../../ink/index.ts';
import type { PartData } from './types.ts';

export const NECKS: Record<(typeof WORDS)[number], PartData[]> = {
  // for a creature without a head of its own; the others get MANE_ROUND_HEAD
  mane: [
    {
      on: 'neck', at: [0, 0], layer: 2, length: 0.2, firm: 9, flat: true, neckWide: true,
      fills: [
        {
          curve: [[-1.08, 0.09], [-0.95, -0.24], [0, -0.42], [0.95, -0.24], [1.08, 0.09], [0.6, 0.1], [0, 0.05], [-0.6, 0.1]],
          rough: ['tufts', 0.09, 11], color: 'second', end: ['second', 0.04], surface: 'fuzz',
        },
      ],
    },
  ],
  scarf: [
    {
      on: 'neck', at: [0, 0], layer: 2, length: 0.2, firm: 9, flat: true, neckWide: true,
      fills: [
        {
          curve: [[-1.02, 0.05], [-0.95, -0.105], [-0.4, -0.225], [0.4, -0.225], [0.95, -0.105], [1.02, 0.05], [0.95, 0.135], [0.4, 0.045], [-0.4, 0.045], [-0.95, 0.135]],
          color: 'accent', surface: 'knit',
        },
      ],
    },
    {
      on: 'neck', at: [-0.5, -0.03], layer: 2.4, lean: -170, curl: -10, length: 0.72, joints: 5, firm: 2.4, droop: 0.5,
      fills: [{ strip: [0.13, 0.15, 0.17], color: 'accent', surface: 'knit' }],
      lines: [{ line: [[-0.13, 0.55], [0.13, 0.55]], width: 0.7 }],
    },
  ],
  leaves: [-150, 150, -178, 122, -122].map((a, i) => ({
    on: 'neck', at: [Math.sin(a * DEG) * 0.6, 0.02], depth: 0.2, layer: 1.6 + i * 0.12, lean: a, length: 0.6, joints: 2, firm: 6, paleLines: true,
    fills: [{ strip: [0.06, 0.19, 0.18, 0], tip: 'point', color: 'leaf', end: 'leafTip', surface: 'leaf' }],
    lines: [{ line: [[0, 0.05], [0, 0.44]], width: 0.55 }],
  })),
  bow: [
    {
      on: 'neck', at: [0, -0.03], both: true, depth: 0.75, layer: 2.2, lean: 86, length: 0.42, joints: 2, firm: 6,
      fills: [{ strip: [0.08, 0.22, 0.24], color: 'accent', surface: 'petal' }],
      lines: [{ line: [[0, 0.06], [0, 0.22]], width: 0.6 }],
    },
    { on: 'neck', at: [0, -0.03], depth: 0.75, layer: 2.6, length: 0.3, firm: 9, fills: [{ oval: [0, 0, 0.1, 0.11], color: 'accent' }] },
  ],
};

export const MANE_ROUND_HEAD: PartData = {
  on: 'head', middle: true, layer: -2.2, length: 0.9, firm: 5, flat: true,
  fills: [{ oval: [0, 0, 1.2, 1.08], rough: ['tufts', 0.15, 11], color: 'second', end: ['second', 0.05], surface: 'fuzz' }],
};
