// The part catalogue. Every entry is a short recipe that adds outlined shapes to a rig.
// A part is a flat drawing along a straight axis (y = 0 at the root, y = len at the tip). It bends later,
// because its axis is a chain of springs. `curl` is the rest bend, so a ram horn is just a curled cone.
//
// Records name entries from here, and can also describe their own part with a few numbers (see `own`).
import { closedSpline, openSpline, roughen, resample, TAU, lerp, clamp, shift, mix3, towardHue, hex } from './geom.js';

// Material: [surface id used by the shader, gloss, glow]
export const MAT = {
  smooth: [0, 0.55, 0],
  fuzz: [1, 0.05, 0],
  jelly: [2, 1, 0],
  stone: [3, 0.12, 0],
  cloud: [4, 0.1, 0],
  gem: [5, 0.95, 0.06],
  wood: [6, 0.12, 0],
  knit: [7, 0.03, 0],
  glaze: [8, 1, 0],
  leaf: [9, 0.4, 0],
  petal: [0, 0.25, 0],
  horn: [0, 0.5, 0],
  glow: [10, 0.35, 0.9],
  metal: [8, 0.9, 0],
  night: [11, 0.15, 0],
};

// Half-widths from root to tip -> closed outline.
export function blade(widths, len, { tip = 'round', step = 0.03, base = 'cut' } = {}) {
  const n = widths.length,
    right = [],
    left = [];
  for (let i = 0; i < n; i++) {
    const y = ((len * i) / (n - 1)) * (tip === 'round' ? 0.93 : 1);
    if (i === n - 1 && tip === 'point') continue;
    right.push([widths[i], y]);
    left.unshift([-widths[i], y]);
  }
  const top = tip === 'point' ? [[0, len, 1]] : [[0, len]];
  const bottom = base === 'round' ? [[0, -widths[0] * 0.6]] : [];
  return closedSpline([...right, ...top, ...left, ...bottom], step);
}
export const ellipse = (cx, cy, rx, ry, step = 0.03, rot = 0) => {
  const n = Math.max(10, Math.round((TAU * Math.max(rx, ry)) / step)),
    out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      x = Math.cos(a) * rx,
      y = Math.sin(a) * ry;
    out.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return out;
};
export function star(cx, cy, r, points = 5, inner = 0.55, rot = 0, round = 0.25) {
  const p = [];
  for (let i = 0; i < points * 2; i++) {
    const a = rot + Math.PI / 2 + (i * Math.PI) / points,
      k = i % 2 ? r * inner : r;
    p.push([cx + Math.cos(a) * k, cy + Math.sin(a) * k]);
  }
  const cut = []; // rounded points
  for (let i = 0; i < p.length; i++) {
    const a = p[(i - 1 + p.length) % p.length],
      b = p[i],
      c = p[(i + 1) % p.length];
    if (i % 2) cut.push(b);
    else
      cut.push([lerp(b[0], a[0], round), lerp(b[1], a[1], round)], [lerp(b[0], c[0], round), lerp(b[1], c[1], round)]);
  }
  return closedSpline(cut, 0.02);
}
const line = (pts, w = 1, taper = 1) => ({ pts: openSpline(pts, 0.03), w, taper });
const spiral = (cx, cy, r, turns, start = 0, dir = 1, w = 1) => {
  const pts = [];
  for (let i = 0; i <= turns * 14; i++) {
    const t = i / (turns * 14),
      a = start + dir * t * turns * TAU,
      k = r * (1 - 0.86 * t);
    pts.push([cx + Math.cos(a) * k, cy + Math.sin(a) * k]);
  }
  return { pts, w, taper: 1 };
};
const evenCurl = (deg, K) => Array.from({ length: K }, () => ((deg / K) * Math.PI) / 180);
const D = Math.PI / 180;

