import type { EARS as WORDS } from '../../../shared/creature.ts';
import type { PartData } from './types.ts';

const EAR = { on: 'head', both: true, drive: 'ear', layer: -1.4 } as const;

// the barbs of a moth's feeler: out and back, along a spine
const barbs = Array.from({ length: 6 }, (_, i) => {
  const y = 1.2 * (0.14 + (0.8 * i) / 6),
    x = 0.1 + 0.2 * Math.sin(Math.PI * (0.18 + 0.78 * (i / 5)));
  return { y, x };
});

export const EARS: Record<(typeof WORDS)[number], PartData[]> = {
  round: [
    {
      ...EAR, around: 48, sink: 0.12, lean: 34, length: 0.42, joints: 2, firm: 7, grows: true,
      fills: [
        { strip: [0.24, 0.3, 0.27, 0.14], color: 'skin' },
        { oval: [0, 0.2, 0.16, 0.15], color: 'inner' },
      ],
    },
  ],
  cat: [
    {
      ...EAR, around: 42, sink: 0.2, lean: 20, length: 0.62, joints: 3, firm: 7, grows: true,
      fills: [
        { strip: [0.33, 0.27, 0.15, 0], tip: 'point', color: 'skin' },
        { strip: [0.15, 0.15, 0.08, 0], tall: 0.4, tip: 'point', lift: 0.08, color: 'inner' },
      ],
    },
  ],
  bunny: [
    {
      ...EAR, around: 20, sink: 0.1, lean: 10, curl: 14, length: 1.25, joints: 5, firm: 3.6, grows: true,
      fills: [
        { strip: [0.15, 0.22, 0.25, 0.22, 0.12], color: 'skin' },
        { strip: [0.07, 0.12, 0.14, 0.1, 0.04], tall: 0.95, lift: 0.14, color: 'inner' },
      ],
    },
  ],
  floppy: [
    {
      ...EAR, around: 56, sink: 0.16, layer: 1.4, lean: 74, curl: 88, length: 0.95, joints: 4, firm: 3, droop: 0.6, open: 0.12,
      fills: [{ strip: [0.15, 0.24, 0.31, 0.29, 0.16], color: 'second' }],
    },
  ],
  leaf: [
    {
      ...EAR, around: 32, sink: 0.06, lean: 26, curl: 26, length: 1.15, joints: 5, firm: 3.8, paleLines: true,
      fills: [{ strip: [0.05, 0.21, 0.33, 0.28, 0], tip: 'point', color: 'leaf', end: 'leafTip', surface: 'leaf' }],
      lines: [
        { line: [[0, 0.05], [0, 0.95]], width: 0.8 },
        ...[0.3, 0.5, 0.7].flatMap((y) => [-0.17, 0.17].map((x) => ({ line: [[0, y], [x, y + 0.19]] as [number, number][], width: 0.55 }))),
      ],
    },
  ],
  fin: [
    {
      ...EAR, around: 74, sink: 0.1, lean: 74, curl: -20, length: 0.8, joints: 3, firm: 5,
      fills: [
        {
          curve: [[0.12, 0], [0.36, 0.36], [0.5, 0.72, 1], [0.2, 0.64], [0.05, 0.86, 1], [-0.12, 0.6], [-0.36, 0.62, 1], [-0.24, 0.28], [-0.12, 0]],
          color: 'second', end: 'accent',
        },
      ],
      lines: [
        { line: [[0.04, 0.12], [0.3, 0.52]], width: 0.6 },
        { line: [[0, 0.12], [0.04, 0.6]], width: 0.6 },
        { line: [[-0.04, 0.12], [-0.2, 0.46]], width: 0.6 },
      ],
    },
  ],
  feather: [
    {
      ...EAR, around: 24, sink: 0.05, lean: 20, curl: 62, length: 1.2, joints: 6, firm: 3.2,
      fills: [
        {
          curve: [
            [0.045, 0],
            ...barbs.flatMap(({ x, y }): [number, number][] => [[0.11, y], [x, y + 0.06], [x * 0.92, y + 0.12]]),
            [0, 1.2, 1],
            ...barbs.toReversed().flatMap(({ x, y }): [number, number][] => [[-x * 0.92, y + 0.12], [-x, y + 0.06], [-0.11, y]]),
            [-0.045, 0],
          ],
          color: 'accent', end: 'second',
        },
      ],
      lines: [{ line: [[0, 0.04], [0, 1.1]], width: 0.8 }],
    },
  ],
  // two great soft ears that can be wrapped round the body: fur outside, a night sky inside
  blanket: [
    {
      ...EAR, around: 38, sink: 0.16, layer: -1.5, nearLayer: 1.5, lean: 54, curl: 112, length: 2, joints: 8, firm: 2.5, soft: true,
      fills: [
        { strip: [0.13, 0.3, 0.47, 0.55, 0.5, 0.33], color: 'second', end: ['second', 0.04], surface: 'fuzz', rough: ['tufts', 0.075, 5] },
        { strip: [0.03, 0.17, 0.33, 0.41, 0.36, 0.2], tall: 1.68, lift: 0.17, color: ['second', -0.13, 1.25, -12], end: ['second', -0.2, 1.3, -22], surface: 'night' },
      ],
    },
  ],
  // a ruff of petals all round the head
  petal: [-108, -72, -36, 0, 36, 72, 108].map((a, i) => ({
    on: 'head', around: a, lean: a, sink: 0.22, layer: -1.4 - (i % 2) * 0.35, length: 0.62, joints: 3, firm: 5,
    fills: [{ strip: [0.16, 0.28, 0.3, 0.2], color: 'accent', end: ['accent', 0.08], surface: 'petal' }],
    lines: [{ line: [[0, 0.1], [0, 0.42]], width: 0.5 }],
  })),
};
