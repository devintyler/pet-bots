// Your basket on a wide screen: "Knotholes". Everything lies on one shelf that winds into the tree like the inside of a snail's
// shell, so there is always more behind: it holds any number of things. The wheel, or two buttons, wind it on. The things
// themselves, and dragging them out, are together.ts's.
import { Arrangement, SIGNS, here, line, setHidden, setText } from './arrange.ts';
import { clamp, glow, mix, pop, smooth } from './paint.ts';
import type { Brush } from './paint.ts';
import { calm } from './panel.ts';
import { Nook } from './nook.ts';
import type { UiSounds } from './sound.ts';
import type { LookName } from './themes.ts';
import { hollow, knot, readable, trace } from './shop-wood.ts';
import type { Tone } from './shop-wood.ts';

const at = (id: string) => document.getElementById(id)!;
const W = 600, H = 776, MIDDLE = 300, HOLE = knot(MIDDLE, MIDDLE, 282);
/** So many fit on the outer turn; with more, it winds. */
const OUTSIDE = 11;
const FRAME = `
  ${here('basket-things')}
  <button type="button" data-b="tiny" data-shut data-step="4" class="n-shut" data-comes="0" aria-label="Close" title="Close">${SIGNS.close}</button>
  <div class="n-sign" data-comes="4"><div><h2>Your basket</h2><p class="n-count"></p>${here('basket-empty')}</div>
  <button type="button" data-b="round" data-stir="-3" data-step="2" aria-label="Wind it back">${line('M12.500 4.500L7 10l5.500 5.500')}</button><button type="button" data-b="round" data-stir="3" data-step="5" aria-label="Wind it on, deeper">${line('M7.500 4.500L13 10l-5.500 5.500')}</button></div>`;

/** The place of the q-th thing on the winding shelf: across, down, and how large it is there. */
function spiral(q: number): [x: number, y: number, size: number] {
  const k = Math.exp(-Math.max(-1.5, q) * 0.046), a = -2.25 + q * 0.47 + q * Math.max(0, q) * 0.0022;
  return [MIDDLE + Math.cos(a) * 226 * k, MIDDLE + Math.sin(a) * 226 * k, 98 * k];
}

export class KnotholeBasket {
  #host = at('basket');
  #parts = new Arrangement(this.#host, FRAME, {}, 'n-frame');
  #nook: Nook;
  #sounds: UiSounds;
  #at = 0; // how far it is wound
  #to = 0;
  #speed = 0;
  #stirred = 0;
  #count = 0;