// ---- things on the head ---------------------------------------------------------------------------
// `u` is the head's half-width. at.phi is the angle around the head from straight up; at.depth pushes the
// anchor toward the front (+) or back (-) of the head, which is what slides it when the head turns.
export const EARS = {
  round: (k, u, s) =>
    k.pair(
      'ear',
      { phi: 48, sink: 0.12 },
      {
        len: 0.42 * u * s,
        K: 2,
        f: 7,
        merge: true,
        ang: 34,
        fills: [
          { poly: blade([0.24 * u * s, 0.3 * u * s, 0.27 * u * s, 0.14 * u * s], 0.42 * u * s), col: k.skin },
          { poly: ellipse(0, 0.2 * u * s, 0.16 * u * s, 0.15 * u * s), col: k.inner },
        ],
      },
    ),
  cat: (k, u, s) =>
    k.pair(
      'ear',
      { phi: 42, sink: 0.2 },
      {
        len: 0.62 * u * s,
        K: 3,
        f: 7,
        merge: true,
        ang: 20,
        fills: [
          { poly: blade([0.33 * u * s, 0.27 * u * s, 0.15 * u * s, 0], 0.62 * u * s, { tip: 'point' }), col: k.skin },
          {
            poly: blade([0.15 * u * s, 0.15 * u * s, 0.08 * u * s, 0], 0.4 * u * s, { tip: 'point' }).map(([x, y]) => [
              x,
              y + 0.08 * u * s,
            ]),
            col: k.inner,
          },
        ],
      },
    ),
  bunny: (k, u, s) =>
    k.pair(
      'ear',
      { phi: 20, sink: 0.1 },
      {
        len: 1.25 * u * s,
        K: 5,
        f: 3.6,
        merge: true,
        ang: 10,
        curl: 14,
        fills: [
          {
            poly: blade([0.15 * u * s, 0.22 * u * s, 0.25 * u * s, 0.22 * u * s, 0.12 * u * s], 1.25 * u * s),
            col: k.skin,
          },
          {
            poly: blade([0.07 * u * s, 0.12 * u * s, 0.14 * u * s, 0.1 * u * s, 0.04 * u * s], 0.95 * u * s).map(
              ([x, y]) => [x, y + 0.14 * u * s],
            ),
            col: k.inner,
          },
        ],
      },
    ),
  floppy: (k, u, s) =>
    k.pair(
      'ear',
      { phi: 56, sink: 0.16 },
      {
        len: 0.95 * u * s,
        K: 4,
        f: 3,
        front: true,
        ang: 74,
        curl: 88,
        flop: 0.6,
        rootOpen: 0.12 * u,
        fills: [
          {
            poly: blade([0.15 * u * s, 0.24 * u * s, 0.31 * u * s, 0.29 * u * s, 0.16 * u * s], 0.95 * u * s),
            col: k.second,
          },
        ],
      },
    ),
  leaf: (k, u, s) =>
    k.pair(
      'ear',
      { phi: 32, sink: 0.06 },
      {
        len: 1.15 * u * s,
        K: 5,
        f: 3.8,
        ang: 26,
        curl: 26,
        fills: [
          {
            poly: blade([0.05 * u * s, 0.21 * u * s, 0.33 * u * s, 0.28 * u * s, 0], 1.15 * u * s, { tip: 'point' }),
            col: k.leaf,
            tip: k.leafTip,
            mat: 'leaf',
          },
        ],
        inks: [
          line(
            [
              [0, 0.05 * u],
              [0, 0.95 * u * s],
            ],
            0.8,
          ),
          ...[0.3, 0.5, 0.7].flatMap((t) =>
            [-1, 1].map((d) =>
              line(
                [
                  [0, t * u * s],
                  [d * 0.17 * u * s, (t + 0.19) * u * s],
                ],
                0.55,
              ),
            ),
          ),
        ],
        light: true,
      },
    ),
  fin: (k, u, s) =>
    k.pair(
      'ear',
      { phi: 74, sink: 0.1 },
      {
        len: 0.8 * u * s,
        K: 3,
        f: 5,
        ang: 74,
        curl: -20,
        fills: [
          {
            poly: closedSpline(
              [
                [0.12 * u * s, 0],
                [0.36 * u * s, 0.36 * u * s],
                [0.5 * u * s, 0.72 * u * s, 1],
                [0.2 * u * s, 0.64 * u * s],
                [0.05 * u * s, 0.86 * u * s, 1],
                [-0.12 * u * s, 0.6 * u * s],
                [-0.36 * u * s, 0.62 * u * s, 1],
                [-0.24 * u * s, 0.28 * u * s],
                [-0.12 * u * s, 0],
              ],
              0.025,
            ),
            col: k.second,
            tip: k.accent,
          },
        ],
        inks: [
          line(
            [
              [0.04 * u, 0.12 * u * s],
              [0.3 * u * s, 0.52 * u * s],
            ],
            0.6,
          ),
          line(
            [
              [0, 0.12 * u * s],
              [0.04 * u * s, 0.6 * u * s],
            ],
            0.6,
          ),
          line(
            [
              [-0.04 * u, 0.12 * u * s],
              [-0.2 * u * s, 0.46 * u * s],
            ],
            0.6,
          ),
        ],
      },
    ),
  feather: (k, u, s) => {
    // a moth's comb antenna: barbs along a curved spine
    const R = [],
      L = [],
      n = 6,
      len = 1.2 * u * s;
    for (let i = 0; i < n; i++) {
      const t = 0.14 + (0.8 * i) / n,
        w = (0.1 + 0.2 * Math.sin(Math.PI * (0.18 + 0.78 * (i / (n - 1))))) * u * s;
      R.push([0.11 * u * s, len * t], [w, len * (t + 0.05)], [w * 0.92, len * (t + 0.1)]);
      L.unshift([-w * 0.92, len * (t + 0.1)], [-w, len * (t + 0.05)], [-0.11 * u * s, len * t]);
    }
    k.pair(
      'ear',
      { phi: 24, sink: 0.05 },
      {
        len,
        K: 6,
        f: 3.2,
        ang: 20,
        curl: 62,
        fills: [
          {
            poly: closedSpline([[0.045 * u, 0], ...R, [0, len, 1], ...L, [-0.045 * u, 0]], 0.02),
            col: k.accent,
            tip: k.second,
          },
        ],
        inks: [
          line(
            [
              [0, 0.04 * u],
              [0, 0.92 * len],
            ],
            0.8,
          ),
        ],
      },
    );
  },
  // Made for Hush, then given to the catalogue: two great soft ears, plum outside, night sky inside.
  blanket: (k, u, s) => {
    const len = 2.0 * u * s,
      out = blade([0.13 * u, 0.3 * u * s, 0.47 * u * s, 0.55 * u * s, 0.5 * u * s, 0.33 * u * s], len, { step: 0.028 }),
      inn = blade([0.03 * u, 0.17 * u * s, 0.33 * u * s, 0.41 * u * s, 0.36 * u * s, 0.2 * u * s], len * 0.84, {
        step: 0.028,
      }).map(([x, y]) => [x, y + 0.085 * len]);
    for (const d of [-1, 1])
      k.add({
        id: d < 0 ? 'earL' : 'earR',
        on: 'head',
        phi: d * 38,
        sink: 0.16,
        side: d,
        mirror: d < 0,
        ang: d * 54,
        curl: d * 112,
        len,
        K: 8,
        f: 2.5,
        z: d < 0 ? 1.5 : -1.5,
        drive: 'ear',
        blanket: true,
        fills: [
          { poly: roughen(out, 'tuft', 0.022 * s, 5), col: k.second, tip: shift(k.second, 0.04), mat: 'fuzz' },
          { poly: inn, col: shift(k.second, -0.13, 1.25, -12), tip: shift(k.second, -0.2, 1.3, -22), mat: 'night' },
        ],
      });
  },
  petal: (k, u, s) => {
    // a ruff of petals around the head
    for (const [i, phi] of [-108, -72, -36, 0, 36, 72, 108].entries())
      k.add({
        id: 'petal' + i,
        on: 'head',
        phi,
        sink: 0.22,
        ang: phi,
        len: 0.62 * u * s,
        K: 3,
        f: 5,
        z: -1.4 - (i % 2) * 0.35,
        drive: 'hat',
        fills: [
          {
            poly: blade([0.16 * u * s, 0.28 * u * s, 0.3 * u * s, 0.2 * u * s], 0.62 * u * s),
            col: k.accent,
            tip: shift(k.accent, 0.08),
            mat: 'petal',
          },
        ],
        inks: [
          line(
            [
              [0, 0.1 * u * s],
              [0, 0.42 * u * s],
            ],
            0.5,
          ),
        ],
      });
  },
};
export const TOPS = {
  sprout: (k, u, s) => {
    const st = k.add({
      id: 'stem',
      on: 'head',
      phi: 0,
      sink: 0.05,
      len: 0.34 * u * s,
      K: 3,
      f: 4,
      z: 1.2,
      ang: 4,
      curl: 12,
      drive: 'hat',
      fills: [{ poly: blade([0.045 * u, 0.04 * u, 0.035 * u], 0.34 * u * s), col: k.leaf }],
    });
    for (const d of [-1, 1])
      k.add({
        id: 'sproutleaf' + d,
        to: st,
        at: [0, 0.31 * u * s],
        ang: d * 58,
        curl: d * 26,
        len: 0.46 * u * s,
        K: 3,
        f: 4.5,
        z: 0.4 + d * 0.1,
        drive: 'hat',
        fills: [
          {
            poly: blade([0.03 * u, 0.15 * u * s, 0.14 * u * s, 0], 0.46 * u * s, { tip: 'point' }),
            col: k.leaf,
            tip: k.leafTip,
            mat: 'leaf',
          },
        ],
        inks: [
          line(
            [
              [0, 0.04 * u],
              [0, 0.34 * u * s],
            ],
            0.6,
          ),
        ],
        light: true,
      });
  },
  flower: (k, u, s) => {
    const st = k.add({
      id: 'stem',
      on: 'head',
      phi: 0,
      sink: 0.05,
      len: 0.5 * u * s,
      K: 4,
      f: 3,
      z: 1.2,
      curl: 18,
      drive: 'hat',
      fills: [{ poly: blade([0.04 * u, 0.035 * u, 0.035 * u], 0.5 * u * s), col: k.leaf }],
    });
    for (let i = 0; i < 5; i++)
      k.add({
        id: 'fp' + i,
        to: st,
        at: [0, 0.5 * u * s],
        ang: i * 72,
        len: 0.27 * u * s,
        K: 2,
        f: 7,
        z: 0.3 + i * 0.03,
        drive: 'hat',
        fills: [
          {
            poly: blade([0.06 * u, 0.13 * u * s, 0.12 * u * s], 0.27 * u * s),
            col: k.accent,
            tip: shift(k.accent, 0.07),
            mat: 'petal',
          },
        ],
      });
    k.add({
      id: 'fc',
      to: st,
      at: [0, 0.5 * u * s],
      ang: 0,
      len: 0.1,
      K: 1,
      z: 0.8,
      fills: [{ poly: ellipse(0, 0, 0.09 * u * s, 0.09 * u * s, 0.02), col: k.butter }],
    });
  },
  mushroom: (k, u, s) =>
    k.add({
      id: 'cap',
      on: 'head',
      phi: 0,
      sink: 0.36,
      len: 0.8 * u * s,
      K: 2,
      f: 5,
      z: 1.4,
      drive: 'hat',
      body: true,
      fills: [
        {
          poly: closedSpline(
            [
              [-1.22 * u * s, 0.02 * u],
              [-1.0 * u * s, 0.46 * u * s],
              [-0.45 * u * s, 0.78 * u * s],
              [0.12 * u * s, 0.84 * u * s],
              [0.72 * u * s, 0.66 * u * s],
              [1.16 * u * s, 0.28 * u * s],
              [1.24 * u * s, -0.02 * u],
              [0.7 * u * s, -0.1 * u],
              [0, -0.05 * u],
              [-0.7 * u * s, -0.1 * u],
            ],
            0.035,
          ),
          col: k.accent,
          tip: shift(k.accent, 0.06),
        },
        ...[
          [-0.62, 0.36, 0.17, 0.13],
          [0.0, 0.56, 0.2, 0.13],
          [0.6, 0.34, 0.17, 0.14],
          [-0.2, 0.16, 0.1, 0.07],
          [0.96, 0.12, 0.08, 0.07],
          [-0.98, 0.1, 0.07, 0.06],
        ].map(([x, y, a, b]) => ({ poly: ellipse(x * u * s, y * u * s, a * u * s, b * u * s, 0.025), col: k.cream })),
      ],
    }),
  horns: (k, u, s) =>
    k.pair(
      'horn',
      { phi: 40, sink: 0.1, depth: 0.2 },
      {
        len: 1.5 * u * s,
        K: 12,
        f: 14,
        front: true,
        ang: 26,
        curl: 430,
        tight: 1.1,
        rigid: true,
        fills: [
          {
            poly: blade([0.2 * u * s, 0.19 * u * s, 0.16 * u * s, 0.12 * u * s, 0.03 * u * s], 1.5 * u * s),
            col: k.horn,
            tip: shift(k.horn, 0.05),
            mat: 'horn',
          },
        ],
        inks: [0.18, 0.36, 0.54, 0.72, 0.9, 1.08].map((t) =>
          line(
            [
              [-0.17 * u * s * (1 - t / 2), t * u * s],
              [0.17 * u * s * (1 - t / 2), (t + 0.05) * u * s],
            ],
            0.5,
          ),
        ),
        light: false,
      },
    ),
  nubs: (k, u, s) =>
    k.pair(
      'horn',
      { phi: 30, sink: 0.08, depth: 0.15 },
      {
        len: 0.36 * u * s,
        K: 2,
        f: 16,
        front: true,
        ang: 14,
        curl: 16,
        rigid: true,
        fills: [
          {
            poly: blade([0.13 * u * s, 0.11 * u * s, 0.05 * u * s], 0.36 * u * s),
            col: k.horn,
            tip: shift(k.horn, 0.06),
            mat: 'horn',
          },
        ],
      },
    ),
  antlers: (k, u, s) =>
    k.pair(
      'horn',
      { phi: 30, sink: 0.06, depth: 0 },
      {
        len: 0.8 * u * s,
        K: 3,
        f: 14,
        ang: 26,
        curl: -26,
        rigid: true,
        fills: [
          {
            poly: closedSpline(
              [
                [0.055, 0],
                [0.06, 0.26],
                [0.13, 0.36],
                [0.3, 0.44],
                [0.36, 0.54],
                [0.26, 0.55],
                [0.09, 0.5],
                [0.07, 0.66],
                [0.12, 0.84],
                [0.05, 0.9],
                [-0.02, 0.7],
                [-0.05, 0.52],
                [-0.2, 0.62],
                [-0.27, 0.56],
                [-0.18, 0.42],
                [-0.07, 0.3],
                [-0.055, 0],
              ].map(([x, y]) => [x * u * s, y * u * s]),
              0.02,
            ),
            col: k.horn,
            tip: shift(k.horn, 0.06),
            mat: 'horn',
          },
        ],
      },
    ),
  unicorn: (k, u, s) =>
    k.add({
      id: 'horn',
      on: 'head',
      phi: 4,
      sink: 0.04,
      depth: 0.35,
      len: 0.75 * u * s,
      K: 3,
      f: 14,
      z: 1.3,
      ang: 8,
      curl: 10,
      rigid: true,
      fills: [
        {
          poly: blade([0.13 * u * s, 0.1 * u * s, 0.06 * u * s, 0], 0.75 * u * s, { tip: 'point' }),
          col: k.horn,
          tip: k.accent,
          mat: 'horn',
        },
      ],
      inks: [0.16, 0.32, 0.48].map((t) =>
        line(
          [
            [-0.11 * u * s, (t - 0.03) * u * s],
            [0.1 * u * s, (t + 0.05) * u * s],
          ],
          0.55,
        ),
      ),
    }),
  crystals: (k, u, s) => {
    for (const [i, [phi, l, w]] of [
      [-24, 0.5, 0.13],
      [22, 0.42, 0.12],
      [0, 0.72, 0.17],
    ].entries())
      k.add({
        id: 'cry' + i,
        on: 'head',
        phi,
        sink: 0.14,
        ang: phi * 0.9,
        len: l * u * s,
        K: 1,
        f: 16,
        z: 1.2 + i * 0.3,
        rigid: true,
        fills: [
          {
            poly: resample(
              [
                [w * 0.7, 0],
                [w, l * 0.6],
                [0, l],
                [-w, l * 0.6],
                [-w * 0.7, 0],
              ].map(([x, y]) => [x * u * s, y * u * s]),
              0.03,
            ),
            col: k.accent,
            tip: shift(k.accent, 0.12),
            mat: 'gem',
          },
          {
            poly: resample(
              [
                [w * 0.15, 0],
                [w * 0.3, l * 0.6],
                [0, l * 0.92],
                [-w * 0.75, l * 0.6],
                [-w * 0.6, 0],
              ].map(([x, y]) => [x * u * s, y * u * s]),
              0.03,
            ),
            col: shift(k.accent, 0.1),
            mat: 'gem',
          },
        ],
      });
  },
  flame: (k, u, s) => {
    k.add({
      id: 'flame',
      on: 'head',
      phi: 0,
      sink: 0.1,
      len: 0.95 * u * s,
      K: 5,
      f: 2.4,
      z: 1.2,
      drive: 'flame',
      noInk: false,
      fills: [
        {
          poly: closedSpline(
            [
              [0.26, 0],
              [0.36, 0.2],
              [0.3, 0.42],
              [0.36, 0.62, 1],
              [0.16, 0.56],
              [0.06, 0.96, 1],
              [-0.1, 0.6],
              [-0.26, 0.7, 1],
              [-0.3, 0.36],
              [-0.34, 0.16],
              [-0.24, 0],
            ].map(([x, y]) => [x * u * s, y * u * s]),
            0.02,
          ),
          col: k.accent,
          tip: shift(k.accent, 0.1, 1, 14),
          mat: 'glow',
        },
        {
          poly: closedSpline(
            [
              [0.14, 0.02],
              [0.2, 0.18],
              [0.1, 0.36],
              [0.02, 0.58, 1],
              [-0.1, 0.34],
              [-0.18, 0.16],
              [-0.12, 0.02],
            ].map(([x, y]) => [x * u * s, y * u * s]),
            0.02,
          ),
          col: k.butter,
          mat: 'glow',
        },
      ],
    });
  },
  antenna: (k, u, s) => {
    for (const d of [-1, 1]) {
      const st = k.add({
        id: 'ant' + d,
        on: 'head',
        phi: d * 20,
        sink: 0.04,
        len: 0.72 * u * s,
        K: 5,
        f: 2.6,
        z: -1.2,
        ang: d * 16,
        curl: d * 34,
        drive: 'hat',
        fills: [{ poly: blade([0.045 * u, 0.035 * u, 0.03 * u], 0.72 * u * s), col: k.skin }],
      });
      k.add({
        id: 'bulb' + d,
        to: st,
        at: [0, 0.72 * u * s],
        len: 0.1,
        K: 1,
        z: 0.4,
        fills: [{ poly: ellipse(0, 0.04 * u, 0.12 * u * s, 0.12 * u * s, 0.02), col: k.accent, mat: 'glow' }],
      });
    }
  },
  lure: (k, u, s) => {
    const st = k.add({
      id: 'lure',
      on: 'head',
      phi: 0,
      sink: 0.04,
      depth: 0.2,
      len: 1.05 * u * s,
      K: 7,
      f: 2.2,
      z: 1.2,
      ang: -14,
      curl: 150,
      drive: 'hat',
      fills: [{ poly: blade([0.055 * u, 0.045 * u, 0.035 * u, 0.03 * u], 1.05 * u * s), col: k.second }],
    });
    k.add({
      id: 'lamp',
      to: st,
      at: [0, 1.05 * u * s],
      len: 0.3 * u * s,
      K: 1,
      z: 0.4,
      lamp: true,
      fills: [
        {
          poly: blade([0.08 * u * s, 0.17 * u * s, 0.17 * u * s, 0.1 * u * s], 0.34 * u * s, { base: 'round' }),
          col: k.butter,
          tip: k.accent,
          mat: 'glow',
        },
      ],
    });
  },
  swirl: (k, u, s) =>
    k.add({
      id: 'swirl',
      on: 'head',
      phi: 0,
      sink: 0.2,
      len: 0.7 * u * s,
      K: 3,
      f: 4,
      z: 1.3,
      curl: 20,
      drive: 'hat',
      body: true,
      fills: [
        {
          poly: closedSpline(
            [
              [0.6, 0.0],
              [0.62, 0.16],
              [0.46, 0.25],
              [0.48, 0.38],
              [0.3, 0.46],
              [0.27, 0.58],
              [0.1, 0.84],
              [-0.02, 0.6],
              [-0.26, 0.52],
              [-0.3, 0.38],
              [-0.5, 0.32],
              [-0.48, 0.18],
              [-0.64, 0.12],
              [-0.58, 0],
            ].map(([x, y]) => [x * u * s, y * u * s]),
            0.025,
          ),
          col: k.accent,
          tip: shift(k.accent, 0.08),
          mat: 'glaze',
        },
      ],
      inks: [
        line(
          [
            [-0.46, 0.18],
            [0, 0.12],
            [0.48, 0.24],
          ].map(([x, y]) => [x * u * s, y * u * s]),
          0.7,
        ),
        line(
          [
            [-0.28, 0.38],
            [0.02, 0.32],
            [0.3, 0.45],
          ].map(([x, y]) => [x * u * s, y * u * s]),
          0.7,
        ),
      ],
    }),
  acorn: (k, u, s) => {
    const c = k.add({
      id: 'cap',
      on: 'head',
      phi: 0,
      sink: 0.42,
      len: 0.6 * u * s,
      K: 1,
      f: 7,
      z: 1.4,
      body: true,
      drive: 'hat',
      fills: [
        {
          poly: closedSpline(
            [
              [-1.02, 0.04],
              [-0.9, 0.36],
              [-0.48, 0.62],
              [0, 0.7],
              [0.48, 0.62],
              [0.9, 0.36],
              [1.02, 0.04],
              [0.55, -0.05],
              [0, 0.0],
              [-0.55, -0.05],
            ].map(([x, y]) => [x * u * s, y * u * s]),
            0.03,
          ),
          col: k.second,
          tip: shift(k.second, -0.04),
          mat: 'wood',
        },
      ],
      inks: [
        line(
          [
            [-0.92, 0.2],
            [0, 0.17],
            [0.92, 0.2],
          ].map(([x, y]) => [x * u * s, y * u * s]),
          0.6,
        ),
        line(
          [
            [-0.74, 0.4],
            [0, 0.38],
            [0.74, 0.4],
          ].map(([x, y]) => [x * u * s, y * u * s]),
          0.6,
        ),
      ],
    });
    k.add({
      id: 'capstem',
      to: c,
      at: [0, 0.68 * u * s],
      ang: 8,
      curl: 24,
      len: 0.2 * u * s,
      K: 2,
      f: 8,
      z: -0.3,
      fills: [{ poly: blade([0.06 * u, 0.05 * u, 0.06 * u], 0.2 * u * s), col: k.second }],
    });
  },
  tuft: (k, u, s) => {
    for (const [i, [phi, l, c]] of [
      [-16, 0.42, -30],
      [14, 0.4, 40],
      [0, 0.56, 16],
    ].entries())
      k.add({
        id: 'tuft' + i,
        on: 'head',
        phi,
        sink: 0.12,
        ang: phi,
        curl: c,
        len: l * u * s,
        K: 3,
        f: 4.5,
        z: 1 + i * 0.2,
        drive: 'hat',
        merge: false,
        rootOpen: 0.16 * u,
        fills: [
          {
            poly: blade([0.13 * u * s, 0.13 * u * s, 0.07 * u * s, 0], l * u * s, { tip: 'point' }),
            col: k.tuftc,
            tip: shift(k.tuftc, 0.05),
          },
        ],
      });
  },
  halo: (k, u, s) =>
    k.add({
      id: 'halo',
      on: 'head',
      phi: 0,
      sink: -0.34,
      len: 0.2 * u,
      K: 1,
      f: 9,
      z: 1.2,
      drive: 'float',
      fills: [
        { poly: ellipse(0, 0, 0.5 * u * s, 0.15 * u * s, 0.025), col: k.butter, mat: 'glow' },
        { poly: ellipse(0, 0.01, 0.33 * u * s, 0.075 * u * s, 0.025), col: k.skin, hole: true },
      ],
    }),
  cloudlet: (k, u, s) =>
    k.add({
      id: 'cloudlet',
      on: 'head',
      phi: 0,
      sink: -0.3,
      len: 0.4 * u * s,
      K: 1,
      f: 9,
      z: 1.2,
      drive: 'float',
      fills: [
        {
          poly: roughen(ellipse(0, 0.16 * u * s, 0.5 * u * s, 0.2 * u * s), 'scallop', 0.09 * u * s, 3),
          col: k.cream,
          mat: 'cloud',
        },
      ],
    }),
  crown: (k, u, s) =>
    k.add({
      id: 'crown',
      on: 'head',
      phi: 0,
      sink: 0.13,
      len: 0.4 * u * s,
      K: 1,
      f: 9,
      z: 1.3,
      drive: 'hat',
      body: true,
      fills: [
        {
          poly: closedSpline(
            [
              [-0.42, 0, 1],
              [-0.5, 0.36, 1],
              [-0.24, 0.18, 1],
              [0, 0.46, 1],
              [0.24, 0.18, 1],
              [0.5, 0.36, 1],
              [0.42, 0, 1],
              [0, -0.05],
            ].map(([x, y]) => [x * u * s, y * u * s]),
            0.025,
          ),
          col: k.butter,
          mat: 'metal',
        },
        { poly: ellipse(0, 0.1 * u * s, 0.06 * u * s, 0.07 * u * s, 0.02), col: k.accent, mat: 'gem' },
      ],
    }),
};

