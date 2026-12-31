// Wood, moss and lamplight: what the shop and the basket are made of, "the nook". Holes in an old tree with boards inside, shelves,
// signs to read on, moss along the edges, a fern, a lamp. All of it is painted once on a sheet (nook.ts) and then only copied.
import { TAU, clamp, dice, glow, leaf, mix, plant, see, sheet, way } from './paint.ts';
import type { Brush, Sheet, Spot } from './paint.ts';
import { themeOf } from './themes.ts';
import type { LookName, Theme } from './themes.ts';

export type Tone = { bark: readonly [string, string, string]; plank: readonly [string, string]; deep: string; edge: string; lamp: number };
const NIGHT: Tone = { bark: ['#8f6847', '#5e4029', '#33211a'], plank: ['#4b2f20', '#5f3e29'], deep: '#160a06', edge: '#c8955c', lamp: 1 };
const DAY: Tone = { bark: ['#c69a68', '#95694a', '#604230'], plank: ['#6b462c', '#83593a'], deep: '#2a160c', edge: '#eac08a', lamp: 0.55 };
/** Inside a tree it looks the same whether night or the cave is outside. */
export const toneOf = (look: LookName): Tone => (look === 'day' ? DAY : NIGHT);

const themes = new Map<boolean, Theme>();
/** The buttons on wood: glass in lamplight. By day too light adds up here, for the wood is dark. */
export function woodTheme(look: LookName): Theme {
  const day = look === 'day';
  let t = themes.get(day);
  if (!t) {
    const base = themeOf(day ? 'day' : 'night');
    t = { ...base, day: false, water: false, sparks: ['#ffd79a', '#fff0c4'], button: day
      ? { ...base.button, plain: ['rgba(255,226,176,.28)', 'rgba(150,94,50,.52)'], rim: ['rgba(255,246,222,.95)', 'rgba(240,190,130,.3)'], inner: '#ffd798', halo: '#ffcf85', main: ['#fffbe8', '#ffe2a0', '#efb258'], yes: ['#fffae2', '#ffdf98', '#eeae52'] }
      : { ...base.button, plain: ['rgba(255,216,158,.22)', 'rgba(128,74,36,.5)'], rim: ['rgba(255,238,204,.92)', 'rgba(224,164,104,.26)'], inner: '#ffc27a', halo: '#ffb565', main: ['#fff6dc', '#ffd68c', '#e49a45'], yes: ['#fff3cf', '#ffcf80', '#df9340'] } };
    themes.set(day, t);
  }
  return t;
}

// ---- outlines ----
type Outline = readonly Spot[];
export function trace(g: Brush, points: Outline): void {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.closePath();
}
/** The same outline, so many pixels further out. */
function wider(points: Outline, out: number): Spot[] {
  const n = points.length, mx = points.reduce((s, [x]) => s + x, 0) / n, my = points.reduce((s, [, y]) => s + y, 0) / n;
  return points.map(([x, y], i) => {
    const a = points[(i + n - 2) % n], b = points[(i + 2) % n], [dx, dy] = [b[1] - a[1], a[0] - b[0]], long = Math.hypot(dx, dy) || 1, side = dx * (x - mx) + dy * (y - my) < 0 ? -1 : 1;
    return [x + (dx / long) * out * side, y + (dy / long) * out * side];
  });
}
/** A smooth way round and back to where it began. */
function closed(points: Outline, step = 7): Spot[] {
  const [first] = points, all = way([points[points.length - 1], ...points, first, points[1]], step), at = (q: readonly number[]) => Math.hypot(q[0] - first[0], q[1] - first[1]) < 1;
  return all.slice(all.findIndex(at), all.findLastIndex(at)).map(([x, y]) => [x, y]);
}
/** A tall hollow, as a door for somebody small. */
export const archway = (w: number, h: number): Spot[] => closed([[9, h * 0.95], [2, h * 0.8], [7, h * 0.55], [-1, h * 0.3], [14, h * 0.16], [w * 0.14, h * 0.05], [w * 0.32, 4], [w * 0.55, -3], [w * 0.76, 10], [w * 0.9, h * 0.065], [w - 7, h * 0.17], [w + 2, h * 0.34], [w - 7, h * 0.6], [w + 2, h * 0.8], [w - 9, h * 0.95], [w - 34, h + 4], [w * 0.6, h - 1], [w * 0.3, h + 3], [36, h + 1]]);
/** A knothole. */
export const knot = (x: number, y: number, r: number): Spot[] => closed(Array.from({ length: 18 }, (_, i): Spot => {
  const a = (i / 18) * TAU - 1.5, q = r * (1 + 0.018 * Math.sin(i * 2.1) + 0.014 * Math.sin(i * 3.7 + 1));
  return [x + Math.cos(a) * q, y + Math.sin(a) * q];
}), 6);
const board = (x: number, y: number, w: number, h: number): Spot[] => closed([[x + 10, y + 3], [x + w * 0.3, y - 2], [x + w * 0.7, y + 2], [x + w - 10, y], [x + w, y + 12], [x + w - 3, y + h * 0.5], [x + w + 1, y + h - 12], [x + w - 12, y + h], [x + w * 0.6, y + h - 3], [x + w * 0.3, y + h + 2], [x + 12, y + h - 1], [x, y + h - 13], [x + 3, y + h * 0.5], [x - 1, y + 13]], 6);

