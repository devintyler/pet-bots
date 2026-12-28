// The four fires of the document (docs/reviews/2026-12-28-tree-home.md, "The fire in the middle"), drawn with a pen and
// moving. Each is drawn from a spot on the floor, `r` pixels across to its side, and `time` in seconds. `level` is how high
// it burns: lower and redder at night, brighter when somebody comes in (1 is as it is by day).
import { TILT } from './ring.ts';

export const FIRES = [
  { name: 'Ring of stones', about: 'A fire on a ring of stones, logs crossed in it, sparks going up.' },
  { name: 'River-stone hearth', about: 'A hearth built of river stones with a small chimney going up the middle of the trunk.' },
  { name: 'Iron bowl', about: 'A round iron bowl on three feet, embers and low flames.' },
  { name: 'Knot in the floor', about: 'A hollow knot in the floor of the tree itself, glowing from below, with small flames.' },
] as const;
export type FireKind = 0 | 1 | 2 | 3;
const TAU = Math.PI * 2;

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** A flame is never quite the same twice: a few sines of different speeds, added. */
const flicker = (time: number, seed: number) => 0.62 + 0.2 * Math.sin(time * 7.3 + seed * 5) + 0.12 * Math.sin(time * 12.9 + seed * 9) + 0.06 * Math.sin(time * 21 + seed);

/** One tongue of flame: a teardrop that leans and sways, in three layers from red to yellow. */
function tongue(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, time: number, seed: number, level: number): void {
  const f = flicker(time, seed), lean = Math.sin(time * 3.1 + seed * 7) * w * 0.55;
  const height = h * f * (0.6 + 0.5 * level);
  // redder when the fire is low
  const red = Math.max(0, 1 - level) * 70;
  for (const [scale, colour] of [[1, `rgb(${215},${70 + red * -0.3},${22})`], [0.74, 'rgb(255,150,40)'], [0.46, 'rgb(255,226,120)']] as const) {
    const hh = height * scale, ww = w * (0.5 + scale * 0.5);
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(x - ww, y);
    g.bezierCurveTo(x - ww * 1.1, y - hh * 0.45, x + lean * 0.4 - ww * 0.35, y - hh * 0.72, x + lean, y - hh);
    g.bezierCurveTo(x + lean * 0.4 + ww * 0.35, y - hh * 0.72, x + ww * 1.1, y - hh * 0.45, x + ww, y);
    g.closePath();
    g.fill();
  }
}
function tongues(g: CanvasRenderingContext2D, x: number, y: number, r: number, h: number, time: number, n: number, level: number, spread = 0.7): void {
  for (let i = 0; i < n; i++) {
    const side = n === 1 ? 0 : (i / (n - 1)) * 2 - 1, mid = 1 - Math.abs(side) * 0.45;
    tongue(g, x + side * r * spread, y + Math.abs(side) * r * 0.1, r * 0.3 * mid, h * mid, time, i + 1, level);
  }
}
/** Small sparks that rise, drift and go out. */
function sparks(g: CanvasRenderingContext2D, x: number, y: number, r: number, time: number, n: number, rise: number, level: number): void {
  for (let i = 0; i < n; i++) {
    const life = (time * (0.35 + hash(i) * 0.3) + hash(i + 9)) % 1, drift = Math.sin(life * 6 + i) * r * 0.25;
    g.fillStyle = `rgba(255,${180 + hash(i + 3) * 60},80,${(1 - life) * 0.9 * Math.min(1, level)})`;
    const s = Math.max(1.2, r * 0.045 * (1 - life * 0.6));
    g.fillRect(x + (hash(i + 5) - 0.5) * r * 0.9 + drift, y - life * rise, s, s);
  }
}
function stone(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, tone: number, glow: number): void {
  g.fillStyle = `rgb(${96 + tone * 50},${88 + tone * 44},${84 + tone * 40})`;
  g.beginPath();
  g.ellipse(x, y, w, h, 0, 0, TAU);
  g.fill();
  g.fillStyle = `rgba(255,255,255,${0.16 + tone * 0.1})`;
  g.beginPath();
  g.ellipse(x - w * 0.2, y - h * 0.3, w * 0.55, h * 0.4, 0, 0, TAU);
  g.fill();
  if (glow > 0) (g.fillStyle = `rgba(255,130,40,${glow})`, g.beginPath(), g.ellipse(x, y + h * 0.1, w, h, 0, 0, TAU), g.fill());
}
const pool = (g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, inner: string, outer: string): void => {
  const gr = g.createRadialGradient(x, y, 0, x, y, rx);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fill();
};