// ---- things on the body ------------------------------------------------------------------------------
// `b` is the body's half-width.
export const BACKS = {
  shell: (k, b, s) =>
    k.add({
      id: 'shell',
      on: 'body',
      at: [-0.55 * b, 0.5],
      depth: -0.7,
      ang: -14,
      len: 1.0 * b * s,
      K: 1,
      f: 8,
      z: -6,
      body: true,
      planar: true,
      fills: [
        { poly: ellipse(0, 0.35 * b * s, 0.78 * b * s, 0.74 * b * s), col: k.second, tip: k.accent, mat: 'glaze' },
      ],
      inks: [spiral(0, 0.35 * b * s, 0.62 * b * s, 2.1, 2.6, -1, 0.9)],
    }),
  wings: (k, b, s) =>
    k.wings(
      b,
      s,
      closedSpline(
        [
          [0, -0.1],
          [0.42, 0.1],
          [0.78, 0.62],
          [0.64, 1.12],
          [0.2, 1.16],
          [-0.14, 0.72],
          [-0.2, 0.2],
        ].map(([x, y]) => [x * b * s, y * b * s]),
        0.03,
      ),
      k.accent,
      k.second,
    ),
  batwings: (k, b, s) =>
    k.wings(
      b,
      s,
      closedSpline(
        [
          [0.06, 0],
          [0.3, 0.08],
          [0.42, 0.34, 1],
          [0.62, 0.4],
          [0.72, 0.72, 1],
          [0.8, 0.86],
          [0.7, 1.2, 1],
          [0.3, 1.12],
          [0, 0.7],
          [-0.1, 0.1],
        ].map(([x, y]) => [x * b * s, y * b * s]),
        0.025,
      ),
      k.second,
      k.accent,
    ),
  leafwings: (k, b, s) =>
    k.wings(
      b,
      s,
      blade([0.05 * b, 0.3 * b * s, 0.36 * b * s, 0.24 * b * s, 0], 1.25 * b * s, { tip: 'point' }),
      k.leaf,
      k.leafTip,
      'leaf',
    ),
  spikes: (k, b, s) => {
    for (const [i, t] of [0.24, 0.42, 0.6, 0.78].entries())
      k.add({
        id: 'spk' + i,
        on: 'body',
        at: ['edge', t],
        depth: -0.35,
        ang: -82 + t * 62,
        len: (0.3 + 0.12 * Math.sin(t * 5)) * b * s,
        K: 1,
        f: 12,
        z: -3.6 - i * 0.1,
        fills: [
          {
            poly: blade([0.17 * b * s, 0.13 * b * s, 0.04 * b * s], (0.32 + 0.12 * Math.sin(t * 5)) * b * s),
            col: k.accent,
            tip: shift(k.accent, 0.08),
          },
        ],
      });
  },
  mushrooms: (k, b, s) => {
    for (const [i, [t, q]] of [
      [0.5, 1],
      [0.7, 0.72],
      [0.34, 0.6],
    ].entries()) {
      const st = k.add({
        id: 'ms' + i,
        on: 'body',
        at: ['edge', t],
        depth: -0.3,
        ang: -62 + t * 40,
        len: 0.34 * b * s * q,
        K: 2,
        f: 7,
        z: -3.6 - i * 0.3,
        fills: [{ poly: blade([0.09 * b * q, 0.07 * b * q, 0.08 * b * q], 0.34 * b * s * q), col: k.cream }],
      });
      k.add({
        id: 'mc' + i,
        to: st,
        at: [0, 0.3 * b * s * q],
        ang: 6,
        len: 0.2 * b * q,
        K: 1,
        z: 0.3,
        fills: [
          {
            poly: closedSpline(
              [
                [-0.28, 0],
                [-0.2, 0.18],
                [0, 0.26],
                [0.2, 0.18],
                [0.28, 0],
                [0, -0.04],
              ].map(([x, y]) => [x * b * s * q, y * b * s * q]),
              0.02,
            ),
            col: k.accent,
          },
          { poly: ellipse(0.02 * b, 0.12 * b * s * q, 0.05 * b * q, 0.04 * b * q, 0.015), col: k.cream },
        ],
      });
    }
  },
  bud: (k, b, s) => {
    for (const [i, a] of [-42, 10, -16].entries())
      k.add({
        id: 'bud' + i,
        on: 'body',
        at: [-0.62 * b, 0.62],
        depth: -0.6,
        ang: a - 26,
        curl: -a * 0.9,
        len: 0.95 * b * s,
        K: 3,
        f: 5,
        z: -6 + i * 0.3,
        fills: [
          {
            poly: blade([0.14 * b * s, 0.34 * b * s, 0.36 * b * s, 0.18 * b * s, 0], 0.95 * b * s, { tip: 'point' }),
            col: k.accent,
            tip: shift(k.accent, 0.1),
            mat: 'petal',
          },
        ],
        inks: [
          line(
            [
              [0, 0.2 * b],
              [0.03 * b, 0.7 * b * s],
            ],
            0.5,
          ),
        ],
      });
  },
};
export const TAILS = {
  puff: (k, b, s) =>
    k.tail({
      len: 0.4 * b * s,
      K: 2,
      f: 5,
      ang: -76,
      fills: [
        {
          poly: roughen(
            ellipse(0, 0.2 * b * s, 0.27 * b * s, 0.27 * b * s),
            k.skinName === 'cloud' ? 'scallop' : 'tuft',
            0.05 * b * s,
            9,
          ),
          col: k.cream,
          mat: 'fuzz',
        },
      ],
    }),
  long: (k, b, s) =>
    k.tail({
      len: 1.7 * b * s,
      K: 8,
      f: 2.6,
      ang: -104,
      curl: 160,
      merge: true,
      fills: [
        {
          poly: blade([0.14 * b * s, 0.12 * b * s, 0.1 * b * s, 0.09 * b * s, 0.05 * b * s], 1.7 * b * s),
          col: k.skin,
          tip: k.second,
        },
      ],
    }),
  curl: (k, b, s) =>
    k.tail({
      len: 1.5 * b * s,
      K: 10,
      f: 5,
      ang: -70,
      curl: 420,
      tight: 1,
      fills: [
        {
          poly: blade([0.13 * b * s, 0.12 * b * s, 0.1 * b * s, 0.04 * b * s], 1.5 * b * s),
          col: k.skin,
          tip: k.second,
        },
      ],
    }),
  leaf: (k, b, s) =>
    k.tail({
      len: 1.6 * b * s,
      K: 6,
      f: 2.8,
      ang: -62,
      curl: 30,
      light: true,
      fills: [
        {
          poly: blade([0.05 * b, 0.1 * b * s, 0.38 * b * s, 0.46 * b * s, 0.32 * b * s, 0], 1.6 * b * s, {
            tip: 'point',
          }),
          col: k.leaf,
          tip: k.leafTip,
          mat: 'leaf',
        },
      ],
      inks: [
        line(
          [
            [0, 0.05 * b],
            [0, 1.38 * b * s],
          ],
          0.9,
        ),
        ...[0.5, 0.75, 1.0].flatMap((t) =>
          [-1, 1].map((d) =>
            line(
              [
                [0, t * b * s],
                [d * 0.28 * b * s, (t + 0.26) * b * s],
              ],
              0.55,
            ),
          ),
        ),
      ],
    }),
  fish: (k, b, s) =>
    k.tail({
      len: 1.2 * b * s,
      K: 5,
      f: 3,
      ang: -84,
      curl: 20,
      fills: [
        {
          poly: closedSpline(
            [
              [0.12, 0],
              [0.1, 0.4],
              [0.24, 0.72],
              [0.52, 1.02, 1],
              [0.12, 0.98],
              [0, 0.88],
              [-0.12, 0.98],
              [-0.52, 1.02, 1],
              [-0.24, 0.72],
              [-0.1, 0.4],
              [-0.12, 0],
            ].map(([x, y]) => [x * b * s, y * 1.1 * b * s]),
            0.025,
          ),
          col: k.skin,
          tip: k.accent,
        },
      ],
      inks: [
        line(
          [
            [0.08 * b, 0.7 * b * s],
            [0.3 * b * s, 0.98 * b * s],
          ],
          0.55,
        ),
        line(
          [
            [-0.08 * b, 0.7 * b * s],
            [-0.3 * b * s, 0.98 * b * s],
          ],
          0.55,
        ),
      ],
    }),
  lizard: (k, b, s) =>
    k.tail({
      len: 1.25 * b * s,
      K: 5,
      f: 3.2,
      ang: -112,
      curl: 66,
      merge: true,
      fills: [
        {
          poly: blade([0.4 * b * s, 0.3 * b * s, 0.19 * b * s, 0.1 * b * s, 0.03 * b * s], 1.25 * b * s),
          col: k.skin,
          tip: k.skin,
        },
      ],
    }),
  fox: (k, b, s) =>
    k.tail({
      len: 1.55 * b * s,
      K: 6,
      f: 2.5,
      ang: -88,
      curl: 74,
      fills: [
        {
          poly: roughen(
            blade([0.1 * b * s, 0.26 * b * s, 0.4 * b * s, 0.34 * b * s, 0], 1.55 * b * s, { tip: 'point' }),
            'tuft',
            0.05 * b * s,
            7,
          ),
          col: k.skin,
          tip: k.cream,
          mix: [0.62, 0.72],
          mat: 'fuzz',
        },
      ],
    }),
  flame: (k, b, s) =>
    k.tail({
      len: 1.1 * b * s,
      K: 5,
      f: 2.6,
      ang: -70,
      curl: 40,
      fills: [
        {
          poly: closedSpline(
            [
              [0.12, 0],
              [0.26, 0.3],
              [0.3, 0.56, 1],
              [0.16, 0.6],
              [0.06, 1.1, 1],
              [-0.12, 0.68],
              [-0.26, 0.74, 1],
              [-0.26, 0.36],
              [-0.1, 0],
            ].map(([x, y]) => [x * b * s, y * b * s]),
            0.02,
          ),
          col: k.accent,
          tip: k.butter,
          mat: 'glow',
        },
      ],
    }),
  star: (k, b, s) => {
    const st = k.tail({
      len: 0.95 * b * s,
      K: 6,
      f: 2.4,
      ang: -86,
      curl: 96,
      merge: true,
      fills: [{ poly: blade([0.07 * b, 0.05 * b, 0.045 * b], 0.95 * b * s), col: k.skin }],
    });
    k.add({
      id: 'tailstar',
      to: st,
      at: [0, 0.98 * b * s],
      ang: 0,
      len: 0.2,
      K: 1,
      z: 0.4,
      fills: [{ poly: star(0, 0.06 * b, 0.27 * b * s, 5, 0.55), col: k.butter, mat: 'glow' }],
    });
  },
  ribbon: (k, b, s) => {
    for (const d of [0, 1])
      k.tail({
        id: 'tail' + d,
        len: 1.4 * b * s,
        K: 8,
        f: 1.8,
        ang: -70 - d * 34,
        curl: 40 + d * 40,
        flop: 0.4,
        z: -8 - d * 0.4,
        fills: [
          {
            poly: blade([0.06 * b, 0.12 * b * s, 0.14 * b * s, 0.1 * b * s, 0], 1.4 * b * s, { tip: 'point' }),
            col: k.accent,
            tip: k.second,
            mat: 'petal',
          },
        ],
      });
  },
};
export const NECKS = {
  mane: (k, b, s, hu, y, w) => {
    if (k.onePiece) {
      k.add({
        id: 'mane',
        on: 'body',
        at: [0, y],
        len: 0.2 * b,
        K: 1,
        f: 9,
        z: 2,
        body: true,
        fills: [
          {
            poly: roughen(
              closedSpline(
                [
                  [-w * 1.08, 0.03],
                  [-w * 0.95, -0.24 * b * s],
                  [0, -0.42 * b * s],
                  [w * 0.95, -0.24 * b * s],
                  [w * 1.08, 0.03],
                  [w * 0.6, 0.1 * b],
                  [0, 0.02],
                  [-w * 0.6, 0.1 * b],
                ],
                0.03,
              ),
              'tuft',
              0.09 * b,
              11,
            ),
            col: k.second,
            tip: shift(k.second, 0.04),
            mat: 'fuzz',
          },
        ],
      });
      return;
    }
    const ring = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      ring.push([Math.cos(a) * hu * 1.2 * s, Math.sin(a) * hu * 1.08 * s]);
    }
    k.add({
      id: 'mane',
      on: 'head',
      phi: 0,
      center: true,
      len: 0.3,
      K: 1,
      f: 5,
      z: -2.2,
      body: true,
      drive: 'hat',
      fills: [
        {
          poly: roughen(closedSpline(ring, 0.035), 'tuft', 0.15 * hu, 11),
          col: k.second,
          tip: shift(k.second, 0.05),
          mat: 'fuzz',
        },
      ],
    });
  },
  scarf: (k, b, s, u, y, w) => {
    const t = 0.15 * b * s;
    k.add({
      id: 'scarf',
      on: 'body',
      at: [0, y],
      len: 0.2 * b,
      K: 1,
      f: 9,
      z: 2,
      body: true,
      fills: [
        {
          poly: closedSpline(
            [
              [-w * 1.02, 0.02],
              [-w * 0.95, -t * 0.7],
              [-w * 0.4, -t * 1.5],
              [w * 0.4, -t * 1.5],
              [w * 0.95, -t * 0.7],
              [w * 1.02, 0.02],
              [w * 0.95, t * 0.9],
              [w * 0.4, t * 0.3],
              [-w * 0.4, t * 0.3],
              [-w * 0.95, t * 0.9],
            ],
            0.03,
          ),
          col: k.accent,
          mat: 'knit',
        },
      ],
    });
    k.add({
      id: 'scarfend',
      on: 'body',
      at: [-0.5 * w, y - 0.03],
      ang: -170,
      curl: -10,
      len: 0.72 * b * s,
      K: 5,
      f: 2.4,
      flop: 0.5,
      z: 2.4,
      fills: [
        {
          poly: blade([0.13 * b, 0.15 * b * s, 0.17 * b * s], 0.72 * b * s, { tip: 'round' }),
          col: k.accent,
          tip: k.accent,
          mat: 'knit',
        },
      ],
      inks: [
        line(
          [
            [-0.13 * b, 0.55 * b * s],
            [0.13 * b, 0.55 * b * s],
          ],
          0.7,
        ),
      ],
    });
  },
  leaves: (k, b, s, u, y, w) => {
    for (const [i, a] of [-150, 150, -178, 122, -122].entries())
      k.add({
        id: 'cl' + i,
        on: 'body',
        at: [Math.sin(a * D) * 0.6 * w, y + 0.02],
        depth: 0.2,
        ang: a,
        len: 0.6 * b * s,
        K: 2,
        f: 6,
        z: 1.6 + i * 0.12,
        light: true,
        fills: [
          {
            poly: blade([0.06 * b, 0.19 * b * s, 0.18 * b * s, 0], 0.6 * b * s, { tip: 'point' }),
            col: k.leaf,
            tip: k.leafTip,
            mat: 'leaf',
          },
        ],
        inks: [
          line(
            [
              [0, 0.05 * b],
              [0, 0.44 * b * s],
            ],
            0.55,
          ),
        ],
      });
  },
  bow: (k, b, s, u, y) => {
    for (const d of [-1, 1])
      k.add({
        id: 'bow' + d,
        on: 'body',
        at: [0, y - 0.03],
        depth: 0.75,
        ang: d * 86,
        len: 0.42 * b * s,
        K: 2,
        f: 6,
        z: 2.2,
        fills: [{ poly: blade([0.08 * b, 0.22 * b * s, 0.24 * b * s], 0.42 * b * s), col: k.accent, mat: 'petal' }],
        inks: [
          line(
            [
              [0, 0.06 * b],
              [0, 0.22 * b * s],
            ],
            0.6,
          ),
        ],
      });
    k.add({
      id: 'bowk',
      on: 'body',
      at: [0, y - 0.03],
      depth: 0.75,
      len: 0.1,
      K: 1,
      f: 9,
      z: 2.6,
      fills: [{ poly: ellipse(0, 0, 0.1 * b, 0.11 * b, 0.02), col: k.accent }],
    });
  },
};

