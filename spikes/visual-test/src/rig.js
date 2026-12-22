// The rig: turns a cleaned record into a living drawing.
//  step    - a soft body: the torso is a column of weights on springs; ears, tails and hats are spring chains
//  (drawing.js then bends every shape along its springs and re-inks the outline)
import * as THREE from 'three';
import {
  clamp,
  lerp,
  smooth,
  rng,
  closedSpline,
  openSpline,
  resample,
  roughen,
  meshShape,
  inside,
  mix3,
  shift,
  toOklch,
  polyNormals,
} from './geom.js';
import { EARS, TOPS, BACKS, TAILS, NECKS, ARMS, LEGS, MAT, blade, own, line } from './parts.js';
import { house, SKINS, PATTERNS, EYES, PUPILS, MOUTHS, NOSES, CHEEKS, HEARTS } from './record.js';
import { inkMaterial } from './shader.js';
import { Drawing, Ribbon, bezier, SEG, INK_W } from './drawing.js';

const D = Math.PI / 180,
  NODES = 5;

export class Rig extends Drawing {
  constructor(rec) {
    super();
    this.rec = rec;
    this.pal = rec.pal;
    this.r = rng(rec.seed);
    this.parts = [];
    this.chains = [];
    this.spring = 0; // how loosely trailing parts swing; the creature sets it before every step
    const m = rec.moves; // the same three numbers drive every spring, so a stone creature is stiff all over
    const skinStiff =
      { stone: 1.7, gem: 1.7, wood: 1.5, glaze: 1.35, jelly: 0.72, cloud: 0.85, fuzz: 0.95 }[rec.skin] || 1;
    this.soft = {
      f: lerp(5.2, 3.1, m.bounce) * skinStiff * lerp(1.1, 0.92, m.weight),
      z: lerp(0.5, 0.24, m.bounce) * (skinStiff > 1.3 ? 1.4 : 1),
      gain: lerp(0.45, 0.95, m.bounce) / Math.sqrt(skinStiff),
    };
    this.dims();
    this.makeBody();
    this.makeLimbs();
    const k = this.kit(),
      u = this.hu,
      b = this.bu;
    if (rec.neck) {
      const y = this.hosted === 'head' ? 0.93 : clamp((this.faceC[1] - this.faceU * 0.62) / this.H, 0.2, 0.5),
        w = this.hosted === 'head' ? b * 0.8 : Math.abs(this.ray(this.bodyPoly, 0, y * this.H, Math.PI / 2)[0]) * 0.98;
      NECKS[rec.neck.kind](this.tint(k, rec.neck), b, rec.neck.size, u, y, w);
    }
    if (rec.back) BACKS[rec.back.kind](this.tint(k, rec.back), b, rec.back.size);
    if (rec.tail) TAILS[rec.tail.kind](this.tint(k, rec.tail), b, rec.tail.size);
    if (rec.ears) EARS[rec.ears.kind](this.tint(k, rec.ears), u, rec.ears.size);
    if (rec.top) TOPS[rec.top.kind](this.tint(k, rec.top), u, rec.top.size);
    rec.own.forEach((o, i) => own(k, o, i, u, b));
    if (rec.plan === 'float') this.wisps(k);
    this.skinMat = MAT[rec.skin];
    this.compile();
    this.makeMaterial();
    this.finish(this.mat);
    this.settle();
  }

