// Your basket on a wide screen: "Knotholes". Everything lies on one shelf that winds into the tree like the inside of a snail's
// shell, so there is always more behind: it holds any number of things. The wheel, or two buttons, wind it on. The things
// themselves, and dragging them out, are together.ts's.
import { Arrangement, SIGNS, here, line, setHidden, setText } from './arrange.ts';
import { clamp, glow, mix, pop, smooth } from './paint.ts';
import type { Brush } from './paint.ts';
import { calm } from './panel.ts';
import { Nook } from './nook.ts';
import type { Cut, Made } from './nook.ts';
import type { UiSounds } from './sound.ts';
import type { LookName } from './themes.ts';
import { hollow, knot, readable, trace } from './shop-wood.ts';
import type { Tone } from './shop-wood.ts';

const at = (id: string) => document.getElementById(id)!;
/** For a wide screen, and for a phone upright and sideways: the round hole (its middle and how large), the turn of the shelf in it, how
   large a thing is in front, and the board with the words. The words themselves are placed in nook.css and phone.css. */
type Measures = { w: number; h: number; x: number; y: number; r: number; turn: number; size: number; board: readonly [x: number, y: number, w: number, h: number] };
const CUTS: Record<Cut, Measures> = {
  wide: { w: 600, h: 776, x: 300, y: 300, r: 282, turn: 226, size: 98, board: [22, 592, 556, 176] },
  tall: { w: 366, h: 484, x: 183, y: 182, r: 172, turn: 137, size: 66, board: [12, 368, 342, 104] },
  flat: { w: 640, h: 326, x: 163, y: 163, r: 153, turn: 121, size: 60, board: [330, 100, 300, 126] },
};
const HOLES = Object.fromEntries(Object.entries(CUTS).map(([cut, { x, y, r }]) => [cut, knot(x, y, r)])) as Record<Cut, ReturnType<typeof knot>>;
/** So many fit on the outer turn; with more, it winds. */
const OUTSIDE = 11;
const FRAME = `
  ${here('basket-things')}
  <button type="button" data-b="tiny" data-shut data-step="4" class="n-shut" data-comes="0" aria-label="Close" title="Close">${SIGNS.close}</button>
  <div class="n-sign" data-comes="4"><div><h2>Your basket</h2><p class="n-count"></p>${here('basket-empty')}</div>
  <button type="button" data-b="round" data-stir="-3" data-step="2" aria-label="Wind it back">${line('M12.500 4.500L7 10l5.500 5.500')}</button><button type="button" data-b="round" data-stir="3" data-step="5" aria-label="Wind it on, deeper">${line('M7.500 4.500L13 10l-5.500 5.500')}</button></div>`;

/** The place of the q-th thing on the winding shelf: across, down, and how large it is there. */
function spiral(q: number, { x, y, turn, size }: Measures): [x: number, y: number, size: number] {
  const k = Math.exp(-Math.max(-1.5, q) * 0.046), a = -2.25 + q * 0.47 + q * Math.max(0, q) * 0.0022;
  return [x + Math.cos(a) * turn * k, y + Math.sin(a) * turn * k, size * k];
}