/** Draws fire `kind` with the middle of its floor at (x, y). */
export function drawFire(g: CanvasRenderingContext2D, kind: FireKind, x: number, y: number, r: number, time: number, level: number): void {
  const ry = r * TILT;
  g.save();
  if (kind === 0) {
    // the ring: back stones, logs, flames, front stones
    pool(g, x, y, r * 1.1, ry * 1.1, 'rgba(60,20,8,.7)', 'rgba(60,20,8,0)');
    const stones = 11;
    const ring = (front: boolean) => {
      for (let i = 0; i < stones; i++) {
        const a = (i / stones) * TAU + 0.2, sy = Math.sin(a);
        if (sy > 0 !== front) continue;
        stone(g, x + Math.cos(a) * r * 0.92, y + sy * ry * 0.92, r * 0.2, r * 0.15, hash(i), front ? 0 : 0.18 * level);
      }
    };
    ring(false);
    g.fillStyle = '#3a2412';
    for (const a of [-0.5, 0.45, 1.9]) {
      g.save();
      g.translate(x, y);
      g.rotate(a * 0.35);
      g.fillRect(-r * 0.6, -r * 0.06, r * 1.2, r * 0.13);
      g.fillStyle = 'rgba(255,120,30,.8)';
      g.fillRect(-r * 0.6, -r * 0.06, r * 0.1, r * 0.13);
      g.fillStyle = '#3a2412';
      g.restore();
    }
    pool(g, x, y, r * 0.6, ry * 0.6, `rgba(255,150,50,${0.55 * level})`, 'rgba(255,90,20,0)');
    tongues(g, x, y, r, r * 1.9, time, 5, level);
    ring(true);
    sparks(g, x, y - r * 0.5, r, time, 9, r * 2.4, level);
  } else if (kind === 1) {
    // the hearth: a chimney of stones up the middle, a body of stones with an open arch, a low fire in it
    const up = r * 3.4, cw = r * 0.62;
    for (let row = 0; row * r * 0.34 < up; row++) {
      const yy = y - r * 1.3 - row * r * 0.34;
      for (let k = 0; k < 2; k++) stone(g, x - cw / 2 + k * cw + ((row % 2) * cw) / 4, yy, cw * 0.32, r * 0.17, hash(row * 3 + k), 0);
    }
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.fillRect(x - cw * 0.9, y - up - r * 0.8, cw * 1.8, up);
    // smoke leaves the top as a slow curl
    for (let i = 0; i < 4; i++) {
      const life = (time * 0.12 + i / 4) % 1;
      g.fillStyle = `rgba(200,190,180,${(1 - life) * 0.16})`;
      g.beginPath();
      g.arc(x + Math.sin(life * 5 + i) * r * 0.4, y - up - r * 0.8 - life * r * 1.4, r * (0.2 + life * 0.35), 0, TAU);
      g.fill();
    }
    const body = (row: number, n: number, y0: number, rr: number) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + row * 0.3, sy = Math.sin(a);
        stone(g, x + Math.cos(a) * rr, y0 + sy * rr * TILT, r * 0.24, r * 0.17, hash(i + row * 7), 0);
      }
    };
    body(0, 12, y - r * 0.15, r * 0.92);
    body(1, 11, y - r * 0.5, r * 0.88);
    body(2, 9, y - r * 0.85, r * 0.78);
    // the arch at the front: dark, with the fire in it
    g.fillStyle = '#1b0f08';
    g.beginPath();
    g.moveTo(x - r * 0.5, y + ry * 0.9);
    g.lineTo(x - r * 0.5, y - r * 0.2);
    g.quadraticCurveTo(x, y - r * 1.15, x + r * 0.5, y - r * 0.2);
    g.lineTo(x + r * 0.5, y + ry * 0.9);
    g.closePath();
    g.fill();
    pool(g, x, y + ry * 0.2, r * 0.55, r * 0.55, `rgba(255,140,40,${0.7 * level})`, 'rgba(255,80,20,0)');
    g.save();
    g.beginPath();
    g.rect(x - r * 0.5, y - r * 1.0, r, r * 1.1 + ry * 0.9);
    g.clip();
    tongues(g, x, y + ry * 0.7, r * 0.6, r * 1.5, time, 4, level, 0.6);
    g.restore();
    for (const sgn of [-1, 1]) for (let i = 0; i < 3; i++) stone(g, x + sgn * r * 0.62, y + ry * 0.5 - i * r * 0.34, r * 0.2, r * 0.17, hash(i + sgn * 5), 0);
    sparks(g, x, y - r * 1.2, r * 0.7, time, 5, r * 2, level);
  } else if (kind === 2) {
    // the bowl: three feet, a dark iron body, a rim, a bed of embers, low flames
    g.strokeStyle = '#1b1b1f';
    g.lineWidth = r * 0.12;
    g.lineCap = 'round';
    for (const dx of [-0.62, 0, 0.62]) (g.beginPath(), g.moveTo(x + dx * r * 0.6, y - r * 0.25), g.lineTo(x + dx * r * 1.05, y + ry * 0.75 + r * 0.1), g.stroke());
    const iron = g.createLinearGradient(x - r, 0, x + r, 0);
    iron.addColorStop(0, '#15151a');
    iron.addColorStop(0.4, '#3d3f48');
    iron.addColorStop(1, '#111116');
    g.fillStyle = iron;
    g.beginPath();
    g.ellipse(x, y - r * 0.42, r * 0.98, ry * 0.98, 0, 0, Math.PI);
    g.bezierCurveTo(x + r * 0.9, y + r * 0.35, x - r * 0.9, y + r * 0.35, x - r * 0.98, y - r * 0.42);
    g.fill();
    g.fillStyle = '#2a2b31';
    g.beginPath();
    g.ellipse(x, y - r * 0.42, r * 0.98, ry * 0.98, 0, 0, TAU);
    g.fill();
    pool(g, x, y - r * 0.42, r * 0.86, ry * 0.86, `rgba(255,${100 + 50 * level},40,.95)`, 'rgba(140,30,10,.95)');
    for (let i = 0; i < 16; i++) {
      const a = hash(i) * TAU, d = Math.sqrt(hash(i + 20)) * 0.75, pulse = 0.5 + 0.5 * Math.sin(time * (1.5 + hash(i + 40) * 2) + i);
      g.fillStyle = `rgba(255,${190 - pulse * 60},70,${0.4 + pulse * 0.5})`;
      g.fillRect(x + Math.cos(a) * r * d * 0.9, y - r * 0.42 + Math.sin(a) * ry * d * 0.9, Math.max(1.5, r * 0.07), Math.max(1.5, r * 0.05));
    }
    tongues(g, x, y - r * 0.42, r * 0.8, r * 1.35, time, 4, level, 0.55);
    g.strokeStyle = '#4a4c57';
    g.lineWidth = Math.max(1.5, r * 0.07);
    g.beginPath();
    g.ellipse(x, y - r * 0.42, r * 0.98, ry * 0.98, 0, 0.05 * Math.PI, 0.95 * Math.PI);
    g.stroke();
    sparks(g, x, y - r * 0.7, r * 0.8, time, 6, r * 2, level);
  } else {
    // the knot: a hole in the wood of the floor, rings of bark round it, a glow from deep down, small flames at the lip
    for (let k = 5; k >= 0; k--) {
      g.fillStyle = k % 2 ? '#4b2f19' : '#7a5230';
      g.beginPath();
      g.ellipse(x, y, r * (0.62 + k * 0.1), ry * (0.62 + k * 0.1), 0, 0, TAU);
      g.fill();
    }
    g.strokeStyle = `rgba(255,120,30,${0.5 * level})`;
    g.lineWidth = Math.max(1, r * 0.04);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + hash(i), l = 1.1 + hash(i + 4) * 0.55;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * ry * 0.7);
      g.lineTo(x + Math.cos(a + 0.12) * r * l, y + Math.sin(a + 0.12) * ry * l);
      g.stroke();
    }
    pool(g, x, y, r * 0.66, ry * 0.66, `rgba(255,${210 - 40 * (1 - level)},110,1)`, 'rgba(210,60,12,1)');
    g.fillStyle = `rgba(255,240,170,${0.55 + 0.2 * Math.sin(time * 5)})`;
    g.beginPath();
    g.ellipse(x, y, r * 0.22, ry * 0.22, 0, 0, TAU);
    g.fill();
    tongues(g, x, y + ry * 0.1, r * 0.75, r * 1.2, time, 5, level, 0.7);
    sparks(g, x, y - r * 0.2, r * 0.8, time, 7, r * 2, level);
  }
  g.restore();
}

/** The warm light of the fire over everything around it (drawn on top), and the dark further away. */
export function fireLight(g: CanvasRenderingContext2D, x: number, y: number, reach: number, time: number, level: number, close = 0): void {
  const flick = 0.92 + 0.08 * Math.sin(time * 9) * Math.sin(time * 5.3);
  g.save();
  g.globalCompositeOperation = 'multiply'; // far from the fire it is dark in a tree
  const dark = g.createRadialGradient(x, y, reach * 0.25, x, y, reach * 1.6);
  dark.addColorStop(0, 'rgba(255,255,255,1)');
  dark.addColorStop(1, `rgba(${125 + 40 * level},${92 + 30 * level},${78 + 20 * level},1)`);
  g.fillStyle = dark;
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.globalCompositeOperation = 'lighter';
  const warm = g.createRadialGradient(x, y - reach * 0.2, 0, x, y - reach * 0.2, reach * 1.25);
  warm.addColorStop(0, `rgba(255,150,60,${0.2 * (1 - 0.6 * close) * level * flick})`);
  warm.addColorStop(1, 'rgba(255,100,30,0)');
  g.fillStyle = warm;
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.restore();
}
