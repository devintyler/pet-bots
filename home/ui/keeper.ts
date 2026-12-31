// The snail in its shop, near by: the same one as on the roof of the stall (home/scenery/snail.ts), drawn from three pictures of it,
// with its eyes and mouth painted live. Its eyes follow your hand; it is glad when you buy something, and shakes its head when you cannot.
import { TAU, clamp, lerp } from './paint.ts';
import type { Brush } from './paint.ts';

const PARTS = ['body', 'shell', 'head'] as const;
const pictures = {} as Record<(typeof PARTS)[number], HTMLImageElement>;
let loading: Promise<unknown> | null = null;
/** Loads its pictures, once. */
export const keeperComes = (): Promise<unknown> => (loading ??= Promise.all(PARTS.map((k) => {
  pictures[k] = Object.assign(new Image(), { src: new URL(`./pictures/snail-${k}.webp`, import.meta.url).href });
  return pictures[k].decode();
})).catch(() => (loading = null))); // then the shop is open without it, and it is asked for again the next time

export class Keeper {
  #eyes = [0, 0];
  #wants = [0, 0];
  #joy = 0;
  #no = 0;
  #blink = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #wake: () => void;
  constructor(wake: () => void) {
    this.#wake = wake;
  }
  /** It is seen, or not: only then does it blink. */
  shows(on: boolean): void {
    clearTimeout(this.#timer);
    if (!on) return;
    [this.#joy, this.#no, this.#blink] = [0, 0, 0];
    void keeperComes().then(() => this.#wake());
    const soon = () => (this.#timer = setTimeout(() => ((this.#blink = 1), this.#wake(), soon()), 5200 + Math.random() * 5200));
    soon();
  }
  /** Where to look: from -1 to 1 each way. */
  look(x: number, y: number): void {
    this.#wants = [clamp(x, -1, 1), clamp(y, -1, 1)];
    this.#wake();
  }
  glad(): void {
    [this.#joy, this.#no] = [1, 0];
    this.#wake();
  }
  sorry(): void {
    [this.#no, this.#joy] = [1, 0];
    this.#wake();
  }
  /** `size`: how large it is; `up`: from 0 to 1 as it comes up. True while it moves. */
  paint(g: Brush, x: number, y: number, size: number, t: number, up: number, seconds: number): boolean {
    let moves = false;
    for (const k of [0, 1]) if (Math.abs(this.#wants[k] - this.#eyes[k]) > 0.01) (this.#eyes[k] += (this.#wants[k] - this.#eyes[k]) * Math.min(1, seconds * 8)), (moves = true);
    if (this.#joy > 0) (this.#joy = Math.max(0, this.#joy - seconds / 1.5)), (moves = true);
    if (this.#no > 0) (this.#no = Math.max(0, this.#no - seconds / 0.8)), (moves = true);
    if (this.#blink > 0) (this.#blink = Math.max(0, this.#blink - seconds / 0.21)), (moves = true);
    if (up <= 0 || !pictures.head?.complete || !pictures.head.naturalWidth) return moves;
    const joy = this.#joy, no = this.#no, [lx, ly] = this.#eyes, lid = Math.sin(this.#blink * Math.PI), breath = Math.sin(t * 1.15), hop = Math.abs(Math.sin(joy * TAU * 1.5)) * joy * 0.07;
    const put = (k: (typeof PARTS)[number], cx: number, cy: number, half: number) => g.drawImage(pictures[k], cx - half, -cy - half, half * 2, half * 2);
    g.save();
    g.translate(x, y);
    g.scale(size * lerp(0.3, 1, Math.min(1, up)), size * up);
    g.save();
    g.scale(1, 1 + 0.014 * breath);
    put('body', 0, 0.25, 0.55);
    g.restore();
    g.save();
    g.translate(-0.13, -0.05 - hop * 0.5);
    g.rotate(-joy * 0.05);
    g.scale(1 + 0.01 * breath, 1 + 0.022 * breath);
    put('shell', 0, 0.25, 0.3);
    g.restore();
    g.translate(0.3 + lx * 0.022 + Math.sin(no * 22) * no * 0.035, -(0.285 + 0.01 * breath + hop));
    g.rotate(lx * 0.09 + Math.sin(joy * TAU * 1.5) * joy * 0.09);
    put('head', 0, 0.28, 0.3);
    g.lineCap = 'round';
    for (const q of [-0.079, 0.081]) {
      if (joy > 0.25) line(g, '#3a2a2c', 0.017, [q - 0.038, -0.155], [q, -0.212], [q + 0.038, -0.155]);
      else this.#eye(g, q, lx, ly, lid);
    }
    if (joy > 0.25) {
      g.fillStyle = '#8c3f45';
      g.beginPath();
      g.moveTo(-0.034, -0.094);
      g.quadraticCurveTo(0, -0.03, 0.034, -0.094);
      g.closePath();
      g.fill();
      g.lineWidth = 0.0125;
      g.stroke();
    } else {
      const sad = no > 0.1, y0 = sad ? -0.074 : -0.086;
      line(g, '#3a2a2c', 0.0125, [-0.036, y0], [0, -0.086 + (sad ? -0.032 : 0.032)], [0.036, y0]);
    }
    g.restore();
    return moves;
  }
  #eye(g: Brush, q: number, lx: number, ly: number, lid: number): void {
    const oval = (x: number, y: number, rx: number, ry: number, colour: string) => {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, TAU);
      g.fillStyle = colour;
      g.fill();
    };
    g.save();
    oval(q, -0.172, 0.05, 0.055, '#fffdf5');
    g.strokeStyle = 'rgba(58,34,30,.85)';
    g.lineWidth = 0.007;
    g.stroke();
    g.clip();
    const x = q + lx * 0.018, y = -0.17 + ly * 0.02;
    oval(x, y, 0.031, 0.037, '#3a2a2c');
    oval(x, y + 0.013, 0.02, 0.018, '#7a5648');
    oval(x, y, 0.016, 0.02, '#2a1a1c');
    oval(x + 0.011, y - 0.015, 0.0105, 0.0105, '#fff');
    oval(x - 0.012, y + 0.014, 0.005, 0.005, '#fff');
    if (lid > 0) {
      g.fillStyle = '#dcc190';
      g.fillRect(q - 0.06, -0.235, 0.12, 0.125 * lid);
    }
    g.restore();
    if (lid > 0.85) line(g, '#3a2a2c', 0.012, [q - 0.046, -0.158], [q, -0.128], [q + 0.046, -0.158]);
  }
}
function line(g: Brush, colour: string, wide: number, a: readonly [number, number], bend: readonly [number, number], b: readonly [number, number]): void {
  g.strokeStyle = colour;
  g.lineWidth = wide;
  g.beginPath();
  g.moveTo(...a);
  g.quadraticCurveTo(...bend, ...b);
  g.stroke();
}
