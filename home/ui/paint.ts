// Small tools for painting what the interface is made of: soft light, leaves, stems that grow, and everything on them. Nothing
// here knows about cards or creatures. Whatever is drawn often is painted once, on a sheet of its own, and then only copied.

export type Brush = CanvasRenderingContext2D;
/** A painted piece: `w` and `h` are its size in pixels of the page (the canvas itself is finer). */
export type Sheet = HTMLCanvasElement & { w: number; h: number };
/** A place on a way, and the direction the way has there. */
export type Step = readonly [x: number, y: number, turn: number];
export type Spot = readonly [x: number, y: number];

export const TAU = Math.PI * 2;
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number, least = 0, most = 1): number => Math.min(most, Math.max(least, v));
/** From 0 at `a` to 1 at `b`, slow at both ends. */
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** From 0 to 1, a little past it, and back: how everything that grows arrives. */
export const pop = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-5.5 * t) * Math.cos(t * 8) * (1 - t));
/** Always the same numbers for the same seed, so that a vine keeps its leaves when it is laid out again. */
export function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- colours, as '#rrggbb' ----
export function see(colour: string, much = 1): string {
  const n = parseInt(colour.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${much})`;
}
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [parseInt(a.slice(1), 16), parseInt(b.slice(1), 16)];
  return `#${[16, 8, 0].map((s) => Math.round(lerp((x >> s) & 255, (y >> s) & 255, t)).toString(16).padStart(2, '0')).join('')}`;
}

/** Paints something once. `fine`: how many pixels of the canvas for one of the page. */
export function sheet(w: number, h: number, draw: (g: Brush) => void, fine = 2): Sheet {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * fine);
  canvas.height = Math.ceil(h * fine);
  const g = canvas.getContext('2d')!;
  g.scale(fine, fine);
  draw(g);
  return Object.assign(canvas, { w, h });
}

const glows = new Map<string, Sheet>();
/** A soft round light. */
export function glow(g: Brush, x: number, y: number, r: number, colour: string, much = 1): void {
  if (r <= 0) return;
  let s = glows.get(colour);
  if (!s) {
    s = sheet(64, 64, (q) => {
      const light = q.createRadialGradient(32, 32, 0, 32, 32, 32);
      for (const [at, a] of [[0, 1], [0.25, 0.5], [0.6, 0.11], [1, 0]]) light.addColorStop(at, see(colour, a));
      q.fillStyle = light;
      q.fillRect(0, 0, 64, 64);
    });
    glows.set(colour, s);
  }
  const before = g.globalAlpha;
  g.globalAlpha = before * clamp(much);
  g.drawImage(s, x - r, y - r, r * 2, r * 2);
  g.globalAlpha = before;
}

/** A leaf that points up from the middle of its lower edge: two halves in different light, fine veins, a thin lit rim. */
export function leaf(w: number, h: number, dark: string, mid: string, light: string, kind: 'heart' | 'slim' | 'oval'): Sheet {
  const VEINS = 5;
  return sheet(w + 6, h + 6, (g) => {
    g.translate(3 + w / 2, h + 3);
    const half = (s: number) => {
      g.moveTo(0, 0);
      if (kind === 'heart') {
        g.bezierCurveTo(s * w * 0.2, h * 0.06, s * w * 0.5, -h * 0.02, s * w * 0.5, -h * 0.3);
        g.bezierCurveTo(s * w * 0.5, -h * 0.62, s * w * 0.14, -h * 0.78, 0, -h);
      } else if (kind === 'slim') g.bezierCurveTo(s * w * 0.42, -h * 0.18, s * w * 0.6, -h * 0.5, 0, -h);
      else {
        g.bezierCurveTo(s * w * 0.34, -h * 0.08, s * w * 0.72, -h * 0.46, s * w * 0.3, -h * 0.76);
        g.quadraticCurveTo(s * w * 0.12, -h * 0.92, 0, -h);
      }
    };
    for (const s of [-1, 1]) {
      const lit = s < 0;
      g.beginPath();
      half(s);
      g.closePath();
      const body = g.createLinearGradient(0, 0, s * w * 0.4, -h);
      body.addColorStop(0, dark);
      body.addColorStop(0.55, lit ? mid : mix(dark, mid, 0.62));
      body.addColorStop(1, lit ? light : mid);
      g.fillStyle = body;
      g.fill();
      g.save();
      g.clip();
      const shine = g.createRadialGradient(s * w * 0.16, -h * 0.55, 0, s * w * 0.16, -h * 0.55, w * 0.6);
      shine.addColorStop(0, see(light, lit ? 0.5 : 0.2));
      shine.addColorStop(1, see(light, 0));
      g.fillStyle = shine;
      g.fillRect(-w, -h, w * 2, h);
      g.strokeStyle = see(light, 0.36);
      g.lineWidth = 0.55;
      for (let i = 1; i <= VEINS; i++) {
        const y = -h * (0.1 + (i * 0.76) / (VEINS + 1));
        g.beginPath();
        g.moveTo(0, y);
        g.quadraticCurveTo(s * w * 0.22, y - h * 0.05, s * w * 0.46, y - h * 0.17);
        g.stroke();
      }
      g.restore();
    }
    const line = (colour: string, wide: number, draw: () => void) => {
      g.beginPath();
      draw();
      g.strokeStyle = colour;
      g.lineWidth = wide;
      g.stroke();
    };
    line(see(light, 0.55), 0.8, () => half(-1));
    line(see(dark, 0.5), 0.6, () => half(1));
    line(see(light, 0.7), 0.9, () => (g.moveTo(0, 0), g.quadraticCurveTo(w * 0.03, -h * 0.5, 0, -h * 0.96)));
  }, 3);
}

