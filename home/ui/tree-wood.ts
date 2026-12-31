// Wood: what the "Nook" half of the interface is carved from (the card in the old tree, the settings). A hollow in the trunk, boards,
// shelves, moss, ropes, a woven basket. All of it is painted once, on a canvas of its own, and then only shown.
import { TAU, clamp, dice, glow, leaf, lerp, mix, plant, see, sheet, way } from './paint.ts';
import type { Brush, Sheet, Spot } from './paint.ts';
import { fineness } from './panel.ts';

/** The wood itself: bark from light to dark, boards, the dark inside, a lit edge. `lamp`: how much light the lamp gives. */
export type Tone = { bark: readonly [string, string, string]; plank: readonly [string, string]; deep: string; edge: string; lamp: number };
export const TONES: Record<'night' | 'day', Tone> = {
  night: { bark: ['#8f6847', '#5e4029', '#33211a'], plank: ['#4b2f20', '#5f3e29'], deep: '#160a06', edge: '#c8955c', lamp: 1 },
  day: { bark: ['#c69a68', '#95694a', '#604230'], plank: ['#6b462c', '#83593a'], deep: '#2a160c', edge: '#eac08a', lamp: 0.55 },
};
export type Outline = readonly Spot[];

// ---- outlines ----
export function trace(g: Brush, outline: Outline): void {
  g.beginPath();
  for (const [x, y] of outline) g.lineTo(x, y);
  g.closePath();
}
/** The same outline, `by` pixels further out. */
export function widened(outline: Outline, by: number): Outline {
  const n = outline.length, mx = outline.reduce((s, [x]) => s + x, 0) / n, my = outline.reduce((s, [, y]) => s + y, 0) / n;
  return outline.map(([x, y], i) => {
    const a = outline[(i + n - 2) % n], b = outline[(i + 2) % n], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / long, ny = (a[0] - b[0]) / long, out = nx * (x - mx) + ny * (y - my) < 0 ? -by : by;
    return [x + nx * out, y + ny * out];
  });
}
/** A closed, smooth line through these points. */
export function ring(points: readonly Spot[], step = 7): Outline {
  const all = way([points[points.length - 1], ...points, points[0], points[1]], step), first = points[0];
  const starts = (s: readonly [number, number, number]) => Math.hypot(s[0] - first[0], s[1] - first[1]) < 1;
  return all.slice(all.findIndex(starts), all.findLastIndex(starts)).map(([x, y]) => [x, y]);
}
/** The hollow: as wide as the trunk lets it be, rounder at the top. */
export const arch = (w: number, h: number): Outline =>
  ring([[9, h * 0.95], [2, h * 0.8], [7, h * 0.55], [-1, h * 0.3], [14, h * 0.16], [w * 0.14, h * 0.05], [w * 0.32, 4], [w * 0.55, -3], [w * 0.76, 10], [w * 0.9, h * 0.065], [w - 7, h * 0.17], [w + 2, h * 0.34], [w - 7, h * 0.6], [w + 2, h * 0.8], [w - 9, h * 0.95], [w - 34, h + 4], [w * 0.6, h - 1], [w * 0.3, h + 3], [36, h + 1]]);
/** A sawn board: round corners, and edges that waver a little (`rough`). */
export function boardShape(x: number, y: number, w: number, h: number, rough = 1): Outline {
  const r = Math.min(11, h * 0.24), points: Spot[] = [];
  const side = (ax: number, ay: number, bx: number, by: number, seed: number) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 58));
    for (let i = 0; i <= n; i++) {
      const off = i && i < n ? Math.sin(i * 2.3 + seed * 1.7) * 1.7 * rough : 0;
      points.push([lerp(ax, bx, i / n) + (ax === bx ? off : 0), lerp(ay, by, i / n) + (ay === by ? off : 0)]);
    }
  };
  const c = r * 0.29; // how far a round corner stays inside
  side(x + r, y, x + w - r, y, 1);
  points.push([x + w - c, y + c]);
  side(x + w, y + r, x + w, y + h - r, 2);
  points.push([x + w - c, y + h - c]);
  side(x + w - r, y + h, x + r, y + h, 3);
  points.push([x + c, y + h - c]);
  side(x, y + h - r, x, y + r, 4);
  points.push([x + c, y + c]);
  return ring(points, 5);
}

