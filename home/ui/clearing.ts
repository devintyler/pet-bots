// A small panel of the grown interface: one pane of glass, in the old tree a carved board, with a vine round it (panel.ts). For everything that is no card of its own:
// the hearts, the line to all, and what pops up (pop-ups.ts). Its parts stand in index.html as a phone shows them, and are moved into
// the frame on a wide screen (arrange.ts).
//
// Others show and hide these elements by `hidden`, in many places. So nobody has to tell this file: it watches that one attribute.
import { Arrangement } from './arrange.ts';
import { Board, isWood } from './board.ts';
import type { Dress } from './arrange.ts';
import { Panel, boxOf, stepOf } from './panel.ts';
import type { Shape, Vine } from './panel.ts';
import type { Box } from './pieces.ts';
import type { Brush } from './paint.ts';
import { clamp, pop } from './paint.ts';
import { screenIs } from './screen.ts';
import type { UiSounds } from './sound.ts';
import type { LookName, Theme } from './themes.ts';
import { fern } from './tree-wood.ts';

export type Around = { sounds: UiSounds; look: () => LookName; rowHeight: () => number };
type Parts = {
  id: string;
  /** What is in the pane: our own markup, with a `here` for each part that is moved in. */
  markup: string;
  dress: Record<string, Dress>;
  /** Where its upper left corner comes, for its size in pixels of the page. */
  place: (size: { w: number; h: number }) => { x: number; y: number };
  /** The one button that only closes it: then the sound of closing is enough. Escape presses it too, unless `escapes` is false. */
  closer?: string;
  escapes?: boolean;
  /** Which of its two vines are there, and their flowers. */
  shape?: Shape;
  sound?: (sounds: UiSounds, look: LookName) => void;
  /** Called when it opens, and when something in it was changed. Writes only what is different (arrange.ts). */
  tidy?: (frame: HTMLElement) => void;
  paint?: (g: Brush, th: Theme, t: number, seconds: number) => boolean;
  /** A button was pressed: true if it has had its sound. */
  pressed?: (b: HTMLElement, sounds: UiSounds, look: LookName, panel: Panel) => boolean;
};

/** A vine from the foot up the left side and over the top, and a short one round the lower right corner. */
export const ROUND: Shape = {
  vines(c): Vine[] {
    const l = c.x - 7, r = c.x + c.w + 7, t = c.y - 7, b = c.y + c.h + 7, { w, h } = c;
    return [
      { points: [[l + 46, b + 5], [l + 6, b - 14], [l - 5, b - h * 0.36], [l + 5, b - h * 0.68], [l + 1, t + 24], [l + 30, t - 4], [l + w * 0.3, t + 4], [l + w * 0.52, t - 5]], every: 9, wide: 2.8, from: 0, takes: 1.3, leaves: 0.82 },
      { points: [[r - w * 0.34, b + 3], [r - 62, b - 4], [r - 14, b + 2], [r + 4, b - 32], [r - 3, b - Math.min(96, h * 0.6)]], every: 10, wide: 2.1, from: 0.4, takes: 1, leaves: 0.74 },
    ];
  },
  flowers: [[0, 0.66, 0.9], [0, 0.985, 0.66], [1, 0.42, 0.76]],
};

/** Two ferns at the foot of a board, as at the card in the tree: from its lower corners, how they lean, how large, when they come. */
const FERNS = [[0, -12, -0.4, 0.62, 0.3], [0, 8, -0.05, 0.44, 0.45], [1, 10, 0.42, 0.56, 0.4]] as const;

export class Clearing {
  #p: Parts;
  #a: Around;
  #host: HTMLElement;
  #parts: Arrangement;
  #panel: Panel;
  #open = false;
  #placed = ''; // for which sizes it was put in its place
  #board = new Board();