// ---- limbs: drawn pointing "down" the axis (root at y = 0, hand or sole at y = len) ---------------------
// Returned as {len, width, poly, inks, col, tip}. +x is the way the creature faces.
export const ARMS = {
  nub: (k, l, w) => ({ poly: blade([w, w * 1.05, w * 1.05, w * 0.8], l), inks: [] }),
  mitten: (k, l, w) => ({
    poly: closedSpline(
      [
        [w * 0.9, 0],
        [w, l * 0.4],
        [w * 1.02, l * 0.62],
        [w * 1.75, l * 0.68],
        [w * 1.7, l * 0.86],
        [w * 1.0, l * 0.9],
        [w * 0.4, l],
        [-w * 0.6, l * 0.97],
        [-w * 1.15, l * 0.75],
        [-w * 1.0, l * 0.4],
        [-w * 0.9, 0],
      ],
      0.02,
    ),
    inks: [],
  }),
  paw: (k, l, w) => ({
    poly: closedSpline(
      [
        [w * 0.85, 0],
        [w, l * 0.4],
        [w * 1.12, l * 0.8],
        [w * 0.95, l * 0.97],
        [w * 0.45, l],
        [w * 0.2, l * 0.96],
        [0, l * 1.03],
        [-w * 0.3, l * 0.97],
        [-w * 0.6, l],
        [-w * 1.1, l * 0.94],
        [-w * 1.1, l * 0.75],
        [-w, l * 0.4],
        [-w * 0.85, 0],
      ],
      0.018,
    ),
    inks: [
      line(
        [
          [w * 0.32, l * 0.97],
          [w * 0.36, l * 0.86],
        ],
        0.6,
      ),
      line(
        [
          [-w * 0.3, l * 0.98],
          [-w * 0.28, l * 0.86],
        ],
        0.6,
      ),
    ],
  }),
  claw: (k, l, w) => ({
    poly: closedSpline(
      [
        [w * 0.9, 0],
        [w * 1.05, l * 0.45],
        [w * 1.15, l * 0.85],
        [w * 0.8, l * 0.97],
        [-w * 0.7, l * 0.97],
        [-w * 1.1, l * 0.85],
        [-w, l * 0.4],
        [-w * 0.9, 0],
      ],
      0.02,
    ),
    inks: [],
    extra: [-0.7, 0, 0.7].map((x) => ({
      poly: closedSpline(
        [
          [w * (x + 0.3), l * 0.9],
          [w * x, l * 1.14, 1],
          [w * (x - 0.3), l * 0.9],
        ],
        0.014,
      ),
      col: k.horn,
      ink: true,
    })),
  }),
  leaf: (k, l, w) => ({
    poly: blade([w * 0.5, w * 1.2, w * 1.6, w * 1.2, 0], l * 1.15, { tip: 'point' }),
    inks: [
      line(
        [
          [0, 0.1 * l],
          [0, l * 0.95],
        ],
        0.7,
      ),
    ],
    col: k.leaf,
    tip: k.leafTip,
    mat: 'leaf',
  }),
  fin: (k, l, w) => ({
    poly: closedSpline(
      [
        [w * 0.8, 0],
        [w * 1.3, l * 0.5],
        [w * 0.9, l * 0.96],
        [-w * 0.3, l * 1.02],
        [-w * 1.5, l * 0.72],
        [-w * 1.2, l * 0.3],
        [-w * 0.8, 0],
      ],
      0.02,
    ),
    inks: [
      line(
        [
          [w * 0.2, l * 0.92],
          [w * 0.1, l * 0.66],
        ],
        0.5,
      ),
      line(
        [
          [-w * 0.6, l * 0.9],
          [-w * 0.45, l * 0.66],
        ],
        0.5,
      ),
    ],
  }),
  noodle: (k, l, w) => ({
    len: l * 1.35,
    poly: blade([w * 0.62, w * 0.55, w * 0.55, w * 0.85, w * 0.7], l * 1.35),
    inks: [],
  }),
  wing: (k, l, w) => ({
    poly: closedSpline(
      [
        [w * 0.9, 0],
        [w * 1.5, l * 0.45],
        [w * 1.2, l * 0.95],
        [w * 0.5, l * 0.9],
        [w * 0.3, l * 1.08],
        [-w * 0.3, l * 0.92],
        [-w * 0.8, l * 1.0],
        [-w * 1.1, l * 0.72],
        [-w * 1.4, l * 0.7],
        [-w * 1.1, l * 0.3],
        [-w * 0.8, 0],
      ],
      0.02,
    ),
    inks: [
      line(
        [
          [w * 0.35, l * 0.9],
          [w * 0.3, l * 0.66],
        ],
        0.5,
      ),
      line(
        [
          [-w * 0.4, l * 0.9],
          [-w * 0.35, l * 0.66],
        ],
        0.5,
      ),
    ],
  }),
};
export const LEGS = {
  stub: (k, l, w) => ({
    poly: closedSpline(
      [
        [w, 0],
        [w * 1.02, l * 0.5],
        [w * 1.45, l * 0.72],
        [w * 1.62, l * 0.9],
        [w * 1.2, l],
        [0, l],
        [-w * 1.0, l],
        [-w * 1.18, l * 0.86],
        [-w * 1.02, l * 0.5],
        [-w, 0],
      ],
      0.02,
    ),
    inks: [
      line(
        [
          [w * 1.05, l * 0.98],
          [w * 1.0, l * 0.86],
        ],
        0.6,
      ),
      line(
        [
          [w * 0.55, l * 0.99],
          [w * 0.5, l * 0.86],
        ],
        0.6,
      ),
    ],
  }),
  paw: (k, l, w) => ({
    poly: closedSpline(
      [
        [w * 1.1, 0],
        [w * 1.0, l * 0.45],
        [w * 1.5, l * 0.64],
        [w * 1.85, l * 0.82],
        [w * 1.7, l * 0.98],
        [w * 1.2, l],
        [-w * 0.9, l],
        [-w * 1.25, l * 0.86],
        [-w * 1.1, l * 0.5],
        [-w * 1.1, 0],
      ],
      0.02,
    ),
    inks: [
      line(
        [
          [w * 1.3, l * 0.98],
          [w * 1.22, l * 0.82],
        ],
        0.65,
      ),
      line(
        [
          [w * 0.75, l * 0.99],
          [w * 0.7, l * 0.82],
        ],
        0.65,
      ),
    ],
  }),
  boot: (k, l, w) => ({
    poly: closedSpline(
      [
        [w, 0],
        [w * 1.05, l * 0.52],
        [w * 1.9, l * 0.66],
        [w * 2.05, l * 0.9],
        [w * 1.7, l],
        [-w * 1.1, l],
        [-w * 1.25, l * 0.6],
        [-w, 0],
      ],
      0.02,
    ),
    inks: [
      line(
        [
          [w * 1.1, l * 0.46],
          [-w * 1.15, l * 0.46],
        ],
        0.8,
      ),
    ],
    tipSharp: 0.46,
    tip: k.accent,
  }),
  hoof: (k, l, w) => ({
    poly: closedSpline(
      [
        [w * 0.95, 0],
        [w * 0.8, l * 0.55],
        [w * 1.0, l * 0.74],
        [w * 1.2, l],
        [0, l],
        [-w * 0.95, l],
        [-w * 0.95, l * 0.74],
        [-w * 0.8, l * 0.55],
        [-w * 0.95, 0],
      ],
      0.02,
    ),
    inks: [
      line(
        [
          [w * 0.95, l * 0.74],
          [-w * 0.92, l * 0.74],
        ],
        0.7,
      ),
    ],
    tipSharp: 0.74,
    tip: k.horn,
  }),
  bird: (k, l, w) => ({
    poly: closedSpline(
      [
        [w * 0.36, 0],
        [w * 0.34, l * 0.72],
        [w * 1.7, l * 0.88],
        [w * 1.75, l],
        [w * 0.8, l * 0.96],
        [w * 0.3, l],
        [-w * 0.3, l * 0.95],
        [-w * 1.1, l],
        [-w * 1.1, l * 0.9],
        [-w * 0.36, l * 0.74],
        [-w * 0.36, 0],
      ],
      0.016,
    ),
    inks: [],
    col: k.horn,
    tip: k.horn,
  }),
  root: (k, l, w) => ({
    poly: closedSpline(
      [
        [w * 0.95, 0],
        [w * 0.8, l * 0.5],
        [w * 1.4, l * 0.8],
        [w * 1.95, l, 1],
        [w * 0.9, l * 0.95],
        [w * 0.4, l, 1],
        [-w * 0.1, l * 0.93],
        [-w * 0.6, l, 1],
        [-w * 0.8, l * 0.92],
        [-w * 1.7, l, 1],
        [-w * 1.1, l * 0.74],
        [-w * 0.85, l * 0.45],
        [-w * 0.95, 0],
      ],
      0.02,
    ),
    inks: [
      line(
        [
          [w * 0.1, l * 0.3],
          [w * 0.2, l * 0.7],
        ],
        0.5,
      ),
    ],
  }),
};