// ---- wood ----
/** Boards side by side with their grain, inside whatever is clipped. */
function boards(g: Brush, x: number, y: number, w: number, h: number, tone: Tone): void {
  const r = dice(8), n = Math.round(w / 58), one = w / n;
  for (let i = 0; i < n; i++) {
    const left = x + i * one;
    g.fillStyle = mix(tone.plank[0], tone.plank[1], r());
    g.fillRect(left - 1, y, one + 2, h);
    for (let k = 0; k < 13; k++) {
      const at = left + r() * one, bend = r() * 9;
      g.strokeStyle = r() > 0.5 ? 'rgba(25,12,6,.2)' : 'rgba(214,156,102,.12)';
      g.lineWidth = 0.6 + r() * 0.9;
      g.beginPath();
      g.moveTo(at, y);
      for (let v = 0; v < h + 26; v += 26) g.lineTo(at + Math.sin((v + y) * 0.011 + bend) * 3.4, y + v);
      g.stroke();
    }
    const gap = g.createLinearGradient(left - 3, 0, left + 5, 0);
    for (const [at, colour] of [[0, 'rgba(15,7,3,0)'], [0.45, 'rgba(15,7,3,.55)'], [1, 'rgba(255,200,140,.06)']] as const) gap.addColorStop(at, colour);
    g.fillStyle = gap;
    g.fillRect(left - 3, y, 8, h);
  }
}
/** A hole in the tree: bark round it, boards inside, dark towards its edge. */
export function hollow(g: Brush, points: Outline, tone: Tone, rim = 20): void {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  g.save();
  g.shadowColor = 'rgba(20,10,4,.55)';
  g.shadowBlur = 46;
  g.shadowOffsetY = 20;
  trace(g, wider(points, rim));
  const bark = g.createLinearGradient(x, y, x + w * 0.2, y + h);
  tone.bark.forEach((c, i) => bark.addColorStop([0, 0.4, 1][i], c));
  g.fillStyle = bark;
  g.fill();
  g.restore();
  g.save();
  trace(g, wider(points, rim));
  g.clip();
  const r = dice(3);
  for (let k = 0; k < rim / 1.8; k++) {
    trace(g, wider(points, 1 + k * 1.8));
    g.strokeStyle = k % 2 ? 'rgba(45,24,12,.28)' : 'rgba(236,190,134,.17)';
    g.lineWidth = 0.8 + r();
    g.stroke();
  }
  g.restore();
  g.save();
  trace(g, points);
  g.clip();
  boards(g, x - 4, y - 4, w + 8, h + 8, tone);
  g.shadowColor = g.strokeStyle = tone.deep;
  g.shadowBlur = Math.min(46, w * 0.12);
  g.lineWidth = rim;
  trace(g, wider(points, rim * 0.55));
  g.stroke();
  g.stroke();
  g.restore();
  trace(g, points);
  g.strokeStyle = 'rgba(255,220,170,.2)';
  g.lineWidth = 1;
  g.stroke();
}
export function shelf(g: Brush, from: number, to: number, y: number, tone: Tone, thick = 13): void {
  const under = g.createLinearGradient(0, y + 9, 0, y + 38);
  under.addColorStop(0, 'rgba(10,4,2,.58)');
  under.addColorStop(1, 'rgba(10,4,2,0)');
  g.fillStyle = under;
  g.fillRect(from + 4, y + 9, to - from - 8, 29);
  const body = g.createLinearGradient(0, y - 3, 0, y + thick);
  body.addColorStop(0, mix(tone.edge, '#ffffff', 0.12));
  body.addColorStop(0.28, mix(tone.edge, tone.bark[1], 0.55));
  body.addColorStop(1, tone.bark[2]);
  g.fillStyle = body;
  g.beginPath();
  g.roundRect(from, y - 3, to - from, thick + 2, 4);
  g.fill();
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(255,232,190,.5)';
  g.beginPath();
  g.moveTo(from + 4, y - 2.3);
  g.lineTo(to - 4, y - 2.3);
  g.stroke();
  g.strokeStyle = 'rgba(60,30,14,.28)';
  for (let k = 1; k < 4; k++) {
    g.beginPath();
    g.moveTo(from + 8, y + k * 2.6);
    g.bezierCurveTo(from + 90, y + k * 2.6 + 2, to - 90, y + k * 2.6 - 1.5, to - 8, y + k * 2.6);
    g.stroke();
  }
}
/** A board to read on: smoother and darker than its rim, so that words stand clear. */
export function readable(g: Brush, x: number, y: number, w: number, h: number, tone: Tone): void {
  const edge = board(x, y, w, h), r = dice(2);
  g.save();
  g.shadowColor = 'rgba(16,7,3,.6)';
  g.shadowBlur = 26;
  g.shadowOffsetY = 12;
  trace(g, edge);
  const body = g.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, mix(tone.plank[1], tone.bark[1], 0.35));
  body.addColorStop(1, tone.plank[0]);
  g.fillStyle = body;
  g.fill();
  g.restore();
  g.save();
  trace(g, edge);
  g.clip();
  for (let k = 0; k < h / 5; k++) {
    const at = y + r() * h, bend = r() * 9;
    g.strokeStyle = r() > 0.5 ? 'rgba(25,12,6,.2)' : 'rgba(226,168,112,.12)';
    g.lineWidth = 0.6 + r();
    g.beginPath();
    for (let X = x - 5; X < x + w + 20; X += 24) g.lineTo(X, at + Math.sin(X * 0.012 + bend) * 3);
    g.stroke();
  }
  g.strokeStyle = 'rgba(20,8,3,.22)'; // dark towards its edge
  for (const wide of [14, 9, 5]) {
    g.lineWidth = wide;
    trace(g, edge);
    g.stroke();
  }
  g.restore();
  trace(g, edge);
  g.strokeStyle = see(tone.edge, 0.75);
  g.lineWidth = 1.5;
  g.stroke();
}
/** Moss along a line, up to `high`, thicker in some places. */
export function moss(g: Brush, points: Outline, high: number, seed: number): void {
  const r = dice(seed), steps = way(points, 2);
  steps.forEach(([x, y], i) => {
    const thick = Math.sin((i / steps.length) * Math.PI) ** 0.45 * (0.5 + 0.3 * Math.sin(i * 0.043 + high) + 0.24 * Math.sin(i * 0.117));
    for (let k = 0; k < 13; k++) {
      const up = r() * r() * 1.25 - 0.22;
      g.fillStyle = mix(mix('#2c451f', '#6b8f38', clamp(up * 1.5 + 0.25)), '#cbdc78', clamp(up * 1.2) * r());
      g.globalAlpha = 0.88;
      g.beginPath();
      g.arc(x + (r() - 0.5) * 7, y - up * high * thick, 0.8 + r() * 1.7, 0, TAU);
      g.fill();
    }
  });
  g.globalAlpha = 1;
}
let fernSheet: Sheet | null = null;
/** A fern: small leaves in pairs along a bent rib. */
export function fern(): Sheet {
  if (fernSheet) return fernSheet;
  const long = 96, n = 17, one = leaf(12, 40, '#2f5228', '#6b9845', '#cfe28c', 'slim');
  return (fernSheet = sheet(long * 0.9, long * 1.05, (g) => {
    g.translate(long * 0.45, long * 1.03);
    const rib: [number, number, number][] = [];
    for (let i = 0, x = 0, y = 0, a = -Math.PI / 2 - 0.16; i < n; i++, a += 0.032) {
      rib.push([x, y, a]);
      x += ((Math.cos(a) * long) / n) * 0.98;
      y += ((Math.sin(a) * long) / n) * 0.98;
    }
    rib.forEach(([x, y, a], i) => {
      const k = Math.sin(Math.PI * (0.12 + (0.86 * i) / n)) * long * 0.3;
      for (const s of [-1, 1]) plant(g, one, x, y, a + Math.PI / 2 + s * (1.18 - i * 0.022), k / 43);
    });
    g.beginPath();
    for (const [x, y] of rib) g.lineTo(x, y);
    g.strokeStyle = '#8a9c54';
    g.lineWidth = 1.1;
    g.stroke();
  }, 2.5));
}
/** A paper lamp on a string, lit from 0 to 1, swinging by `sway`. */
export function lamp(g: Brush, x: number, y: number, lit: number, sway: number): void {
  g.save();
  g.translate(x, y - 52);
  g.rotate(sway);
  g.strokeStyle = '#2b170c';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(0, -34);
  g.lineTo(0, 34);
  g.stroke();
  const paper = g.createRadialGradient(-2, 52, 1, 0, 50, 19);
  for (const [at, dark, bright] of [[0, '#8a7355', '#fffbe2'], [0.5, '#6e5439', '#ffd98c'], [1, '#4d3520', '#e98d3a']] as const) paper.addColorStop(at, mix(dark, bright, lit));
  g.fillStyle = paper;
  g.beginPath();
  g.moveTo(-9, 37);
  g.bezierCurveTo(-20, 46, -17, 63, -8, 66);
  g.lineTo(8, 66);
  g.bezierCurveTo(17, 63, 20, 46, 9, 37);
  g.fill();
  g.strokeStyle = 'rgba(120,60,20,.4)';
  g.lineWidth = 0.8;
  for (const q of [-6, 0, 6]) {
    g.beginPath();
    g.moveTo(q * 0.8, 37);
    g.quadraticCurveTo(q * 2, 52, q * 0.8, 66);
    g.stroke();
  }
  g.fillStyle = '#6b4327';
  g.beginPath();
  g.roundRect(-10, 32, 20, 5.5, 2);
  g.roundRect(-8.5, 65, 17, 4.5, 2);
  g.fill();
  if (lit > 0) {
    g.globalCompositeOperation = 'screen';
    glow(g, 0, 52, 62, '#ffbe6a', 0.75 * lit);
  }
  g.restore();
}

