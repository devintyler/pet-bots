// The stage: a corner of a wood at the foot of an old tree. Everything is drawn with the same ink-and-wash
// Drawings as the creatures, then baked into a few big meshes that sway in the wind.
import * as THREE from 'three';
import {
  clamp,
  lerp,
  smooth,
  rng,
  hex,
  shift,
  mix3,
  closedSpline,
  openSpline,
  roughen,
  resample,
  towardHue,
  TAU,
} from './geom.js';
import { Drawing, Ribbon } from './drawing.js';
import { MAT, blade, ellipse, line } from './parts.js';
import { inkMaterial, depthMaterial, LIGHT, LIGHTING } from './shader.js';

const INK = [0.018, 0.035, 0.05],
  INKB = [0.05, 0.028, 0.03];
// a drawing from a list of shapes: {poly, col, tip, mat, len, x, y, deg, curl, z, inks, K}
export function draw(shapes, { ink = INK, w = 1, cell } = {}) {
  const d = new Drawing();
  d.pal = { ink };
  d.inkW = 0.0125 * w;
  d.scaleRef = 1;
  shapes.forEach((s, i) => {
    const rb = new Ribbon(s.len || 1, s.K || 1).pose(s.x || 0, s.y || 0, s.deg || 0, s.curl || 0);
    d.parts.push({
      id: i,
      rb,
      z: (s.z ?? i) * 1.2,
      cls: 3,
      big: !!s.big,
      body: true,
      rootOpen: s.open || 0,
      light: s.light,
      fills: [
        { poly: s.poly, col: s.col, tip: s.tip || s.col, mat: MAT[s.mat] || MAT.smooth },
        ...(s.over || []).map((o) => ({ ...o, mat: MAT[o.mat] || MAT.smooth })),
      ],
      inks: s.inks || [],
    });
  });
  d.compile();
  d.write(1);
  return d;
}
// many drawings -> one mesh
export class Bake {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.rest = [];
    this.col = [];
    this.mat = [];
    this.sway = [];
    this.pieces = [];
    this.n = 0;
  }
  add(d, x, y, z, s = 1, { flip = false, loose = 0, tint = null, dim = 1, top = false } = {}) {
    const g = d.geo.attributes,
      f = flip ? -1 : 1,
      p = g.position.array,
      m = g.aNrm.array,
      r = g.aRest.array,
      c = g.aCol.array,
      a = g.aMat.array,
      off = Math.abs(Math.sin(x * 12.9 + z * 78.2)) * 7;
    for (let i = 0; i < d.nv; i++) {
      const px = p[3 * i] * f * s,
        py = p[3 * i + 1] * s;
      this.pos.push(x + px, y + py, z + p[3 * i + 2] * s);
      this.nrm.push(m[2 * i] * f, m[2 * i + 1]);
      this.rest.push(r[4 * i] + off, r[4 * i + 1], r[4 * i + 2] * s, r[4 * i + 3]);
      const t = tint && !r[4 * i + 3] ? tint : [1, 1, 1];
      this.col.push(c[3 * i] * dim * t[0], c[3 * i + 1] * dim * t[1], c[3 * i + 2] * dim * t[2]);
      this.mat.push(a[4 * i], a[4 * i + 1], a[4 * i + 2], a[4 * i + 3]);
      this.sway.push(x, z, top ? 0.9 - py * 0.2 : Math.max(0, py), loose);
    }
    this.pieces.push({ z, first: this.n, index: d.geo.index.array });
    this.n += d.nv;
    return this;
  }
  mesh(uniforms, far = false) {
    const idx = [];
    for (const p of this.pieces.sort((a, b) => b.z - a.z)) for (const i of p.index) idx.push(i + p.first); // nearest first, so the graphics card can skip what is hidden
    const g = new THREE.BufferGeometry(),
      F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.pos, 3));
    g.setAttribute('aNrm', F(this.nrm, 2));
    g.setAttribute('aRest', F(this.rest, 4));
    g.setAttribute('aCol', F(this.col, 3));
    g.setAttribute('aMat', F(this.mat, 4));
    g.setAttribute('aSway', F(this.sway, 4));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, inkMaterial(false, uniforms, true, far));
    m.frustumCulled = false;
    return m;
  }
}

