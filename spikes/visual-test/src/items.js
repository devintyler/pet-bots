// Items and eggs. An item is also a small record: a stack of simple forms (at most eight), each with a size,
// a colour and a surface. That is enough for "anything the model invents", and it is lit, inked and squashed
// by the same code as the creatures.
import * as THREE from 'three';
import { clamp, lerp, smooth, hex, shift, mix3, towardHue, closedSpline, resample } from './geom.js';
import { Drawing, Ribbon, ZS } from './drawing.js';
import { MAT, ellipse, star, blade } from './parts.js';
import { house } from './record.js';
import { inkMaterial } from './shader.js';

const FORMS = {
  // every form is drawn in a 2 x 2 box around (0, 0)
  round: () => ellipse(0, 0, 1, 1, 0.12),
  oval: () => ellipse(0, 0, 1, 0.72, 0.12),
  drop: () =>
    closedSpline(
      [
        [0, 1.05, 1],
        [0.62, 0.1],
        [0.74, -0.4],
        [0, -1],
        [-0.74, -0.4],
        [-0.62, 0.1],
      ],
      0.1,
    ),
  star: () => star(0, 0, 1.08, 5, 0.52, 0, 0.3),
  heart: () =>
    closedSpline(
      [
        [0, -0.95, 1],
        [0.92, 0.05],
        [0.86, 0.68],
        [0.44, 0.86],
        [0, 0.5, 1],
        [-0.44, 0.86],
        [-0.86, 0.68],
        [-0.92, 0.05],
      ],
      0.1,
    ),
  moon: () =>
    closedSpline(
      [
        [0.45, 0.95, 1],
        [-0.45, 0.8],
        [-0.95, 0],
        [-0.45, -0.8],
        [0.45, -0.95, 1],
        [-0.12, -0.45],
        [-0.3, 0],
        [-0.12, 0.45],
      ],
      0.1,
    ),
  box: () =>
    resample(
      closedSpline(
        [
          [0.95, -0.8],
          [0.95, 0.8],
          [0.8, 0.95],
          [-0.8, 0.95],
          [-0.95, 0.8],
          [-0.95, -0.8],
          [-0.8, -0.95],
          [0.8, -0.95],
        ],
        0.1,
      ),
      0.12,
    ),
  gem: () =>
    resample(
      [
        [0, -1],
        [0.95, 0.25],
        [0.5, 0.85],
        [-0.5, 0.85],
        [-0.95, 0.25],
      ],
      0.14,
    ),
  leaf: () =>
    closedSpline(
      [
        [0, 1.05, 1],
        [0.55, 0.3],
        [0.42, -0.5],
        [0, -1, 1],
        [-0.42, -0.5],
        [-0.55, 0.3],
      ],
      0.1,
    ),
  pebble: () =>
    closedSpline(
      [
        [0.95, -0.3],
        [0.8, 0.35],
        [0.2, 0.72],
        [-0.6, 0.55],
        [-1, -0.1],
        [-0.7, -0.6],
        [0.3, -0.68],
      ],
      0.1,
    ),
  jar: () =>
    closedSpline(
      [
        [0.62, 1, 1],
        [0.62, 0.7],
        [0.9, 0.42],
        [0.92, -0.6],
        [0.7, -0.98],
        [-0.7, -0.98],
        [-0.92, -0.6],
        [-0.9, 0.42],
        [-0.62, 0.7],
        [-0.62, 1, 1],
      ],
      0.1,
    ),
  cup: () =>
    closedSpline(
      [
        [-0.95, 0.7, 1],
        [-0.8, -0.3],
        [-0.4, -0.85],
        [0.4, -0.85],
        [0.8, -0.3],
        [0.95, 0.7, 1],
      ],
      0.1,
    ),
  boat: () =>
    closedSpline(
      [
        [-1, 0.15, 1],
        [-0.62, -0.62, 1],
        [0.62, -0.62, 1],
        [1, 0.15, 1],
        [0.35, -0.05, 1],
        [0, 0.95, 1],
        [-0.35, -0.05, 1],
      ],
      0.1,
    ),
  cap: () =>
    closedSpline(
      [
        [-1, -0.45],
        [-0.75, 0.3],
        [0, 0.75],
        [0.75, 0.3],
        [1, -0.45],
        [0.4, -0.6],
        [-0.4, -0.6],
      ],
      0.1,
    ),
  stick: () =>
    closedSpline(
      [
        [0.16, -1],
        [0.14, 0],
        [0.16, 1],
        [-0.16, 1],
        [-0.14, 0],
        [-0.16, -1],
      ],
      0.1,
    ),
};
export const FORM_NAMES = Object.keys(FORMS);
const place = (pts, l, S) => {
  const c = Math.cos(((l.rot || 0) * Math.PI) / 180),
    s = Math.sin(((l.rot || 0) * Math.PI) / 180),
    w = (l.w || 1) * S,
    h = (l.h || l.w || 1) * S;
  return pts.map(([x, y]) => {
    x *= w;
    y *= h;
    return [x * c + y * s + (l.x || 0) * S, -x * s + y * c + (l.y || 0) * S];
  });
};