// ---- wood ----
function fall(g: Brush, y0: number, y1: number, colours: readonly string[], at: readonly number[] = colours.map((_, i) => i / (colours.length - 1)), x0 = 0, x1 = 0): CanvasGradient {
  const fill = g.createLinearGradient(x0, y0, x1, y1);
  colours.forEach((c, i) => fill.addColorStop(at[i], c));
  return fill;
}
/** Fine lines of grain along the wood, inside whatever is clipped. */
export function grain(g: Brush, x: number, y: number, w: number, h: number, seed: number, many: number): void {
  const random = dice(seed);
  for (let k = 0; k < many; k++) {
    const at = y + random() * h, bend = random() * 9;
    g.strokeStyle = random() > 0.5 ? 'rgba(25,12,6,.24)' : 'rgba(232,176,120,.16)';
    g.lineWidth = 0.6 + random() * 0.9;
    g.beginPath();
    for (let u = x - 4; u < x + w + 24; u += 20) g.lineTo(u, at + Math.sin(u * 0.015 + bend) * 2.6);
    g.stroke();
  }
}
/** Boards that stand side by side, inside whatever is clipped. */
function boards(g: Brush, x: number, y: number, w: number, h: number, tone: Tone): void {
  const random = dice(8), n = Math.round(w / 58), wide = w / n;
  for (let i = 0; i < n; i++) {
    const left = x + i * wide;
    g.fillStyle = mix(tone.plank[0], tone.plank[1], random());
    g.fillRect(left - 1, y, wide + 2, h);
    for (let k = 0; k < 13; k++) {
      const u = left + random() * wide, bend = random() * 9;
      g.strokeStyle = random() > 0.5 ? 'rgba(25,12,6,.2)' : 'rgba(214,156,102,.12)';
      g.lineWidth = 0.6 + random() * 0.9;
      g.beginPath();
      for (let v = 0; v < h + 26; v += 26) g.lineTo(u + Math.sin((v + y) * 0.011 + bend) * 3.4, y + v);
      g.stroke();
    }
    g.fillStyle = fall(g, 0, 0, ['rgba(15,7,3,0)', 'rgba(15,7,3,.55)', 'rgba(255,200,140,.06)'], [0, 0.45, 1], left - 3, left + 5); // the gap to the next
    g.fillRect(left - 3, y, 8, h);
  }
}
/** A hole in the tree: bark round it (`rim` wide), boards inside, dark towards its edge. */
export function hollow(g: Brush, outline: Outline, tone: Tone, rim = 20): void {
  const xs = outline.map(([x]) => x), ys = outline.map(([, y]) => y), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  const bark = widened(outline, rim);
  g.save();
  g.shadowColor = 'rgba(20,10,4,.55)';
  g.shadowBlur = 46;
  g.shadowOffsetY = 20;
  trace(g, bark);
  g.fillStyle = fall(g, y, y + h, tone.bark, [0, 0.4, 1], x, x + w * 0.2);
  g.fill();
  g.restore();
  g.save();
  trace(g, bark);
  g.clip();
  const random = dice(3);
  for (let k = 0; k < rim / 1.8; k++) {
    trace(g, widened(outline, 1 + k * 1.8));
    g.strokeStyle = k % 2 ? 'rgba(45,24,12,.28)' : 'rgba(236,190,134,.17)';
    g.lineWidth = 0.8 + random();
    g.stroke();
  }
  g.restore();
  g.save();
  trace(g, outline);
  g.clip();
  boards(g, x - 4, y - 4, w + 8, h + 8, tone);
  g.shadowColor = tone.deep;
  g.shadowBlur = Math.min(46, w * 0.12);
  g.lineWidth = rim;
  g.strokeStyle = tone.deep;
  trace(g, widened(outline, rim * 0.55));
  g.stroke();
  g.stroke();
  g.restore();
  trace(g, outline);
  g.strokeStyle = 'rgba(255,220,170,.2)';
  g.lineWidth = 1;
  g.stroke();
}
/** A shelf from `x0` to `x1`, its top at `y`, with its shadow on the wall. */
export function shelf(g: Brush, x0: number, x1: number, y: number, tone: Tone, thick = 11): void {
  g.fillStyle = fall(g, y + 9, y + 38, ['rgba(10,4,2,.58)', 'rgba(10,4,2,0)']);
  g.fillRect(x0 + 4, y + 9, x1 - x0 - 8, 29);
  g.fillStyle = fall(g, y - 3, y + thick, [mix(tone.edge, '#ffffff', 0.12), mix(tone.edge, tone.bark[1], 0.55), tone.bark[2]], [0, 0.28, 1]);
  g.beginPath();
  g.roundRect(x0, y - 3, x1 - x0, thick + 2, 4);
  g.fill();
  g.strokeStyle = 'rgba(255,232,190,.5)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x0 + 4, y - 2.3);
  g.lineTo(x1 - 4, y - 2.3);
  g.stroke();
}
/** A board to read on: smoother and darker than its rim, so that words stand clear. */
export function sign(g: Brush, x: number, y: number, w: number, h: number, tone: Tone, seed = 2): void {
  const outline = boardShape(x, y, w, h);
  g.save();
  g.shadowColor = 'rgba(16,7,3,.6)';
  g.shadowBlur = 26;
  g.shadowOffsetY = 12;
  trace(g, outline);
  g.fillStyle = fall(g, y, y + h, [mix(tone.plank[1], tone.bark[1], 0.35), tone.plank[0]]);
  g.fill();
  g.restore();
  g.save();
  trace(g, outline);
  g.clip();
  grain(g, x, y, w, h, seed, h / 5);
  g.strokeStyle = 'rgba(20,8,3,.5)';
  g.lineWidth = 9;
  g.filter = 'blur(4px)';
  trace(g, outline);
  g.stroke();
  g.restore();
  trace(g, outline);
  g.strokeStyle = see(tone.edge, 0.75);
  g.lineWidth = 1.5;
  g.stroke();
}
/** Moss along a line, up to `high`. */
export function moss(g: Brush, along: readonly Spot[], high: number, seed = 5): void {
  const random = dice(seed), line = way(along, 2);
  g.save();
  g.globalAlpha = 0.88;
  line.forEach(([x, y], i) => {
    const here = Math.max(0, Math.sin((i / line.length) * Math.PI)) ** 0.45 * (0.5 + 0.3 * Math.sin(i * 0.043 + high) + 0.24 * Math.sin(i * 0.117));
    for (let k = 0; k < 13; k++) {
      const up = random() * random() * 1.25 - 0.22;
      g.fillStyle = mix(mix('#2c451f', '#6b8f38', clamp(up * 1.5 + 0.25)), '#cbdc78', clamp(up * 1.2) * random());
      g.beginPath();
      g.arc(x + (random() - 0.5) * 7, y - up * high * here, 0.8 + random() * 1.7, 0, TAU);
      g.fill();
    }
  });
  g.restore();
}
export function rope(g: Brush, x0: number, y0: number, x1: number, y1: number): void {
  g.lineCap = 'round';
  for (const [colour, wide] of [['#3a2214', 6], ['#a87c4c', 4], ['#d9b27c', 1.3]] as const) {
    g.strokeStyle = colour;
    g.lineWidth = wide;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
  g.strokeStyle = 'rgba(70,40,18,.7)';
  g.lineWidth = 1;
  for (let i = 0, n = Math.hypot(x1 - x0, y1 - y0) / 6; i < n; i++) {
    const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n);
    g.beginPath();
    g.moveTo(x - 2, y - 1.5);
    g.lineTo(x + 2, y + 1.5);
    g.stroke();
  }
}
/** A paper lamp that hangs at `x`, its middle at `y`. */
export function lamp(g: Brush, x: number, y: number): void {
  g.save();
  g.translate(x, y - 52);
  g.strokeStyle = '#2b170c';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(0, -34);
  g.lineTo(0, 34);
  g.stroke();
  const paper = g.createRadialGradient(-2, 52, 1, 0, 50, 19);
  [['#fffbe2', 0], ['#ffd98c', 0.5], ['#e98d3a', 1]].forEach(([c, at]) => paper.addColorStop(at as number, c as string));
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
  g.globalCompositeOperation = 'screen';
  glow(g, 0, 52, 62, '#ffbe6a', 0.75);
  g.restore();
}