// ---- things that grow ------------------------------------------------------------------------------------------------
export const G = {
  deep: hex('#3f6b3c'),
  mid: hex('#5f9148'),
  lite: hex('#8fb95a'),
  moss: hex('#6f9145'),
  teal: hex('#3d7268'),
  bark: hex('#7a5a45'),
  barkL: hex('#9a7557'),
  stone: hex('#8d8f98'),
  cream: hex('#f4ead2'),
  dirt: hex('#b08f66'),
};
export const plants = {
  tuft: (r, h = 0.24, n = 5) =>
    draw(
      Array.from({ length: n }, (_, i) => {
        const a = lerp(-34, 34, n > 1 ? i / (n - 1) : 0.5) + (r() - 0.5) * 14,
          l = h * (0.65 + r() * 0.55) * (1 - Math.abs(a) / 120),
          c = mix3(G.mid, G.lite, r());
        return {
          poly: blade([0.018, 0.021, 0.015, 0], l, { tip: 'point', step: 0.035 }),
          len: l,
          K: 3,
          deg: a * 0.55,
          curl: a * 1.0,
          x: a * 0.0008,
          z: i % 2 ? i : -i,
          col: shift(c, -0.12),
          tip: shift(c, 0.06),
        };
      }),
      { w: 0.62 },
    ),
  fern: (r, h = 0.6) =>
    draw(
      Array.from({ length: 6 }, (_, i) => {
        const a = lerp(-62, 62, i / 5) + (r() - 0.5) * 10,
          l = h * (1 - Math.abs(a) / 170) * (0.85 + r() * 0.3),
          R = [],
          L = [],
          n = 8;
        for (let k = 0; k < n; k++) {
          const t = 0.12 + (0.84 * k) / n,
            w = 0.13 * h * Math.sin(Math.PI * (0.22 + 0.74 * t)) * 1.35;
          R.push([0.012, l * t], [w, l * (t + 0.075), 1]);
          L.unshift([-w, l * (t + 0.075), 1], [-0.012, l * t]);
        }
        return {
          poly: closedSpline([[0.01, 0], ...R, [0, l, 1], ...L, [-0.01, 0]], 0.03),
          len: l,
          K: 5,
          deg: a * 0.6,
          curl: a * 0.95,
          z: 3 - Math.abs(i - 2.5),
          col: shift(G.deep, -0.02),
          tip: G.mid,
          mat: 'leaf',
          inks: [
            line(
              [
                [0, 0],
                [0, l * 0.92],
              ],
              0.5,
            ),
          ],
          light: true,
        };
      }),
      { w: 0.62 },
    ),
  broad: (r, h = 0.45) =>
    draw(
      Array.from({ length: 5 }, (_, i) => {
        const a = lerp(-70, 70, i / 4) + (r() - 0.5) * 12,
          l = h * (1.05 - Math.abs(a) / 200);
        return {
          poly: blade([0.02, (0.09 * h) / 0.45, (0.12 * h) / 0.45, (0.08 * h) / 0.45, 0], l, { tip: 'point' }),
          len: l,
          K: 4,
          deg: a * 0.7,
          curl: a * 0.7,
          z: 3 - Math.abs(i - 2),
          col: G.teal,
          tip: shift(G.teal, 0.12, 1, -20),
          mat: 'leaf',
          inks: [
            line(
              [
                [0, 0.02],
                [0, l * 0.86],
              ],
              0.7,
            ),
            ...[0.35, 0.55].flatMap((t) =>
              [-1, 1].map((d) =>
                line(
                  [
                    [0, l * t],
                    [(d * 0.07 * h) / 0.45, l * (t + 0.16)],
                  ],
                  0.45,
                ),
              ),
            ),
          ],
          light: true,
        };
      }),
      { w: 0.75 },
    ),
  daisy: (r, col = '#fbf3e2', h = 0.3) => flower(r, h, hex(col), hex('#f6c14c'), 9, 0.074, 0.0175),
  bell: (r, col = '#8f8fe0', h = 0.36) => {
    const c = hex(col),
      s = [{ poly: blade([0.01, 0.009, 0.007], h, {}), len: h, K: 4, deg: -4, curl: 74, col: G.deep, tip: G.mid }];
    for (let i = 0; i < 4; i++) {
      const t = 0.5 + i * 0.16,
        a = -4 + 74 * t,
        x = Math.sin((a * 0.5 * Math.PI) / 180) * h * t,
        y = Math.cos((a * 0.5 * Math.PI) / 180) * h * t,
        k = 1 - i * 0.12;
      s.push({
        x: x + 0.012,
        y: y - 0.005,
        deg: 168 + i * 4,
        len: 0.09 * k,
        poly: closedSpline(
          [
            [0.016, 0],
            [0.034, 0.045],
            [0.052, 0.088, 1],
            [0.022, 0.078],
            [0, 0.094, 1],
            [-0.022, 0.078],
            [-0.052, 0.088, 1],
            [-0.034, 0.045],
            [-0.016, 0],
          ].map(([p, q]) => [p * k, q * k]),
          0.016,
        ),
        col: shift(c, 0.04),
        tip: shift(c, -0.06),
        mat: 'petal',
      });
    }
    s.push({
      poly: blade([0.012, 0.026, 0], h * 0.55, { tip: 'point' }),
      len: h * 0.55,
      K: 3,
      deg: -18,
      curl: -34,
      col: G.deep,
      tip: G.mid,
      z: -1,
    });
    return draw(s, { w: 0.6 });
  },
  clover: (r) => {
    const sh = [];
    for (let k = 0; k < 4; k++) {
      const x = (r() - 0.5) * 0.2,
        h = 0.05 + r() * 0.05,
        a = r() * 60,
        c = shift(G.mid, (r() - 0.5) * 0.08);
      sh.push({ x, poly: blade([0.006, 0.006, 0.006], h, {}), len: h, col: G.deep, tip: G.mid, z: k });
      for (let i = 0; i < 3; i++)
        sh.push({
          x,
          y: h,
          deg: a + i * 120,
          len: 0.045,
          z: k + 0.4,
          poly: blade([0.006, 0.02, 0.026, 0.014], 0.045, { step: 0.016 }),
          col: shift(c, -0.05),
          tip: shift(c, 0.07),
          mat: 'leaf',
        });
    }
    return draw(sh, { w: 0.5 });
  },
  poppy: (r, col = '#e8764f', h = 0.32) => flower(r, h, hex(col), hex('#54304a'), 5, 0.078, 0.036),
  mushroom: (r, col = '#d9694f', h = 0.2) => {
    const c = hex(col),
      w = h * (0.62 + r() * 0.2);
    return draw(
      [
        {
          poly: blade([0.24 * h, 0.17 * h, 0.17 * h], h * 0.8, { base: 'round' }),
          len: h,
          col: shift(G.cream, -0.1),
          tip: G.cream,
        },
        {
          y: h * 0.66,
          len: h * 0.6,
          big: false,
          poly: closedSpline(
            [
              [-w, 0],
              [-w * 0.74, h * 0.34],
              [0, h * 0.52],
              [w * 0.74, h * 0.34],
              [w, 0],
              [w * 0.5, -h * 0.07],
              [-w * 0.5, -h * 0.07],
            ],
            0.022,
          ),
          col: shift(c, -0.05),
          tip: shift(c, 0.07),
          over: [
            [-0.42, 0.22, 0.14],
            [0.1, 0.34, 0.15],
            [0.55, 0.14, 0.11],
          ].map(([x, y, q]) => ({ poly: ellipse(x * w, y * h, q * w, q * w * 0.7, 0.012), col: G.cream })),
        },
      ],
      { w: 0.75, ink: INKB },
    );
  },
  stone: (r, s = 0.3, moss = true) => {
    const pts = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU,
        k = 0.85 + r() * 0.25;
      pts.push([Math.cos(a) * s * k * 1.15, Math.max(-0.02, Math.sin(a) * s * k * 0.75 + s * 0.42)]);
    }
    const p = roughen(closedSpline(pts, 0.03), 'facet', 0.02, 3 + r() * 9),
      c = shift(G.stone, (r() - 0.5) * 0.1);
    const sh = [
      {
        big: true,
        poly: p,
        len: s * 1.3,
        col: shift(c, -0.09),
        tip: shift(c, 0.06),
        mat: 'stone',
        inks: [
          line(
            [
              [-s * 0.3, s * 0.75],
              [-s * 0.05, s * 0.52],
              [s * 0.05, s * 0.5],
            ],
            0.7,
          ),
          line(
            [
              [s * 0.4, s * 0.45],
              [s * 0.55, s * 0.25],
            ],
            0.6,
          ),
        ],
      },
    ];
    if (moss)
      sh.push({
        poly: roughen(
          closedSpline(
            [
              [-s * 0.95, s * 0.72],
              [-s * 0.4, s * 1.18],
              [s * 0.35, s * 1.16],
              [s * 0.78, s * 0.86],
              [s * 0.42, s * 0.8],
              [s * 0.2, s * 0.92],
              [-s * 0.15, s * 0.7],
              [-s * 0.5, s * 0.8],
            ],
            0.03,
          ),
          'tuft',
          0.02,
          4,
        ),
        len: s * 1.3,
        col: shift(G.moss, -0.06),
        tip: shift(G.moss, 0.05),
        mat: 'fuzz',
      });
    return draw(sh, { ink: INKB });
  },
  bush: (r, s = 0.7, base = G.mid, berries) => {
    const sh = [];
    for (const [x, y, q, l] of [
      [-0.55, 0.22, 0.52, -0.09],
      [0.6, 0.2, 0.5, -0.08],
      [0, 0.48, 0.66, -0.02],
      [-0.32, 0.12, 0.42, 0.04],
      [0.3, 0.1, 0.42, 0.05],
    ]) {
      const c = shift(base, l + (r() - 0.5) * 0.02);
      sh.push({
        big: true,
        poly: roughen(
          ellipse(x * s, Math.max(y, 0.1) * s + q * s * 0.35, q * s, q * s * 0.72),
          'scallop',
          0.055 * s,
          3 + r() * 50,
        ),
        len: s * 1.3,
        col: shift(c, -0.11),
        tip: shift(c, 0.05),
        mat: 'leaf',
        inks: Array.from({ length: 5 }, () => {
          const a = x * s + (r() - 0.5) * q * s,
            b = y * s + q * s * (0.2 + r() * 0.5);
          return line(
            [
              [a - 0.05 * s, b],
              [a, b + 0.035 * s],
              [a + 0.05 * s, b],
            ],
            0.55,
          );
        }),
        over: berries
          ? Array.from({ length: 3 }, () => ({
              poly: ellipse(
                x * s + (r() - 0.5) * q * s,
                y * s + q * s * (0.15 + r() * 0.6),
                0.034 * s,
                0.034 * s,
                0.012,
              ),
              col: hex(berries),
            }))
          : [],
      });
    }
    return draw(sh, { w: 1.05 });
  },
  leaves: (r, s = 0.6, base = G.mid) => {
    const sh = [];
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * 360 + r() * 20,
        l = s * (0.34 + r() * 0.22);
      sh.push({
        x: Math.sin((a * Math.PI) / 180) * s * 0.26,
        y: Math.cos((a * Math.PI) / 180) * s * 0.17,
        deg: a,
        curl: (r() - 0.5) * 40 + 20,
        K: 3,
        len: l,
        z: r() * 9,
        poly: blade([0.02 * s, 0.1 * s, 0.12 * s, 0.07 * s, 0], l, { tip: 'point' }),
        col: shift(base, -0.1 + r() * 0.05),
        tip: shift(base, 0.02 + r() * 0.08),
        mat: 'leaf',
        inks: [
          line(
            [
              [0, 0.02],
              [0, l * 0.8],
            ],
            0.5,
          ),
        ],
        light: true,
      });
    }
    return draw(sh, { w: 0.8 });
  },
};
function flower(r, h, c, mid, n, l, cr) {
  const s = [
    {
      poly: blade([0.011, 0.009, 0.008], h, {}),
      len: h,
      K: 3,
      deg: (r() - 0.5) * 16,
      curl: (r() - 0.5) * 20,
      col: G.deep,
      tip: G.mid,
    },
    {
      poly: blade([0.008, 0.026, 0], h * 0.4, { tip: 'point' }),
      len: h * 0.4,
      K: 2,
      y: h * 0.18,
      deg: 48,
      curl: 24,
      col: G.deep,
      tip: G.mid,
      z: 0.4,
    },
  ];
  const e = { x: 0, y: 0, a: 0 };
  new Ribbon(h, 3).pose(0, 0, 0, 0).at(0, h, e);
  const top = new Ribbon(h, 3).pose(0, 0, 0, 0);
  s[0].deg = (r() - 0.5) * 10;
  s[0].curl = 0;
  top.pose(0, 0, s[0].deg, 0).at(0, h, e);
  for (let i = 0; i < n; i++)
    s.push({
      x: e.x,
      y: e.y,
      deg: (i / n) * 360 + 8,
      len: l,
      z: 2 + (i % 2) * 0.3,
      poly: blade([cr * 0.4, cr, cr * 0.95], l, { step: 0.018 }),
      col: shift(c, -0.05),
      tip: c,
      mat: 'petal',
    });
  s.push({ x: e.x, y: e.y - 0.024, len: 0.05, z: 4, poly: ellipse(0, 0.024, 0.024, 0.022, 0.012), col: mid });
  return draw(s, { w: 0.4 });
}