export const ITEMS = [
  {
    name: 'Moon biscuit',
    note: 'Bitten once, politely.',
    size: 0.15,
    bounce: 0.3,
    layers: [
      { form: 'moon', color: '#e8c078', surface: 'smooth' },
      { form: 'round', w: 0.09, x: -0.62, y: 0.2, color: '#9a5f3a' },
      { form: 'round', w: 0.08, x: -0.5, y: -0.35, color: '#9a5f3a' },
      { form: 'round', w: 0.07, x: -0.2, y: 0.62, color: '#9a5f3a' },
    ],
  },
  {
    name: 'Borrowed star',
    note: 'It has to go back by morning.',
    size: 0.14,
    bounce: 0.75,
    light: '#ffd873',
    layers: [{ form: 'star', color: '#ffd35e', surface: 'glow' }],
  },
  {
    name: 'Jar of evening',
    note: 'Keep the lid on.',
    size: 0.14,
    bounce: 0.2,
    light: '#b89cff',
    layers: [
      { form: 'jar', w: 0.9, h: 1, color: '#8f7fd8', surface: 'glaze' },
      { form: 'round', w: 0.34, x: 0, y: -0.25, color: '#ffc7e6', surface: 'glow' },
      { form: 'box', w: 0.72, h: 0.17, y: 0.98, color: '#c98b56', surface: 'wood' },
    ],
  },
  {
    name: 'Very good rock',
    note: 'The best one. Checked them all.',
    size: 0.13,
    bounce: 0.1,
    layers: [
      { form: 'pebble', color: '#a7a3a8', surface: 'stone' },
      { form: 'oval', w: 0.5, h: 0.24, x: -0.25, y: 0.45, rot: -14, color: '#7fae5b', surface: 'fuzz' },
    ],
  },
  {
    name: 'Paper boat',
    note: 'Sails best on carpets.',
    size: 0.16,
    bounce: 0.35,
    layers: [
      { form: 'boat', color: '#f4efe2', surface: 'smooth' },
      { form: 'heart', w: 0.17, y: -0.32, color: '#e2697a' },
    ],
  },
  {
    name: 'Bouncing plum',
    note: 'Not ripe until it has hit three things.',
    size: 0.135,
    bounce: 0.9,
    layers: [
      { form: 'round', color: '#a8559e', surface: 'jelly' },
      { form: 'leaf', w: 0.42, h: 0.5, x: 0.3, y: 1.05, rot: 60, color: '#7cbb5e', surface: 'leaf' },
      { form: 'stick', w: 0.45, h: 0.24, y: 1.05, color: '#7a5238' },
    ],
  },
];