  constructor({ sounds, rowHeight, close }: { sounds: UiSounds; rowHeight: () => number; close: () => void }) {
    this.#sounds = sounds;
    this.#nook = new Nook({
      host: this.#host, content: this.#parts.frame, sounds, is: 'basket', rowHeight, close, changed: () => this.#counts(),
      solid: { outline: HOLE, boards: [[22, 592, 556, 176]] },
      shape: {
        size: { w: W, h: H }, iris: [MIDDLE, MIDDLE],
        wood: (g, tone) => {
          readable(g, 22, 592, 556, 176, tone);
          hollow(g, HOLE, tone, 22);
          winding(g, tone);
        },
        moss: [[[[-2, 340], [4, 210], [60, 90], [160, 20], [280, -8], [380, 0]], 24, 5], [[[430, 560], [520, 480], [584, 380]], 14, 7], [[[430, 768], [510, 768], [574, 760]], 22, 9]],
        ivy: [
          { points: [[70, 96], [24, 180], [10, 280], [26, 380], [14, 470], [34, 560]], seed: 3, every: 8, from: 0.6 },
          { points: [[470, 60], [540, 130], [574, 220], [566, 310], [590, 400]], seed: 6, every: 9, from: 0.8 },
        ],
        ferns: [{ x: 30, y: 772, turn: -0.42, size: 1, from: 0.7 }, { x: 56, y: 778, turn: -0.05, size: 0.7, from: 0.9 }, { x: 576, y: 772, turn: 0.42, size: 0.9, from: 0.8 }],
      },
      paint: (g, t, seconds, tone) => this.#paint(g, t, seconds, tone),
    });
    this.#parts.q('[data-shut]').addEventListener('click', close);
    for (const b of this.#parts.frame.querySelectorAll<HTMLElement>('[data-stir]')) b.addEventListener('click', () => this.#stir(Number(b.dataset.stir)));
    this.#host.addEventListener('wheel', (e) => {
      if (!this.#parts.on || !this.#winds) return;
      e.preventDefault();
      this.#stir(Math.sign(e.deltaY) * Math.min(1.5, Math.abs(e.deltaY) / 90));
    }, { passive: false });
    // Whatever the keyboard comes to is wound to the front.
    this.#host.addEventListener('focusin', (e) => {
      const i = [...at('basket-things').children].indexOf(e.target as Element);
      if (i < 0 || !this.#winds || !(e.target as Element).matches(':focus-visible')) return;
      const n = this.#count, off = ((((i - this.#to) % n) + n) % n);
      if (off > 7) (this.#to += off > n - 3 ? off - n : off - 3), this.#nook.wake();
    });
  }
  get #winds(): boolean {
    return this.#count > OUTSIDE;
  }
  get arranged(): boolean {
    return this.#parts.on;
  }
  arrange(on: boolean): void {
    if (!on) this.#nook.close();
    this.#parts.set(on);
    this.#host.classList.toggle('on-wood', on);
    if (!on) for (const e of at('basket-things').children) (e as HTMLElement).removeAttribute('style');
  }
  prepare(look: LookName): void {
    this.#nook.prepare(look);
  }
  open(look: LookName): void {
    this.#at = this.#to = this.#speed = 0;
    this.#counts();
    this.#nook.open(look);
  }
  close(): void {
    this.#nook.close();
  }
  /** Something came or went. */
  #counts(): void {
    const n = (this.#count = at('basket-things').childElementCount);
    setText(this.#parts.q('.n-count'), n === 0 ? '' : n === 1 ? 'One thing' : `${n} things`);
    for (const b of this.#parts.frame.querySelectorAll<HTMLElement>('[data-stir]')) setHidden(b, !this.#winds);
    if (!this.#winds) this.#at = this.#to = this.#speed = 0;
  }
  #stir(by: number): void {
    this.#to += by;
    const now = performance.now();
    if (now - this.#stirred > 120) (this.#stirred = now), this.#sounds.stir(by > 0);
    this.#nook.wake();
  }
  #paint(g: Brush, t: number, seconds: number, tone: Tone): boolean {
    // The shelf glides on like something heavy on a good bearing.
    let moves = false;
    this.#speed += ((this.#to - this.#at) * 38 - this.#speed * 11) * seconds;
    this.#at += this.#speed * seconds;
    if (calm.matches) [this.#at, this.#speed] = [this.#to, 0];
    if (Math.abs(this.#to - this.#at) > 0.004 || Math.abs(this.#speed) > 0.01) moves = true;
    else [this.#at, this.#speed] = [this.#to, 0];
    const on = smooth(0.7, 1.1, t);
    g.save();
    trace(g, HOLE);
    g.clip();
    g.globalCompositeOperation = 'soft-light';
    glow(g, 300, 240, 360, '#ffc37a', on * (0.6 + 0.4 * tone.lamp));
    g.globalCompositeOperation = 'screen';
    glow(g, 300, 270, 190, '#ff9d45', on * (0.12 + 0.2 * tone.lamp));
    g.restore();
    const n = this.#count;
    [...at('basket-things').children].forEach((child, i) => {
      const e = child as HTMLElement;
      let q = i - (this.#winds ? this.#at : 0);
      if (this.#winds) q = ((((q + 1) % n) + n) % n) - 1; // round and round: what goes out in front comes in again at the end
      const [x, y, size] = spiral(q), grown = pop((t - 0.75 - Math.min(20, Math.max(0, q)) * 0.05) / 0.6), seen = clamp(q < 0 ? 1 + q : 1) * smooth(34, 26, q) * clamp(t * 4);
      e.style.transform = `translate(${x.toFixed(1)}px, ${(y + size * 0.42).toFixed(1)}px) scale(${((size / 100) * Math.max(0.01, grown)).toFixed(3)})`;
      e.style.opacity = seen.toFixed(2);
      e.style.zIndex = String(Math.max(1, 60 - Math.floor(q)));
      e.style.pointerEvents = seen < 0.5 || size < 30 ? 'none' : '';
      e.style.filter = q > 9 ? `brightness(${(1 - 0.58 * clamp((q - 9) / 18)).toFixed(2)})` : '';
    });
    return moves;
  }
}
/** The winding shelf itself, into the dark. */
function winding(g: Brush, tone: Tone): void {
  g.save();
  trace(g, HOLE);
  g.clip();
  const all: [number, number, number][] = [];
  for (let q = -1; q < 46; q += 0.12) {
    const [x, y, z] = spiral(q);
    all.push([x, y + z * 0.44, z]);
  }
  g.lineCap = 'round';
  const pass = (look: (z: number) => [colour: string, wide: number, dy: number]) => {
    for (let i = 1; i < all.length; i++) {
      const [colour, wide, dy] = look(all[i][2]);
      g.strokeStyle = colour;
      g.lineWidth = wide;
      g.beginPath();
      g.moveTo(all[i - 1][0], all[i - 1][1] + dy);
      g.lineTo(all[i][0], all[i][1] + dy);
      g.stroke();
    }
  };
  pass((size) => [`rgba(12,5,2,${0.5 * Math.min(1, (size / 98) * 1.5)})`, (17 * size) / 98, (6 * size) / 98]);
  pass((size) => [mix(tone.deep, mix(tone.edge, tone.bark[1], 0.45), Math.min(1, (size / 98) * 1.15)), (10 * size) / 98, 0]);
  pass((size) => [`rgba(255,228,180,${(0.4 * size) / 98})`, (1.2 * size) / 98, (-4 * size) / 98]);
  const dark = g.createRadialGradient(300, 300, 8, 300, 300, 96);
  dark.addColorStop(0, 'rgba(10,4,2,.96)');
  dark.addColorStop(1, 'rgba(10,4,2,0)');
  g.fillStyle = dark;
  g.fillRect(100, 100, 400, 400);
  glow(g, 300, 300, 60, '#ffb765', 0.5);
  g.restore();
}
