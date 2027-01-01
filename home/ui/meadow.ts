// "Morning mist": mist that rolls in low from both sides, and a meadow that comes up through it (the album, mist.ts). By day with
// poppies and daisies, at night the same in moonlight, in the cave crystals. A hand that passes makes it sway.
import { TAU, dice, glow, lay, leaf, lerp, plant, pop, push, see, sheet, smooth, swing } from './paint.ts';
import type { Brush, Sheet, Sway } from './paint.ts';
import { Loop, boxOf, calm, fineness, sized } from './panel.ts';
import { themeOf } from './themes.ts';
import type { LookName, Theme } from './themes.ts';

const KINDS = ['blade', 'umbel', 'bell', 'poppy', 'daisy', 'grain', 'fern'] as const;
type Kind = (typeof KINDS)[number];
type Plant = Sway & { x: number; high: number; lean: number; kind: Kind; from: number; own: number; low: boolean };
type Cloud = { x: number; y: number; size: number; from: number; side: number };
type Paints = { mist: string; blade: Sheet; fern: Sheet; star: Sheet; poppy: Sheet; daisy: Sheet; stems: readonly [string, string]; bells: readonly [string, string]; eye: readonly [string, string]; puff: Sheet };

/** A flower of `n` slim petals. */
function petals(n: number, wide: number, long: number, ...colours: readonly string[]): Sheet {
  return sheet(34, 34, (g) => {
    g.translate(17, 17);
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate((i * TAU) / n + 0.2);
      const body = g.createLinearGradient(0, 0, 0, -long);
      colours.forEach((c, k) => body.addColorStop(k / (colours.length - 1), c));
      g.fillStyle = body;
      g.globalAlpha = 0.92;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-wide, -long * 0.35, -wide * 0.9, -long, 0, -long);
      g.bezierCurveTo(wide * 0.9, -long, wide, -long * 0.35, 0, 0);
      g.fill();
      g.restore();
    }
  }, 3);
}
/** A frond: small leaves in pairs along a bent rib. */
function frond(long: number, one: Sheet, rib: string): Sheet {
  return sheet(long * 0.9, long * 1.05, (g) => {
    g.translate(long * 0.45, long * 1.03);
    const N = 17, along: [number, number, number][] = [];
    let x = 0, y = 0, a = -Math.PI / 2 - 0.16;
    for (let i = 0; i < N; i++) {
      along.push([x, y, a]);
      x += (Math.cos(a) * long * 0.98) / N;
      y += (Math.sin(a) * long * 0.98) / N;
      a += 0.032;
    }
    along.forEach(([px, py, turn], i) => {
      const k = Math.sin(Math.PI * (0.12 + (0.86 * i) / N)) * long * 0.3;
      for (const s of [-1, 1]) plant(g, one, px, py, turn + Math.PI / 2 + s * (1.18 - i * 0.022), k / one.h);
    });
    g.beginPath();
    for (const [px, py] of along) g.lineTo(px, py);
    g.strokeStyle = rib;
    g.lineWidth = 1.1;
    g.stroke();
  }, 2);
}
const made = new Map<string, Paints>();
function paintsOf(look: LookName): Paints {
  const day = look === 'day' || look === 'nook-day', key = day ? 'day' : look === 'cave' ? 'cave' : 'night';
  let p = made.get(key);
  if (p) return p;
  const mist = { day: '#fbfaf0', night: '#3a668c', cave: '#2f7c94' }[key], r = dice(21);
  const puff = sheet(300, 120, (g) => {
    for (let i = 0; i < 16; i++) glow(g, 60 + r() * 180, 45 + r() * 36, 34 + r() * 30, mist, 0.3);
  }, 1);
  p = day
    ? { mist, puff, blade: leaf(8, 60, '#4a6a45', '#7f9d68', '#dbe6b2', 'slim'), fern: frond(110, leaf(12, 40, '#4b7052', '#86a878', '#dbe8bd', 'slim'), '#7f9a68'), star: petals(5, 1.5, 15, '#d8dcc0', '#fffdf3', '#ffffff'), poppy: petals(5, 9.5, 14, '#7a3a48', '#d98a80', '#f3bfae'), daisy: petals(13, 2.6, 13, '#e9e2c4', '#fffdf4', '#ffffff'), stems: ['#5f8060', '#7a9468'], bells: ['#7f8fc4', '#c5cdf0'], eye: ['#4f2c3c', '#e2b252'] }
    : { mist, puff, blade: leaf(8, 60, '#16403f', '#3f7f74', '#a7dcc0', 'slim'), fern: frond(110, leaf(12, 40, '#184540', '#3f7c72', '#9dd3ba', 'slim'), '#4f8a7c'), star: petals(5, 1.5, 15, '#9fb6dc', '#eaf1ff', '#ffffff'), poppy: petals(5, 9.5, 14, '#4b4690', '#9a98dc', '#d9d8ff'), daisy: petals(13, 2.6, 13, '#a9bce2', '#eef4ff', '#ffffff'), stems: ['#2b5d58', '#4f8a7c'], bells: ['#6c86d8', '#cfdcff'], eye: ['#2c2a5c', '#ffe6a0'] };
  made.set(key, p);
  return p;
}

