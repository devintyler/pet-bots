// The shop on a wide screen: "The hollow". Two shelves with eight places in an old tree, the snail awake beside its name, and a
// board below that says what the chosen thing is, for whom it is, and what it costs. What is for sale, and buying, is shop.ts's.
import type { Offer, ShopNow } from '../../shared/shop.ts';
import { Arrangement, SIGNS, here, setHidden, setText } from './arrange.ts';
import { glow, pop, smooth } from './paint.ts';
import type { Brush } from './paint.ts';
import { Keeper } from './keeper.ts';
import { Nook } from './nook.ts';
import type { UiSounds } from './sound.ts';
import type { LookName } from './themes.ts';
import { archway, hollow, lamp, readable, shelf, trace } from './shop-wood.ts';
import type { Tone } from './shop-wood.ts';

const at = (id: string) => document.getElementById(id)!;
const W = 560, H = 748, ACROSS = [96, 218, 340, 462], ROWS = [312, 458];
/** Each place in the shop has its own note, no two alike. */
const NOTES = [0, 3, 1, 5, 2, 6, 4, 7];
const HOLE = archway(W, H);
const FRAME = `
  <div class="n-title" data-comes="2"><h2>The snail’s shop</h2><p class="n-sparks"></p></div>
  <button type="button" data-b="tiny" data-shut data-step="4" class="n-shut" data-comes="0" aria-label="Close" title="Close">${SIGNS.close}</button>
  ${here('shop-goods')}
  <div class="n-shown" aria-hidden="true"></div>
  <div class="n-board" data-comes="4">${here('shop-one')}<div class="n-buy" hidden>${here('shop-buy')}<button type="button" data-b="plain" data-mine data-step="1" title="Into your own basket">Keep it</button></div>${here('shop-why')}<p class="n-hint">Tap a thing to look at it.</p>${here('shop-next', 'shop-about')}</div>`;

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
      solid: { outline: HOLE },
      shape: {
        size: { w: W, h: H },
        wood: (g, tone) => {
          hollow(g, HOLE, tone);
          g.save();
          trace(g, HOLE);
          g.clip();
          shelf(g, 26, 250, 176, tone);
          for (const y of ROWS) shelf(g, 30, 530, y, tone, 15);
          g.restore();
          readable(g, 26, 518, 508, 204, tone);
        },
        moss: [[[[-6, 190], [10, 112], [52, 46], [120, 10], [210, -8], [300, -14]], 22, 5], [[[-14, H + 14], [60, H + 15], [190, H + 13]], 28, 7], [[[W - 170, H + 13], [W - 70, H + 15], [W + 14, H - 4]], 30, 9], [[[34, 175], [90, 173], [150, 176]], 9, 3]],
        ivy: [
          { points: [[36, 74], [18, 140], [24, 210], [8, 280], [16, 345]], seed: 3, every: 8, from: 0.7 },
          { points: [[W - 60, 40], [W - 24, 90], [W - 10, 160], [W - 18, 236], [W - 6, 300]], seed: 6, every: 9, from: 0.9 },
          { points: [[200, -6], [240, 14], [290, 6], [324, 24]], seed: 2, every: 7, from: 1.1, size: 0.9 },
        ],
        ferns: [{ x: -20, y: H + 10, turn: -0.42, size: 1.05, from: 0.6 }, { x: 8, y: H + 16, turn: -0.08, size: 0.75, from: 0.8 }, { x: W + 20, y: H + 8, turn: 0.42, size: 1, from: 0.7 }, { x: W - 6, y: H + 16, turn: 0.8, size: 0.7, from: 0.9 }],
      },
      paint: (g, t, seconds, tone) => this.#paint(g, t, seconds, tone),
    });
    this.#keeper = new Keeper(() => this.#nook.wake());
    this.#parts.q('[data-shut]').addEventListener('click', parts.close);
    this.#parts.q('[data-mine]').addEventListener('click', parts.mine);
    addEventListener('pointermove', (e) => {
      if (!this.#nook.isOpen) return;
      const o = this.#host.getBoundingClientRect(), s = this.#nook.scale, dx = e.clientX - (o.x + 200 * s), dy = e.clientY - (o.y + 88 * s), far = Math.hypot(dx, dy) || 1, much = Math.min(1, far / 190);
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
    b.style.left = `${ACROSS[slot % 4] - 45}px`;
    b.style.top = `${ROWS[slot < 4 ? 0 : 1] - 90}px`;
    const tag = Object.assign(document.createElement('span'), { className: 'n-tag' });
    tag.append(price);
    b.append(tag);
    if (loves) b.append(Object.assign(document.createElement('span'), { className: 'n-who' })), b.lastElementChild!.append(loves);
    b.addEventListener('pointerenter', () => this.#nook.isOpen && this.#p.sounds.over(NOTES[slot]));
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
    this.#nook.sparkle(200, 90, 18, 70);
  }
  refused(): void {
    if (!this.#nook.isOpen) return;
    this.#keeper.sorry();
    this.#p.sounds.refused();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) at('shop-buy').animate([0, -6, 5, -3, 0].map((x) => ({ translate: `${x}px 0` })), 330);
  }
  #paint(g: Brush, t: number, seconds: number, tone: Tone): boolean {
    const day = this.#host.classList.contains('day'), since = (performance.now() - this.#shownAt) / 1000;
    if (this.#chosen && t > 0.8) shelf(g, 42, 176, 690, tone, 11);
    const inside = (draw: () => void) => {
      g.save();
      trace(g, HOLE);
      g.clip();
      draw();
      g.restore();
    };
    const light = (x: number, y: number, r: number, colour: string, much: number, how: GlobalCompositeOperation) => ((g.globalCompositeOperation = how), glow(g, x, y, r, colour, much));
    if (day) {
      // No lamp by day: the light simply falls in from above.
      const on = smooth(0.35, 1.3, t);
      inside(() => (light(W * 0.55, -20, 470, '#fff3d2', on * 0.95, 'soft-light'), light(W * 0.6, 10, 250, '#ffe9bd', on * 0.2, 'screen')));
    } else {
      const flickers = t > 0.75 && t < 1.3 ? 0.6 + 0.4 * Math.abs(Math.sin(t * 31)) : 1, on = smooth(0.75, 1.15, t) * flickers;
      inside(() => (light(392, 46, 430, '#ffc37a', on, 'soft-light'), light(392, 46, 215, '#ff9d45', on * 0.38, 'screen')));
      lamp(g, 392, 46, on, Math.sin(t * 3) * Math.exp(-t * 0.9) * 0.16);
    }
    return this.#keeper.paint(g, 142, 174, 196, t, pop((t - 1.05) / 0.8), seconds) || since < 1;
  }
}
