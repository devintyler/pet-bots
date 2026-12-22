// Drawing with outlines: everything visible (creatures, items, plants) starts as a closed outline.
// This file turns outlines into meshes that can be lit as if they were softly inflated.
import Delaunator from 'delaunator';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Small seeded random generator (mulberry32), so a record always gives the same creature.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Catmull-Rom through the points. A point written as [x, y, 1] is a sharp corner.
function crSegment(p0, p1, p2, p3, n, out) {
  for (let i = 0; i < n; i++) {
    const t = i / n,
      t2 = t * t,
      t3 = t2 * t;
    const f = (a, b, c, d) =>
      0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
    out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
  }
}
export function closedSpline(pts, step = 0.03) {
  const n = pts.length,
    out = [];
  for (let i = 0; i < n; i++) {
    const p1 = pts[i],
      p2 = pts[(i + 1) % n];
    let p0 = pts[(i - 1 + n) % n],
      p3 = pts[(i + 2) % n];
    if (p1[2]) p0 = [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]];
    if (p2[2]) p3 = [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
    const d = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    if (d < 1e-6) continue;
    crSegment(p0, p1, p2, p3, Math.max(1, Math.round(d / step)), out);
  }
  return ccw(out);
}
export function openSpline(pts, step = 0.03) {
  const out = [],
    n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p1 = pts[i],
      p2 = pts[i + 1];
    const p0 = pts[i - 1] || [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]];
    const p3 = pts[i + 2] || [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
    crSegment(p0, p1, p2, p3, Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step)), out);
  }
  out.push([pts[n - 1][0], pts[n - 1][1]]);
  return out;
}
export function area(poly) {
  let a = 0;
  for (let i = 0, n = poly.length; i < n; i++) {
    const p = poly[i],
      q = poly[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}
export const ccw = (poly) => (area(poly) < 0 ? poly.slice().reverse() : poly);

export function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
export function edgeDistance(poly, x, y) {
  let best = 1e9;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0],
      ay = poly[j][1],
      bx = poly[i][0] - ax,
      by = poly[i][1] - ay;
    const l2 = bx * bx + by * by || 1e-9;
    const t = clamp(((x - ax) * bx + (y - ay) * by) / l2, 0, 1);
    const dx = x - ax - t * bx,
      dy = y - ay - t * by,
      d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}
export function polyNormals(poly) {
  const n = poly.length,
    out = [];
  for (let i = 0; i < n; i++) {
    const a = poly[(i - 1 + n) % n],
      b = poly[(i + 1) % n];
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy) || 1;
    out.push([dy / l, -dx / l]); // outward for counter-clockwise outlines
  }
  return out;
}

