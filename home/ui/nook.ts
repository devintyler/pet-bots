// What the shop and the basket stand on: a hollow in an old tree at the right of the screen. The wood is painted once for each look
// and then only copied; ivy and ferns sway, buttons and sparks are painted over it. The words, things and buttons are ordinary parts
// of the page, as in panel.ts, and marked the same way (`data-b`, `data-step`).
//
// Everything is measured in the panel's own pixels, `size`; on a low screen all of it is made smaller together.
import { Passing, Sparks, clamp, plant, pop, push, sheet, smooth, sprigs, stem, swing, way } from './paint.ts';
import type { Brush, Sheet, Spot, Sprig, Step, Sway } from './paint.ts';
import { Loop, WATCHED, boxOf, calm, fineness, really, stepOf } from './panel.ts';
import { paintButton } from './pieces.ts';
import type { Box, Feel, Kind } from './pieces.ts';
import { TOPS, leave } from './leave.ts';
import { safe, screenIs } from './screen.ts';
import type { UiSounds } from './sound.ts';
import type { LookName, Theme } from './themes.ts';
import { fern, moss, toneOf, woodTheme } from './shop-wood.ts';
import type { Tone } from './shop-wood.ts';

type Fern = { x: number; y: number; turn: number; size: number; from: number };
export type Shape = {
  size: { w: number; h: number };
  /** The wood itself, painted once. */
  wood: (g: Brush, tone: Tone) => void;
  /** It opens like an eye from this point, instead of sliding in. */
  iris?: Spot;
  moss: readonly (readonly [points: readonly Spot[], high: number, seed: number])[];
  ivy: readonly { points: readonly Spot[]; seed: number; every: number; from: number; size?: number }[];
  ferns: readonly Fern[];
};
/** In which measures it is made: for a wide screen, a phone held upright, and one held sideways. */
export type Cut = 'wide' | 'tall' | 'flat';
/** `solid`: the outline of its wood, and boxes [x, y, w, h] of boards beside it. A tap there is a tap on the panel, not on the home behind it. */
export type Made = { shape: Shape; solid: { outline: readonly Spot[]; boards?: readonly (readonly [number, number, number, number])[] } };
type Parts = {
  host: HTMLElement;
  content: HTMLElement;
  made: Record<Cut, Made>;
  sounds: UiSounds;
  /** Which sound it opens with. */
  is: 'shop' | 'basket';
  rowHeight: () => number;
  /** Paints what is alive in it, over the wood and under moss and ivy. True while that moves. */
  paint: (g: Brush, t: number, seconds: number, tone: Tone) => boolean;
  /** Its parts were changed, by whomever. */
  changed?: () => void;
  close: () => void;
};
type Button = { e: HTMLElement; kind: Kind; box: Box; feel: Feel & { spin: number; was: boolean } };
const QUICK = 1.35; // how much quicker than it was drawn it comes (I54)
const EDGE = 110; // so much of moss and ivy may hang over it
const RIGHT = 30; // from the edge of the screen
const ABOVE = 40, BELOW = 22; // so far do bark, moss and ivy reach over the panel's box at the top, and at the foot
const LAG = 0.2; // seconds from a button's bubble to the word on it (B44)

export const cutNow = (): Cut => (!screenIs.phone ? 'wide' : screenIs.low ? 'flat' : 'tall');
const woods = new Map<string, { wood: Sheet; moss: Sheet }>();

export class Nook {
  #p: Parts;
  #canvas = Object.assign(document.createElement('canvas'), { className: 'n-canvas' });
  #look: LookName = 'night';
  #open = false;
  #begun = 0;
  #scale = 1;
  #ivy: { steps: Step[]; sprigs: Sprig[]; from: number }[] = [];
  #ferns: (Fern & Sway)[] = [];
  #buttons: Button[] = [];
  #feels = new WeakMap<HTMLElement, Button['feel']>();
  #sparks = new Sparks();
  #loop = new Loop((now, seconds) => this.#frame(now, seconds));
  #hand = { x: 0, y: 0 };
  #passing = { ivy: new Passing(), ferns: new Passing() };
  #ghost: HTMLElement | null = null;
  #solid: HTMLElement[] = [];
  /** The measures it has now: chosen when it opens. */
  cut: Cut = 'wide';

