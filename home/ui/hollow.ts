// The shop on a wide screen: "The hollow". Two shelves with eight places in an old tree, the snail awake beside its name, and a
// board below that says what the chosen thing is, for whom it is, and what it costs. What is for sale, and buying, is shop.ts's.
import type { Offer, ShopNow } from '../../shared/shop.ts';
import { Arrangement, SIGNS, here, setHidden, setText } from './arrange.ts';
import { glow, pop, smooth } from './paint.ts';
import type { Brush } from './paint.ts';
import { Keeper } from './keeper.ts';
import { Nook, cutNow } from './nook.ts';
import type { Cut, Made } from './nook.ts';
import type { UiSounds } from './sound.ts';
import type { LookName } from './themes.ts';
import { archway, hollow, lamp, readable, shelf, trace } from './shop-wood.ts';
import type { Tone } from './shop-wood.ts';

const at = (id: string) => document.getElementById(id)!;
/** Where everything stands on the wood, for a wide screen and for a phone upright and sideways. The words are placed in nook.css and phone.css. */
type Measures = {
  w: number; h: number;
  /** The middle of each of the four places of a shelf, the two shelves, and how large a thing is on them. */
  across: readonly number[]; rows: readonly [number, number]; size: number; shelf: readonly [from: number, to: number];
  /** The snail: where its foot is, how large; and the little shelf under it. */
  keeper: readonly [x: number, y: number, size: number]; its: readonly [from: number, to: number, y: number];
  /** The darker part for words, and the shelf under what is chosen. */
  words: readonly [x: number, y: number, w: number, h: number]; chosen: readonly [from: number, to: number, y: number];
  lamp: readonly [x: number, y: number];
};
const CUTS: Record<Cut, Measures> = {
  wide: { w: 560, h: 748, across: [96, 218, 340, 462], rows: [312, 458], size: 90, shelf: [30, 530], keeper: [142, 174, 196], its: [26, 250, 176], words: [26, 518, 508, 204], chosen: [42, 176, 690], lamp: [392, 46] },
  tall: { w: 366, h: 566, across: [58, 142, 226, 310], rows: [212, 326], size: 74, shelf: [18, 348], keeper: [80, 118, 124], its: [18, 148, 119], words: [16, 376, 334, 172], chosen: [22, 106, 472], lamp: [250, 34] },
  flat: { w: 690, h: 326, across: [56, 136, 216, 296], rows: [150, 258], size: 66, shelf: [20, 334], keeper: [420, 92, 96], its: [372, 474, 93], words: [362, 106, 300, 196], chosen: [372, 452, 196], lamp: [330, 26] },
};
/** Each place in the shop has its own note, no two alike. */
const NOTES = [0, 3, 1, 5, 2, 6, 4, 7];
const HOLE = archway(CUTS.wide.w, CUTS.wide.h);
const FRAME = `
  <div class="n-title" data-comes="2"><h2>The snail’s shop</h2><p class="n-sparks"></p></div>
  <button type="button" data-b="tiny" data-shut data-step="4" class="n-shut" data-comes="0" aria-label="Close" title="Close">${SIGNS.close}</button>
  ${here('shop-goods')}
  <div class="n-shown" aria-hidden="true"></div>
  <div class="n-board" data-comes="4">${here('shop-one')}<div class="n-buy" hidden>${here('shop-buy')}<button type="button" data-b="plain" data-mine data-step="1" title="Into your own basket">Keep it</button></div>${here('shop-why')}<p class="n-hint">Tap a thing to look at it.</p>${here('shop-next', 'shop-about')}</div>`;