// ---- a part the record describes by itself -------------------------------------------------------------
// { on:'head'|'body', at:degrees, len, widths:[root..tip], curl, color, both, count, spread, tip:'round'|'point', mat, behind, wobble }
// Lengths and widths are in half-widths of the head or body. This is the escape hatch from the catalogue.
const TIPS = {
  // something on the end of a self-described part, drawn around (0, 0)
  ball: (r) => ellipse(0, 0, r, r, 0.02),
  star: (r) => star(0, 0, r * 1.35, 5, 0.5),
  diamond: (r) => [
    [0, -1.3 * r],
    [0.85 * r, 0],
    [0, 1.3 * r],
    [-0.85 * r, 0],
  ],
  heart: (r) =>
    closedSpline(
      [
        [0, -r, 1],
        [r, 0.1 * r],
        [0.9 * r, 0.75 * r],
        [0.45 * r, 0.95 * r],
        [0, 0.55 * r, 1],
        [-0.45 * r, 0.95 * r],
        [-0.9 * r, 0.75 * r],
        [-r, 0.1 * r],
      ],
      0.02,
    ),
};
export function own(k, o, i, hu, bu) {
  const onBody = o.on === 'body',
    onFace = o.on === 'face',
    u = onBody ? bu : hu,
    w = (Array.isArray(o.widths) && o.widths.length > 1 ? o.widths : [0.2, 0.2, 0.1])
      .slice(0, 9)
      .map((v) => clamp(+v || 0, 0, 1.2) * u);
  const len = clamp(+o.len || 0.6, 0.12, 2.4) * u,
    at = clamp(+o.at || 0, -180, 180),
    curl = clamp(+o.curl || 0, -600, 600),
    n = clamp(Math.round(o.count || 1), 1, 9);
  const col = o.color ? k.house(hex(o.color)) : k.accent,
    tipc = o.tipColor ? k.house(hex(o.tipColor)) : shift(col, 0.06);
  const mat = MAT[o.mat] ? o.mat : 'petal',
    wob = clamp(o.wobble ?? 0.5, 0, 1),
    front = onFace || o.behind === false,
    step = n > 1 ? clamp(+o.spread || 25 * (n - 1), 4, 340) / (n - 1) : 0; // `spread` is the whole fan, first part to last
  const fills = [
    {
      poly: blade(w, len, { tip: o.tip === 'point' ? 'point' : 'round' }),
      col,
      tip: TIPS[o.tip] ? shift(col, 0.03) : tipc,
      mat,
    },
  ];
  if (TIPS[o.tip]) {
    const r = clamp((+o.tipSize || 0.16) * u, 0.02, 0.3);
    fills.push({
      poly: TIPS[o.tip](r).map(([x, y]) => [x, y + len]),
      col: tipc,
      tip: tipc,
      mat: MAT[o.tipMat] ? o.tipMat : 'smooth',
      ink: true,
    });
  }
  const base = {
    len,
    K: clamp(Math.round(3 + Math.abs(curl) / 45), 2, 12),
    f: lerp(12, 2.2, wob),
    fills,
    drive: 'hat',
    rigid: wob < 0.12,
  };
  for (let j = 0; j < n; j++) {
    const a = at + (j - (n - 1) / 2) * step;
    for (const m of o.both ? [1, -1] : [1]) {
      const spec = {
        ...base,
        id: `own${i}_${j}_${m}`,
        on: onBody ? 'body' : 'head',
        ang: (onFace ? 180 - a : a) * m,
        curl: (onFace ? -curl : curl) * m,
        z: (front ? 1.5 : -1.8) + j * 0.12,
        depth: onFace ? 0.9 : front ? 0.2 : -0.1,
      };
      if (onFace) {
        spec.onFace = true;
        spec.sideways = (o.both ? 0.14 : 0) * m;
      } else if (onBody) spec.at = ['angle', a * m];
      else {
        spec.phi = a * m;
        spec.sink = 0.08;
      }
      k.add(spec);
    }
  }
}
export { line, spiral, evenCurl };