export class Meadow {
  #canvas: HTMLCanvasElement;
  #tall: number;
  #look: LookName = 'day';
  #wide = 0;
  #plants: Plant[] = [];
  #clouds: Cloud[] = [];
  #begun = 0;
  #on = false;
  #hand = 0;
  #loop = new Loop((now, seconds) => this.#frame(now, seconds));
  #groups: readonly number[];

  /** `tall`: of its canvas. `groups`: where tall plants stand together, as parts of the width. */
  constructor(canvas: HTMLCanvasElement, tall: number, groups: readonly number[]) {
    [this.#canvas, this.#tall, this.#groups] = [canvas, tall, groups];
    canvas.setAttribute('aria-hidden', 'true');
    addEventListener('pointermove', (e) => this.#passes(e), { passive: true });
    addEventListener('resize', () => this.#on && (this.#sow(), this.#loop.wake()));
  }
  grow(look: LookName): void {
    [this.#look, this.#on, this.#wide] = [look, true, 0];
    this.#sow();
    this.#begun = performance.now() - (calm.matches ? 20_000 : 0);
    this.#loop.wake();
  }
  stop(): void {
    this.#on = false;
  }
  #sow(): void {
    const w = Math.round(boxOf(this.#canvas.parentElement!).w), r = dice(21), tall = this.#tall;
    if (!w || w === this.#wide) return;
    this.#wide = w;
    sized(this.#canvas, w, tall);
    this.#clouds = Array.from({ length: Math.ceil(w / 76) }, (_, i, all) => ({ x: (i / (all.length - 1)) * w + (r() - 0.5) * 90, y: tall * 0.3 + r() * 70, size: 1.3 + r() * 1.5, from: r() * 0.4, side: i % 2 ? 1 : -1 }));
    const one = (x: number, high: number, lean: number, kind: Kind, from: number, low: boolean): Plant => ({ x, y: tall - high * 0.7, high, lean, kind, from, own: r(), low, ang: 0, vel: 0 });
    this.#plants = [];
    for (const at of this.#groups)
      for (let i = 0; i < 13; i++) {
        const aside = (r() - 0.5) * 130;
        this.#plants.push(one(at * w + aside, (0.36 + r() * 0.5) * tall * (1 - (Math.abs(aside) / 130) * 0.7), (aside / 130) * 0.35 + (r() - 0.5) * 0.22, (['umbel', 'bell', 'poppy', 'blade', 'blade', 'daisy', 'umbel', 'grain', 'blade', 'fern'] as const)[(r() * 10) | 0], 0.3 + r() * 0.6, false));
      }
    for (let x = 10; x < w; x += 15 + r() * 16) this.#plants.push(one(x, 15 + r() * 17, (r() - 0.5) * 0.5, (['blade', 'blade', 'daisy', 'umbel', 'blade', 'bell', 'grain', 'poppy'] as const)[(r() * 8) | 0], 0.2 + r() * 0.8, true)); // a low edge of meadow under the words
    this.#plants.sort((a, b) => b.high - a.high);
  }
  #passes(e: PointerEvent): void {
    const dx = e.clientX - this.#hand;
    if (!this.#on || calm.matches || Math.abs(dx) < 4) return;
    this.#hand = e.clientX;
    const o = boxOf(this.#canvas);
    if (e.clientY > o.y && push(this.#plants, e.clientX - o.x, e.clientY - o.y, 62, Math.sign(dx) * Math.min(26, Math.abs(dx)) * 0.07)) this.#loop.wake();
  }
  #frame(now: number, seconds: number): boolean {
    if (!this.#on) return false;
    const t = ((now - this.#begun) / 1000) * 1.35, g = this.#canvas.getContext('2d')!, k = fineness(), th = themeOf(this.#look), p = paintsOf(this.#look), foot = this.#tall;
    let moves = t < 3;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, this.#wide, foot);
    for (const c of this.#clouds) {
      const q = 1 - (1 - Math.min(1, Math.max(0, (t - c.from) / 1.2))) ** 3;
      g.globalAlpha = q * 0.55;
      g.drawImage(p.puff, c.x - 150 * c.size + c.side * (1 - q) * 320, c.y - 20 * c.size, 300 * c.size, 120 * c.size);
    }
    g.globalAlpha = 1;
    for (const one of this.#plants) {
      if (swing(one, seconds)) moves = true;
      const q = smooth(0, 1, (t - one.from) / 1.2);
      if (q > 0) this.#plant(g, th, p, one, q, pop((t - one.from - 0.8) / 0.8), foot);
    }
    return moves;
  }
  #plant(g: Brush, th: Theme, p: Paints, { x, high, lean, kind, own, low, ang }: Plant, q: number, open: number, foot: number): void {
    const H = high * q, turn = lean + ang * 0.55, tx = x + Math.sin(turn) * H, ty = foot - Math.cos(turn) * H, small = low ? 0.55 : 1;
    if (th.water) { // in the cave everything that grows is crystal
      if (kind === 'daisy' || kind === 'poppy') lay(g, th.flower, x, foot - 14 * small * q, turn, q * (low ? 0.5 : 1.1));
      else plant(g, th.leaves[(own * 3) | 0], x, foot + 3, turn, (H / 40) * (low ? 1 : 0.62), low ? 1 : 1.5);
      return;
    }
    if (kind === 'blade') return plant(g, p.blade, x, foot, turn, H / 60, 0.68 / Math.max(0.35, H / 60));
    if (kind === 'fern') return plant(g, p.fern, x, foot, turn, H / 120);
    g.strokeStyle = p.stems[own > 0.5 ? 1 : 0];
    g.lineWidth = 1.3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, foot);
    g.quadraticCurveTo(x + Math.sin(lean * 0.3) * H * 0.6, foot - H * 0.6, tx, ty);
    g.stroke();
    plant(g, p.blade, lerp(x, tx, 0.32), foot - H * 0.36, turn + (own > 0.5 ? 0.75 : -0.75), q * 0.42);
    if (open <= 0) return;
    if (kind === 'umbel') {
      g.lineWidth = 0.7;
      for (let i = 0; i < 11; i++) {
        const a = turn + (i - 5) * 0.19, far = (17 + 4 * Math.sin(i * 2)) * open * (low ? 0.5 : 1) * (0.75 + own * 0.4), ux = tx + Math.sin(a) * far, uy = ty - Math.cos(a) * far * 0.72;
        g.beginPath();
        g.moveTo(tx, ty);
        g.lineTo(ux, uy);
        g.stroke();
        for (let n = 0; n < 4; n++) g.drawImage(p.star, ux - 3.6 + Math.cos(n * 1.6 + i) * 2.6, uy - 3.6 + Math.sin(n * 1.6) * 1.7, 7.2 * open, 7.2 * open);
      }
    } else if (kind === 'bell') {
      for (let i = 0; i < 5; i++) {
        const f = 0.62 + i * 0.085, z = open * (1 - i * 0.09) * small;
        g.save();
        g.translate(lerp(x, tx, f) + (i % 2 ? 5 : -5) * open, lerp(foot, ty, f) + 3);
        g.rotate((i % 2 ? -0.35 : 0.35) + ang);
        g.scale(z, z);
        const body = g.createLinearGradient(0, 0, 0, 12);
        body.addColorStop(0, p.bells[0]);
        body.addColorStop(1, p.bells[1]);
        g.fillStyle = body;
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(-5, 1, -4, 7, -5.5, 11);
        g.quadraticCurveTo(-2.5, 9.5, 0, 12);
        g.quadraticCurveTo(2.5, 9.5, 5.5, 11);
        g.bezierCurveTo(4, 7, 5, 1, 0, 0);
        g.fill();
        g.restore();
      }
    } else if (kind === 'grain') {
      for (let i = 0; i < 9; i++) plant(g, p.blade, lerp(x, tx, 0.7 + i * 0.036), lerp(foot, ty, 0.7 + i * 0.036), turn + (i % 2 ? 0.42 : -0.42), open * 0.19, 1.5);
    } else {
      const z = (kind === 'poppy' ? 1.05 : 0.86) * open * small;
      g.save();
      g.translate(tx, ty);
      g.rotate(turn + (1 - open) * 2);
      g.scale(z, z * 0.86);
      g.drawImage(kind === 'poppy' ? p.poppy : p.daisy, -17, -17, 34, 34);
      for (const [r, colour, off] of [[3.4, kind === 'poppy' ? p.eye[0] : p.eye[1], 0], [1.3, see('#fff0be', 0.55), -1]] as const) {
        g.fillStyle = colour;
        g.beginPath();
        g.arc(off, off, r, 0, TAU);
        g.fill();
      }
      g.restore();
    }
  }
}