function trunk() {
  // an old tree with a lit hollow; the painted meadow's tree house was the taste reference
  const c = G.bark,
    W = [
      [-1.75, -0.02],
      [-1.25, 0.16],
      [-0.98, 0.52],
      [-0.82, 1.15],
      [-0.86, 1.9],
      [-1.12, 2.7],
      [-1.5, 3.5],
      [-1.0, 3.5],
      [-0.62, 3.0],
      [-0.3, 3.4],
      [0.0, 3.6],
      [0.4, 3.5],
      [0.52, 2.9],
      [0.95, 2.75],
      [1.7, 2.92],
      [2.6, 2.86],
      [2.62, 2.66],
      [1.8, 2.6],
      [1.15, 2.34],
      [0.82, 1.9],
      [0.72, 1.2],
      [0.86, 0.6],
      [1.12, 0.24],
      [1.62, 0.05],
      [1.7, -0.03],
      [0.9, -0.05],
      [0, -0.06],
      [-0.9, -0.05],
    ];
  const grain = [
    [
      [-0.62, 0.4],
      [-0.52, 1.1],
      [-0.6, 2.0],
      [-0.95, 2.9],
    ],
    [
      [-0.36, 1.75],
      [-0.3, 2.3],
      [-0.42, 2.8],
    ],
    [
      [0.5, 0.62],
      [0.42, 1.3],
      [0.5, 2.0],
      [0.78, 2.45],
      [1.5, 2.72],
    ],
    [
      [0.12, 1.85],
      [0.18, 2.4],
      [0.08, 3.1],
    ],
    [
      [-1.2, 0.12],
      [-0.9, 0.3],
      [-0.76, 0.66],
    ],
    [
      [1.25, 0.12],
      [0.95, 0.3],
      [0.68, 0.56],
    ],
    [
      [0.28, 2.05],
      [0.36, 2.5],
      [0.3, 2.8],
    ],
    [
      [-0.66, 1.4],
      [-0.72, 1.7],
    ],
  ];
  const hollow = closedSpline(
    [
      [-0.36, 0.04, 1],
      [-0.42, 0.5],
      [-0.3, 1.02],
      [0.0, 1.32],
      [0.3, 1.04],
      [0.42, 0.52],
      [0.38, 0.04, 1],
    ],
    0.035,
  );
  const moss = (pts, s) => ({
    poly: roughen(closedSpline(pts, 0.035), 'tuft', 0.045, s),
    len: 3.6,
    col: shift(G.moss, -0.09),
    tip: shift(G.moss, 0.02),
    mat: 'fuzz',
  });
  return draw(
    [
      {
        big: true,
        poly: roughen(closedSpline(W, 0.05), 'smooth', 0, 1),
        len: 3.6,
        col: shift(c, -0.09),
        tip: shift(c, 0.03),
        mat: 'wood',
        inks: grain.map((g) => line(g, 1.5)),
      },
      {
        big: true,
        poly: closedSpline(
          [
            [-0.5, 0.0, 1],
            [-0.56, 0.5],
            [-0.42, 1.12],
            [0.0, 1.48],
            [0.42, 1.14],
            [0.56, 0.52],
            [0.52, 0.0, 1],
          ],
          0.04,
        ),
        len: 1.5,
        col: G.barkL,
        tip: shift(G.barkL, 0.04),
        mat: 'wood',
      },
      { big: true, poly: hollow, len: 1.4, col: hex('#ffb964'), tip: hex('#7a4530'), mat: 'smooth' },
      {
        poly: closedSpline(
          [
            [-0.3, 0.02],
            [-0.32, 0.16],
            [0, 0.22],
            [0.32, 0.16],
            [0.3, 0.02],
          ],
          0.03,
        ),
        len: 0.4,
        col: hex('#c85f5a'),
        tip: hex('#e58f7a'),
        mat: 'knit',
      },
      {
        x: 0.1,
        y: 0.1,
        len: 0.3,
        poly: ellipse(0.02, 0.09, 0.15, 0.09, 0.03),
        col: hex('#8fa7d8'),
        tip: hex('#b9c8ea'),
        mat: 'knit',
      },
      moss(
        [
          [-0.62, 1.2],
          [-0.34, 1.5],
          [0, 1.62],
          [0.36, 1.5],
          [0.66, 1.18],
          [0.5, 1.12],
          [0.3, 1.32],
          [0.08, 1.4],
          [-0.1, 1.38],
          [-0.3, 1.3],
          [-0.48, 1.08],
        ],
        5,
      ),
      moss(
        [
          [-1.62, 0.0],
          [-1.2, 0.2],
          [-0.98, 0.48],
          [-0.78, 0.42],
          [-0.84, 0.18],
          [-1.1, 0.02],
        ],
        8,
      ),
      moss(
        [
          [0.98, 2.78],
          [1.7, 2.95],
          [2.3, 2.92],
          [2.2, 2.82],
          [1.7, 2.8],
          [1.2, 2.66],
        ],
        11,
      ),
      moss(
        [
          [0.86, 0.5],
          [1.1, 0.28],
          [1.56, 0.08],
          [1.3, 0.0],
          [0.94, 0.12],
          [0.78, 0.34],
        ],
        12,
      ),
    ],
    { ink: INKB, w: 1.7 },
  );
}
export function lantern() {
  const m = hex('#6b4a3a');
  return draw(
    [
      { poly: blade([0.012, 0.012, 0.012], 0.42, {}), len: 0.42, y: 0.4, col: m, tip: m },
      {
        poly: closedSpline(
          [
            [-0.13, 0.05, 1],
            [-0.17, 0.22],
            [-0.12, 0.38, 1],
            [0.12, 0.38, 1],
            [0.17, 0.22],
            [0.13, 0.05, 1],
          ],
          0.025,
        ),
        len: 0.4,
        col: hex('#ffc766'),
        tip: hex('#ffe3a0'),
        mat: 'glow',
        inks: [
          line(
            [
              [0, 0.05],
              [0, 0.38],
            ],
            1.1,
          ),
          line(
            [
              [-0.08, 0.05],
              [-0.1, 0.22],
              [-0.07, 0.38],
            ],
            0.9,
          ),
          line(
            [
              [0.08, 0.05],
              [0.1, 0.22],
              [0.07, 0.38],
            ],
            0.9,
          ),
        ],
      },
      {
        poly: closedSpline(
          [
            [-0.19, 0.37, 1],
            [-0.1, 0.47],
            [0, 0.52],
            [0.1, 0.47],
            [0.19, 0.37, 1],
          ],
          0.025,
        ),
        len: 0.5,
        col: m,
        tip: shift(m, 0.08),
        mat: 'metal',
      },
      {
        poly: closedSpline(
          [
            [-0.16, 0.06, 1],
            [-0.12, 0],
            [0.12, 0],
            [0.16, 0.06, 1],
          ],
          0.025,
        ),
        len: 0.1,
        col: m,
        tip: shift(m, 0.05),
        mat: 'metal',
      },
    ],
    { ink: INKB, w: 1 },
  );
}
function nest() {
  const c = hex('#a9824f'),
    sh = [];
  const r = rng(5);
  sh.push({
    poly: closedSpline(
      [
        [-0.44, 0.14],
        [-0.36, 0.0],
        [0, -0.03],
        [0.36, 0.0],
        [0.44, 0.14],
        [0.36, 0.2],
        [0, 0.13],
        [-0.36, 0.2],
      ],
      0.03,
    ),
    len: 0.3,
    col: shift(c, -0.1),
    tip: c,
    mat: 'wood',
  });
  for (let i = 0; i < 13; i++) {
    const x = -0.36 + (i / 12) * 0.72;
    sh.push({
      x,
      y: 0.03 + r() * 0.1,
      deg: (r() - 0.5) * 70 + (i % 2 ? 80 : -80),
      curl: 40 * (r() - 0.5),
      K: 2,
      len: 0.22,
      poly: blade([0.011, 0.013, 0.006], 0.22, {}),
      col: shift(c, -0.04 + r() * 0.1),
      tip: shift(c, 0.08),
    });
  }
  return draw(sh, { ink: INKB, w: 0.7 });
}