/** Puts a sheet down by its foot (the middle of its lower edge), turned and scaled: a leaf on its stem. `wide`: only its width. */
export function plant(g: Brush, s: Sheet, x: number, y: number, turn: number, size: number, wide = 1): void {
  if (size <= 0.01) return;
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(size * wide, size);
  g.drawImage(s, -s.w / 2, -s.h + 3, s.w, s.h);
  g.restore();
}
/** The same by its middle: a flower. */
export function lay(g: Brush, s: Sheet, x: number, y: number, turn: number, size: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(size, size);
  g.drawImage(s, -s.w / 2, -s.h / 2, s.w, s.h);
  g.restore();
}

// ---- what grows ----
/** A smooth way through all the points, as many small steps, so that anything can stop part of the way along it. */
export function way(points: readonly Spot[], step = 3): Step[] {
  const spots: Spot[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i - 1] ?? points[i], b = points[i], c = points[i + 1], d = points[i + 2] ?? c;
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n; // Catmull-Rom: a curve that goes through its points, not only near them
      const on = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      spots.push([on(0), on(1)]);
    }
  }
  spots.push(points[points.length - 1]);
  return spots.map(([x, y], i) => {
    const next = spots[Math.min(spots.length - 1, i + 1)], before = spots[Math.max(0, i - 1)];
    return [x, y, Math.atan2(next[1] - before[1], next[0] - before[0])];
  });
}
/** A stem, grown to `part` of its way: thick at the root, thin at the tip, lit from one side. `only`: just the pieces that begin at such a step. */
export function stem(g: Brush, steps: readonly Step[], part: number, wide: number, [dark, light]: readonly [string, string], only?: (i: number) => boolean): void {
  const n = Math.floor(steps.length * clamp(part));
  if (n < 2) return;
  g.lineCap = 'round';
  for (const [colour, thick, aside] of [[dark, 1, 0], [light, 0.42, -0.22]] as const) {
    g.strokeStyle = colour;
    for (let i = 0; i < n - 1; i += 4) {
      if (only && !only(i)) continue;
      const here = wide * lerp(1, 0.25, i / steps.length) * (0.35 + 0.65 * clamp((n - i) / 40));
      g.lineWidth = Math.max(0.5, here * thick);
      g.beginPath();
      g.moveTo(steps[i][0] + aside * here, steps[i][1] + aside * here);
      for (let j = i + 1; j <= Math.min(n - 1, i + 5); j++) g.lineTo(steps[j][0] + aside * here, steps[j][1] + aside * here);
      g.stroke();
    }
  }
}
/** In the cave: a thread of light instead of a stem, with a spark at its tip while it grows. */
export function thread(g: Brush, steps: readonly Step[], part: number, thick = 1, only?: (i: number) => boolean): void {
  const n = Math.floor(steps.length * clamp(part));
  if (n < 2) return;
  g.lineCap = 'round';
  for (const [wide, colour] of [[7, 'rgba(140,230,245,.13)'], [3, 'rgba(170,240,250,.3)'], [1.2, 'rgba(240,255,255,.85)']] as const) {
    g.strokeStyle = colour;
    g.lineWidth = wide * thick;
    g.beginPath();
    for (let i = 0; i < n; i += 3) only && !only(i) ? g.moveTo(steps[Math.min(i + 3, n - 1)][0], steps[Math.min(i + 3, n - 1)][1]) : g.lineTo(steps[i][0], steps[i][1]);
    g.stroke();
  }
  if (part < 1) glow(g, steps[n - 1][0], steps[n - 1][1], 16, '#dffcff', 0.9);
}

