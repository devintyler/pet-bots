import type { BACKS as WORDS } from '../../../shared/creature.ts';
import type { PartData, Shape } from './types.ts';

const wings = (shape: Shape, color: 'accent' | 'second' | 'leaf', end: 'accent' | 'second' | 'leafTip', leaf = false): PartData[] => [
  {
    on: 'body', at: [0.42, 0.56], shoulder: true, both: true, depth: -0.5, layer: -6.4, nearLayer: -5.6, lean: 52, length: 1.2, joints: 3, firm: 4.5, drive: 'wing',
    fills: [{ ...shape, color, end, surface: leaf ? 'leaf' : 'petal' }],
    lines: [
      { line: [[0.02, 0.08], [0.3, 0.78]], width: 0.6 },
      { line: [[0, 0.12], [0.02, 0.8]], width: 0.6 },
    ],
  },
];

export const BACKS: Record<(typeof WORDS)[number], PartData[]> = {
  shell: [
    {
      on: 'body', at: [-0.55, 0.5], depth: -0.7, layer: -6, lean: -14, length: 1, firm: 8, flat: true,
      fills: [{ oval: [0, 0.35, 0.78, 0.74], color: 'second', end: 'accent', surface: 'glaze' }],
      lines: [{ spiral: [0, 0.35, 0.62, 2.1, 2.6], width: 0.9 }],
    },
  ],
  wings: wings({ curve: [[0, -0.1], [0.42, 0.1], [0.78, 0.62], [0.64, 1.12], [0.2, 1.16], [-0.14, 0.72], [-0.2, 0.2]] }, 'accent', 'second'),
  batwings: wings(
    { curve: [[0.06, 0], [0.3, 0.08], [0.42, 0.34, 1], [0.62, 0.4], [0.72, 0.72, 1], [0.8, 0.86], [0.7, 1.2, 1], [0.3, 1.12], [0, 0.7], [-0.1, 0.1]] },
    'second',
    'accent',
  ),
  leafwings: wings({ strip: [0.05, 0.3, 0.36, 0.24, 0], tall: 1.25, tip: 'point' }, 'leaf', 'leafTip', true),
  spikes: [0.24, 0.42, 0.6, 0.78].map((y, i) => ({
    on: 'body', backEdge: y, depth: -0.35, layer: -3.6 - i * 0.1, lean: -82 + y * 62, length: 0.32 + 0.12 * Math.sin(y * 5), firm: 12,
    fills: [{ strip: [0.17, 0.13, 0.04], color: 'accent', end: ['accent', 0.08] }],
  })),
  mushrooms: (
    [
      [0.5, 1],
      [0.7, 0.72],
      [0.34, 0.6],
    ] as const
  ).map(([y, q], i) => ({
    on: 'body', backEdge: y, depth: -0.3, layer: -3.6 - i * 0.3, lean: -62 + y * 40, length: 0.34 * q, joints: 2, firm: 7,
    fills: [{ strip: [0.09 * q, 0.07 * q, 0.08 * q], color: 'cream' }],
    then: [
      {
        at: [0, 0.3 * q], layer: 0.3, lean: 6, length: 0.2 * q,
        fills: [
          { curve: [[-0.28 * q, 0], [-0.2 * q, 0.18 * q], [0, 0.26 * q], [0.2 * q, 0.18 * q], [0.28 * q, 0], [0, -0.04 * q]], color: 'accent' },
          { oval: [0.02, 0.12 * q, 0.05 * q, 0.04 * q], color: 'cream' },
        ],
      },
    ],
  })),
  bud: [-42, 10, -16].map((a, i) => ({
    on: 'body', at: [-0.62, 0.62], depth: -0.6, layer: -6 + i * 0.3, lean: a - 26, curl: -a * 0.9, length: 0.95, joints: 3, firm: 5,
    fills: [{ strip: [0.14, 0.34, 0.36, 0.18, 0], tip: 'point', color: 'accent', end: ['accent', 0.1], surface: 'petal' }],
    lines: [{ line: [[0, 0.2], [0.03, 0.7]], width: 0.5 }],
  })),
};