// ---- ground ------------------------------------------------------------------------------------------------------------
// The ground is painted once into a picture (grass, path, stones); each frame only lights that picture.
const AREA = { x: 6.5, z: 4.5 },
  NOISE = /* glsl */ `
    float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float vn(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);
    }
    float fbm(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }
`;
function ground() {
  const g = new THREE.PlaneGeometry(44, 34, 1, 1);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -10);
  return new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: {
        ...LIGHT,
        uPaint: { value: null },
        uBlobs: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) },
      },
      vertexShader:
        'varying vec3 vW; varying float vD; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv; }',
      fragmentShader: /* glsl */ `precision highp float; varying vec3 vW; varying float vD; uniform sampler2D uPaint; uniform vec4 uBlobs[8];
    ${NOISE} ${LIGHTING}
    void main(){ vec2 p=vW.xz; vec3 col=texture2D(uPaint,p/vec2(${AREA.x},${AREA.z})*.5+.5).rgb;
      // light: sun through moving leaves, sky, lamps, and a soft contact shadow under every creature
      float dap=smoothstep(.34,.58,fbm(p*.9+vec2(uTime*.03,sin(uTime*.31)*.12)+3.));
      float sh=shadowAt(vW,.0028)*mix(.28,1.,dap);
      vec3 N=vec3(0.,1.,0.);
      float ao=1.;
      for(int i=0;i<8;i++){
        vec2 v=(p-uBlobs[i].xy-vec2(0.,.05))/max(uBlobs[i].z,.001);
        v.y*=1.35;
        ao*=1.-uBlobs[i].w*exp(-dot(v,v)*1.4);
        ao*=1.-uBlobs[i].w*.6*exp(-dot(v,v)*5.);
      }
      vec3 lit=(uSky*.86+uFill*.55)*ao+uSunCol*1.2*sh*max(uSun.y,0.)*mix(1.,ao,.6)+pointLights(vW,N,.25)*ao; gl_FragColor=vec4(fogged(col*lit,vD),1.); }`,
    }),
  );
}
function paintGround(renderer) {
  const rt = new THREE.WebGLRenderTarget(2600, 1800, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      wrapS: THREE.MirroredRepeatWrapping,
      anisotropy: 8,
    }),
    scene = new THREE.Scene(),
    quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false,
        vertexShader: 'varying vec2 q0; void main(){ q0=uv; gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader: /* glsl */ `precision highp float; varying vec2 q0;
    #define AREA_X ${AREA.x}
    #define AREA_Z ${AREA.z}
    ${NOISE}
    void main(){ vec2 p=mix(vec2(-AREA_X,-AREA_Z),vec2(AREA_X,AREA_Z),q0); float n=fbm(p*1.1), f=fbm(p*5.);
      vec3 a=vec3(.105,.205,.052), b=vec3(.235,.345,.085), c=vec3(.40,.44,.13);
      vec3 g=mix(a,b,smoothstep(.3,.62,n));
      g=mix(g,c,smoothstep(.56,.74,n+f*.16)*.7);
      vec2 s=p*vec2(15.,30.);
      s.x+=vn(p*8.)*2.;
      float bl=vn(s);
      g*=.88+.26*smoothstep(.5,.72,bl);
      g*=1.-.2*smoothstep(.36,.22,bl);
      // the trodden path, with stones painted into it
      float d=abs(p.y-.42-.24*sin(p.x*.75+.6)-.07*sin(p.x*2.7))-.46-.1*fbm(p*2.6);
      float path=1.-smoothstep(-.09,.05,d);
      vec3 e=mix(vec3(.43,.285,.155),vec3(.62,.45,.27),fbm(p*2.7+4.));
      e*=.9+.16*vn(p*vec2(9.,22.));
      vec2 q=p*vec2(1.45,2.3), qi=floor(q);
      float sd=9.;
      vec2 id=vec2(0.);
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec2 o=qi+vec2(i,j);
        float h=h21(o+2.7);
        vec2 cc=o+.5+(vec2(h,h21(o+9.))-.5)*.55;
        vec2 v=(q-cc)*vec2(.8+.3*h,1.);
        float r=length(v)*(1.+.12*sin(atan(v.y,v.x)*3.+h*20.))-mix(.16,.42,h)*step(.36,h);
        if(r<sd){
          sd=r;
          id=o;
        }
      }
      float w=fwidth(sd)*1.2, inpath=smoothstep(.02,-.14,d);
      vec3 st=mix(vec3(.46,.43,.42),vec3(.62,.58,.52),h21(id+5.))*(.9+.2*fbm(p*7.));
      st=mix(st*1.16,st*.82,smoothstep(-.2,.0,sd)*.6);
      e=mix(e,e*.55,(1.-smoothstep(0.,.10,sd))*inpath);
      e=mix(e,st,(1.-smoothstep(-w,w,sd))*inpath);
      e=mix(e,vec3(.09,.055,.05),(1.-smoothstep(.012,.012+w,abs(sd)))*inpath*.8);
      g=mix(g,g*.62,(1.-smoothstep(0.,.16,d))*smoothstep(-.02,.03,d)); vec3 col=mix(g,e,path);
      gl_FragColor=vec4(col,1.); }`,
      }),
    );
  quad.frustumCulled = false;
  scene.add(quad);
  renderer.setRenderTarget(rt);
  renderer.render(scene, new THREE.Camera());
  renderer.setRenderTarget(null);
  quad.geometry.dispose();
  quad.material.dispose();
  return rt.texture;
}
function sky() {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(70, 34),
    new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: {
        ...LIGHT,
        uTop: { value: new THREE.Color() },
        uBot: { value: new THREE.Color() },
        uGlow: { value: new THREE.Color() },
        uStars: { value: 0 },
      },
      vertexShader:
        'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `varying vec2 q; uniform vec3 uTop,uBot,uGlow; uniform float uTime,uStars; float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    void main(){ float y=smoothstep(.36,.78,q.y); vec3 c=mix(uBot,uTop,y); vec2 s=(q-vec2(.40,.46))*vec2(2.1,1.7); c+=uGlow*exp(-dot(s,s)*11.); float n=vn(q*vec2(16.,38.)+vec2(uTime*.02,0.))*.6+vn(q*vec2(38.,80.))*.4; c=mix(c,mix(uBot,vec3(1.),.35),smoothstep(.56,.72,n)*.45*smoothstep(.95,.5,q.y)*(1.-uStars*.7)); vec2 g=q*vec2(210.,100.); vec2 i=floor(g); c+=uStars*step(.985,h(i))*smoothstep(.4,.0,length(fract(g)-.5))*(.6+.4*sin(uTime*2.+h(i+3.)*30.))*1.6; gl_FragColor=vec4(c,1.); }`,
    }),
  );
}

// Time of day: a handful of light colours, blended by one slider.
const V = (a) => new THREE.Color(...a);
const HOURS = [
  // morning, afternoon, golden, dusk, night
  {
    sun: [-0.6, 0.62, -0.32],
    col: [0.98, 0.9, 0.72],
    sky: [0.5, 0.6, 0.66],
    gnd: [0.36, 0.4, 0.3],
    fill: 0.3,
    rim: 0.9,
    fog: [0.7, 0.8, 0.76],
    top: [0.4, 0.66, 0.8],
    bot: [0.86, 0.9, 0.78],
    glow: [0.5, 0.45, 0.25],
    lamp: 0.25,
    warm: 0.0,
    exp: 1.0,
    stars: 0,
  },
  {
    sun: [-0.55, 0.75, 0.2],
    col: [1.05, 0.96, 0.8],
    sky: [0.5, 0.58, 0.64],
    gnd: [0.4, 0.42, 0.3],
    fill: 0.3,
    rim: 0.7,
    fog: [0.72, 0.82, 0.8],
    top: [0.32, 0.6, 0.85],
    bot: [0.8, 0.9, 0.86],
    glow: [0.3, 0.3, 0.2],
    lamp: 0.2,
    warm: 0.0,
    exp: 1.0,
    stars: 0,
  },
  {
    sun: [-0.72, 0.42, -0.42],
    col: [1.45, 0.88, 0.46],
    sky: [0.42, 0.42, 0.52],
    gnd: [0.42, 0.33, 0.24],
    fill: 0.24,
    rim: 1.35,
    fog: [0.92, 0.66, 0.42],
    top: [0.42, 0.5, 0.62],
    bot: [1.05, 0.7, 0.4],
    glow: [1.3, 0.75, 0.3],
    lamp: 0.75,
    warm: 0.35,
    exp: 1.0,
    stars: 0,
  },
  {
    sun: [-0.8, 0.3, -0.42],
    col: [0.72, 0.36, 0.34],
    sky: [0.34, 0.33, 0.5],
    gnd: [0.24, 0.2, 0.26],
    fill: 0.17,
    rim: 1.0,
    fog: [0.44, 0.3, 0.42],
    top: [0.16, 0.16, 0.36],
    bot: [0.8, 0.4, 0.36],
    glow: [0.9, 0.35, 0.2],
    lamp: 1.35,
    warm: 0.12,
    exp: 1.06,
    stars: 0.25,
  },
  {
    sun: [0.5, 0.7, -0.35],
    col: [0.2, 0.28, 0.48],
    sky: [0.155, 0.2, 0.36],
    gnd: [0.09, 0.11, 0.18],
    fill: 0.1,
    rim: 1.2,
    fog: [0.075, 0.11, 0.2],
    top: [0.02, 0.035, 0.1],
    bot: [0.09, 0.14, 0.26],
    glow: [0.05, 0.07, 0.12],
    lamp: 1.8,
    warm: -0.1,
    exp: 1.18,
    stars: 1,
  },
];
export function setHour(h, world, post) {
  const i = clamp(Math.floor(h), 0, HOURS.length - 2),
    t = smooth(0, 1, h - i),
    A = HOURS[i],
    B = HOURS[i + 1],
    L = (k) => (A[k].map ? A[k].map((v, j) => lerp(v, B[k][j], t)) : lerp(A[k], B[k], t));
  LIGHT.uSun.value.set(...L('sun')).normalize();
  LIGHT.uSunCol.value.setRGB(...L('col'));
  LIGHT.uSky.value.setRGB(...L('sky'));
  LIGHT.uGnd.value.setRGB(...L('gnd'));
  LIGHT.uFill.value = L('fill');
  LIGHT.uRim.value = L('rim');
  LIGHT.uFogCol.value.setRGB(...L('fog'));
  LIGHT.uFog.value.set(9.5, 27);
  if (world) {
    const u = world.sky.material.uniforms;
    u.uTop.value.setRGB(...L('top'));
    u.uBot.value.setRGB(...L('bot'));
    u.uGlow.value.setRGB(...L('glow'));
    u.uStars.value = L('stars');
    world.lamp = L('lamp');
  }
  if (post) {
    post.look.warmth = L('warm');
    post.look.exposure = L('exp');
  }
}
export const TILE_LIGHT = () => {
  LIGHT.uSun.value.set(-0.5, 0.72, 0.42).normalize();
  LIGHT.uSunCol.value.setRGB(0.74, 0.68, 0.56);
  LIGHT.uSky.value.setRGB(0.5, 0.56, 0.62);
  LIGHT.uGnd.value.setRGB(0.42, 0.42, 0.38);
  LIGHT.uFill.value = 0.26;
  LIGHT.uRim.value = 0.6;
  LIGHT.uFog.value.set(900, 1000);
  LIGHT.uShadowOn.value = 0;
  for (const c of LIGHT.uPC.value) c.set(0, 0, 0);
};

export class World {
  constructor(seed = 11) {
    const r = rng(seed),
      scene = (this.scene = new THREE.Scene()),
      R = (a, b) => a + r() * (b - a);
    this.r = r;
    this.lamp = 1;
    this.loose = [];
    this.sky = sky();
    this.sky.position.set(0, 5, -30);
    scene.add(this.sky);
    this.ground = ground();
    scene.add(this.ground);
    const kit = {
      tuft: Array.from({ length: 7 }, (_, i) => plants.tuft(r, 0.17 + i * 0.02, 4 + (i % 3))),
      fern: [plants.fern(r, 0.6), plants.fern(r, 0.72)],
      broad: [plants.broad(r), plants.broad(r, 0.55)],
      clover: [plants.clover(r), plants.clover(r), plants.clover(r)],
      daisy: [plants.daisy(r), plants.daisy(r, '#f7e6f2', 0.24), plants.daisy(r, '#ffdf8a', 0.27)],
      bell: [plants.bell(r), plants.bell(r, '#a78be0', 0.42)],
      poppy: [plants.poppy(r), plants.poppy(r, '#e98fae', 0.27)],
      mush: [plants.mushroom(r), plants.mushroom(r, '#d9694f', 0.27), plants.mushroom(r, '#e2a24e', 0.16)],
      stone: [plants.stone(r, 0.34), plants.stone(r, 0.22), plants.stone(r, 0.15, false)],
      bush: [plants.bush(r, 0.75, G.mid), plants.bush(r, 0.9, G.deep, '#d8506a'), plants.bush(r, 0.7, G.teal)],
      leaves: [plants.leaves(r, 0.75, G.mid), plants.leaves(r, 0.8, G.deep), plants.leaves(r, 0.7, G.lite)],
    };
    this.kit = kit;
    const pick = (a) => a[(r() * a.length) | 0];
    const back = new Bake(),
      mid = new Bake();
    // far: hills of trees, fading into the light
    for (let i = 0; i < 26; i++) {
      const z = R(-22, -9),
        x = R(-13, 13) * (1 + -z * 0.03),
        s = R(1.6, 3.2);
      if (Math.abs(x - 2.5) < 2.2 && z > -17) continue;
      back.add(pick(kit.bush), x, R(-0.3, 0.2), z, s, { flip: r() < 0.5, loose: 0.002, dim: 0.8 });
    }
    const pole = draw(
      [
        {
          big: true,
          poly: blade([0.24, 0.15, 0.13, 0.15], 5, { step: 0.08 }),
          len: 5,
          col: shift(G.bark, -0.05),
          tip: G.bark,
          mat: 'wood',
          inks: [
            line(
              [
                [-0.05, 0.3],
                [-0.02, 2],
                [-0.06, 4],
              ],
              1.2,
            ),
            line(
              [
                [0.07, 1],
                [0.05, 3],
              ],
              1.2,
            ),
          ],
        },
      ],
      { ink: INKB, w: 1.4 },
    );
    for (const [x, z, s] of [
      [-5.4, -6.4, 1.1],
      [-3.9, -8.8, 1],
      [5.6, -6.8, 1.15],
      [4.4, -9.6, 1],
      [7.4, -8.2, 1.2],
      [-7.6, -7.4, 1.2],
      [0.6, -12, 1],
      [-1.6, -11, 0.9],
      [2.9, -13, 1],
    ])
      back.add(pole, x, -0.05, z, s, { flip: r() < 0.5 });
    for (let i = 0; i < 40; i++) {
      const x = R(-8.5, 8.5),
        z = R(-9.5, -6);
      back.add(pick(kit.leaves), x, R(3.1, 4.8), z, R(1.5, 2.3), {
        flip: r() < 0.5,
        loose: 0.02,
        dim: 0.86,
        top: true,
      });
    }
    // the old tree, and the bank behind the clearing
    const tr = trunk();
    mid.add(tr, -2.35, 0, -2.3, 1.02, {});
    this.hollow = new THREE.Vector3(-2.35, 0.65, -2.0);
    for (const [x, y, z, s, k] of [
      [-4.1, 3.1, -2.5, 1.5, 0],
      [-3.2, 3.55, -2.1, 1.5, 1],
      [-2.3, 3.8, -2.5, 1.6, 0],
      [-1.4, 3.6, -2.0, 1.4, 2],
      [-0.4, 3.35, -2.2, 1.3, 0],
      [0.35, 3.0, -2.35, 1.1, 1],
      [-3.7, 2.7, -1.7, 1.1, 2],
      [0.7, 3.5, -2.6, 1.3, 2],
      [-2.8, 3.2, -1.5, 1.15, 0],
      [1.4, 3.35, -2.9, 1.2, 0],
      [-0.9, 3.95, -1.6, 1.3, 1],
    ])
      mid.add(kit.leaves[k], x, y, z, s, { flip: r() < 0.5, loose: 0.012, top: true });
    for (const [x, z, s, k] of [
      [1.7, -3.2, 1.25, 0],
      [3.1, -2.7, 1.45, 1],
      [4.5, -2.1, 1.5, 0],
      [-4.4, -2.0, 1.4, 2],
      [-5.6, -1.4, 1.5, 1],
      [0.3, -3.6, 1.1, 2],
      [2.5, -3.9, 1.6, 2],
      [5.8, -1.3, 1.5, 2],
    ])
      mid.add(kit.bush[k], x, -0.05, z, s, { flip: r() < 0.5, loose: 0.006 });
    for (const [x, z, s, k] of [
      [2.55, -1.75, 1.35, 0],
      [3.15, -1.55, 1.1, 1],
      [2.1, -1.55, 0.95, 2],
      [-3.75, -0.85, 1.1, 0],
      [-4.2, -0.6, 1.1, 1],
      [4.3, -0.5, 1.2, 0],
    ])
      mid.add(kit.stone[k], x, -0.02, z, s, { flip: r() < 0.5 });
    for (const [x, z, s, k] of [
      [2.85, -1.4, 1.5, 1],
      [2.62, -1.3, 1.2, 0],
      [3.35, -1.28, 1.1, 2],
      [-1.22, -1.75, 1.5, 0],
      [-1.02, -1.62, 1.1, 2],
      [-3.5, -1.55, 1.5, 1],
      [-3.3, -1.4, 1.1, 0],
      [1.25, -2.5, 1.5, 1],
      [1.48, -2.4, 1.1, 0],
    ])
      mid.add(kit.mush[k], x, -0.02, z, s, { flip: r() < 0.5 });
    const busy = (x, z) => Math.abs(z - 0.42 - 0.24 * Math.sin(x * 0.75 + 0.6)) < 0.62; // the path stays clear
    // grass in clumps rather than evenly: clump centres first, then tufts around them
    const clumps = Array.from({ length: 46 }, () => [R(-6, 6), R(-3.4, 2.6), R(0.25, 0.75)]);
    for (let i = 0; i < 620; i++) {
      const [cx, cz, cr] = clumps[i % clumps.length],
        a = r() * TAU,
        q = Math.sqrt(r()) * cr,
        loose = i % 5 === 0,
        x = loose ? R(-6, 6) : cx + Math.cos(a) * q,
        z = loose ? R(-3.4, 2.7) : cz + Math.sin(a) * q * 0.7;
      if (busy(x, z)) continue;
      const nearCam = smooth(0.8, 2.4, z);
      mid.add(pick(kit.tuft), x, -0.012, z, R(0.7, 1.35) * lerp(1, 0.72, nearCam), {
        flip: r() < 0.5,
        loose: 0.16,
        dim: R(0.86, 1.06),
      });
    }
    for (let i = 0; i < 120; i++) {
      const x = R(-4.5, 4.5),
        z = R(0.95, 2.9);
      if (busy(x, z)) continue;
      mid.add(pick(kit.clover), x, -0.01, z, R(0.8, 1.3), { flip: r() < 0.5, loose: 0.05 });
    }
    for (let i = 0; i < 26; i++) {
      const x = R(-3.6, 3.6),
        z = R(1.15, 2.7);
      mid.add(r() < 0.6 ? pick(kit.daisy) : pick(kit.poppy), x, -0.01, z, R(0.5, 0.8), {
        flip: r() < 0.5,
        loose: 0.13,
      });
    }
    for (let i = 0; i < 74; i++) {
      const x = R(-5.2, 5.2),
        z = R(-3, 1.9);
      if (busy(x, z) || (Math.abs(x) < 1.7 && z > -0.8)) continue;
      const q = r();
      mid.add(q < 0.42 ? pick(kit.daisy) : q < 0.7 ? pick(kit.bell) : pick(kit.poppy), x, -0.01, z, R(0.9, 1.35), {
        flip: r() < 0.5,
        loose: 0.13,
      });
    }
    for (const [x, z, s] of [
      [-1.0, -2.05, 1],
      [-3.95, -1.3, 1.15],
      [1.0, -2.75, 1.1],
      [3.9, -1.5, 1.2],
      [-4.9, -0.7, 1.1],
      [2.0, -2.15, 0.9],
      [4.9, -0.7, 1.1],
      [0.1, -2.6, 0.9],
    ])
      mid.add(pick(r() < 0.6 ? kit.fern : kit.broad), x, -0.03, z, s, { flip: r() < 0.5, loose: 0.05 });
    this.nestAt = new THREE.Vector3(1.95, 0.0, -0.72);
    this.nest = nest();
    mid.add(this.nest, 1.95, 0, -0.62, 1.15, {});
    for (const dx of [-0.52, 0.55, -0.38, 0.42])
      mid.add(pick(kit.tuft), 1.95 + dx, -0.01, -0.55 + r() * 0.05, 0.9, { loose: 0.1 });
    // a moss cushion to sleep on
    this.bedAt = new THREE.Vector3(-1.5, 0, -0.95);
    mid.add(
      draw(
        [
          {
            big: true,
            poly: roughen(
              closedSpline(
                [
                  [-0.62, 0.02],
                  [-0.5, 0.12],
                  [0, 0.17],
                  [0.5, 0.12],
                  [0.62, 0.02],
                  [0.4, -0.05],
                  [-0.4, -0.05],
                ],
                0.03,
              ),
              'tuft',
              0.03,
              9,
            ),
            len: 0.2,
            col: shift(G.moss, -0.08),
            tip: shift(G.moss, 0.07),
            mat: 'fuzz',
          },
        ],
        {},
      ),
      -1.5,
      0,
      -1.02,
      1.1,
      {},
    );
    // near: leaves and flowers right in front of the lens, for the blur. Two bunches, pushed to the edges of the frame by `fit`
    const left = new Bake(),
      right = new Bake();
    for (const [side, dx, k, y, z, s] of [
      [0, 0.05, 'fern', -0.32, 3.9, 1.35],
      [0, 0.42, 'broad', -0.3, 4.3, 0.95],
      [0, 0.55, 'bell', -0.15, 3.7, 1.35],
      [0, 0.85, 'tuft', -0.1, 3.8, 1.5],
      [0, 0.2, 'daisy', -0.05, 3.5, 1.5],
      [1, 0.0, 'fern', -0.32, 3.9, 1.3],
      [1, 0.36, 'broad', -0.32, 4.2, 0.95],
      [1, 0.62, 'poppy', -0.15, 3.8, 1.25],
      [1, 0.2, 'daisy', -0.05, 3.5, 1.6],
      [1, 0.9, 'tuft', -0.1, 3.8, 1.4],
    ])
      (side ? right : left).add(kit[k][0], side ? -dx : dx, y, z, s, { flip: !!side, loose: 0.05, dim: 0.62 });
    for (const [side, dx, y, z, s] of [
      [0, 0.1, 2.75, 3.2, 0.9],
      [0, 0.65, 2.95, 3.0, 0.85],
      [1, 0.1, 2.8, 3.1, 0.9],
      [1, 0.75, 2.98, 3.0, 0.8],
    ])
      (side ? right : left).add(kit.leaves[1], side ? -dx : dx, y, z, s, {
        flip: !!side,
        loose: 0.012,
        dim: 0.55,
        top: true,
      });
    this.back = back.mesh({}, true);
    this.back.renderOrder = 3;
    this.ground.renderOrder = 2;
    this.sky.renderOrder = 4; // nearest things first
    this.mid = mid.mesh();
    this.mid.renderOrder = 1;
    this.left = left.mesh();
    this.right = right.mesh();
    scene.add(this.back, this.mid, this.left, this.right);
    this.counts = [back.n, mid.n, left.n + right.n];
    // lanterns: one near on the old branch, a string of small lights far behind that the lens turns into discs
    this.lanternD = lantern();
    this.lanterns = [
      [0.05, 1.98, -1.95, 1.05],
      [3.0, 1.9, -3.2, 0.9],
    ].map(([x, y, z, s], i) => {
      const m = new THREE.Mesh(
        this.lanternD.geo,
        inkMaterial(false, { uInk: { value: new THREE.Vector3(...INKB) }, uOwnGlow: { value: 0.6 } }),
      );
      m.frustumCulled = false;
      const piv = new THREE.Group();
      piv.position.set(x, y + 0.82 * s, z);
      m.position.set(0, -0.82 * s, 0);
      m.scale.setScalar(s);
      piv.add(m);
      scene.add(piv);
      return { piv, m, x, y: y + 0.2 * s, z, i };
    });
    const bulbs = [];
    for (let i = 0; i < 54; i++) {
      const t = i / 53,
        x = lerp(-7.5, 7.5, t);
      bulbs.push([
        x,
        2.55 - Math.abs(Math.sin(t * Math.PI * 4)) * 0.55 + 0.25 * Math.sin(t * 9),
        -5.2 - 0.6 * Math.sin(t * 7),
        R(0.05, 0.075),
      ]);
    }
    const bg = new THREE.InstancedBufferGeometry();
    const pg = new THREE.CircleGeometry(1, 10);
    bg.setAttribute('position', pg.attributes.position);
    bg.setIndex(pg.index);
    bg.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(bulbs.flat()), 4));
    bg.instanceCount = bulbs.length;
    this.bulbs = new THREE.Mesh(
      bg,
      new THREE.ShaderMaterial({
        uniforms: { uTime: LIGHT.uTime, uOn: { value: 1 } },
        vertexShader:
          'attribute vec4 iB; varying float k; uniform float uTime; void main(){ k=fract(iB.x*7.31); vec4 mv=viewMatrix*vec4(iB.xyz,1.); mv.y+=sin(uTime*.8+iB.x)*.02; mv.xy+=position.xy*iB.w; gl_Position=projectionMatrix*mv; }',
        fragmentShader:
          'varying float k; uniform float uOn,uTime; void main(){ vec3 c=mix(vec3(1.,.62,.22),vec3(1.,.82,.45),k); if(k>.8) c=vec3(1.,.45,.4); gl_FragColor=vec4(c*(1.2+4.2*uOn*(.85+.15*sin(uTime*3.+k*40.))),1.); }',
      }),
    );
    this.bulbs.frustumCulled = false;
    scene.add(this.bulbs);
    // sun shafts
    this.shafts = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.75 + 0.35 * (i % 3), 7),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { ...LIGHT, uI: { value: i }, uAmt: { value: 1 } },
          vertexShader:
            'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          fragmentShader:
            'varying vec2 q; uniform vec3 uSunCol; uniform float uTime,uI,uAmt; void main(){ float x=smoothstep(0.,.5,q.x)*smoothstep(1.,.5,q.x); float s=.6+.4*sin(q.x*17.+uI*3.+uTime*.25); float y=smoothstep(.02,.45,q.y)*smoothstep(1.,.7,q.y); gl_FragColor=vec4(uSunCol*x*s*y*.085*uAmt*(.7+.3*sin(uTime*.4+uI*2.)),1.); }',
        }),
      );
      m.position.set(-2.4 + i * 1.15, 2.1, -1.4 - (i % 2) * 0.9);
      m.rotation.z = -0.62;
      this.shafts.add(m);
    }
    scene.add(this.shafts);
    // motes and fireflies
    const mn = 60,
      md = [];
    for (let i = 0; i < mn; i++) md.push(R(-4.5, 4.5), R(0.15, 2.8), R(-3, 2), r());
    const mg = new THREE.InstancedBufferGeometry();
    mg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    mg.setIndex([0, 1, 2, 0, 2, 3]);
    mg.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(md), 4));
    mg.instanceCount = mn;
    this.motes = new THREE.Mesh(
      mg,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { ...LIGHT, uFire: { value: 0 } },
        vertexShader:
          'attribute vec4 iB; uniform float uTime,uFire; varying vec2 q; varying float k,b; void main(){ q=position.xy; k=iB.w; float t=uTime*(.12+.2*k)+k*40.; vec3 p=iB.xyz+vec3(sin(t*1.3)*.5,sin(t)*.3+.15*sin(t*2.7),cos(t*.9)*.4); b=uFire>.5? pow(max(0.,sin(uTime*(.7+k)+k*50.)),3.) : .5+.5*sin(t*3.); vec4 mv=viewMatrix*vec4(p,1.); mv.xy+=position.xy*mix(.016,.05,uFire)*(1.+k*.6); gl_Position=projectionMatrix*mv; }',
        fragmentShader:
          'varying vec2 q; varying float k,b; uniform vec3 uSunCol; uniform float uFire; void main(){ float d=exp(-dot(q,q)*4.); vec3 c=mix(uSunCol*.55,vec3(1.9,2.1,.55),uFire); gl_FragColor=vec4(c*d*b,1.); }',
      }),
    );
    this.motes.frustumCulled = false;
    scene.add(this.motes);
    // shadow camera
    this.shadowCam = new THREE.OrthographicCamera(-4.6, 4.6, 3.6, -3.4, 0.1, 24);
    this.shadowRT = new THREE.WebGLRenderTarget(2048, 2048, {
      depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType),
    });
    this.shadowRT.depthTexture.compareFunction = THREE.LessEqualCompare;
    this.shadowRT.depthTexture.magFilter = this.shadowRT.depthTexture.minFilter = THREE.LinearFilter;
    this.depthMat = depthMaterial(false);
    this.depthSway = depthMaterial(true);
    this.casters = [];
  }
  fit(cam) {
    // keep the foreground bunches at the frame's edges
    const half = Math.tan((cam.fov * Math.PI) / 360) * (cam.position.z - 3.8) * cam.aspect;
    this.left.position.x = -half - 0.08;
    this.right.position.x = half + 0.08;
    const k = Math.min(1, 0.45 + half * 0.4);
    this.left.scale.setScalar(k);
    this.right.scale.setScalar(k);
  }
  renderShadow(renderer, casters) {
    this.ground.material.uniforms.uPaint.value ??= paintGround(renderer);
    const c = this.shadowCam,
      s = LIGHT.uSun.value;
    c.position.set(s.x * 11, s.y * 11, s.z * 11 - 0.3);
    c.lookAt(0, 0.4, -0.3);
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
    LIGHT.uShadowMat.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    LIGHT.uShadowMap.value = null;
    LIGHT.uShadowOn.value = 1;
    this.shadowScene ??= new THREE.Scene();
    const S = this.shadowScene,
      swap = [];
    renderer.setRenderTarget(this.shadowRT);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    const put = (m, mat) => {
      swap.push([m, m.material]);
      m.material = mat;
      m.updateWorldMatrix(true, false);
    };
    put(this.mid, this.depthSway);
    for (const m of casters) put(m, this.depthMat);
    const hidden = [];
    this.scene.traverse((o) => {
      if (o.isMesh && !swap.some((q) => q[0] === o) && o.visible) {
        hidden.push(o);
        o.visible = false;
      }
    });
    renderer.render(this.scene, c);
    hidden.forEach((o) => (o.visible = true));
    swap.forEach(([m, mat]) => (m.material = mat));
    LIGHT.uShadowMap.value = this.shadowRT.depthTexture;
  }
  update(dt, t, creatures, eggLight = null) {
    for (const l of this.lanterns)
      l.piv.rotation.z =
        Math.sin(t * 1.1 + l.i) * 0.045 * (0.4 + LIGHT.uWind.value * 0.6) + Math.sin(t * 2.3 + l.i * 2) * 0.012;
    const P = LIGHT.uPL.value,
      C = LIGHT.uPC.value,
      fl = 0.92 + 0.05 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 13.7),
      k = this.lamp;
    for (const l of this.lanterns) l.m.material.uniforms.uOwnGlow.value = 0.15 + 0.9 * Math.min(k, 1.4) * fl;
    P[0].set(this.lanterns[0].x, this.lanterns[0].y, this.lanterns[0].z + 0.35, 4.6);
    C[0].set(1.5, 0.82, 0.36).multiplyScalar(k * fl * 0.95);
    P[1].set(this.lanterns[1].x, this.lanterns[1].y, this.lanterns[1].z + 0.4, 3.6);
    C[1].set(1.4, 0.75, 0.34).multiplyScalar(k * fl * 0.8);
    P[2].set(this.hollow.x, this.hollow.y, this.hollow.z + 0.15, 2.3);
    C[2].set(1.5, 0.72, 0.3).multiplyScalar(k * 0.75);
    const glowers = creatures.filter((c) => c.rec.heart && c.group.visible).slice(0, eggLight ? 2 : 3),
      gk = clamp(k, 0.15, 1.6);
    for (let i = 0; i < 3; i++) {
      const c = glowers[i],
        q = 3 + i;
      if (i === 2 && eggLight) {
        P[q].set(eggLight.x, eggLight.y, eggLight.z + 0.3, 2.4);
        C[q].set(...eggLight.color).multiplyScalar(eggLight.v);
      } else if (c) {
        const p = c.worldPoint(0.1, c.rig.legL + c.rig.H * 0.45 + c.y * 0);
        P[q].set(p.x, p.y, p.z + 0.35, 1.7);
        C[q].set(...c.rec.pal.heart).multiplyScalar(0.42 * gk);
      } else P[q].set(0, -50, 0, 1);
    }
    this.bulbs.material.uniforms.uOn.value = clamp(k, 0, 1.3);
    this.motes.material.uniforms.uFire.value = clamp((k - 0.9) * 2, 0, 1);
    for (const s of this.shafts.children) s.material.uniforms.uAmt.value = clamp(1.25 - k * 0.72, 0, 1);
    const B = this.ground.material.uniforms.uBlobs.value;
    for (let i = 0; i < 8; i++) {
      const c = creatures[i];
      if (!c || !c.group.visible) {
        B[i].set(0, 0, 1, 0);
        continue;
      }
      const h = c.y + c.hoverY,
        w = Math.max(c.rig.bw, (c.rig.hw || 0) * 0.8) * (c.grow ?? 1) * (1.25 + c.lie * 0.4);
      B[i].set(c.x, c.z, w * (1 + h * 0.8), 0.85 / (1 + h * 3.2));
    }
  }
}