  constructor(around: Around, parts: Parts) {
    [this.#a, this.#p] = [around, parts];
    this.#host = document.getElementById(parts.id)!;
    this.#parts = new Arrangement(this.#host, `<div class="c-pane" data-pane="glass">${parts.markup}</div>`, parts.dress, 'v-frame c-frame');
    const { frame } = this.#parts;
    this.#panel = new Panel({
      host: this.#host, content: frame, shape: parts.shape ?? ROUND, quick: 1.7, words: [0.25, 0.1], sounds: around.sounds, reach: 9999, wood: this.#board.element,
      place: () => this.#place(), changed: () => parts.tidy?.(frame), paint: (g, th, t, seconds) => (this.#stands(g, t), parts.paint?.(g, th, t, seconds) ?? false),
    });
    new MutationObserver(() => this.#follow()).observe(this.#host, { attributes: true, attributeFilter: ['hidden'] });
    this.#host.addEventListener('click', (e) => this.#clicked(e));
    addEventListener('keydown', (e) => e.key === 'Escape' && this.#open && parts.closer && parts.escapes !== false && document.getElementById(parts.closer)?.click());
  }
  get frame(): HTMLElement {
    return this.#parts.frame;
  }
  /** Its form for a wide screen, or back to that of a phone. Done ahead and not when it opens, for moving a line to type in takes the cursor out of it. */
  arrange(on: boolean): void {
    if (!on && this.#open) (this.#open = false), this.#panel.close();
    this.#parts.set(on);
    this.#host.classList.toggle('clearing', on);
  }
  wake(): void {
    this.#panel.wake();
  }
  /** You have gone somewhere else with it open, or night has fallen: it changes with the place, and its words stay. */
  look(look: LookName): void {
    if (this.#open) this.#panel.change(look);
  }
  /** What it stands on in the old tree, as large as it is now. */
  #stands(g: Brush, t: number): void {
    const { x, y, w, h } = boxOf(this.frame), { look } = this.#panel;
    this.#board.lies(look, x, y, w, h);
    if (!isWood(look) || screenIs.phone) return;
    for (const [side, aside, turn, size, from] of FERNS) fern(g, x + side * w + aside, y + h + 14, turn, clamp(pop((t - from) / 1.2), 0, 1.2) * size);
  }
  /** It was shown or hidden, by whomever. */
  #follow(): void {
    if (!this.#parts.on || this.#open === !this.#host.hidden) return;
    const { sounds, look } = this.#a;
    this.#open = !this.#open;
    if (this.#open) {
      const now = look();
      this.#p.tidy?.(this.frame);
      this.#placed = '';
      this.#panel.open(now, true);
      return this.#p.sound ? this.#p.sound(sounds, now) : sounds.grow(now, false);
    }
    // A copy of it is to fade, and what is hidden cannot be copied as it was: so it shows once more until then. Nothing is drawn in between.
    this.#host.hidden = false;
    this.#panel.close();
    this.#host.hidden = true;
    const was = this.#panel.look;
    // From one panel straight to the next only the opening is heard.
    setTimeout(() => document.querySelector(':is(.vine, .on-wood):not([hidden], [inert])') || sounds.close(was, true), 30);
  }
  #place(): void {
    const { offsetWidth: w, offsetHeight: h } = this.frame, { style } = this.#host;
    const now = [w, h, innerWidth, innerHeight].join();
    if (!w || now === this.#placed || screenIs.phone) return; // a phone: phone.css
    this.#placed = now;
    const { x, y } = this.#p.place({ w, h });
    for (const [name, to] of [['--zoom', '1'], ['--left', `${Math.round(x)}px`], ['--top', `${Math.round(y)}px`]]) if (style.getPropertyValue(name) !== to) style.setProperty(name, to);
  }
  #clicked(e: MouseEvent): void {
    const b = (e.target as Element).closest<HTMLElement>('button'), { sounds } = this.#a, panel = this.#panel;
    if (!this.#parts.on || !b) return;
    const box: Box = boxOf(b), x = e.clientX || box.x + box.w / 2, y = e.clientY || box.y + box.h / 2;
    panel.touch(x, y, b);
    panel.sparkle(x, y, b.dataset.b === 'yes' ? 20 : 6, b.dataset.b === 'yes' ? 70 : 26);
    if (b.id === this.#p.closer || this.#p.pressed?.(b, sounds, panel.look, panel)) return;
    sounds.press(panel.look, stepOf(b));
  }
}