  // ---- proportions: from the record's few numbers to sizes that stay cute -----------------------------
  dims() {
    const R = this.rec,
      s = R.size,
      t = Math.sqrt(R.tall);
    this.legL = 0.17 * s * R.legLength;
    if (R.plan === 'blob' || R.plan === 'float') {
      this.H = 0.74 * s * t;
      this.bw = (0.365 * s) / t;
      this.hosted = 'body';
    } else if (R.plan === 'biped') {
      this.H = 0.4 * s * t;
      this.bw = (0.235 * s) / Math.sqrt(t);
      this.hosted = 'head';
      this.headH = 0.55 * s * R.headSize;
      this.hw = 0.335 * s * R.headSize;
    } else {
      this.H = 0.37 * s * t;
      this.bw = (0.39 * s) / Math.sqrt(t);
      this.hosted = 'head';
      this.headH = 0.47 * s * R.headSize;
      this.hw = 0.29 * s * R.headSize;
      this.legL = 0.15 * s * R.legLength;
    }
    this.hu = this.hosted === 'head' ? this.hw : this.bw * 0.92;
    this.bu = this.bw;
    this.scaleRef = s;
    this.inkW = INK_W * lerp(0.9, 1.1, (s - 0.72) / 0.58);
  }
  // Half-widths, bottom to top, inside rounded caps: a dome above and a flatter, cushiony base below.
  outline(widths, hw, H) {
    const n = widths.length,
      w = openSpline([[-0.5, widths[0]], ...widths.map((v, i) => [i, v]), [n - 0.5, widths[n - 1]]], 0.2);
    const at = (t) => {
      const x = t * n - 0.5;
      for (let i = 1; i < w.length; i++)
        if (w[i][0] >= x) {
          const a = w[i - 1],
            b = w[i];
          return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0] || 1), 0, 1));
        }
      return widths[n - 1];
    };
    const top = clamp((widths[n - 1] * hw * 0.95) / H, 0.06, 0.5),
      bot = clamp((widths[0] * hw * (this.rec.plan === 'float' ? 0.9 : 0.62)) / H, 0.06, 0.4),
      R = [],
      N = 26;
    for (let i = 1; i < N; i++) {
      const t = 0.5 - 0.5 * Math.cos((Math.PI * i) / N);
      let k = 1;
      if (t > 1 - top) k = Math.sqrt(Math.max(0, 1 - ((t - 1 + top) / top) ** 2));
      if (t < bot) k = Math.max(0, 1 - ((bot - t) / bot) ** 2.6) ** (1 / 2.6);
      R.push([at(t) * k * hw, t * H]);
    }
    return resample(
      closedSpline(
        [
          [0, 0],
          ...R,
          [0, H],
          ...R.slice()
            .reverse()
            .map(([x, y]) => [-x, y]),
        ],
        0.02,
      ),
      0.028,
    );
  }
  rough(poly, amp = 1, seed = 1) {
    const s = this.rec.skin,
      st = { fuzz: ['tuft', 0.034], cloud: ['scallop', 0.036], stone: ['facet', 0.024], gem: ['facet', 0.03] }[s];
    return st ? roughen(poly, st[0], st[1] * amp * this.scaleRef, this.rec.seed + seed) : poly;
  }
  makeBody() {
    const { pal, skin } = this.rec,
      M = MAT[skin] || MAT.smooth,
      face = this.hosted;
    const poly = this.rough(this.outline(this.rec.shape, this.bw, this.H));
    this.bodyPoly = poly;
    this.body = new Ribbon(this.H, NODES - 1);
    const grad = (H, lift) => (x, y) => {
      const t = clamp(y / H + lift, 0, 1);
      return t > 0.5 ? mix3(pal.skin, pal.light, (t - 0.5) * 2) : mix3(pal.deep, pal.skin, smooth(0, 0.5, t));
    };
    this.bodyCol = grad(this.H, face === 'head' ? -0.12 : 0);
    this.headCol = face === 'head' ? grad(this.headH, 0.12) : null;
    this.parts.push({
      id: 'body',
      rb: this.body,
      z: 0,
      group: true,
      cls: face === 'body' ? 4 : 0,
      mat: M,
      fills: [{ poly, colorAt: this.bodyCol, mat: M }],
      inks: [],
      big: true,
    });
    if (face === 'head') {
      const hp = this.rough(this.outline(this.rec.headShape, this.hw, this.headH), 0.9, 7);
      this.headPoly = hp;
      this.head = new Ribbon(this.headH, 1);
      this.headS = { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, s: 1, vs: 0 };
      this.parts.push({
        id: 'head',
        rb: this.head,
        z: 5,
        cls: 5,
        mat: M,
        fills: [{ poly: hp, colorAt: this.headCol, mat: M }],
        inks: [],
        big: true,
      });
    } else {
      this.headPoly = poly;
      this.head = this.body;
    }
    // where the face sits, in the rest coordinates of its host
    const H = face === 'head' ? this.headH : this.H,
      hw = face === 'head' ? this.hw : this.bw,
      sh = face === 'head' ? this.rec.headShape : this.rec.shape;
    const widthAt = (y) => {
      let w = 0;
      for (let x = 0; x < hw * 1.3; x += hw / 24) if (inside(this.headPoly, x, y)) w = x;
      return w;
    };
    let fy = face === 'head' ? H * 0.46 : H * clamp(lerp(0.5, 0.66, (this.rec.tall - 0.7) / 0.7), 0.48, 0.67);
    // slim tops (drops, onions) push the face down to where there is room for it
    while (widthAt(fy + H * 0.1) < hw * 0.62 && fy > H * 0.36) fy -= H * 0.03;
    const rx = Math.max(widthAt(fy), hw * 0.55) * 1.0,
      ry = Math.min(Math.max(H - fy, fy) * 1.02, rx * 1.5);
    this.faceC = [0, fy, rx, ry];
    this.faceU = Math.min(rx, ry * 1.1);
    this.headMid = [0, H * 0.5];
  }

  // ---- the kit handed to the part catalogue -------------------------------------------------------------
  kit() {
    const p = this.rec.pal,
      self = this;
    return {
      skin: p.skin,
      second: p.second,
      accent: p.accent,
      cream: p.cream,
      butter: p.butter,
      horn: p.horn,
      leaf: p.leaf,
      leafTip: p.leafTip,
      inner: p.inner,
      tuftc: p.tuftc,
      onePiece: this.hosted === 'body',
      skinName: this.rec.skin,
      house: (c) => house(c, { lo: 0.36, c: 0.19 }),
      add: (o) => self.addPart(o),
      pair: (id, at, o) => {
        for (const s of [-1, 1])
          self.addPart({
            ...o,
            ...at,
            id: id + (s < 0 ? 'L' : 'R'),
            on: 'head',
            side: s,
            phi: at.phi * s,
            ang: (o.ang || 0) * s,
            curl: (o.curl || 0) * s,
            mirror: s < 0,
            z: (o.front ? 1.4 : -1.4) + (s < 0 ? 0.2 : 0),
            drive: o.drive || id,
          });
      },
      tail: (o) =>
        self.addPart({ id: 'tail', on: 'body', at: [-0.5 * self.bw, 0.17], depth: -0.55, z: -8, drive: 'tail', ...o }),
      wings: (b, s, poly, col, tip, mat = 'petal') => {
        for (const d of [-1, 1])
          self.addPart({
            id: 'wing' + d,
            on: 'body',
            at: [d * 0.42 * b, self.hosted === 'head' ? 0.8 : 0.56],
            depth: -0.5,
            side: d,
            mirror: d < 0,
            ang: d * 52,
            len: 1.2 * b * s,
            K: 3,
            f: 4.5,
            z: -6.4 + (d < 0 ? 0.8 : 0),
            drive: 'wing',
            fills: [{ poly, col, tip, mat }],
            inks: [
              line(
                [
                  [0.02, 0.08 * b],
                  [0.3 * b * s, 0.78 * b * s],
                ],
                0.6,
              ),
              line(
                [
                  [0, 0.12 * b],
                  [0.02 * b, 0.8 * b * s],
                ],
                0.6,
              ),
            ],
          });
      },
    };
  }
  tint(k, thing) {
    if (!thing.color) return k;
    const c = k.house(hexOf(thing.color));
    return {
      ...k,
      accent: c,
      second: c,
      skin: k.skin,
      leaf: c,
      leafTip: shift(c, 0.09),
      tuftc: c,
      horn:
        thing.kind === 'horns' || thing.kind === 'nubs' || thing.kind === 'antlers' || thing.kind === 'unicorn'
          ? c
          : k.horn,
    };
  }
  ray(poly, cx, cy, phi) {
    // where a ray from the middle leaves the outline
    const sx = Math.sin(phi),
      sy = Math.cos(phi);
    let r = 0;
    const step = 0.01;
    while (r < 2 && inside(poly, cx + sx * (r + step), cy + sy * (r + step))) r += step;
    return [cx + sx * r, cy + sy * r, r];
  }
  addPart(o) {
    const host = o.to || this.parts.find((p) => p.id === (o.on === 'head' && this.hosted === 'head' ? 'head' : 'body'));
    const onHead = o.on === 'head',
      poly = onHead ? this.headPoly : this.bodyPoly,
      H = onHead && this.hosted === 'head' ? this.headH : this.H;
    let at;
    if (o.to) at = o.at;
    else if (o.onFace)
      at = [o.sideways * this.faceU, this.faceC[1] - 0.16 * this.faceU]; // just under the eyes: trunks, beards, whiskers
    else if (onHead) {
      if (o.center) at = [0, H * 0.46];
      else {
        const cy = H * 0.5,
          p = this.ray(poly, 0, cy, (o.phi || 0) * D),
          k = 1 - (o.sink || 0);
        at = [p[0] * k, cy + (p[1] - cy) * (o.sink < 0 ? 1 : k) + (o.sink < 0 ? -o.sink * this.hu : 0)];
      }
    } else if (o.at[0] === 'edge') {
      const y = o.at[1] * H,
        cy = H * 0.5,
        w = this.ray(poly, 0, y, -Math.PI / 2)[0];
      at = [w * 0.9, y];
    } else if (o.at[0] === 'angle') {
      const p = this.ray(poly, 0, H * 0.45, o.at[1] * D);
      at = [p[0] * 0.92, H * 0.45 + (p[1] - H * 0.45) * 0.92];
    } else at = [o.at[0], o.at[1] * H];
    const K = o.K || 1,
      rb = new Ribbon(o.len, K),
      curl = Array.isArray(o.curl)
        ? o.curl
        : Array.from({ length: K }, (_, i) => {
            const e = o.tight ? 1 + o.tight * (i / K) : 1;
            return e;
          });
    if (!Array.isArray(o.curl)) {
      const sum = curl.reduce((a, b) => a + b, 0);
      for (let i = 0; i < K; i++) curl[i] = ((o.curl || 0) * D * curl[i]) / sum;
    }
    const fills = o.fills.map((f) => ({
      ...f,
      poly: o.mirror ? f.poly.map(([x, y]) => [-x, y]).reverse() : f.poly,
      mat: MAT[f.mat] || (f.col === this.rec.pal.skin ? MAT[this.rec.skin] : MAT.smooth),
    }));
    const inks = (o.inks || []).map((l) => (o.mirror ? { ...l, pts: l.pts.map(([x, y]) => [-x, y]) } : l));
    const base = o.to ? host.z : host.z;
    const p = {
      id: o.id,
      host,
      at,
      ang: (o.ang || 0) * D,
      curl,
      rb,
      z: base + (o.z ?? 0.5),
      cls: 3,
      fills,
      inks,
      light: o.light,
      depth: (o.depth || 0) * (onHead ? this.hu : this.bu),
      onHead: onHead || host.onHead,
      f: o.f || 6,
      flop: o.flop || 0,
      drive: o.drive,
      side: o.side || 0,
      merge: o.merge,
      rootOpen: o.rootOpen || 0,
      blanket: o.blanket,
      body: o.body,
      chain: true,
      planar:
        (o.planar ??
          (!o.side &&
            !o.body &&
            !o.still &&
            o.drive !== 'float' &&
            o.drive !== 'wisp' &&
            !(o.phi && o.on === 'head'))) ||
        host.planar,
      stick: o.rigid ? 1 : 0,
      lamp: o.lamp,
    };
    if (o.merge) {
      p.rootOpen = 0;
      const rc = (host.id === 'head' ? this.headCol : this.bodyCol)(at[0], at[1]);
      p.rootCol = rc;
    }
    this.parts.push(p);
    this.chains.push(p);
    return p;
  }
  wisps(k) {
    // floaters trail soft streamers instead of legs
    const b = this.bw,
      l0 = 0.12 * this.H;
    for (const [i, [x, l, w, c]] of [
      [-0.52, 0.5, 0.2, 34],
      [0.02, 0.86, 0.26, 58],
      [0.5, 0.42, 0.19, 30],
    ].entries())
      this.addPart({
        id: 'wisp' + i,
        on: 'body',
        at: [x * b, 0.13],
        ang: 184,
        curl: c,
        len: l * b + l0,
        K: 5,
        f: 1.9,
        z: -0.6 - i * 0.05,
        merge: true,
        drive: 'wisp',
        fills: [
          {
            poly: blade([w * b, w * 0.95 * b, w * 0.6 * b, w * 0.28 * b, 0], l * b + l0, { tip: 'point' }),
            col: this.rec.pal.deep,
            tip: this.rec.pal.deep,
          },
        ],
      });
  }
  makeLimbs() {
    const { pal, plan } = this.rec,
      k = this.kit(),
      quad = plan === 'quad',
      M = MAT[this.rec.skin];
    this.legs = [];
    this.arms = [];
    const limb = (kind, table, len, w, o) => {
      const s = table[kind](k, len, w),
        L = s.len || len * (s.scale || 1),
        rb = new Ribbon(L, 1),
        mat = MAT[s.mat] || (s.col ? MAT.smooth : M);
      const poly = s.poly.map(([x, y]) => [x, y]),
        rough = this.rec.skin === 'fuzz' && !s.col ? poly : poly;
      const far = o.far ? 0.045 : 0,
        col = s.col || o.root,
        tip = s.tip || (s.col ? s.col : (o.id.startsWith('arm') && pal.hands) || pal.paws || o.tip);
      const dark = (c) => (far ? shift(c, -far) : c);
      const part = {
        id: o.id,
        rb,
        z: o.z,
        cls: 2,
        limb: true,
        far: o.far,
        group: o.group,
        rootOpen: o.rootOpen ?? L * 0.3,
        flip: -1,
        mat,
        fills: [
          {
            poly: rough,
            col: dark(col),
            tip: dark(tip),
            mat,
            mix: s.tipSharp ? [s.tipSharp - 0.01, s.tipSharp + 0.01] : pal.paws ? [0.35, 0.85] : [0.45, 1],
          },
          ...(s.extra || []).map((e) => ({ ...e, mat: MAT.horn })),
        ],
        inks: s.inks,
        L,
      };
      this.parts.push(part);
      return part;
    };
    if (plan !== 'float') {
      const w = this.bw * (quad ? 0.2 : plan === 'blob' ? 0.27 : 0.33),
        root = this.bodyCol(0, 0.02 * this.H);
      const spots = quad
        ? [
            [0.56, 0, 0],
            [0.7, 1, 0.5],
            [-0.6, 0, 0.5],
            [-0.42, 1, 0],
          ]
        : [
            [-0.44, 0, 0],
            [0.42, 1, 0.5],
          ];
      spots.forEach(([x, far, phase], i) => {
        const p = limb(this.rec.legs, LEGS, this.legL + 0.2 * this.H, w, {
          id: 'leg' + i,
          far,
          z: far ? -3 : quad ? 1.2 : -0.5,
          group: !far && !quad,
          root,
          tip: pal.deep,
          rootOpen: quad && !far ? this.H * 0.26 : far && quad ? 0 : 0.16 * this.H + this.legL * 0.3,
        });
        this.legs.push({
          part: p,
          x: x * this.bw,
          far,
          phase,
          i,
          hipY: 0.18 * this.H,
          foot: { x: x * this.bw, y: 0, a: 0 },
          front: x > 0,
        });
      });
    }
    if (!quad) {
      const ys = this.hosted === 'head' ? 0.72 : 0.42,
        y = ys * this.H,
        len = (this.hosted === 'head' ? 0.235 : 0.25) * this.rec.size * this.rec.armLength,
        w = (this.hosted === 'head' ? 0.052 : 0.06) * this.rec.size * Math.sqrt(this.rec.armLength);
      for (const side of [-1, 1]) {
        const edge = Math.abs(this.ray(this.bodyPoly, 0, y, (side * Math.PI) / 2)[0]),
          root = this.bodyCol(0, y);
        const p = limb(this.rec.arms, ARMS, len, w, {
          id: side < 0 ? 'armN' : 'armF',
          far: side > 0,
          z: side < 0 ? 10 : -4,
          root,
          tip: pal.deep,
          rootOpen: side < 0 ? len * 0.3 : 0,
        });
        this.arms.push({
          part: p,
          side,
          sx: side * (edge - w * 0.55),
          sy: y,
          len: p.L,
          h: { x: 0, y: 0, vx: 0, vy: 0 },
          target: { x: 0, y: 0, w: 0 },
          near: side < 0,
        });
      }
    }
  }

  makeMaterial() {
    const R = this.rec,
      P = R.pal,
      v4 = (...a) => ({ value: new THREE.Vector4(...a) }),
      v3 = (c) => ({ value: new THREE.Vector3(...c) });
    const pat = (p) => {
      if (!p) return v4(0, 1, 0, 0);
      const where = { all: 7, body: 1, head: 2, limbs: 4 }[p.where];
      return v4(
        PATTERNS.indexOf(p.kind),
        p.scale * this.scaleRef,
        this.hosted === 'body' && where === 2
          ? 1
          : ['belly', 'dip', 'rings'].includes(p.kind) && p.where === 'all'
            ? 1
            : ['cap'].includes(p.kind) && this.hosted === 'head'
              ? 2
              : where,
        1,
      );
    };
    const pc = (p) => v3(p ? (p.color ? house(hexOf(p.color), { lo: 0.3, hi: 0.96, c: 0.19 }) : P.second) : P.second);
    const E = R.eyes,
      fu = this.faceU,
      big = { button: 0.15, glossy: 0.225, iris: 0.225, glow: 0.17 }[E.kind];
    const size = big * E.size * (E.count === 1 ? 1.45 : 1),
      spread = clamp(0.44 * E.spread, size * 1.12, 0.78 - size * 0.3),
      ey = 0.06 + 0.12 * E.height;
    const my = ey - size * E.tall * 0.72 - (this.hosted === 'body' && R.heart ? 0.045 : 0.15); // a heart in the belly pushes the mouth up between the eyes
    const mw = { smile: 0.105, cat: 0.125, beak: 0.13, tiny: 0.05, wide: 0.24, wavy: 0.13, fang: 0.13, buck: 0.11 }[
      R.mouth
    ];
    const [L] = toOklch(P.skin);
    this.faceBase = { size, spread, ey, my, mw };
    this.u = {
      uShade: v3(P.skin.map((v, i) => clamp(P.shade[i] / Math.max(v, 0.004), 0.3, 1))),
      uInk: v3(P.ink),
      uOwnGlow: { value: 0 },
      uClip: { value: -99 },
      uP1: pat(R.patterns[0]),
      uP2: pat(R.patterns[1]),
      uP1c: pc(R.patterns[0]),
      uP2c: pc(R.patterns[1]),
      uBox: v4(this.bw, this.H, this.hw || this.bw, this.headH || this.H),
      uHeart: v4(
        0.0,
        this.H * (this.hosted === 'body' ? 0.3 : 0.45),
        (this.hosted === 'body' ? 0.085 : 0.07) * R.size * (R.heart?.size || 1) * (R.heart?.kind === 'orb' ? 1.1 : 1),
        R.heart ? HEARTS.indexOf(R.heart.kind) : 0,
      ),
      uHeartCol: v3(P.heart),
      uHeartOn: { value: 1 },
      uHeartLift: { value: 0 },
      uSeed: { value: (R.seed % 977) / 31 },
      uYawB: { value: 0.3 },
      uFace: v4(...this.faceC),
      uLook: v4(0.42, 0, fu, 0),
      uEyeA: v4(1, 1, 1, 0),
      uEyeB: v4(0, 0, { iris: 0.72, glossy: 0.8 }[E.kind] || 0.7, 0),
      uEyeC: v4(EYES.indexOf(E.kind), E.tall, PUPILS.indexOf(E.pupil), 1),
      uEyeD: v4((this.inkW * 0.82) / fu, size, spread, 0),
      uMouthA: v4(0, my, mw, 1),
      uMouthB: v4(
        { smile: 0, cat: 1, beak: 2, tiny: 3, wide: 4, wavy: 5, fang: 0, buck: 0 }[R.mouth],
        0,
        { fang: 1, buck: 2 }[R.mouth] || 0,
        E.count,
      ),
      uCheek: v4(Math.min(spread + size * 0.75, 0.74), ey - size * E.tall * 0.62 - 0.1, 0.15, 1),
      uNose: v4(R.mouth === 'beak' ? 0 : NOSES.indexOf(R.nose), my + 0.115, 0.062, R.muzzle ? 1 : 0),
      uBrow: v4(0, 0, ey, CHEEKS.indexOf(R.cheeks)),
      uEyeCol: v3(E.kind === 'glow' ? P.glowEye : P.eye),
      uEyeWhite: v3([1, 0.985, 0.955]),
      uCheekCol: v3(P.cheek),
      uMouthCol: v3([0.2, 0.035, 0.05]),
      uNoseCol: v3(
        R.mouth === 'beak'
          ? shift(house(hexOf('#f5b04a')), 0)
          : L < 0.5
            ? shift(P.skin, 0.32, 0.6)
            : mix3(P.ink, [0.8, 0.25, 0.22], 0.35),
      ),
      uMuzzleCol: v3(P.cream),
      uLidCol: v3(P.lid),
      uSquish: { value: 1 },
    };
    if (R.mouth === 'beak') {
      this.u.uMouthA.value.y = my + 0.05;
    }
    this.mat = inkMaterial(true, this.u);
  }

  // ---- physics -----------------------------------------------------------------------------------------------
  settle() {
    this.pose = defaultPose(this);
    this.tmp = { x: 0, y: 0, a: 0 };
    this.lamp = null;
    for (let i = 0; i < NODES; i++) {
      this.body.px[i] = 0;
      this.body.py[i] = this.legL + (this.H * i) / (NODES - 1);
    }
    if (this.headS) {
      this.headS.y = this.legL + this.H * 0.9;
    }
    for (let i = 0; i < 90; i++) this.step(1 / 120, 0, 0);
    this.write(1);
  }

  // ax, ay: how the creature's root accelerates, in its own frame (x = forward). Everything soft lags behind it.
  step(dt, ax, ay) {
    const P = this.pose,
      B = this.body,
      n = NODES - 1,
      w = this.soft,
      L0 = this.H / n,
      floor = 0.01 - P.rootY;
    // torso: a column of weights. The bottom one rides the legs.
    const side = this.rec.plan === 'quad' ? 2.6 : 1.25,
      om = (2 * Math.PI * w.f) / 0.36,
      sub = clamp(Math.ceil(dt * om * Math.sqrt(side * 4)), 2, 8),
      h = dt / sub,
      stiffest = 0.55 / (h * h),
      k = om * om, // stiff bodies take smaller steps; `stiffest` is what one step can carry
      c = 2 * w.z * om * 0.55,
      kl = (2 * Math.PI * (w.f * 1.7)) ** 2,
      cl = 2 * 0.38 * Math.sqrt(kl);
    const hip = this.legL * P.leg + P.hipY,
      gx = -ax * w.gain,
      gy = -ay * w.gain;
    for (let s = 0; s < sub; s++) {
      for (let i = 0; i <= n; i++) {
        this.fx[i] = gx;
        this.fy[i] = gy * (i === 0 ? 0.55 : 1);
      }
      this.fx[0] += (P.hipX - B.px[0]) * kl - B.vx[0] * cl;
      this.fy[0] += (hip - B.py[0]) * kl - B.vy[0] * cl;
      for (let i = 1; i <= n; i++) {
        const u = (i - 0.5) / n,
          th = P.lean + P.bend * u,
          len = L0 * P.stretch * (1 + P.breath * (0.6 + 0.8 * Math.sin(Math.PI * u)));
        const tx = B.px[i - 1] + Math.sin(th) * len,
          ty = B.py[i - 1] + Math.cos(th) * len;
        let ex = tx - B.px[i],
          ey = ty - B.py[i];
        const kk = k * (i === 1 ? 1.25 : 1);
        const seg = Math.hypot(B.px[i] - B.px[i - 1], B.py[i] - B.py[i - 1]);
        const soft0 = L0 * Math.min(0.78, P.stretch * 0.92),
          hard = seg < soft0 ? 1 + ((soft0 - seg) / L0) * 9 : seg > L0 * 1.2 ? 1 + (seg / L0 - 1.2) * 6 : 1; // flesh hardens as it is squashed flat or pulled long
        const Fx =
            ex * Math.min(kk * hard * side, stiffest) -
            (B.vx[i] - B.vx[i - 1]) * Math.min(c * Math.sqrt(side), 0.5 / h),
          Fy = ey * Math.min(kk * hard, stiffest) - (B.vy[i] - B.vy[i - 1]) * c;
        this.fx[i] += Fx;
        this.fy[i] += Fy;
        this.fx[i - 1] -= Fx * 0.5;
        this.fy[i - 1] -= Fy * 0.5;
      }
      for (let i = 0; i <= n; i++) {
        B.vx[i] += this.fx[i] * h;
        B.vy[i] += this.fy[i] * h;
        B.px[i] += B.vx[i] * h;
        B.py[i] += B.vy[i] * h;
        const lo = floor + (i ? 0.02 + i * 0.012 : 0);
        if (B.py[i] < lo) {
          B.py[i] = lo;
          if (B.vy[i] < 0) B.vy[i] *= -0.1;
        }
      }
    }
    B.sample();
    for (let s = 0; s <= SEG; s++) {
      const i = Math.min(n - 1, ((s / SEG) * n) | 0),
        a = Math.hypot(B.px[i + 1] - B.px[i], B.py[i + 1] - B.py[i]) / L0;
      this.ws[s] = clamp(Math.pow(Math.max(a, 0.2), -0.68), 0.72, 1.75);
    }
    const long = this.rec.plan === 'quad' ? lerp(0.58, 1, P.turnC) : 1;
    for (let s = 0; s <= SEG; s++) {
      const a = this.ws[Math.max(0, s - 1)],
        b = this.ws[s],
        d = this.ws[Math.min(SEG, s + 1)],
        u = s / SEG;
      B.ws[s] = ((a + 2 * b + d) / 4) * (1 + P.pear * (0.5 - u) * 1.5) * P.wide * long;
    }
    // head: its own weight on a neck spring, with its own squash
    if (this.headS) {
      const H = this.headS,
        q = this.tmp,
        quad = this.rec.plan === 'quad';
      B.at(quad ? this.bw * 0.6 * P.turnC : 0, this.H * (quad ? 0.62 : 0.9), q);
      const tx = q.x + P.headX * this.hw + (quad ? 0.1 * this.hw * P.turnC : 0),
        ty = q.y + P.headY * this.headH - 0.04 * this.headH,
        f = w.f * 1.25,
        kh = (2 * Math.PI * f) ** 2,
        ch = 2 * (w.z + 0.12) * 2 * Math.PI * f;
      H.vx += ((tx - H.x) * kh - H.vx * ch - ax * 0.8) * dt;
      H.vy += ((ty - H.y) * kh * 1.6 - H.vy * ch * 1.2 - ay * 0.9) * dt;
      H.x += H.vx * dt;
      H.y += H.vy * dt;
      H.x = clamp(H.x, tx - 0.12, tx + 0.12);
      H.y = clamp(H.y, ty - 0.1, ty + 0.14);
      if (H.y < floor + 0.01) {
        H.y = floor + 0.01;
        if (H.vy < 0) H.vy = 0;
      }
      const ta = (quad ? 0 : q.a * 0.55) + P.headA - (tx - H.x) * 1.4;
      H.va += ((ta - H.a) * kh * 0.6 - H.va * ch * 0.8) * dt;
      H.a += H.va * dt;
      const ts = P.headS * (1 + clamp((H.y - ty) * 1.8, -0.2, 0.16));
      H.vs += ((ts - H.s) * kh * 1.3 - H.vs * ch) * dt;
      H.s += H.vs * dt;
      H.s = clamp(H.s, 0.6, 1.35);
      const R = this.head,
        dx = Math.sin(H.a),
        dy = Math.cos(H.a);
      R.px[0] = H.x;
      R.py[0] = H.y;
      R.px[1] = H.x + dx * this.headH * H.s;
      R.py[1] = H.y + dy * this.headH * H.s;
      R.sample();
      R.ws.fill(clamp(H.s ** -0.75, 0.75, 1.5));
    }
    const yaw = P.yaw,
      cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      cyB = Math.cos(P.yawB),
      syB = Math.sin(P.yawB),
      q = this.tmp;
    for (const p of this.chains) {
      const R = p.rb,
        onRoot = p.host.id === 'head' || p.host.id === 'body',
        c1 = p.onHead ? cy : cyB,
        s1 = p.onHead ? sy : syB;
      const x = onRoot
        ? p.at[0] * (p.body ? 1 : lerp(1, c1, 0.75)) + (p.depth + (p.onHead ? 0.1 * this.hu : 0)) * s1
        : p.at[0];
      p.host.rb.at(x, p.at[1], q);
      let a = q.a + p.ang,
        scaleW = 1;
      if (p.drive === 'ear') {
        a += (p.side < 0 ? -1 : 1) * -P.earUp * (p.blanket ? 1.7 : 1) + (p.side < 0 ? P.earL : P.earR) * p.side;
      } else if (p.drive === 'horn') a += 0;
      else if (p.drive === 'tail') a = q.a * 0.6 + p.ang + P.tail;
      else if (p.drive === 'wing') {
        a += p.side * P.wing;
        scaleW = clamp(1 - Math.abs(P.wing) * 0.35, 0.4, 1);
      } else if (p.drive === 'flame') {
        a += Math.sin(P.t * 5.1 + p.off) * 0.1;
      } else if (p.drive === 'float') {
        a = 0;
      } else if (p.drive === 'wisp') a += Math.sin(P.t * 2.1 + p.off * 9) * 0.2;
      const seg = R.len / R.K,
        f0 = 2 * Math.PI * p.f * lerp(1.12, 0.9, this.rec.moves.bounce),
        // How fast a part stops swinging. Under about 0.5 every joint exaggerates the one before it, so a mere glance
        // rings through a long ear for seconds. `spring` goes from 0 (follows, no swing) to 1 (loose, as first built).
        z = lerp(lerp(1, 0.85, this.rec.moves.bounce), lerp(0.34, 0.2, this.rec.moves.bounce), this.spring);
      R.px[0] = q.x + (p.drive === 'float' ? 0 : 0);
      R.py[0] = q.y + (p.drive === 'float' ? Math.sin(P.t * 1.7) * 0.02 : 0);
      let pa = a - p.curl[0] * 0.5,
        vx0 = 0,
        vy0 = 0;
      if (R.fresh) {
        let aa = pa;
        for (let i = 1; i <= R.K; i++) {
          aa += p.curl[i - 1];
          R.px[i] = R.px[i - 1] + Math.sin(aa) * seg;
          R.py[i] = R.py[i - 1] + Math.cos(aa) * seg;
        }
        R.fresh = false;
      }
      for (let i = 1; i <= R.K; i++) {
        const wrapC = p.blanket ? 1 + 0.95 * P.wrap : 1,
          flame = p.drive === 'flame' ? Math.sin(P.t * 7.3 - i * 1.1 + p.off) * 0.09 * i : 0,
          th = pa + p.curl[i - 1] * wrapC + flame;
        if (p.stick) {
          R.px[i] = R.px[i - 1] + Math.sin(th) * seg;
          R.py[i] = R.py[i - 1] + Math.cos(th) * seg;
          pa = th;
          continue;
        }
        const kf = f0 * (1 - (0.35 * (i - 1)) / R.K),
          tx = R.px[i - 1] + Math.sin(th) * seg,
          ty = R.py[i - 1] + Math.cos(th) * seg,
          ox = R.px[i],
          oy = R.py[i];
        R.vx[i] += ((tx - ox) * kf * kf - (R.vx[i] - vx0) * 2 * z * kf - ax * 0.9) * dt;
        R.vy[i] += ((ty - oy) * kf * kf - (R.vy[i] - vy0) * 2 * z * kf - ay * 0.8 - 9 * p.flop) * dt;
        let nx = ox + R.vx[i] * dt,
          ny = oy + R.vy[i] * dt;
        const dx = nx - R.px[i - 1],
          dy = ny - R.py[i - 1],
          l = Math.hypot(dx, dy) || 1;
        nx = R.px[i - 1] + (dx / l) * seg;
        ny = R.py[i - 1] + (dy / l) * seg;
        let da = Math.atan2(dx, dy) - th;
        da = ((da + 9.42478) % 6.28319) - 3.14159;
        const lim = p.blanket ? 0.3 : 0.7; // a joint only bends so far, so wide soft parts fold instead of creasing
        if (Math.abs(da) > lim) {
          const e = th + Math.sign(da) * lim;
          nx = R.px[i - 1] + Math.sin(e) * seg;
          ny = R.py[i - 1] + Math.cos(e) * seg;
        }
        if (ny < floor + 0.015) ny = floor + 0.015;
        R.vx[i] = clamp((nx - ox) / dt, -14, 14);
        R.vy[i] = clamp((ny - oy) / dt, -14, 14);
        R.px[i] = nx;
        R.py[i] = ny;
        vx0 = R.vx[i];
        vy0 = R.vy[i];
        pa = Math.atan2(nx - R.px[i - 1], ny - R.py[i - 1]);
      }
      R.sample();
      if (p.blanket) R.soften();
      if (scaleW !== 1 || p.drive === 'wing') R.ws.fill(scaleW);
      if (p.lamp) this.lamp = { x: R.cx[SEG], y: R.cy[SEG] };
    }
    for (const l of this.legs) {
      B.at(l.x * (this.rec.plan === 'quad' ? 1 : cyB), l.hipY * (l.up ? 0.45 : 1), q);
      const f = l.foot,
        Lr = l.part.L,
        reach = Lr * 1.12;
      if (q.y - f.y > reach) f.y = q.y - reach;
      const up = Math.max(0.03, q.y - f.y),
        k1 = clamp(Lr / Math.hypot(q.x - f.x, up), 0.6, 1.6);
      bezier(
        l.part.rb,
        q.x,
        q.y,
        f.x - Math.sin(f.a) * Lr * 0.55,
        f.y + Math.cos(f.a) * Lr * 0.55,
        f.x,
        f.y,
        clamp(Math.sqrt(k1), 0.82, 1.28),
      );
    }
    for (const a of this.arms) {
      B.at(a.sx * lerp(1, cyB, 0.6), a.sy, q);
      const out = a.side * (0.3 + P.armOut) - q.a,
        hx = q.x + Math.sin(out + P.armSwing * a.side) * a.len * 0.94,
        hy = q.y - Math.cos(out + P.armSwing * a.side) * a.len * 0.94,
        t = a.target;
      let tx = lerp(hx, t.x, t.w),
        ty = lerp(hy, t.y, t.w);
      const dx = tx - q.x,
        dy = ty - q.y,
        d = Math.hypot(dx, dy),
        mx = a.len * 1.3;
      if (d > mx) {
        tx = q.x + (dx / d) * mx;
        ty = q.y + (dy / d) * mx;
      }
      const H = a.h,
        f = 2 * Math.PI * lerp(6.5, 4.6, this.rec.moves.bounce);
      if (H.fresh === undefined) {
        H.x = tx;
        H.y = ty;
        H.fresh = 0;
      }
      H.vx += ((tx - H.x) * f * f - H.vx * f * 0.95 - ax * 0.7) * dt;
      H.vy += ((ty - H.y) * f * f - H.vy * f * 0.95 - ay * 0.6) * dt;
      H.x += H.vx * dt;
      H.y += H.vy * dt;
      if (H.y < floor + 0.02) H.y = floor + 0.02;
      const L = a.len,
        dd = Math.hypot(H.x - q.x, H.y - q.y),
        sag = dd < L ? Math.sqrt(L * L - dd * dd) * 0.42 : 0,
        ux = (H.x - q.x) / (dd || 1),
        uy = (H.y - q.y) / (dd || 1),
        sg = a.side * (H.y > q.y ? 1 : 1);
      bezier(
        a.part.rb,
        q.x,
        q.y,
        (q.x + H.x) / 2 + -uy * sag * sg * (uy > 0 ? 1 : -1) * -1,
        (q.y + H.y) / 2 + ux * sag * sg - sag * 0.3,
        H.x,
        H.y,
        clamp(Math.sqrt(L / Math.max(dd, L * 0.6)), 0.8, 1.15),
      );
    }
  }
}
Rig.prototype.fx = new Float32Array(NODES);
Rig.prototype.fy = new Float32Array(NODES);
Rig.prototype.ws = new Float32Array(SEG + 1);

function hexOf(s) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(s).trim()),
    v = m ? parseInt(m[1], 16) : 0xbbbbbb;
  return [v >> 16, (v >> 8) & 255, v & 255].map((c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
}
// The pose is the only thing behaviour code touches: a handful of plain numbers.
export function defaultPose() {
  return {
    t: 0,
    rootY: 0,
    leg: 1,
    hipX: 0,
    hipY: 0,
    lean: 0,
    bend: 0,
    stretch: 1,
    wide: 1,
    pear: 0,
    breath: 0,
    turnC: 1,
    wrap: 0,
    yaw: 0.42,
    yawB: 0.42,
    headX: 0.06,
    headY: 0,
    headA: 0,
    headS: 1,
    earUp: 0,
    earL: 0,
    earR: 0,
    tail: 0,
    wing: 0,
    armOut: 0,
    armSwing: 0,
  };
}
