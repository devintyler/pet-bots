// Greybox shapes. A "prop" is plain data: where it stands, its draw depth, and a list of flat coloured polygons.
// Vertical props use (x, y) around the prop's foot; flat ones (ground, water, paths) use (x, z) on a horizontal plane.
export const poly = (pts, c, a = 1) => ({ pts, c, a });
export const rect = (x, y, w, h, c, a) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], c, a);
export function ell(cx, cy, rx, ry, c, a, from = 0, to = Math.PI * 2, n = 24) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = from + (to - from) * i / n; pts.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]); }
  if (to - from >= Math.PI * 2 - 1e-6) pts.pop();
  return poly(pts, c, a);
}
export const dome = (cx, cy, rx, ry, c, a) => ell(cx, cy, rx, ry, c, a, 0, Math.PI);
export const prop = (x, y, z, shapes, extra = {}) => ({ x, y, z, shapes, ...extra });
export const flat = (y, sort, shapes) => ({ x: 0, y, z: 0, flat: true, sort, shapes });

// repeatable "random" numbers so a scene looks the same every time
export function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

// a ribbon along a walk path, so the ground shows where feet go
export function ribbon(pts, half, c, y, sort, a = 1) {
  const shapes = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, , z0] = pts[i], [x1, , z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / len * half, nz = (x1 - x0) / len * half;
    shapes.push(poly([[x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz], [x0 - nx, z0 - nz]], c, a), ell(x1, z1, half, half, c, a), ell(x0, z0, half, half, c, a));
  }
  return flat(y, sort, shapes);
}

// ---- common things, each 2-4 values of one colour
export const rock = (x, y, z, w, h, col, extra) => prop(x, y, z, [dome(0, -4, w / 2, h, col[0]), dome(-w * 0.1, -2, w * 0.32, h * 0.78, col[1]), dome(-w * 0.16, h * 0.28, w * 0.16, h * 0.4, col[2])], extra);
export function tuft(x, y, z, w, h, col, extra) {             // a clump of blades
  const s = [];
  for (let i = -3; i <= 3; i++) { const bx = i * w / 8, tip = i * w / 4.5, hh = h * (1 - Math.abs(i) * 0.13); s.push(poly([[bx - w / 14, -3], [bx + w / 14, -3], [tip, hh]], col[Math.abs(i) % col.length])); }
  return prop(x, y, z, s, extra);
}
export function flowers(x, y, z, w, petal, extra) {
  const r = rng(Math.abs(Math.round(x * 7 + z * 13)) + 11), s = [];
  for (let i = 0; i < 9; i++) { const fx = (r() - 0.5) * w, fy = 8 + r() * 20; s.push(rect(fx - 1, -2, 2, fy, "#3f7a46"), ell(fx, fy, 5, 4.5, petal, 1, 0, Math.PI * 2, 8), ell(fx, fy, 2, 2, "#ffe36b", 1, 0, Math.PI * 2, 6)); }
  return prop(x, y, z, s, extra);
}
export function crystal(x, y, z, s, col, extra) {
  const one = (ox, w, h, lean) => [poly([[ox - w, -3], [ox + w, -3], [ox + w + lean, h * 0.7], [ox + lean * 1.4, h], [ox - w + lean, h * 0.7]], col[0]),
    poly([[ox, -3], [ox + w, -3], [ox + w + lean, h * 0.7], [ox + lean * 1.4, h]], col[1])];
  return prop(x, y, z, [...one(-s * 0.35, s * 0.16, s * 0.65, -s * 0.18), ...one(s * 0.33, s * 0.14, s * 0.55, s * 0.2), ...one(0, s * 0.22, s, s * 0.04)], extra);
}
export const mushroom = (x, y, z, s, cap, extra) => prop(x, y, z, [rect(-s * 0.14, -3, s * 0.28, s * 0.6, "#e8dcc4"), rect(0, -3, s * 0.14, s * 0.6, "#c9b9a0"), dome(0, s * 0.55, s * 0.55, s * 0.45, cap), ell(-s * 0.18, s * 0.82, s * 0.09, s * 0.06, "#fff8e8"), ell(s * 0.2, s * 0.72, s * 0.07, s * 0.05, "#fff8e8")], extra);