export class Item extends Drawing {
  constructor(rec) {
    super();
    this.rec = rec;
    const S = (this.r = rec.size || 0.14);
    this.scaleRef = 0.8;
    const main = hex(rec.layers[0].color);
    this.pal = { ink: towardHue(shift(house(main), -0.5, 0.6), 262, 0.4, 0.1) };
    this.inkW *= 0.85;
    this.rb = new Ribbon(S * 2, 1);
    rec.layers.slice(0, 8).forEach((l, i) => {
      const f = FORMS[l.form] || FORMS.round,
        poly = place(f(), l, S).map(([x, y]) => [x, y + S]),
        c = hex(l.color);
      this.parts.push({
        id: 'l' + i,
        rb: this.rb,
        z: i * 0.35,
        cls: 3,
        still: true,
        big: false,
        limb: false,
        fills: [{ poly, col: shift(c, -0.05), tip: shift(c, 0.05), mat: MAT[l.surface] || MAT.smooth, ink: true }],
        inks: [],
      });
    });
    this.compile();
    this.finish(inkMaterial(false, { uInk: { value: new THREE.Vector3(...this.pal.ink) } }));
    this.mesh.userData.item = this;
    this.x = this.z = 0;
    this.y = 1;
    this.vx = this.vy = this.vz = 0;
    this.rot = 0;
    this.spin = 0;
    this.sq = 1;
    this.vsq = 0;
    this.held = null;
    this.tilt = 0;
    this.b = rec.bounce ?? 0.5;
    this.rest = false;
  }
  hold(c) {
    if (this.held && this.held !== c) this.held.item = null;
    const w = this.worldPos();
    this.held = c;
    c.item = this;
    this.lx = (w.x - c.x) * c.facing;
    this.ly = w.y - c.y - c.hoverY;
    c.holdV.x = c.holdV.y = 0;
    c.group.add(this.mesh);
    this.rest = false;
  }
  release(scene) {
    const c = this.held;
    if (!c) return;
    const w = this.worldPos();
    this.held = null;
    c.item = null;
    this.x = w.x;
    this.y = w.y;
    this.z = c.z + 0.04;
    scene.add(this.mesh);
  }
  worldPos() {
    const c = this.held;
    return c
      ? new THREE.Vector3(c.x + this.lx * c.facing, c.y + c.hoverY + this.ly, c.z)
      : new THREE.Vector3(this.x, this.y, this.z);
  }
  attach(c, fan) {
    this.mesh.position.set(this.lx, this.ly, 9.3 * ZS * fan);
    this.mesh.rotation.z = -(this.tilt || 0);
    this.draw();
  }
  kick(v) {
    this.vsq += v;
  }
  update(dt) {
    // free: fall, bounce, roll, settle
    this.vsq += ((1 - this.sq) * 900 - this.vsq * 14) * dt;
    this.sq = clamp(this.sq + this.vsq * dt, 0.6, 1.4);
    if (this.held || this.frozen) return;
    this.vy -= 9.5 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    this.rot += this.spin * dt;
    if (this.y < this.r) {
      this.y = this.r;
      if (this.vy < -0.35) {
        this.vsq -= Math.min(9, -this.vy * 3.4);
        this.vy *= -this.b;
        this.onBounce?.();
      } else {
        this.vy = 0;
      }
      this.vx *= 1 - 3.5 * dt * (this.vy === 0 ? 1 : 6);
      this.vz *= 1 - 3.5 * dt;
      this.spin = -this.vx / this.r;
      if (this.vy === 0 && Math.abs(this.vx) < 0.05) {
        this.rot *= 1 - 6 * dt;
        this.vx = 0;
        this.spin = 0;
      }
    }
  }
  present() {
    if (!this.held) {
      this.mesh.position.set(this.x, this.y, this.z);
      this.mesh.rotation.z = this.rot;
      this.draw();
    }
  }
  draw() {
    const S = this.r,
      R = this.rb,
      s = this.sq;
    R.px[0] = 0;
    R.px[1] = 0;
    R.py[0] = -S * s;
    R.py[1] = S * s;
    R.sample();
    R.ws.fill(s ** -0.7);
    this.write(1);
  }
}