/** The wood, moss, ivy and ferns of one cut. On a phone there is less room round it, and so less hangs over its rim. */
function made(cut: Cut): Made {
  const { w: W, h: H, rows, shelf: [from, to], its, words } = CUTS[cut], hole = archway(W, H), small = cut !== 'wide', k = H / 748;
  return {
    solid: { outline: hole },
    shape: {
      size: { w: W, h: H },
      wood: (g, tone) => {
        hollow(g, hole, tone, small ? 12 : 20);
        g.save();
        trace(g, hole);
        g.clip();
        shelf(g, ...its, tone, small ? 9 : 13);
        for (const y of rows) shelf(g, from, to, y, tone, small ? 11 : 15);
        g.restore();
        readable(g, ...words, tone);
      },
      moss: small
        ? [[[[-2, 130 * k], [10, 84 * k], [W * 0.1, 30], [W * 0.24, 4], [W * 0.4, -4]], 13, 5], [[[W * 0.62, H + 4], [W * 0.84, H + 5], [W + 4, H - 6]], 14, 9]]
        : [[[[-6, 190], [10, 112], [52, 46], [120, 10], [210, -8], [300, -14]], 22, 5], [[[-14, H + 14], [60, H + 15], [190, H + 13]], 28, 7], [[[W - 170, H + 13], [W - 70, H + 15], [W + 14, H - 4]], 30, 9], [[[34, 175], [90, 173], [150, 176]], 9, 3]],
      ivy: small
        ? [{ points: [[W - 40, 30 * k], [W - 12, 80 * k], [W - 4, 150 * k], [W - 10, 220 * k], [W - 2, 300 * k]], seed: 6, every: 9, from: 0.6, size: 0.8 }]
        : [
          { points: [[36, 74], [18, 140], [24, 210], [8, 280], [16, 345]], seed: 3, every: 8, from: 0.7 },
          { points: [[W - 60, 40], [W - 24, 90], [W - 10, 160], [W - 18, 236], [W - 6, 300]], seed: 6, every: 9, from: 0.9 },
          { points: [[200, -6], [240, 14], [290, 6], [324, 24]], seed: 2, every: 7, from: 1.1, size: 0.9 },
        ],
      ferns: small
        ? [{ x: 4, y: H + 8, turn: -0.3, size: 0.6, from: 0.5 }]
        : [{ x: -20, y: H + 10, turn: -0.42, size: 1.05, from: 0.6 }, { x: 8, y: H + 16, turn: -0.08, size: 0.75, from: 0.8 }, { x: W + 20, y: H + 8, turn: 0.42, size: 1, from: 0.7 }, { x: W - 6, y: H + 16, turn: 0.8, size: 0.7, from: 0.9 }],
    },
  };
}

type Parts = { sounds: UiSounds; rowHeight: () => number; close: () => void; /** For your own basket, though somebody would love it. */ mine: () => void };

export class HollowShop {
  #p: Parts;
  #host = at('shop');
  #parts = new Arrangement(this.#host, FRAME, { 'shop-buy': { kind: 'yes', step: 3 } }, 'n-frame');
  #nook: Nook;
  #keeper: Keeper;
  #chosen = false;
  #shownAt = 0;