  constructor(parts: Parts) {
    this.#p = parts;
    new MutationObserver((records) => {
      if (!this.#open || !records.some(really)) return;
      parts.changed?.();
      this.relay();
    }).observe(parts.content, WATCHED);
    new ResizeObserver(() => this.relay()).observe(parts.content);
    for (const sign of ['pointerover', 'pointerout', 'focusin', 'focusout'] as const) parts.host.addEventListener(sign, () => this.wake());
    parts.host.addEventListener('click', (e) => this.#touched(e));
    addEventListener('pointermove', (e) => this.#passes(e), { passive: true });
    addEventListener('resize', () => this.#open && (cutNow() === this.cut ? (this.#place(), this.relay()) : parts.close())); // a phone that is turned: it opens anew in the other measures
    addEventListener('keydown', (e) => e.key === 'Escape' && this.#open && !document.querySelector('#thing.vine:not([hidden], [inert])') && parts.close()); // the thing in front of it goes first
  }
  get #shape(): Shape {
    return this.#p.made[this.cut].shape;
  }
  get isOpen(): boolean {
    return this.#open;
  }
  get theme(): Theme {
    return woodTheme(this.#look);
  }
  get scale(): number {
    return this.#scale;
  }

  open(look: LookName): void {
    const { host, content, sounds, is } = this.#p, cut = cutNow(), changed = cut !== this.cut;
    this.cut = cut;
    const shape = this.#shape, { w, h } = shape.size;
    this.#ghost?.remove();
    this.#open = true;
    this.#look = look;
    host.classList.remove('day', 'night', 'cave');
    host.classList.add(look);
    host.classList.toggle('tall', cut === 'tall');
    host.classList.toggle('flat', cut === 'flat');
    if (changed) this.#solid.forEach((e) => e.remove());
    if (!this.#solid.length || changed) this.#solid = this.#touchable();
    host.prepend(...this.#solid);
    if (this.#canvas.parentElement !== host) host.prepend(this.#canvas);
    const k = this.#fine;
    Object.assign(this.#canvas, { width: Math.round((w + 2 * EDGE) * k), height: Math.round((h + 2 * EDGE) * k) });
    Object.assign(this.#canvas.style, { left: `${-EDGE}px`, top: `${-EDGE}px`, width: `${w + 2 * EDGE}px`, height: `${h + 2 * EDGE}px` });
    this.#ivy = shape.ivy.map(({ points, seed, every, from, size = 1 }) => {
      const steps = way(points);
      return { steps, sprigs: sprigs(steps, seed, every, 0.75 * size), from };
    });
    this.#ferns = shape.ferns.map((f) => ({ ...f, ang: 0, vel: 0 }));
    this.#sparks.clear();
    this.#place();
    this.relay();
    this.#begun = performance.now() - (calm.matches ? 20_000 : 0);
    if (!calm.matches) for (const e of content.querySelectorAll<HTMLElement>('[data-comes]')) e.animate([{ opacity: 0, filter: 'blur(4px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 520 / QUICK, delay: (700 + Number(e.dataset.comes) * 42) / QUICK, fill: 'backwards', easing: 'ease-out' });
    if (!calm.matches) this.#buttons.filter((b) => b.box.w).forEach(({ e }) => e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: ((0.8 + Math.min(this.#buttons.findIndex((b) => b.e === e), 9) * 0.06 + LAG) * 1000) / QUICK, fill: 'backwards' }));
    sounds.woodOpen(is);
  }
  /** Somewhere else with it open, or another hour: the same wood in another light. */
  look(look: LookName): void {
    if (!this.#open || look === this.#look) return;
    this.#p.host.classList.replace(this.#look, look);
    this.#look = look;
    this.wake();
  }
  /** Before it is hidden: a copy of it slides away. */
  close(): void {
    if (!this.#open) return;
    this.#open = false;
    this.#p.sounds.woodClose();
    if (calm.matches) return;
    this.#ghost = leave(this.#p.host, { to: { translate: '26px 0' } });
  }
  /** The panel's box is larger than its wood, and beside that one still reaches the home. So the wood gets something of its shape. */
  #touchable(): HTMLElement[] {
    const { outline, boards = [] } = this.#p.made[this.cut].solid, px = (v: number) => `${v.toFixed(0)}px`;
    const piece = (points: readonly Spot[]) => {
      const e = Object.assign(document.createElement('div'), { className: 'n-solid' });
      e.style.clipPath = `polygon(${points.map(([x, y]) => `${px(x)} ${px(y)}`).join()})`;
      return e;
    };
    return [piece(outline), ...boards.map(([x, y, w, h]) => piece([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]))];
  }
  get #fine(): number {
    return Math.min(2, fineness() * 1.15);
  }
  #place(): void {
    const { host, rowHeight } = this.#p, { w, h } = this.#shape.size;
    if (this.cut !== 'wide') {
      // On a phone its foot stands at the foot of the screen, in the middle; sideways at the left, as every sheet.
      const free = innerHeight - safe.top - Math.max(6, safe.bottom), s = (this.#scale = Math.min(1.1, (free - 12) / h, (innerWidth - safe.left - safe.right - 12) / w));
      host.style.setProperty('--s', s.toFixed(4));
      return void Object.assign(host.style, { width: `${w}px`, height: `${h}px`, transform: `scale(${s.toFixed(4)})`, right: `${(this.cut === 'flat' ? innerWidth - safe.left - 8 - w * s : (innerWidth - w * s) / 2).toFixed(1)}px`, top: `${(innerHeight - Math.max(6, safe.bottom) - h * s).toFixed(1)}px` });
    }
    const room = innerHeight - rowHeight() - TOPS - 4, s = (this.#scale = Math.min(1, room / (h + ABOVE + BELOW)));
    host.style.setProperty('--s', s.toFixed(4)); // small words shrink less than the rest (nook.css)
    Object.assign(host.style, { width: `${w}px`, height: `${h}px`, transform: s === 1 ? 'none' : `scale(${s.toFixed(4)})`, right: `${RIGHT}px`, top: `${(TOPS + ABOVE * s + Math.max(0, (room - (h + ABOVE + BELOW) * s) / 2)).toFixed(1)}px` });
  }
  /** Where something is, in the panel's own pixels. */
  inside(e: Element): Box {
    const a = boxOf(e), o = boxOf(this.#p.host), s = this.#scale;
    return { x: (a.x - o.x) / s, y: (a.y - o.y) / s, w: a.w / s, h: a.h / s };
  }
  relay(): void {
    if (!this.#open) return;
    this.#buttons = [...this.#p.content.querySelectorAll<HTMLElement>('[data-b]')].map((e) => {
      let feel = this.#feels.get(e);
      if (!feel) this.#feels.set(e, (feel = { near: 0, pressed: 0, on: 0, sway: 0, spin: 0, was: false }));
      return { e, kind: e.dataset.b as Kind, box: this.inside(e), feel };
    });
    this.wake();
  }
  wake(): void {
    if (this.#open) this.#loop.wake();
  }

  // ---- hands ----
  sparkle(x: number, y: number, many: number, fast: number): void {
    if (calm.matches || !this.#open) return;
    this.#sparks.add(x, y, many, fast, this.theme.sparks);
    this.wake();
  }
  #touched(e: MouseEvent): void {
    const b = (e.target as Element).closest('button'), o = boxOf(this.#p.host), x = (e.clientX - o.x) / this.#scale, y = (e.clientY - o.y) / this.#scale;
    if (!this.#open || !b) return;
    const feel = this.#feels.get(b);
    if (feel) feel.pressed = 1;
    if (e.clientX) this.sparkle(x, y, 6, 26);
    this.wake();
  }
  #passes(e: PointerEvent): void {
    const dx = e.clientX - this.#hand.x, far = Math.hypot(dx, e.clientY - this.#hand.y);
    if (!this.#open || far < 5) return;
    this.#hand = { x: e.clientX, y: e.clientY };
    const o = boxOf(this.#p.host), x = (e.clientX - o.x) / this.#scale, y = (e.clientY - o.y) / this.#scale;
    if (x < -60 || performance.now() - this.#begun < 2400) return;
    const much = Math.sign(dx) * Math.min(26, far) * 0.085;
    let n = push(this.#ferns.map((f) => f), x, y + 40, 44, much);
    for (const v of this.#ivy) n += push(v.sprigs, x, y, 44, much);
    if (this.#passing.ferns.over(this.#ferns, x, y + 40) + this.#passing.ivy.over(this.#ivy.flatMap((v) => v.sprigs), x, y)) this.#p.sounds.leaves('night');
    if (n) this.wake();
  }

  // ---- a picture ----
  /** Paints the wood while nothing else is to do, so that the first opening does not wait for it. */
  prepare(look: LookName): void {
    if (this.#open) return;
    this.#look = look;
    this.cut = cutNow();
    this.#sheets();
  }
  #sheets(): { wood: Sheet; moss: Sheet } {
    const { is } = this.#p, shape = this.#shape, tone = toneOf(this.#look), key = `${is} ${this.cut} ${this.#look === 'day'} ${this.#fine}`;
    let s = woods.get(key);
    if (!s) {
      const paint = (draw: (g: Brush) => void) => sheet(shape.size.w + 2 * EDGE, shape.size.h + 2 * EDGE, (g) => (g.translate(EDGE, EDGE), draw(g)), this.#fine);
      s = { wood: paint((g) => shape.wood(g, tone)), moss: paint((g) => shape.moss.forEach(([points, high, seed]) => moss(g, points, high, seed))) };
      woods.set(key, s);
    }
    return s;
  }
  #frame(now: number, seconds: number): boolean {
    if (!this.#open) return false;
    const t = ((now - this.#begun) / 1000) * QUICK, th = this.theme, shape = this.#shape, { w, h } = shape.size, g = this.#canvas.getContext('2d')!, k = this.#fine, s = this.#sheets();
    let moves = t < 3.2;
    for (const v of this.#ivy) for (const x of v.sprigs) if (swing(x, seconds)) moves = true;
    for (const f of this.#ferns) if (swing(f, seconds)) moves = true;
    g.setTransform(k, 0, 0, k, EDGE * k, EDGE * k);
    g.clearRect(-EDGE, -EDGE, w + 2 * EDGE, h + 2 * EDGE);
    // The wood comes in: it slides from the side, or opens like an eye.
    const come = 1 - (1 - clamp(t / 0.75)) ** 3;
    g.save();
    g.globalAlpha = clamp(t * 3.5);
    if (shape.iris) {
      const [x, y] = shape.iris;
      g.translate(x, y);
      g.rotate((1 - come) * -0.5);
      g.scale(0.3 + come * 0.7, 0.3 + come * 0.7);
      g.translate(-x, -y);
    } else g.translate((1 - come) * 90, 0);
    g.drawImage(s.wood, -EDGE, -EDGE, w + 2 * EDGE, h + 2 * EDGE);
    g.restore();
    if (this.#p.paint(g, t, seconds, toneOf(this.#look))) moves = true;
    const spreads = smooth(0, 1, (t - 0.45) / 1.7);
    if (spreads > 0) {
      g.save();
      if (spreads < 1) {
        g.beginPath();
        g.ellipse(w / 2, h * 0.5, (w * 0.75 + EDGE) * spreads, (h * 0.6 + EDGE) * spreads, 0, 0, Math.PI * 2);
        g.clip();
      }
      g.drawImage(s.moss, -EDGE, -EDGE, w + 2 * EDGE, h + 2 * EDGE);
      g.restore();
    }
    for (const v of this.#ivy) {
      const part = smooth(0, 1, (t - v.from) / 1.5);
      stem(g, v.steps, part, 2.2, this.#look === 'day' ? ['#4c6332', '#9ab45e'] : ['#31431f', '#7f9a4c']);
      for (const x of v.sprigs) {
        const q = pop((part - x.at) * 4);
        if (q > 0) plant(g, th.leaves[1], x.x, x.y, x.turn + x.ang + (1 - q) * x.side, q * x.size * 1.3);
      }
    }
    for (const f of this.#ferns) {
      const q = pop((t - f.from) / 1.4);
      if (q > 0) plant(g, fern(), f.x, f.y, f.turn + f.ang * 0.5 + (1 - q) * 0.5, q * f.size);
    }
    this.#buttons.forEach((b, i) => {
      if (this.#feel(b, seconds)) moves = true;
      const q = b.box.w ? pop((t - 0.8 - Math.min(i, 9) * 0.06) / 0.6) : 0;
      if (q <= 0) return;
      g.save();
      if (b.e.getAttribute('aria-disabled') === 'true') g.globalAlpha = 0.6;
      paintButton(g, th, b.box, b.kind, b.feel, i, q);
      g.restore();
    });
    return this.#sparks.paint(g, seconds, true) || moves;
  }
  #feel({ e, feel: s, box }: Button, seconds: number): boolean {
    if (!box.w) return false;
    let moves = false;
    const near = e.matches(':hover') || (e === document.activeElement && e.matches(':focus-visible'));
    for (const [what, to, quick] of [['near', near ? 1 : 0, 9], ['pressed', 0, 7]] as const) {
      if (Math.abs(s[what] - to) <= 0.004) s[what] = to;
      else (s[what] += (to - s[what]) * Math.min(1, seconds * quick)), (moves = true);
    }
    if (near && !s.was) (s.spin += 2.2), this.#p.sounds.hover('nook', stepOf(e));
    s.was = near;
    s.spin += (-s.sway * 80 - s.spin * 6) * seconds;
    s.sway += s.spin * seconds;
    if (Math.abs(s.sway) + Math.abs(s.spin) > 0.01) return true;
    s.sway = s.spin = 0;
    return moves;
  }
}