/** A woven basket, `w` wide, its rim at `y`. `back`: its dark inside, behind what lies in it; `front`: the weave before it. */
export function basket(g: Brush, x: number, y: number, w: number, h: number, part: 'back' | 'front'): void {
  const half = w / 2, X = x + half, ry = w * 0.105, reach = (u: number) => half - 10 - u * u * half * 0.24;
  if (part === 'back') {
    for (const [less, fill] of [[4, '#2a160b'], [9, fall(g, y - ry, y + ry, ['#6b4522', '#1d0e06'])]] as const) {
      g.fillStyle = fill;
      g.beginPath();
      g.ellipse(X, y, half - less, ry - (less - 4) * 0.8, 0, 0, TAU);
      g.fill();
    }
    return;
  }
  g.save();
  g.shadowColor = 'rgba(16,7,3,.55)';
  g.shadowBlur = 30;
  g.shadowOffsetY = 16;
  g.beginPath();
  g.moveTo(X - half + 6, y);
  g.ellipse(X, y, half - 6, ry, 0, Math.PI, 0, true);
  for (let u = 0; u <= 1.001; u += 0.1) g.lineTo(X + reach(u), y + u * h);
  g.ellipse(X, y + h, reach(1), ry * 0.75, 0, 0, Math.PI);
  for (let u = 1; u >= 0; u -= 0.1) g.lineTo(X - reach(u), y + u * h);
  g.closePath();
  g.fillStyle = '#8d6030';
  g.fill();
  g.restore();
  g.save();
  g.clip();
  const rows = Math.round(h / 17), N = 19;
  for (let j = 0; j <= rows + 2; j++) {
    const u = j / rows, r = reach(Math.min(1.1, u));
    for (let i = 0; i < N; i++) {
      const a = ((i - 0.08) / N) * Math.PI, b = ((i + 1.08) / N) * Math.PI, light = Math.sin((a + b) / 2), over = (i + j) % 2 === 1;
      const left = X - Math.cos(a) * r, right = X - Math.cos(b) * r, at = y + u * h + light * ry;
      const c = over ? mix('#a9773f', '#e8bd7e', light) : mix('#5d3a1c', '#946532', light);
      g.fillStyle = fall(g, at - 9, at + 9, [mix(c, '#fff0c8', over ? 0.28 : 0.05), c, mix(c, '#2a1207', 0.42)]);
      g.beginPath();
      g.roundRect(left, at - (over ? 9 : 7.5), right - left, over ? 18 : 15, 7);
      g.fill();
    }
  }
  g.fillStyle = fall(g, 0, 0, ['rgba(24,10,4,.55)', 'rgba(24,10,4,0)', 'rgba(24,10,4,0)', 'rgba(24,10,4,.6)'], [0, 0.3, 0.72, 1], x, x + w);
  g.fillRect(x, y - ry, w, h + ry * 3);
  g.restore();
  const twists = 34; // the rim
  for (let i = 0; i <= twists; i++) {
    const a = (i / twists) * Math.PI, light = Math.sin(a);
    g.save();
    g.translate(X - Math.cos(a) * (half - 5), y + light * ry);
    g.rotate(Math.atan2(Math.cos(a) * ry, light * half) + (i % 2 ? 0.5 : -0.35));
    g.fillStyle = fall(g, -9, 9, [mix('#b98548', '#fbdca2', light), mix('#5b3718', '#a26d35', light)]);
    g.beginPath();
    g.ellipse(0, 0, (w / twists) * 0.92, 8.5 * Math.min(1, w / 200 + 0.25), 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(60,30,12,.45)';
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }
}

let frond: Sheet | null = null;
/** A fern that points up from `x`, `y`: small leaves in pairs along a bent rib. */
export function fern(g: Brush, x: number, y: number, turn: number, size: number): void {
  frond ??= sheet(86, 101, (q) => {
    const one = leaf(12, 40, '#2f5228', '#6b9845', '#cfe28c', 'slim'), long = 96, N = 17, rib: [number, number, number][] = [];
    q.translate(43, 99);
    for (let i = 0, u = 0, v = 0, a = -Math.PI / 2 - 0.16; i < N; i++, a += 0.032) {
      rib.push([u, v, a]);
      u += ((Math.cos(a) * long) / N) * 0.98;
      v += ((Math.sin(a) * long) / N) * 0.98;
    }
    rib.forEach(([u, v, a], i) => {
      const k = Math.sin(Math.PI * (0.12 + (0.86 * i) / N)) * long * 0.3;
      for (const s of [-1, 1]) {
        q.save();
        q.translate(u, v);
        q.rotate(a + Math.PI / 2 + s * (1.18 - i * 0.022));
        q.drawImage(one, -k * 0.15, -k, k * 0.3, k);
        q.restore();
      }
    });
    q.beginPath();
    for (const [u, v] of rib) q.lineTo(u, v);
    q.strokeStyle = '#8a9c54';
    q.lineWidth = 1.1;
    q.stroke();
  }, 2.5);
  plant(g, frond, x, y, turn, size);
}

/** Paints onto a canvas of the page, `w` x `h` with `round` more on every side for what sticks out. `zoom`: it is shown so much smaller. */
export function paintOn(canvas: HTMLCanvasElement, w: number, h: number, round: number, zoom: number, draw: (g: Brush) => void): void {
  const k = fineness() * Math.min(1, zoom);
  canvas.width = Math.ceil((w + 2 * round) * k); // which also wipes it
  canvas.height = Math.ceil((h + 2 * round) * k);
  Object.assign(canvas.style, { width: `${w + 2 * round}px`, height: `${h + 2 * round}px` });
  const g = canvas.getContext('2d')!;
  g.setTransform(k, 0, 0, k, round * k, round * k);
  draw(g);
}