  constructor(parts: Parts) {
    this.#p = parts;
    this.#nook = new Nook({
      host: this.#host, content: this.#parts.frame, sounds: parts.sounds, is: 'shop', rowHeight: parts.rowHeight, close: parts.close,
      made: { wide: made('wide'), tall: made('tall'), flat: made('flat') },
      paint: (g, t, seconds, tone) => this.#paint(g, t, seconds, tone),
    });
    this.#keeper = new Keeper(() => this.#nook.wake());
    this.#parts.q('[data-shut]').addEventListener('click', parts.close);
    this.#parts.q('[data-mine]').addEventListener('click', parts.mine);
    addEventListener('pointermove', (e) => {
      if (!this.#nook.isOpen) return;
      const o = this.#host.getBoundingClientRect(), s = this.#nook.scale, [kx, ky, one] = CUTS[this.#nook.cut].keeper, dx = e.clientX - (o.x + (kx + one * 0.3) * s), dy = e.clientY - (o.y + (ky - one * 0.44) * s), far = Math.hypot(dx, dy) || 1, much = Math.min(1, far / 190);
      this.#keeper.look((dx / far) * much, (dy / far) * much);
    }, { passive: true });
  }
  get arranged(): boolean {
    return this.#parts.on;
  }
  arrange(on: boolean): void {
    if (!on && this.#nook.isOpen) this.close();
    this.#parts.set(on);
    this.#host.classList.toggle('on-wood', on);
  }
  look(look: LookName): void {
    this.#nook.look(look);
  }
  prepare(look: LookName): void {
    this.#nook.prepare(look);
  }
  open(look: LookName): void {
    this.#keeper.shows(true);
    this.#nook.open(look);
  }
  close(): void {
    this.#keeper.shows(false);
    this.#nook.close();
  }

  /** One thing on its shelf. `loves`: the face of whoever would love to have it. */
  good(b: HTMLButtonElement, slot: number, price: Node, { dear, chosen, loves }: { dear: boolean; chosen: boolean; loves: Node | null }): void {
    b.className = `n-it${dear ? ' dear' : ''}${chosen ? ' chosen' : ''}`;
    b.dataset.comes = String(3 + slot);
    const { across, rows, size } = CUTS[cutNow()];
    b.style.left = `${across[slot % 4] - size / 2}px`;
    b.style.top = `${rows[slot < 4 ? 0 : 1] - size}px`;
    const tag = Object.assign(document.createElement('span'), { className: 'n-tag' });
    tag.append(price);
    b.append(tag);
    if (loves) b.append(Object.assign(document.createElement('span'), { className: 'n-who' })), b.lastElementChild!.append(loves);
    b.addEventListener('pointerenter', () => this.#nook.isOpen && this.#p.sounds.over());
  }
  /** A thing was tapped: its note. */
  picked(slot: number): void {
    if (!this.#nook.isOpen) return;
    this.#p.sounds.pick(NOTES[slot] ?? 0);
    this.#shownAt = performance.now();
    this.#keeper.look(0, -0.9);
  }
  /** After everything was written. `who`: for whom the chosen one is. */
  dress({ shop, one, picture, who, short }: { shop: ShopNow; one: Offer | undefined; picture: Node | null; who: string; short: number }): void {
    const q = (s: string) => this.#parts.q(s), sparks = this.#parts.q('.n-sparks');
    this.#chosen = !!one;
    setText(sparks, shop.free ? 'Everything is free' : `${shop.sparks} spark${shop.sparks === 1 ? '' : 's'}`);
    q('.n-shown').replaceChildren(...(picture ? [picture] : []));
    setHidden(q('.n-buy'), !one);
    setHidden(q('[data-mine]'), !who || short > 0);
    setHidden(q('.n-hint'), !!one || !shop.offers.length);
    setHidden(at('shop-next'), !!one);
    setHidden(at('shop-about'), !!one);
    q('.n-board').classList.toggle('one', !!one);
    at('shop-buy').dataset.b = short > 0 ? 'plain' : 'yes';
    at('shop-buy').setAttribute('aria-disabled', String(short > 0));
    this.#nook.relay();
  }
  bought(): void {
    if (!this.#nook.isOpen) return;
    this.#keeper.glad();
    this.#p.sounds.bought();
    const [x, y, size] = CUTS[this.#nook.cut].keeper;
    this.#nook.sparkle(x + size * 0.3, y - size * 0.43, 18, 70);
  }
  refused(): void {
    if (!this.#nook.isOpen) return;
    this.#keeper.sorry();
    this.#p.sounds.refused();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) at('shop-buy').animate([0, -6, 5, -3, 0].map((x) => ({ translate: `${x}px 0` })), 330);
  }
  #paint(g: Brush, t: number, seconds: number, tone: Tone): boolean {
    const day = this.#host.classList.contains('day'), since = (performance.now() - this.#shownAt) / 1000;
    const { w: W, h: H, chosen, lamp: [lx, ly], keeper } = CUTS[this.#nook.cut], hole = this.#nook.cut === 'wide' ? HOLE : archway(W, H), k = W / 560;
    if (this.#chosen && t > 0.8) shelf(g, ...chosen, tone, this.#nook.cut === 'wide' ? 11 : 8);
    const inside = (draw: () => void) => {
      g.save();
      trace(g, hole);
      g.clip();
      draw();
      g.restore();
    };
    const light = (x: number, y: number, r: number, colour: string, much: number, how: GlobalCompositeOperation) => ((g.globalCompositeOperation = how), glow(g, x, y, r, colour, much));
    if (day) {
      // No lamp by day: the light simply falls in from above.
      const on = smooth(0.35, 1.3, t);
      inside(() => (light(W * 0.55, -20, 470 * k, '#fff3d2', on * 0.95, 'soft-light'), light(W * 0.6, 10, 250 * k, '#ffe9bd', on * 0.2, 'screen')));
    } else {
      const flickers = t > 0.75 && t < 1.3 ? 0.6 + 0.4 * Math.abs(Math.sin(t * 31)) : 1, on = smooth(0.75, 1.15, t) * flickers;
      inside(() => (light(lx, ly, 430 * k, '#ffc37a', on, 'soft-light'), light(lx, ly, 215 * k, '#ff9d45', on * 0.38, 'screen')));
      lamp(g, lx, ly, on, Math.sin(t * 3) * Math.exp(-t * 0.9) * 0.16);
    }
    return this.#keeper.paint(g, ...keeper, t, pop((t - 1.05) / 0.8), seconds) || since < 1;
  }
}
