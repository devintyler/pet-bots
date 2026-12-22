// A Drawing is a set of flat shapes, each hung on a Ribbon (a bendable axis), merged into ONE mesh.
// Creatures, items, eggs and plants are all Drawings, which is why they share one line and one light.
import * as THREE from 'three';
import { clamp, lerp, smooth, meshShape, mix3, shift } from './geom.js';

export const SEG = 12,
  ZS = 0.0045,
  INK_W = 0.0125;

// One spring chain or rigid stick, sampled as SEG+1 frames along its axis.
export class Ribbon {
  constructor(len, K) {
    this.len = len;
    this.K = K;
    this.px = new Float32Array(K + 1);
    this.py = new Float32Array(K + 1);
    this.vx = new Float32Array(K + 1);
    this.vy = new Float32Array(K + 1);
    this.cx = new Float32Array(SEG + 1);
    this.cy = new Float32Array(SEG + 1);
    this.nx = new Float32Array(SEG + 1);
    this.ny = new Float32Array(SEG + 1);
    this.ws = new Float32Array(SEG + 1).fill(1);
    this.fresh = true;
  }
  // smooth curve through the joints -> evenly spaced frames
  sample(flip = 1) {
    const { px, py, K, cx, cy, nx, ny } = this;
    for (let s = 0; s <= SEG; s++) {
      const u = (s / SEG) * K,
        i = Math.min(K - 1, u | 0),
        t = u - i;
      const i0 = Math.max(0, i - 1),
        i3 = Math.min(K, i + 2),
        t2 = t * t,
        t3 = t2 * t;
      const ax = i ? px[i0] : 2 * px[0] - px[1],
        ay = i ? py[i0] : 2 * py[0] - py[1],
        dx = i + 2 <= K ? px[i3] : 2 * px[K] - px[K - 1],
        dy = i + 2 <= K ? py[i3] : 2 * py[K] - py[K - 1];
      const bx = px[i],
        by = py[i],
        ex = px[i + 1],
        ey = py[i + 1];
      cx[s] = 0.5 * (2 * bx + (ex - ax) * t + (2 * ax - 5 * bx + 4 * ex - dx) * t2 + (3 * bx - ax - 3 * ex + dx) * t3);
      cy[s] = 0.5 * (2 * by + (ey - ay) * t + (2 * ay - 5 * by + 4 * ey - dy) * t2 + (3 * by - ay - 3 * ey + dy) * t3);
      const tx = 0.5 * (ex - ax + 2 * (2 * ax - 5 * bx + 4 * ex - dx) * t + 3 * (3 * bx - ax - 3 * ex + dx) * t2),
        ty = 0.5 * (ey - ay + 2 * (2 * ay - 5 * by + 4 * ey - dy) * t + 3 * (3 * by - ay - 3 * ey + dy) * t2);
      const l = Math.hypot(tx, ty) || 1;
      nx[s] = (ty / l) * flip;
      ny[s] = (-tx / l) * flip;
    }
  }
  soften() {
    const { nx, ny } = this;
    for (let k = 0; k < 3; k++)
      for (let s = 1; s < SEG; s++) {
        const x = nx[s - 1] + 2 * nx[s] + nx[s + 1],
          y = ny[s - 1] + 2 * ny[s] + ny[s + 1],
          l = Math.hypot(x, y) || 1;
        nx[s] = x / l;
        ny[s] = y / l;
      }
  }
  // a straight or evenly curled axis, for things without springs
  pose(x, y, deg = 0, curl = 0) {
    const { px, py, K } = this,
      seg = this.len / K;
    let a = (deg * Math.PI) / 180;
    px[0] = x;
    py[0] = y;
    for (let i = 1; i <= K; i++) {
      px[i] = px[i - 1] + Math.sin(a) * seg;
      py[i] = py[i - 1] + Math.cos(a) * seg;
      a += (curl * Math.PI) / 180 / K;
    }
    this.sample();
    return this;
  }
  // where does rest point (x, y) end up, and which way is "up the axis" there?
  at(x, y, out) {
    const u = clamp((y / this.len) * SEG, -SEG, 2 * SEG),
      i = clamp(Math.floor(u), 0, SEG - 1),
      t = u - i;
    const nx = lerp(this.nx[i], this.nx[i + 1], clamp(t, 0, 1)),
      ny = lerp(this.ny[i], this.ny[i + 1], clamp(t, 0, 1)),
      w = lerp(this.ws[i], this.ws[i + 1], clamp(t, 0, 1));
    out.x = lerp(this.cx[i], this.cx[i + 1], t) + nx * x * w;
    out.y = lerp(this.cy[i], this.cy[i + 1], t) + ny * x * w;
    out.a = Math.atan2(-ny, nx);
    return out;
  }
}

