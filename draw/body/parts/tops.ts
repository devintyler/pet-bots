import type { TOPS as WORDS } from '../../../shared/creature.ts';
import type { PartData } from './types.ts';

const TOP = { on: 'head', around: 0 } as const;

export const TOPS: Record<(typeof WORDS)[number], PartData[]> = {
  sprout: [
    {
      ...TOP, sink: 0.05, layer: 1.2, lean: 4, curl: 12, length: 0.34, joints: 3, firm: 4,
      fills: [{ strip: [0.045, 0.04, 0.035], color: 'leaf' }],
      then: [-1, 1].map((d) => ({
        at: [0, 0.31], layer: 0.4 + d * 0.1, lean: d * 58, curl: d * 26, length: 0.46, joints: 3, firm: 4.5, paleLines: true,
        fills: [{ strip: [0.03, 0.15, 0.14, 0], tip: 'point', color: 'leaf', end: 'leafTip', surface: 'leaf' }],
        lines: [{ line: [[0, 0.04], [0, 0.34]], width: 0.6 }],
      })),
    },
  ],
  flower: [
    {
      ...TOP, sink: 0.05, layer: 1.2, curl: 18, length: 0.5, joints: 4, firm: 3,
      fills: [{ strip: [0.04, 0.035, 0.035], color: 'leaf' }],
      then: [
        ...[0, 1, 2, 3, 4].map((i): NonNullable<PartData['then']>[number] => ({
          at: [0, 0.5], layer: 0.3 + i * 0.03, lean: i * 72, length: 0.27, joints: 2, firm: 7,
          fills: [{ strip: [0.06, 0.13, 0.12], color: 'accent', end: ['accent', 0.07], surface: 'petal' }],
        })),
        { at: [0, 0.5], layer: 0.8, length: 0.3, fills: [{ oval: [0, 0, 0.09, 0.09], color: 'butter' }] },
      ],
    },
  ],
  mushroom: [
    {
      ...TOP, sink: 0.36, layer: 1.4, length: 0.8, joints: 2, firm: 5, flat: true,
      fills: [
        {
          curve: [[-1.22, 0.02], [-1, 0.46], [-0.45, 0.78], [0.12, 0.84], [0.72, 0.66], [1.16, 0.28], [1.24, -0.02], [0.7, -0.1], [0, -0.05], [-0.7, -0.1]],
          color: 'accent', end: ['accent', 0.06],
        },
        { oval: [-0.62, 0.36, 0.17, 0.13], color: 'cream' },
        { oval: [0, 0.56, 0.2, 0.13], color: 'cream' },
        { oval: [0.6, 0.34, 0.17, 0.14], color: 'cream' },
        { oval: [-0.2, 0.16, 0.1, 0.07], color: 'cream' },
        { oval: [0.96, 0.12, 0.08, 0.07], color: 'cream' },
        { oval: [-0.98, 0.1, 0.07, 0.06], color: 'cream' },
      ],
    },
  ],
  horns: [
    {
      on: 'head', around: 40, both: true, sink: 0.1, depth: 0.2, layer: 1.4, lean: 26, curl: 430, tight: 1.1, length: 1.5, joints: 12, rigid: true,
      fills: [{ strip: [0.2, 0.19, 0.16, 0.12, 0.03], color: 'horn', end: ['horn', 0.05], surface: 'horn' }],
      lines: [0.18, 0.36, 0.54, 0.72, 0.9, 1.08].map((y) => ({ line: [[-0.17 * (1 - y / 2), y], [0.17 * (1 - y / 2), y + 0.05]], width: 0.5 })),
    },
  ],
  nubs: [
    {
      on: 'head', around: 30, both: true, sink: 0.08, depth: 0.15, layer: 1.4, lean: 14, curl: 16, length: 0.36, joints: 2, rigid: true,
      fills: [{ strip: [0.13, 0.11, 0.05], color: 'horn', end: ['horn', 0.06], surface: 'horn' }],
    },
  ],
  antlers: [
    {
      on: 'head', around: 30, both: true, sink: 0.06, layer: -1.4, lean: 26, curl: -26, length: 0.8, joints: 3, rigid: true,
      fills: [
        {
          curve: [
            [0.055, 0], [0.06, 0.26], [0.13, 0.36], [0.3, 0.44], [0.36, 0.54], [0.26, 0.55], [0.09, 0.5], [0.07, 0.66], [0.12, 0.84], [0.05, 0.9],
            [-0.02, 0.7], [-0.05, 0.52], [-0.2, 0.62], [-0.27, 0.56], [-0.18, 0.42], [-0.07, 0.3], [-0.055, 0],
          ],
          color: 'horn', end: ['horn', 0.06], surface: 'horn',
        },
      ],
    },
  ],
  unicorn: [
    {
      ...TOP, around: 4, sink: 0.04, depth: 0.35, layer: 1.3, lean: 8, curl: 10, length: 0.75, joints: 3, rigid: true,
      fills: [{ strip: [0.13, 0.1, 0.06, 0], tip: 'point', color: 'horn', end: 'accent', surface: 'horn' }],
      lines: [0.16, 0.32, 0.48].map((y) => ({ line: [[-0.11, y - 0.03], [0.1, y + 0.05]], width: 0.55 })),
    },
  ],
  crystals: (
    [
      [-24, 0.5, 0.13],
      [22, 0.42, 0.12],
      [0, 0.72, 0.17],
    ] as const
  ).map(([a, tall, w], i) => ({
    on: 'head', around: a, sink: 0.14, lean: a * 0.9, layer: 1.2 + i * 0.3, length: tall, rigid: true,
    fills: [
      { corners: [[w * 0.7, 0], [w, tall * 0.6], [0, tall], [-w, tall * 0.6], [-w * 0.7, 0]], color: 'accent', end: ['accent', 0.12], surface: 'gem' },
      { corners: [[w * 0.15, 0], [w * 0.3, tall * 0.6], [0, tall * 0.92], [-w * 0.75, tall * 0.6], [-w * 0.6, 0]], color: ['accent', 0.1], surface: 'gem' }, // the bright side
    ],
  })),
  flame: [
    {
      ...TOP, sink: 0.1, layer: 1.2, length: 0.95, joints: 5, firm: 2.4, drive: 'flame',
      fills: [
        {
          curve: [[0.26, 0], [0.36, 0.2], [0.3, 0.42], [0.36, 0.62, 1], [0.16, 0.56], [0.06, 0.96, 1], [-0.1, 0.6], [-0.26, 0.7, 1], [-0.3, 0.36], [-0.34, 0.16], [-0.24, 0]],
          color: 'accent', end: ['accent', 0.1, 1, 14], surface: 'glow',
        },
        { curve: [[0.14, 0.02], [0.2, 0.18], [0.1, 0.36], [0.02, 0.58, 1], [-0.1, 0.34], [-0.18, 0.16], [-0.12, 0.02]], color: 'butter', surface: 'glow' },
      ],
    },
  ],
  antenna: [
    {
      on: 'head', around: 20, both: true, sink: 0.04, layer: -1.2, lean: 16, curl: 34, length: 0.72, joints: 5, firm: 2.6,
      fills: [{ strip: [0.045, 0.035, 0.03], color: 'skin' }],
      then: [{ at: [0, 0.72], layer: 0.4, length: 0.3, fills: [{ oval: [0, 0.04, 0.12, 0.12], color: 'accent', surface: 'glow' }] }],
    },
  ],
  lure: [
    {
      ...TOP, sink: 0.04, depth: 0.2, layer: 1.2, lean: -14, curl: 150, length: 1.05, joints: 7, firm: 2.2,
      fills: [{ strip: [0.055, 0.045, 0.035, 0.03], color: 'second' }],
      then: [{ at: [0, 1.05], layer: 0.4, length: 0.3, fills: [{ strip: [0.08, 0.17, 0.17, 0.1], tall: 0.34, base: 'round', color: 'butter', end: 'accent', surface: 'glow' }] }],
    },
  ],
  swirl: [
    {
      ...TOP, sink: 0.2, layer: 1.3, curl: 20, length: 0.7, joints: 3, firm: 4, flat: true,
      fills: [
        {
          curve: [
            [0.6, 0], [0.62, 0.16], [0.46, 0.25], [0.48, 0.38], [0.3, 0.46], [0.27, 0.58], [0.1, 0.84],
            [-0.02, 0.6], [-0.26, 0.52], [-0.3, 0.38], [-0.5, 0.32], [-0.48, 0.18], [-0.64, 0.12], [-0.58, 0],
          ],
          color: 'accent', end: ['accent', 0.08], surface: 'glaze',
        },
      ],
      lines: [
        { line: [[-0.46, 0.18], [0, 0.12], [0.48, 0.24]], width: 0.7 },
        { line: [[-0.28, 0.38], [0.02, 0.32], [0.3, 0.45]], width: 0.7 },
      ],
    },
  ],
  acorn: [
    {
      ...TOP, sink: 0.42, layer: 1.4, length: 0.6, firm: 7, flat: true,
      fills: [
        {
          curve: [[-1.02, 0.04], [-0.9, 0.36], [-0.48, 0.62], [0, 0.7], [0.48, 0.62], [0.9, 0.36], [1.02, 0.04], [0.55, -0.05], [0, 0], [-0.55, -0.05]],
          color: 'second', end: ['second', -0.04], surface: 'wood',
        },
      ],
      lines: [
        { line: [[-0.92, 0.2], [0, 0.17], [0.92, 0.2]], width: 0.6 },
        { line: [[-0.74, 0.4], [0, 0.38], [0.74, 0.4]], width: 0.6 },
      ],
      then: [{ at: [0, 0.68], layer: -0.3, lean: 8, curl: 24, length: 0.2, joints: 2, firm: 8, fills: [{ strip: [0.06, 0.05, 0.06], color: 'second' }] }],
    },
  ],
  tuft: (
    [
      [-16, 0.42, -30],
      [14, 0.4, 40],
      [0, 0.56, 16],
    ] as const
  ).map(([a, tall, curl], i) => ({
    on: 'head', around: a, sink: 0.12, lean: a, curl, layer: 1 + i * 0.2, length: tall, joints: 3, firm: 4.5, open: 0.16,
    fills: [{ strip: [0.13, 0.13, 0.07, 0], tip: 'point', color: 'tuft', end: ['tuft', 0.05] }],
  })),
  halo: [
    {
      ...TOP, sink: -0.34, layer: 1.2, length: 0.2, firm: 9, drive: 'float',
      fills: [
        { oval: [0, 0, 0.5, 0.15], color: 'butter', surface: 'glow' },
        { oval: [0, 0.01, 0.33, 0.075], color: 'skin' },
      ],
    },
  ],
  cloudlet: [
    {
      ...TOP, sink: -0.3, layer: 1.2, length: 0.4, firm: 9, drive: 'float',
      fills: [{ oval: [0, 0.16, 0.5, 0.2], rough: ['billows', 0.09, 3], color: 'cream', surface: 'cloud' }],
    },
  ],
  crown: [
    {
      ...TOP, sink: 0.13, layer: 1.3, length: 0.4, firm: 9, flat: true,
      fills: [
        { curve: [[-0.42, 0, 1], [-0.5, 0.36, 1], [-0.24, 0.18, 1], [0, 0.46, 1], [0.24, 0.18, 1], [0.5, 0.36, 1], [0.42, 0, 1], [0, -0.05]], color: 'butter', surface: 'metal' },
        { oval: [0, 0.1, 0.06, 0.07], color: 'accent', surface: 'gem' },
      ],
    },
  ],
};