// ---- outline character: the "hand" of each skin ------------------------------------------------
// Fur tufts, cloud scallops and stone facets are changes to the outline itself, so they stay crisp
// and move with the soft body.
export function roughen(poly, style, amp, seed) {
  const r = rng(seed);
  if (style === 'smooth' || !amp) return poly;
  const N = polyNormals(poly),
    n = poly.length;
  const cum = [0];
  for (let i = 0; i < n; i++) {
    const p = poly[i],
      q = poly[(i + 1) % n];
    cum.push(cum[i] + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  const total = cum[n];
  if (style === 'facet') {
    const out = [],
      count = Math.max(6, Math.round(total / (amp * 9.5)));
    let k = 0;
    const off = r() * 0.5;
    for (let c = 0; c < count; c++) {
      const s = ((c + off + (r() - 0.5) * 0.45) / count) * total;
      while (k < n - 1 && cum[k + 1] < s) k++;
      const j = r() * amp * 0.2;
      out.push([poly[k][0] + N[k][0] * j, poly[k][1] + N[k][1] * j]);
    }
    // cut the corners a little: chunky, not sharp
    const cut = [];
    for (let i = 0; i < out.length; i++) {
      const p = out[i],
        q = out[(i + 1) % out.length];
      cut.push([lerp(p[0], q[0], 0.22), lerp(p[1], q[1], 0.22)], [lerp(p[0], q[0], 0.78), lerp(p[1], q[1], 0.78)]);
    }
    return resample(cut, 0.03);
  }
  // tufts (saw teeth that lean) or scallops (round bumps)
  const wave = style === 'scallop' ? amp * 5.2 : amp * 4.2;
  const count = Math.max(5, Math.round(total / wave));
  const bounds = [],
    phase = r();
  for (let c = 0; c < count; c++) bounds.push(((c + phase * 0.5 + (r() - 0.5) * 0.4) / count) * total);
  bounds.sort((a, b) => a - b);
  const gain = bounds.map(() => (style === 'scallop' ? 0.75 + r() * 0.5 : r() < 0.5 ? 0 : 0.55 + r() * 0.6));
  const out = [],
    steps = 8;
  let k = 0;
  for (let c = 0; c < count; c++) {
    const s0 = bounds[c],
      s1 = c + 1 < count ? bounds[c + 1] : bounds[0] + total;
    for (let i = 0; i < steps; i++) {
      const t = i / steps,
        s = (s0 + (s1 - s0) * t) % total;
      while (k < n - 1 && cum[k + 1] < s) k++;
      while (k > 0 && cum[k] > s) k--;
      const f = (s - cum[k]) / (cum[k + 1] - cum[k] || 1),
        q = poly[(k + 1) % n];
      const x = lerp(poly[k][0], q[0], f),
        y = lerp(poly[k][1], q[1], f),
        n1 = N[(k + 1) % n],
        nn = [lerp(N[k][0], n1[0], f), lerp(N[k][1], n1[1], f)];
      let h;
      if (style === 'scallop') h = Math.sin(t * Math.PI) ** 0.6 * amp * gain[c];
      else {
        const u = nn[0] > 0 ? 1 - t : t;
        h = (u < 0.8 ? (u / 0.8) ** 1.7 : 1 - (u - 0.8) * 4.6) * amp * gain[c];
      } // tips lean downwards on both sides
      out.push([x + nn[0] * h, y + nn[1] * h]);
    }
  }
  return ccw(out);
}
export function resample(poly, step) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i],
      q = poly[(i + 1) % poly.length],
      d = Math.hypot(q[0] - p[0], q[1] - p[1]),
      n = Math.max(1, Math.round(d / step));
    for (let k = 0; k < n; k++) out.push([lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)]);
  }
  return ccw(out);
}

// ---- inflation -----------------------------------------------------------------------------------
// Solve "how far would a rubber sheet pinned at the outline puff up" (a Poisson equation) on a small
// grid. Its slope gives a smooth, balloon-like normal for ANY outline, which is what lets the scene's
// light fall across a flat drawing.
function inflate(poly, puff) {
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  for (const [x, y] of poly) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const cell = Math.max(x1 - x0, y1 - y0) / 30,
    W = Math.ceil((x1 - x0) / cell) + 3,
    H = Math.ceil((y1 - y0) / cell) + 3;
  const mask = new Uint8Array(W * H),
    h = new Float32Array(W * H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) mask[j * W + i] = inside(poly, x0 + (i - 1) * cell, y0 + (j - 1) * cell) ? 1 : 0;
  for (let it = 0; it < 90; it++) {
    for (let j = 1; j < H - 1; j++)
      for (let i = 1; i < W - 1; i++) {
        const k = j * W + i;
        if (mask[k]) h[k] += 1.72 * ((h[k - 1] + h[k + 1] + h[k - W] + h[k + W] + 1) / 4 - h[k]);
      }
  }
  const at = (x, y) => {
    const fx = clamp((x - x0) / cell + 1, 0, W - 1.001),
      fy = clamp((y - y0) / cell + 1, 0, H - 1.001);
    const i = fx | 0,
      j = fy | 0,
      u = fx - i,
      v = fy - j,
      k = j * W + i;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + W] * (1 - u) + h[k + W + 1] * u) * v;
  };
  return (x, y) => {
    const e = cell * 0.9,
      c = Math.max(at(x, y), 0.15),
      g = (0.5 / Math.sqrt(c)) * 2 * puff;
    const nx = -((at(x + e, y) - at(x - e, y)) / 1.8) * g,
      ny = -((at(x, y + e) - at(x, y - e)) / 1.8) * g;
    const l = Math.hypot(nx, ny, 1);
    return [nx / l, ny / l];
  };
}