/** Something that swings back when it was pushed: `ang` is how far it is turned now, `vel` how fast it turns. `under`: the hand is on it (`Passing`). */
export type Sway = { x: number; y: number; ang: number; vel: number; under?: boolean };
/** Lets it swing on. False once it hangs still, so that nothing has to be drawn any more. */
export function swing(s: Sway, seconds: number): boolean {
  if (!s.ang && !s.vel) return false;
  s.vel += (-s.ang * 70 - s.vel * 4.6) * seconds;
  s.ang += s.vel * seconds;
  if (Math.abs(s.ang) >= 0.002 || Math.abs(s.vel) >= 0.02) return true;
  s.ang = s.vel = 0;
  return false;
}
/** A hand passes at x, y and pushes what is near. How many it touched. */
export function push(all: Iterable<Sway>, x: number, y: number, reach: number, much: number): number {
  let n = 0;
  for (const s of all) {
    const far = Math.hypot(s.x - x, s.y - y);
    if (far >= reach) continue;
    s.vel += much * (1 - far / reach) * (s.x < x ? -1 : 1);
    n++;
  }
  return n;
}
/**
 * A hand that passes over leaves: which ones it comes to anew. Every one counts, also those between two moves of a quick hand, and none
 * counts again before the hand has left it: it has to go a little farther away than it had to come.
 */
export class Passing {
  #x = 0;
  #y = 0;
  #at = -Infinity;
  over(all: Iterable<Sway>, x: number, y: number): number {
    const now = performance.now(), known = now - this.#at < 150, [dx, dy] = known ? [x - this.#x, y - this.#y] : [0, 0], long = dx * dx + dy * dy;
    let n = 0;
    for (const s of all) {
      const part = long ? Math.max(0, Math.min(1, ((s.x - this.#x) * dx + (s.y - this.#y) * dy) / long)) : 1; // of the way there: the nearest to it
      if (!s.under && Math.hypot(x - dx * (1 - part) - s.x, y - dy * (1 - part) - s.y) < REACHED) (s.under = true), n++;
      if (s.under && Math.hypot(x - s.x, y - s.y) > LEFT) s.under = false;
    }
    [this.#x, this.#y, this.#at] = [x, y, now];
    return n;
  }
}
/** In pixels from where the leaf grows. */
const REACHED = 14, LEFT = 22;
/** A leaf on a stem: which of the three kinds, on which side, how far along the stem, and how large. */
export type Sprig = Sway & { turn: number; at: number; size: number; side: number; kind: number };
/** Leaves along a way, one about every `every` steps, left and right by turns. */
export function sprigs(steps: readonly Step[], seed: number, every: number, small = 1): Sprig[] {
  const random = dice(seed), out: Sprig[] = [];
  for (let i = 8; i < steps.length - 3; i += Math.max(1, (every * (0.7 + random() * 0.6)) | 0)) {
    const side = out.length % 2 ? 1 : -1, [x, y, turn] = steps[i];
    const lean = turn + Math.PI / 2 + side * (0.75 + random() * 0.6), size = 0.65 + random() * 0.5;
    out.push({ x, y, turn: lean, at: i / steps.length, side, ang: 0, vel: 0, kind: (random() * 3) | 0, size: size * (0.6 + random() * 0.5) * small });
  }
  return out;
}

/** Sparks of light that fly off whatever was touched. */
export class Sparks {
  #all: { x: number; y: number; vx: number; vy: number; age: number; life: number; r: number; turn: number; colour: string }[] = [];
  add(x: number, y: number, many: number, fast: number, colours: readonly [string, string]): void {
    for (let i = 0; i < many; i++) {
      const a = Math.random() * TAU, v = fast * (0.3 + Math.random());
      this.#all.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 14, age: 0, life: 0.9 + Math.random() * 0.9, r: 3 + Math.random() * 4.5, turn: i, colour: colours[i % 2] });
    }
  }
  clear(): void {
    this.#all = [];
  }
  /** Moves and draws them; false when there are none. */
  paint(g: Brush, seconds: number, screen: boolean): boolean {
    this.#all = this.#all.filter((m) => (m.age += seconds / m.life) < 1);
    if (!this.#all.length) return false;
    g.save();
    if (screen) g.globalCompositeOperation = 'screen';
    for (const m of this.#all) {
      m.x += (m.vx + Math.sin(m.age * 9 + m.turn) * 9) * seconds;
      m.y += m.vy * seconds;
      m.vy -= 9 * seconds;
      glow(g, m.x, m.y, m.r, m.colour, Math.sin(Math.PI * m.age));
    }
    g.restore();
    return true;
  }
}
/** Light adds up at night and in the cave ('screen'); on a pale panel by day it would vanish, and is painted over instead. */
export function lit(g: Brush, screen: boolean, draw: () => void): void {
  g.save();
  if (screen) g.globalCompositeOperation = 'screen';
  draw();
  g.restore();
}