export class Drawing {
  constructor() {
    this.parts = [];
    this.scaleRef = 1;
    this.inkW = INK_W;
    this.pal = { ink: [0.02, 0.03, 0.08] };
    this.skinMat = null;
  }
  // ---- everything into one geometry ------------------------------------------------------------------------
  compile() {
    const rest = [],
      col = [],
      mat = [],
      nrm0 = [],
      idx = [];
    let nv = 0;
    const ink = this.pal.ink,
      S = this.scaleRef;
    this.fillsList = [];
    this.strips = [];
    const push = (x, y, d, isInk, c, m, cls) => {
      rest.push(x, y, d, isInk);
      col.push(c[0], c[1], c[2]);
      mat.push(m[0], m[1], m[2], cls);
      return nv++;
    };
    for (const p of this.parts) {
      p.off = 0.13 * this.parts.indexOf(p);
      p.rnd = p.cls === 3 && !p.still ? p.off : 0;
      p.fills.forEach((f, fi) => {
        let ext = 1e9;
        {
          let x0 = 1e9,
            x1 = -1e9;
          for (const [x] of f.poly) {
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
          }
          ext = x1 - x0;
        }
        const mesh = meshShape(f.poly, {
          cell: p.big ? 0.052 * Math.max(S, 0.9) : clamp(ext / 5, 0.016, 0.045),
          puff: p.big ? 0.8 : p.limb ? 0.7 : 0.75,
        });
        const v0 = nv,
          len = p.rb.len,
          mx = f.mix || [0, 1];
        const colour = (x, y) => {
          if (f.colorAt) return f.colorAt(x, y);
          const t = smooth(mx[0], mx[1], clamp(y / len, 0, 1));
          const c = mix3(f.col, f.tip || f.col, t);
          return p.rootCol && fi === 0 ? mix3(p.rootCol, c, smooth(0.02, 0.5, y / len)) : c;
        };
        const cls =
          p.cls === 4 || p.cls === 5 || p.cls === 0 || p.cls === 2 ? p.cls : f.mat === this.skinMat && p.merge ? 2 : 3;
        const X = [],
          Y = [],
          S0 = [],
          F = [],
          NX = [],
          NY = [];
        mesh.pts.forEach(([x, y], i) => {
          const melt = p.limb && !p.far ? smooth(-0.1, 0.42, y / len) : 1;
          push(x + p.rnd, y, mesh.d[i] + (1 - melt) * 0.12, 0, colour(x, y), f.mat, cls);
          X.push(x);
          Y.push(y);
          NX.push(mesh.nrm[i][0] * melt);
          NY.push(mesh.nrm[i][1] * melt);
        });
        for (const i of mesh.index) idx.push(v0 + i);
        const z = p.z + (fi ? 0.12 * fi : 0) + (p.group && p.limb ? -0.0 : 0);
        this.fillsList.push(
          frame({ p, v0, n: mesh.pts.length, X, Y, NX, NY, z, zs: p.chain && p.curlBig ? 1 : 0 }, len),
        );
        if (fi === 0 || f.ink) {
          // the outline: a strip around the shape, re-made every frame
          const n = mesh.rim,
            w = [],
            v1 = nv,
            B = { p, X: X.slice(0, n), Y: Y.slice(0, n) };
          for (let i = 0; i < n; i++) {
            const y = Y[i],
              open = p.rootOpen > 0 ? smooth(p.rootOpen * 0.35, p.rootOpen, y) : 1;
            w.push(this.inkW * open * (p.big || p.limb ? 1 : 0.86));
          }
          for (let i = 0; i < n; i++) {
            push(0, 0, 0, 1, ink, [0, 0, 0], 3);
            push(0, 0, 0, 1, ink, [0, 0, 0], 3);
          }
          for (let i = 0; i < n; i++) {
            const a = v1 + 2 * i,
              b = v1 + 2 * ((i + 1) % n);
            if (w[i] + w[(i + 1) % n] < 1e-5) continue;
            idx.push(a, a + 1, b, b, a + 1, b + 1);
          }
          // body, near legs and merged parts share one outline layer behind all their fills
          let zi = p.z - 0.25;
          if (p.group) zi = -1.2;
          else if (p.merge) zi = p.host.z - 1.3;
          else if (p.rootOpen > 0) zi = p.z + 0.05;
          this.strips.push(frame({ closed: true, v0: v1, n, w, z: zi, flip: p.flip || 1, ...B, NX: [], NY: [] }, len));
        }
      });
      for (const l of p.inks) {
        // detail lines: veins, toes, spirals
        const n = l.pts.length,
          v1 = nv,
          X = [],
          Y = [],
          w = [];
        const c = l.crack
            ? ink
            : p.light
              ? shift(p.fills[0].col, 0.16, 0.7)
              : mix3(ink, p.fills[0].col || [0.5, 0.5, 0.5], 0.18),
          k = l.crack ? 2 : 1; // 2 = lets an egg's light through
        l.pts.forEach(([x, y], i) => {
          X.push(x);
          Y.push(y);
          const t = i / (n - 1);
          w.push(this.inkW * 0.62 * l.w * (0.35 + 0.65 * Math.sin(Math.PI * clamp(t * 0.8 + 0.18, 0, 1))));
          push(x, y, 0, k, c, [0, 0, 0], 3);
          push(x, y, 0, k, c, [0, 0, 0], 3);
        });
        for (let i = 0; i < n - 1; i++) {
          const a = v1 + 2 * i;
          idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
        }
        this.strips.push(
          frame({ closed: false, p, v0: v1, n, X, Y, w, z: p.z + 0.1, flip: 1, NX: [], NY: [] }, p.rb.len),
        );
      }
    }
    const g = (this.geo = new THREE.BufferGeometry());
    this.pos = new Float32Array(nv * 3);
    this.nrm = new Float32Array(nv * 2);
    const dyn = (a, n) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', dyn(this.pos, 3));
    g.setAttribute('aNrm', dyn(this.nrm, 2));
    g.setAttribute('aRest', new THREE.Float32BufferAttribute(rest, 4));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 4));
    g.setIndex(idx);
    this.nv = nv;
  }
  finish(material) {
    this.mat = material;
    this.mesh = new THREE.Mesh(this.geo, material);
    this.mesh.frustumCulled = false;
  }
  // ---- re-ink ----------------------------------------------------------------------------------------------------
  // fan > 1 spreads the layers apart in depth (only used mid-flip).
  // narrow < 1 foreshortens the parts marked `planar` toward the vertical axis `axisX` (the "round" turn).
  write(fan = 1, narrow = 1, axisX = 0) {
    const pos = this.pos,
      nrm = this.nrm,
      zk = ZS * fan;
    if (narrow < 0.999)
      for (const p of this.parts)
        if (p.planar) {
          const R = p.rb;
          for (let s = 0; s <= SEG; s++) {
            R.cx[s] = axisX + (R.cx[s] - axisX) * narrow;
            R.nx[s] *= narrow;
          }
        }
    for (const f of this.fillsList) {
      const { cx, cy, nx, ny, ws } = f.p.rb,
        { X, NX, NY, I, T, n } = f,
        fl = f.p.flip || 1,
        z = f.z * zk;
      let o = f.v0 * 3,
        q = f.v0 * 2;
      for (let j = 0; j < n; j++) {
        const i = I[j],
          t = T[j],
          ax = nx[i] + (nx[i + 1] - nx[i]) * t,
          ay = ny[i] + (ny[i + 1] - ny[i]) * t,
          w = X[j] * (ws[i] + (ws[i + 1] - ws[i]) * t);
        pos[o++] = cx[i] + (cx[i + 1] - cx[i]) * t + ax * w;
        pos[o++] = cy[i] + (cy[i + 1] - cy[i]) * t + ay * w;
        pos[o++] = z + f.Y[j] * f.tilt * zk;
        nrm[q++] = NX[j] * ax - NY[j] * ay * fl;
        nrm[q++] = NX[j] * ay + NY[j] * ax * fl;
      }
    }
    for (const s of this.strips) {
      const { cx, cy, nx, ny, ws } = s.p.rb,
        { X, I, T, n, w } = s,
        z = s.z * zk,
        P = this.sx,
        Q = this.sy;
      for (let j = 0; j < n; j++) {
        const i = I[j],
          t = T[j],
          ax = nx[i] + (nx[i + 1] - nx[i]) * t,
          ay = ny[i] + (ny[i + 1] - ny[i]) * t,
          ww = X[j] * (ws[i] + (ws[i + 1] - ws[i]) * t);
        P[j] = cx[i] + (cx[i + 1] - cx[i]) * t + ax * ww;
        Q[j] = cy[i] + (cy[i + 1] - cy[i]) * t + ay * ww;
      }
      let o = s.v0 * 3;
      const ks = this.lineK;
      for (let j = 0; j < n; j++) {
        const a = s.closed ? (j ? j - 1 : n - 1) : Math.max(0, j - 1),
          b = s.closed ? (j + 1 < n ? j + 1 : 0) : Math.min(n - 1, j + 1);
        let dx = P[b] - P[a],
          dy = Q[b] - Q[a];
        const l = Math.hypot(dx, dy) || 1;
        dx /= l;
        dy /= l;
        const zz = z + s.Y[j] * s.tilt * zk;
        if (s.closed) {
          // outside only, a touch heavier underneath, like a brush pen
          const ox = dy * s.flip,
            oy = -dx * s.flip,
            k = w[j] * ks * (1.02 - 0.24 * oy);
          pos[o++] = P[j] - ox * w[j] * 0.35;
          pos[o++] = Q[j] - oy * w[j] * 0.35;
          pos[o++] = zz;
          pos[o++] = P[j] + ox * k;
          pos[o++] = Q[j] + oy * k;
          pos[o++] = zz;
        } else {
          const k = w[j] * ks;
          pos[o++] = P[j] + dy * k;
          pos[o++] = Q[j] - dx * k;
          pos[o++] = zz;
          pos[o++] = P[j] - dy * k;
          pos[o++] = Q[j] + dx * k;
          pos[o++] = zz;
        }
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aNrm.needsUpdate = true;
  }
  layer(part, z) {
    if (part.z === z) return;
    const d = z - part.z;
    part.z = z;
    for (const l of [this.fillsList, this.strips]) for (const f of l) if (f.p === part) f.z += d;
  }
  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}
Drawing.prototype.sx = new Float32Array(6000);
Drawing.prototype.sy = new Float32Array(6000);
Drawing.prototype.lineK = 1;

// Precompute, for every point, which axis segment it hangs on.
function frame(o, len) {
  const n = o.X.length,
    I = new Uint8Array(n),
    T = new Float32Array(n);
  for (let j = 0; j < n; j++) {
    const u = (o.Y[j] / len) * SEG,
      i = clamp(Math.floor(u), 0, SEG - 1);
    I[j] = i;
    T[j] = u - i;
  }
  o.I = I;
  o.T = T;
  o.X = Float32Array.from(o.X);
  o.Y = Float32Array.from(o.Y);
  o.NX = Float32Array.from(o.NX);
  o.NY = Float32Array.from(o.NY);
  o.tilt = o.p.curl && Math.abs(o.p.curl.reduce((a, b) => a + b, 0)) > 4 ? 0.9 / len : 0;
  return o;
}
export function bezier(R, x0, y0, x1, y1, x2, y2, w) {
  for (let s = 0; s <= SEG; s++) {
    const t = s / SEG,
      a = (1 - t) * (1 - t),
      b = 2 * t * (1 - t),
      c = t * t;
    R.cx[s] = a * x0 + b * x1 + c * x2;
    R.cy[s] = a * y0 + b * y1 + c * y2;
    const dx = (1 - t) * (x1 - x0) + t * (x2 - x1),
      dy = (1 - t) * (y1 - y0) + t * (y2 - y1),
      l = Math.hypot(dx, dy) || 1;
    R.nx[s] = -dy / l;
    R.ny[s] = dx / l;
    R.ws[s] = w;
  }
}