function made(cut: Cut): Made {
  const { w: W, h: H, x, y, r, board } = CUTS[cut], small = cut !== 'wide';
  return {
    solid: { outline: HOLES[cut], boards: [board] },
    shape: {
      size: { w: W, h: H }, iris: [x, y],
      wood: (g, tone) => {
        readable(g, ...board, tone);
        hollow(g, HOLES[cut], tone, small ? 13 : 22);
        winding(g, tone, cut);
      },
      moss: small
        ? [[[[x - r - 3, y + 20], [x - r + 2, y - 50], [x - r * 0.72, y - r * 0.72], [x - r * 0.2, y - r - 2], [x + r * 0.3, y - r]], 14, 5]]
        : [[[[-2, 340], [4, 210], [60, 90], [160, 20], [280, -8], [380, 0]], 24, 5], [[[430, 560], [520, 480], [584, 380]], 14, 7], [[[430, 768], [510, 768], [574, 760]], 22, 9]],
      ivy: small
        ? [{ points: [[x + r * 0.62, y - r * 0.8], [x + r * 0.9, y - r * 0.48], [x + r + 1, y], [x + r * 0.95, y + r * 0.4]], seed: 6, every: 9, from: 0.6, size: 0.8 }]
        : [
          { points: [[70, 96], [24, 180], [10, 280], [26, 380], [14, 470], [34, 560]], seed: 3, every: 8, from: 0.6 },
          { points: [[470, 60], [540, 130], [574, 220], [566, 310], [590, 400]], seed: 6, every: 9, from: 0.8 },
        ],
      ferns: small
        ? [{ x: board[0] + 12, y: board[1] + board[3] + 4, turn: -0.3, size: 0.55, from: 0.6 }]
        : [{ x: 30, y: 772, turn: -0.42, size: 1, from: 0.7 }, { x: 56, y: 778, turn: -0.05, size: 0.7, from: 0.9 }, { x: 576, y: 772, turn: 0.42, size: 0.9, from: 0.8 }],
    },
  };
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
      made: { wide: made('wide'), tall: made('tall'), flat: made('flat') },
      paint: (g, t, seconds, tone) => this.#paint(g, t, seconds, tone),
    });
    this.#parts.q('[data-shut]').addEventListener('click', close);
    for (const b of this.#parts.frame.querySelectorAll<HTMLElement>('[data-stir]')) b.addEventListener('click', () => this.#stir(Number(b.dataset.stir)));
    this.#host.addEventListener('wheel', (e) => {
      if (!this.#parts.on || !this.#winds) return;
      e.preventDefault();
      this.#stir(Math.sign(e.deltaY) * Math.min(1.5, Math.abs(e.deltaY) / 90));
    }, { passive: false });
    // A finger on the wood winds it, and the shelf goes along with it.
    let from: number | null = null;
    this.#host.addEventListener('pointerdown', (e) => (from = this.#parts.on && e.pointerType !== 'mouse' && this.#winds && !(e.target as Element).closest('button') ? e.clientX : null));
    addEventListener('pointermove', (e) => {
      if (from === null || Math.abs(from - e.clientX) < 12) return;
      this.#stir((from - e.clientX) / 55);
      from = e.clientX;
    }, { passive: true });
    for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => (from = null));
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
  look(look: LookName): void {
    this.#nook.look(look);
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
    const on = smooth(0.7, 1.1, t), cut = CUTS[this.#nook.cut], { x: mx, y: my, r, size: one } = cut, f = r / 282;
    g.save();
    trace(g, HOLES[this.#nook.cut]);
    g.clip();
    g.globalCompositeOperation = 'soft-light';
    glow(g, mx, my - 60 * f, 360 * f, '#ffc37a', on * (0.6 + 0.4 * tone.lamp));
    g.globalCompositeOperation = 'screen';
    glow(g, mx, my - 30 * f, 190 * f, '#ff9d45', on * (0.12 + 0.2 * tone.lamp));
    g.restore();
    const n = this.#count;
    [...at('basket-things').children].forEach((child, i) => {
      const e = child as HTMLElement;
      let q = i - (this.#winds ? this.#at : 0);
      if (this.#winds) q = ((((q + 1) % n) + n) % n) - 1; // round and round: what goes out in front comes in again at the end
      const [x, y, size] = spiral(q, cut), grown = pop((t - 0.75 - Math.min(20, Math.max(0, q)) * 0.05) / 0.6), seen = clamp(q < 0 ? 1 + q : 1) * smooth(34, 26, q) * clamp(t * 4);
      e.style.transform = `translate(${x.toFixed(1)}px, ${(y + size * 0.42).toFixed(1)}px) scale(${((size / one) * (98 / 100) * Math.max(0.01, grown)).toFixed(3)})`;
      e.style.opacity = seen.toFixed(2);
      e.style.zIndex = String(Math.max(1, 60 - Math.floor(q)));
      e.style.pointerEvents = seen < 0.5 || size < (30 / 98) * one ? 'none' : '';
      e.style.filter = q > 9 ? `brightness(${(1 - 0.58 * clamp((q - 9) / 18)).toFixed(2)})` : '';
    });
    return moves;
  }
}
/** The winding shelf itself, into the dark. */
function winding(g: Brush, tone: Tone, which: Cut): void {
  const cut = CUTS[which], { x: mx, y: my, size: one } = cut, f = cut.r / 282;
  g.save();
  trace(g, HOLES[which]);
  g.clip();
  const all: [number, number, number][] = [];
  for (let q = -1; q < 46; q += 0.12) {
    const [x, y, z] = spiral(q, cut);
    all.push([x, y + z * 0.44, (z * 98) / one]); // as if it were a wide one: the lines below are made for that
  }
  g.lineCap = 'round';
  const pass = (look: (z: number) => [colour: string, wide: number, dy: number]) => {
    for (let i = 1; i < all.length; i++) {
      const [colour, wide, dy] = look(all[i][2]);
      g.strokeStyle = colour;
      g.lineWidth = wide * f;
      g.beginPath();
      g.moveTo(all[i - 1][0], all[i - 1][1] + dy * f);
      g.lineTo(all[i][0], all[i][1] + dy * f);
      g.stroke();
    }
  };
  pass((size) => [`rgba(12,5,2,${0.5 * Math.min(1, (size / 98) * 1.5)})`, (17 * size) / 98, (6 * size) / 98]);
  pass((size) => [mix(tone.deep, mix(tone.edge, tone.bark[1], 0.45), Math.min(1, (size / 98) * 1.15)), (10 * size) / 98, 0]);
  pass((size) => [`rgba(255,228,180,${(0.4 * size) / 98})`, (1.2 * size) / 98, (-4 * size) / 98]);
  const dark = g.createRadialGradient(mx, my, 8 * f, mx, my, 96 * f);
  dark.addColorStop(0, 'rgba(10,4,2,.96)');
  dark.addColorStop(1, 'rgba(10,4,2,0)');
  g.fillStyle = dark;
  g.fillRect(mx - 200, my - 200, 400, 400);
  glow(g, mx, my, 60 * f, '#ffb765', 0.5);
  g.restore();
}