// ---- the egg ---------------------------------------------------------------------------------------------------------
// It wears its creature's colours and pattern, which is all it gives away.
const ZIG = [
  [-1, 0.05],
  [-0.72, 0.17],
  [-0.5, -0.02],
  [-0.22, 0.2],
  [0.04, 0.0],
  [0.28, 0.19],
  [0.52, 0.0],
  [0.76, 0.16],
  [1, 0.04],
];
export class Egg {
  constructor(creature) {
    const rec = creature.rec,
      p = rec.pal,
      S = lerp(0.29, 0.34, (rec.size - 0.72) / 0.58),
      H = S * 2.45;
    this.S = S;
    this.H = H;
    this.group = new THREE.Group();
    this.creature = creature;
    this.t = 0;
    this.wob = 0;
    this.vw = 0;
    this.sq = 1;
    this.vsq = 0;
    this.crack = 0;
    this.glow = 0;
    this.open = false;
    const w = (y) =>
        S *
        Math.sqrt(Math.max(0, 1 - ((y / H - 0.42) / (y / H < 0.42 ? 0.42 : 0.58)) ** 2)) *
        (y / H < 0.42 ? 1 : 1 - 0.1 * (y / H - 0.42)),
      base = shift(p.skin, 0.06, 0.85),
      foot = shift(p.skin, -0.03, 1.0),
      cut = H * 0.56;
    const side = (y0, y1, n) =>
      Array.from({ length: n }, (_, i) => {
        const t = 0.5 - 0.5 * Math.cos((Math.PI * i) / (n - 1)),
          y = lerp(y0, y1, t);
        return [w(y), y];
      });
    const whole = [...side(0.0001 * H, H * 0.9999, 22)],
      outline = resample(
        [
          ...whole,
          ...whole
            .slice()
            .reverse()
            .map(([x, y]) => [-x, y]),
        ],
        0.026,
      );
    const zig = ZIG.map(([x, y]) => [x * w(cut + y * S) * (Math.abs(x) === 1 ? 1 : 0.98), cut + y * S]);
    const low = side(0.0001 * H, zig[8][1], 14),
      hi = side(zig[8][1], H * 0.9999, 14);
    const bottom = resample(
        [
          ...low,
          ...zig.slice().reverse().slice(1, -1),
          ...low
            .slice()
            .reverse()
            .map(([x, y]) => [-x, y]),
        ],
        0.026,
      ),
      top = resample(
        [
          ...hi,
          ...hi
            .slice()
            .reverse()
            .map(([x, y]) => [-x, y]),
          ...zig.slice(1, -1),
        ],
        0.026,
      );
    const pat = rec.patterns.find((q) => !['belly', 'dip', 'cap'].includes(q.kind));
    const u = creature.rig.u,
      seeds = {
        uInk: u.uInk,
        uShade: u.uShade,
        uP1: {
          value: pat
            ? u[rec.patterns.indexOf(pat) ? 'uP2' : 'uP1'].value.clone().setZ(7)
            : new THREE.Vector4(1, 0.85, 7, 1),
        },
        uP1c: pat ? u[rec.patterns.indexOf(pat) ? 'uP2c' : 'uP1c'] : { value: new THREE.Vector3(...p.accent) },
        uP2: { value: new THREE.Vector4(0, 1, 0, 0) },
        uP2c: u.uP2c,
        uBox: { value: new THREE.Vector4(S, H, S, H) },
        uHeart: { value: new THREE.Vector4(0, 0, 1, 0) },
        uHeartCol: u.uHeartCol,
        uSeed: u.uSeed,
      };
    for (const k in u) if (!(k in seeds)) seeds[k] = u[k];
    seeds.uOwnGlow = this.uGlow = { value: 0 };
    seeds.uLeak = this.leak = { value: new THREE.Vector4(0, 0, 0, 0) };
    seeds.uClip = { value: -99 };
    this.mats = [];
    const make = (poly, inks, y0 = 0) => {
      const d = new Drawing();
      d.pal = p;
      d.scaleRef = rec.size;
      const rb = (d.rb = new Ribbon(H, 2));
      d.parts.push({
        id: 'shell',
        rb,
        z: 0,
        cls: 0,
        still: true,
        big: true,
        fills: [
          {
            poly,
            colorAt: (x, y) => {
              const t = clamp(y / H, 0, 1);
              return [0, 1, 2].map((i) => lerp(foot[i], base[i], t));
            },
            mat: MAT.glaze,
          },
        ],
        inks,
      });
      d.compile();
      d.finish(inkMaterial(true, seeds));
      return d;
    };
    this.whole = make(
      outline,
      [
        zig,
        [zig[3], [zig[3][0] + 0.05, zig[3][1] + S * 0.3], [zig[3][0] - 0.02, zig[3][1] + S * 0.5]],
        [zig[5], [zig[5][0] + 0.04, zig[5][1] - S * 0.42], [zig[5][0] - 0.05, zig[5][1] - S * 0.62]],
        [zig[2], [zig[2][0] - 0.06, zig[2][1] - S * 0.36]],
      ].map((pts) => ({ pts: resample2(pts, 0.02), w: 2.2, crack: true })),
    );
    this.bottom = make(bottom, []);
    this.top = make(top, []);
    this.cracks = this.whole.strips.filter((s) => !s.closed);
    this.cracks.forEach((s) => (s.w0 = Float32Array.from(s.w)));
    this.cracks.forEach((s) => {
      s.z = 0.6;
    });
    this.group.add(this.whole.mesh, this.bottom.mesh, this.top.mesh);
    this.bottom.mesh.visible = this.top.mesh.visible = false;
    this.topV = { x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0 };
    this.light = rec.heart ? p.heart : mix3(p.accent, [1, 0.72, 0.3], 0.75);
    this.fade = 0;
  }
  nudge(a) {
    this.vw += a;
    this.vsq -= Math.abs(a) * 0.5;
  }
  burst() {
    this.open = true;
    this.whole.mesh.visible = false;
    this.bottom.mesh.visible = this.top.mesh.visible = true;
    Object.assign(this.topV, { vx: 0.9, vy: 3.4, vr: -5 });
    this.vsq -= 5;
    this.present();
  } // pose the halves now, or they are missing for one frame
  update(dt) {
    this.t += dt;
    this.vw += (-this.wob * 190 - this.vw * 5.5) * dt;
    this.wob += this.vw * dt;
    this.vsq += ((1 - this.sq) * 420 - this.vsq * 11) * dt;
    this.sq = clamp(this.sq + this.vsq * dt, 0.75, 1.25);
    this.uGlow.value = this.glow * (0.7 + 0.3 * Math.sin(this.t * 9));
    this.leak.value.set(...this.light, this.open ? 0 : Math.min(1.4, this.glow * 2.2));
    const T = this.topV;
    if (this.open) {
      T.vy -= 9.5 * dt;
      T.x += T.vx * dt;
      T.y += T.vy * dt;
      T.r += T.vr * dt;
      const lo = -this.H * 0.52;
      if (T.y < lo) {
        T.y = lo;
        T.vy *= -0.35;
        T.vx *= 0.5;
        T.vr *= 0.35;
      }
    }
  }
  present() {
    const n = this.group;
    n.position.set(this.x, this.y || 0, this.z);
    const H = this.H,
      s = this.sq;
    for (const d of [this.whole, this.bottom, this.top]) {
      if (!d.mesh.visible) continue;
      const R = d.rb,
        b = this.wob;
      R.px[0] = 0;
      R.py[0] = 0;
      R.px[1] = Math.sin(b * 0.7) * H * 0.5 * s;
      R.py[1] = H * 0.5 * s;
      R.px[2] = Math.sin(b) * H * s;
      R.py[2] = H * Math.cos(b) * s;
      R.sample();
      R.ws.fill(s ** -0.7);
      d.mesh.scale.setScalar(1 - this.fade);
    }
    let acc = 0;
    for (const c of this.cracks) {
      const n2 = c.w.length;
      for (let i = 0; i < n2; i++) c.w[i] = c.w0[i] * smooth(0, 0.12, this.crack * 1.15 - acc - (i / n2) * 0.45);
      acc += 0.17;
    }
    if (this.whole.mesh.visible) this.whole.write(1);
    if (this.open) {
      this.bottom.write(1);
      this.top.write(1);
      this.top.mesh.position.set(this.topV.x, this.topV.y, 0.05);
      this.top.mesh.rotation.z = this.topV.r;
      this.bottom.mesh.position.z = 0.06;
    }
  }
  dispose() {
    for (const d of [this.whole, this.bottom, this.top]) d.dispose();
  }
}
const resample2 = (pts, step) => {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]],
      n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]);
  }
  out.push(pts[pts.length - 1]);
  return out;
};