// Outline -> triangles, with per-vertex edge distance and inflated normal.
export function meshShape(poly, { cell = 0.06, puff = 0.85 } = {}) {
  const n = poly.length,
    N = polyNormals(poly),
    pts = [],
    d = [],
    nrm = [];
  for (let i = 0; i < n; i++) {
    pts.push(poly[i]);
    d.push(0);
    nrm.push([N[i][0] * 0.93, N[i][1] * 0.93]);
  }
  const slope = inflate(poly, puff);
  const add = (x, y, dist) => {
    pts.push([x, y]);
    d.push(dist);
    nrm.push(slope(x, y));
  };
  // one ring just inside the outline keeps rim light and highlights even
  const ring = cell * 0.55;
  for (let i = 0; i < n; i += 2) {
    const x = poly[i][0] - N[i][0] * ring,
      y = poly[i][1] - N[i][1] * ring;
    if (inside(poly, x, y)) {
      const e = edgeDistance(poly, x, y);
      if (e > ring * 0.8) add(x, y, e);
    }
  }
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  for (const [x, y] of poly) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  let row = 0;
  for (let y = y0; y <= y1; y += cell * 0.87, row++)
    for (let x = x0 + (row & 1 ? cell / 2 : 0); x <= x1; x += cell) {
      if (!inside(poly, x, y)) continue;
      const e = edgeDistance(poly, x, y);
      if (e > ring * 1.7) add(x, y, e);
    }
  const flat = new Float64Array(pts.length * 2);
  pts.forEach((p, i) => {
    flat[2 * i] = p[0];
    flat[2 * i + 1] = p[1];
  });
  const tri = new Delaunator(flat).triangles,
    keep = [];
  for (let i = 0; i < tri.length; i += 3) {
    const a = tri[i],
      b = tri[i + 1],
      c = tri[i + 2];
    const cx = (pts[a][0] + pts[b][0] + pts[c][0]) / 3,
      cy = (pts[a][1] + pts[b][1] + pts[c][1]) / 3;
    if (a < n && b < n && c < n ? inside(poly, cx, cy) : true) keep.push([a, c, b, cy]);
  }
  keep.sort((p, q) => p[3] - q[3]); // root first, so a curled horn draws its tip over its base
  const index = [];
  for (const k of keep) index.push(k[0], k[1], k[2]);
  return { pts, d, nrm, index, rim: n };
}

// ---- colour (OKLCH: even steps in lightness and hue, so generated palettes stay in one family) ---
export function oklch(L, C, h) {
  const a = C * Math.cos((h * Math.PI) / 180),
    b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
export function toOklch([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}
export function inGamut(L, C, h) {
  // reduce chroma until the screen can show it
  for (let i = 0; i < 24; i++) {
    const c = oklch(L, C, h);
    if (Math.min(...c) > -0.002 && Math.max(...c) < 1.002) return c.map((v) => clamp(v, 0, 1));
    C *= 0.9;
  }
  return oklch(L, 0, h).map((v) => clamp(v, 0, 1));
}
export function hex(s) {
  // '#rrggbb' -> linear rgb
  const m = /^#?([0-9a-f]{6})$/i.exec(String(s).trim());
  const v = m ? parseInt(m[1], 16) : 0xbbbbbb;
  return [v >> 16, (v >> 8) & 255, v & 255].map((c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
}
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export function shift(rgb, dL = 0, kC = 1, dh = 0) {
  const [L, C, h] = toOklch(rgb);
  return inGamut(clamp(L + dL, 0.05, 0.985), C * kC, h + dh);
}
export function towardHue(rgb, hue, t, dL = 0, kC = 1) {
  const [L, C, h] = toOklch(rgb);
  let d = ((hue - h + 540) % 360) - 180;
  return inGamut(clamp(L + dL, 0.05, 0.985), C * kC, h + d * t);
}
export const toCss = (rgb) =>
  '#' +
  rgb
    .map((c) => {
      c = clamp(c, 0, 1);
      c = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
      return Math.round(c * 255)
        .toString(16)
        .padStart(2, '0');
    })
    .join('');
