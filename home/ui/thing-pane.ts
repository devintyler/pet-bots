// One thing, on a wide screen: "Climbing". A vine goes once round the thing itself and climbs up beside it, and what there is to
// know and to do hangs on it. It grows from the thing in the home, or from its picture in your basket or on somebody's card, and
// folds back into it when it closes. What can be done, and the words, are together.ts's; naming is words.ts's.
import type { CreatureNow } from '../../shared/messages.ts';
import { Arrangement, SIGNS, here, line, setHidden, setText } from './arrange.ts';
import { TAU, clamp, lerp, way } from './paint.ts';
import type { Spot, Step } from './paint.ts';
import { Panel, boxOf, creep, stepOf } from './panel.ts';
import type { Vine } from './panel.ts';
import type { Box } from './pieces.ts';
import { screenIs } from './screen.ts';
import { TOPS } from './leave.ts';
import type { UiSounds } from './sound.ts';
import type { LookName } from './themes.ts';

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const PEN = line('M4 16l1-4 8-8 3 3-8 8zM11.5 5.5l3 3'), TICK = line('M4 10.5l4 4 8-9');
export const ICONS = {
  shelf: line('M3 13.5h14M5 13.5v3M15 13.5v3M6 10.5V6.500h3.500v4M12 10.500a2 2 0 1 0 .01-4 2 2 0 0 0-.01 4z'),
  gone: line('M3.500 8.500h8.500a2.600 2.600 0 1 0-2.600-2.600M3.500 12h11a2.400 2.400 0 1 1-2.400 2.400M5 15.500h3'),
  basket: line('M3.500 9.500h13l-1.600 7H5.100zM6 9.500a4 4 0 0 1 8 0'),
  out: line('M10 3v9M6.500 8.800L10 12.300l3.500-3.500M3.500 16.500h13'),
} as const;

const FRAME = `
  <div class="t-head" data-pane="glass"><div class="t-tools"><button type="button" data-b="tiny" data-pen data-step="4" aria-label="Give it a name" title="Give it a name">${PEN}</button><button type="button" data-b="tiny" data-shut data-step="6" aria-label="Close" title="Close">${SIGNS.close}</button></div>${here('thing-name')}<div class="t-naming" hidden>${here('thing-naming')}</div>${here('thing-note', 'thing-from', 'thing-why')}</div>
  <div class="t-give" data-pane="glass"><p class="t-to">Give it to <b></b></p>${here('thing-to')}</div>
  <div class="t-acts">${here('thing-keep', 'thing-out', 'thing-shelf')}<button type="button" data-b="yes" data-spare data-step="1" hidden>Keep it</button>${here('thing-toss')}</div>`;

/** What stands under the finger, in pixels: the middle of its foot, and how wide it is. */
export type Foot = { x: number; y: number; wide: number };
type Parts = {
  sounds: UiSounds;
  rowHeight: () => number;
  /** Where a thing stands in the picture of the home; null if it is not to be seen there. */
  foot: (id: string) => Foot | null;
  /** Where the view is: while that changes, the pane goes along with the thing exactly. */
  view: () => readonly [number, number, number];
  look: (id: string) => LookName;
  picture: (id: string) => string | null;
  /** The card of a creature is in the way of it. */
  closeCard: () => void;
  close: () => void;
  /** "Keep it": it is not thrown away after all. */
  spare: () => void;
};
/** A thing's picture, and the part of it that the thing fills. */
type Shape = { image: HTMLImageElement; left: number; top: number; right: number; bottom: number };

export class ThingPane {
  #p: Parts;
  #host = at('thing');
  #parts = new Arrangement(this.#host, FRAME, {
    'thing-keep': { kind: 'yes', step: -5 }, 'thing-out': { kind: 'yes', step: -5, says: `${ICONS.out}Put it out` },
    'thing-shelf': { kind: 'round', step: -2, says: `${ICONS.shelf}Shelf` }, 'thing-toss': { kind: 'bad', step: -7 }, '#thing-naming button': { kind: 'tiny', step: 4, says: TICK, label: 'Keep this name' },
  }, 'v-frame t-frame');
  #frame = this.#parts.frame;
  #panel: Panel;
  #id = '';
  #inside = false; // it grows from a picture in a panel, not from the thing in the home
  #foot: Foot = { x: 0, y: 0, wide: 60 };
  #picture: Box | null = null; // where that picture is
  #shape: Shape | null = null;
  #tap = { x: innerWidth / 2, y: innerHeight / 2 }; // the last finger: where a thing is that nobody can say the place of
  #view: readonly number[] = [];
  #catchesUp = false;
  #lostAt = 0; // since when it is nowhere
  #seen = false; // it was found in the picture of the home; what stands in a room of the old tree never is
  #side = 0; // -1: the pane is to the left of the thing
  #vines: Vine[] = [];
  #twigs: number[] = []; // when the vine has come to each piece
  #naming = false;
  #sure = false;
  #called = ''; // its name when the line for it was opened

  constructor(parts: Parts) {
    this.#p = parts;
    this.#panel = new Panel({
      host: this.#host, content: this.#frame, sounds: parts.sounds, reach: 0,
      shape: { vines: (c) => (this.#vines = this.#climb(c)), flowers: [] },
      place: () => this.#place(),
      changed: () => this.#names(), // words.ts says a moment later whether it can be named
      grows: { arrives: (i) => this.#twigs[i] ?? 0.4, it: () => (screenIs.phone && !this.#seen ? null : this.#it()) },
    });
    addEventListener('pointerdown', (e) => (this.#tap = { x: e.clientX, y: e.clientY }), { capture: true, passive: true });
    this.#host.addEventListener('click', (e) => this.#clicked(e));
    for (const sign of ['pointerover', 'focusin'] as const) this.#frame.addEventListener(sign, (e) => this.#label((e.target as Element).closest<HTMLElement>('#thing-to button')));
    this.#frame.addEventListener('pointerout', (e) => (e.target as Element).closest('#thing-to') && this.#label(null));
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !this.on) return;
      if (this.#naming) this.name(false);
      else if (this.#sure) parts.spare();
      else parts.close();
    });
  }
  /** The pane is in this form just now (open or not). */
  get arranged(): boolean {
    return this.#parts.on;
  }
  arrange(on: boolean): void {
    if (!on) this.#panel.close();
    this.#parts.set(on);
  }
  get on(): boolean {
    return this.#parts.on && this.#panel.isOpen;
  }

  // ---- opening and closing ----
  /** It grows. The words and buttons for this thing are in it already. `from`: it was tapped in the panel or on the card around this. */
  open(id: string, from: Element | null): void {
    this.#id = id;
    this.#inside = !!from && !screenIs.phone; // there what it was tapped in makes room for it (together.ts)
    this.#side = 0;
    this.#shape = null;
    this.#catchesUp = false;
    this.#view = this.#p.view();
    this.#foot = { x: this.#tap.x, y: this.#tap.y + 24, wide: 64 };
    this.#look(true);
    this.#outline(id);
    this.#naming = false;
    this.#names();
    this.#panel.open(this.#p.look(id), true);
    this.#p.sounds.grow(this.#panel.look, this.#inside);
    const card = this.#card();
    if (!this.#inside && card) this.#p.closeCard();
    else if (card && this.#frame.isConnected) {
      const mine = boxOf(this.#frame), its = boxOf(card);
      if (!from?.closest('#card') && mine.x < its.x + its.w + 20) this.#p.closeCard(); // no room for both
    }
  }
  #card(): Element | null {
    return document.querySelector('#card.vine:not([hidden], [inert]) .v-frame');
  }
  close(): void {
    if (!this.on) return;
    this.#p.sounds.close(this.#panel.look, true);
    this.#panel.close();
    this.#sure = this.#naming = false;
  }
  /** It is thrown away: the sound of it, and leaves that fall. Then it closes as usual. */
  gone(): void {
    if (!this.on) return;
    const { x, y, wide } = this.#foot;
    this.#p.sounds.gone(this.#panel.look);
    this.#panel.sparkle(x, y - wide * 0.4, 46, 130);
    this.#panel.shed(x, y - wide * 0.4);
  }
  get foot(): Foot {
    return this.#foot;
  }

  // ---- what it says ----
  /** After its words and buttons were written. `sure`: it asks once more whether it should be thrown away, and nothing else. */
  dress({ keep, give, sure }: { keep: string; give: boolean; sure: boolean }): void {
    const changes = sure !== this.#sure;
    this.#sure = sure;
    if (changes) this.#naming = false;
    const toss = at('thing-toss'), says = `${ICONS.basket}${keep}`;
    if (at('thing-keep').dataset.says !== keep) (at('thing-keep').innerHTML = says), (at('thing-keep').dataset.says = keep); // one of two texts of our own
    toss.dataset.b = this.#sure ? 'bad' : 'round-bad';
    const throws = this.#sure ? 'Throw it away' : `${ICONS.gone}<span>Throw<br>away</span>`;
    if (toss.dataset.says !== throws) (toss.innerHTML = throws), (toss.dataset.says = throws);
    toss.setAttribute('aria-label', this.#sure ? 'Throw it away for good' : 'Throw away');
    setHidden(this.#parts.q('.t-give'), !give);
    setHidden(this.#parts.q('[data-spare]'), !this.#sure);
    setHidden(this.#parts.q('.t-acts'), [...this.#parts.q('.t-acts').children].every((e) => (e as HTMLElement).hidden || (e as HTMLElement).dataset.for));
    this.#names();
    if (!changes || !this.on) return;
    if (sure) this.#p.sounds.sure(this.#panel.look);
    this.#panel.renew();
  }
  /** Its name can be changed: the pen opens the line for it, in the place of the name. */
  name(on: boolean): void {
    if (on === this.#naming) return;
    this.#naming = on;
    this.#called = at('thing-name').textContent ?? '';
    this.#names();
    this.#panel.renew();
    const input = at('thing-naming').querySelector('input')!;
    if (on) input.focus(), input.select();
    else input.blur();
  }
  #names(): void {
    const tick = at('thing-naming').querySelector('button')!;
    if (!tick.firstElementChild) (tick.innerHTML = TICK), tick.setAttribute('aria-label', 'Keep this name'); // words.ts writes a word there
    if (this.#naming && at('thing-name').textContent !== this.#called) {
      // It has its new name.
      this.#naming = false;
      this.#p.sounds.answer(this.#panel.look, true);
      this.#panel.renew();
    }
    const pen = this.#parts.q<HTMLButtonElement>('[data-pen]'), may = !at('thing-naming').hidden && !this.#sure;
    setHidden(pen, !may || this.#naming); // the tick takes its place
    setHidden(this.#parts.q('.t-naming'), !(this.#naming && may));
    setHidden(at('thing-name'), this.#naming && may);
  }
  #label(face: HTMLElement | null): void {
    setText(this.#parts.q('.t-to b'), face?.dataset.name ?? '');
  }
  /** One of those it can be given to. `n`: the n-th, for its note. */
  face(b: HTMLButtonElement, c: CreatureNow, n: number): void {
    Object.assign(b.dataset, { b: 'tiny', step: String((n % 5) * 2 + 1), name: c.record.name });
  }
  #clicked(e: MouseEvent): void {
    if (!this.on) return;
    const b = (e.target as Element).closest('button'), box = boxOf(b ?? this.#frame), { sounds } = this.#p, { look } = this.#panel;
    const x = e.clientX || box.x + box.w / 2, y = e.clientY || box.y + box.h / 2;
    this.#panel.touch(x, y, b);
    if (!b) return;
    this.#panel.sparkle(x, y, 6, 26);
    if (b.dataset.shut !== undefined) return this.#p.close();
    if (b.dataset.pen !== undefined) (sounds.press(look, 4), this.name(true));
    else if (b.dataset.spare !== undefined) (sounds.press(look, 2), this.#p.spare());
    else if (b.id !== 'thing-toss' && b.type !== 'submit') sounds.press(look, stepOf(b));
  }

  // ---- where it is ----
  /** Every frame: the thing may be carried, or the view may move. */
  follow(): void {
    if (this.on) this.#panel.change(this.#p.look(this.#id)); // it was carried into the cave, or into the old tree
    if (this.on && this.#look(false)) this.#panel.relay();
  }
  /** Finds its foot. True if the pane has to go along. What only breathes in somebody's hands does not make it tremble. */
  #look(first: boolean): boolean {
    const now = this.#find();
    if (now || first) (this.#lostAt = 0), (this.#seen = !!now);
    else if ((this.#inside || this.#seen) && performance.now() - (this.#lostAt ||= performance.now()) > 400) this.#p.close(); // the basket or the card it grew from is shut, or the view has left it
    if (!now) return false;
    const view = this.#p.view(), moves = view.some((v, i) => Math.abs(v - (this.#view[i] ?? v)) > 1e-3), was = this.#foot;
    this.#view = [...view];
    const far = Math.hypot(now.x - was.x, now.y - was.y) + Math.abs(now.wide - was.wide);
    if (first || (moves && !this.#inside)) return (this.#foot = now), far > 0.3;
    if (far > (this.#inside ? 1.5 : 12)) this.#catchesUp = true;
    if (!this.#catchesUp) return false;
    const part = far < 0.8 ? 1 : this.#inside ? 1 : 0.16;
    this.#foot = { x: lerp(was.x, now.x, part), y: lerp(was.y, now.y, part), wide: lerp(was.wide, now.wide, part) };
    if (part === 1) this.#catchesUp = false;
    return true;
  }
  #find(): Foot | null {
    this.#picture = null;
    const button = this.#inside ? [...document.querySelectorAll<HTMLElement>(`:is(#card, #basket, #shop) [data-thing="${CSS.escape(this.#id)}"]`)].find((e) => e.offsetWidth > 0 && !e.closest('[inert]')) : null;
    if (!button) return this.#inside ? null : this.#p.foot(this.#id);
    const b = boxOf(button), size = Math.min(b.w, b.h) * 0.8, x = b.x + b.w / 2, clip = button.closest('[data-clip], .panel');
    let y = b.y + b.h / 2;
    if (clip) y = clamp(y, boxOf(clip).y + 10, boxOf(clip).y + boxOf(clip).h - 10); // it was scrolled away
    this.#picture = { x: x - size / 2, y: y - size / 2, w: size, h: size };
    return { x, y: y + size * 0.42, wide: size };
  }
  /** Its picture, to cut its shape out of the vine that passes behind it. */
  #outline(id: string): void {
    const src = this.#p.picture(id);
    if (!src) return;
    const image = Object.assign(new Image(), { src });
    void image.decode().then(() => {
      if (id !== this.#id) return;
      const n = 64, c = Object.assign(document.createElement('canvas'), { width: n, height: n }), g = c.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(image, 0, 0, n, n);
      const { data } = g.getImageData(0, 0, n, n), s = { image, left: 1, top: 1, right: 0, bottom: 0 };
      for (let i = 0; i < n * n; i++) {
        if (data[i * 4 + 3] < 60) continue;
        const x = (i % n) / n, y = Math.floor(i / n) / n;
        [s.left, s.right, s.top, s.bottom] = [Math.min(s.left, x), Math.max(s.right, x + 1 / n), Math.min(s.top, y), Math.max(s.bottom, y + 1 / n)];
      }
      if (s.right > s.left) this.#shape = s;
      this.#panel.wake();
    }).catch(() => {}); // then the vine goes round it without being hidden
  }
  #it(): { x: number; y: number; wide: number; shape: CanvasImageSource | null; box: Box } {
    const { x, y, wide } = this.#foot, s = this.#shape;
    if (!s || this.#picture) return { x, y, wide, shape: s?.image ?? null, box: this.#picture ?? { x: 0, y: 0, w: 0, h: 0 } };
    // In the home: the drawn part of the picture is laid over the thing, foot on foot.
    const k = wide / Math.max(s.right - s.left, s.bottom - s.top);
    return { x, y, wide, shape: s.image, box: { x: x - ((s.left + s.right) / 2) * k, y: y - s.bottom * k, w: k, h: k } };
  }
  /** Beside the thing, whole on the screen, and clear of the row of faces and of whatever panel it grows from. */
  #place(): void {
    if (screenIs.phone) return void this.#host.style.setProperty('--zoom', '1'); // a sheet from below (phone.css)
    const f = this.#foot, u = innerHeight < 850 ? 0.88 : 1, { style } = this.#host;
    style.setProperty('--zoom', String(u));
    const { w, h } = boxOf(this.#frame), top = TOPS + 62, floor = innerHeight - this.#p.rowHeight() - 14;
    let x: number, y: number;
    const around = this.#around();
    if (around) {
      this.#side = around.x > innerWidth / 2 ? -1 : 1;
      x = this.#side < 0 ? around.x - w - 78 * u : around.x + around.w + 84 * u;
      y = f.y - h * 0.62;
    } else {
      const gap = f.wide / 2 + 64 * u, left = f.x - gap - w, right = f.x + gap, panels = [...document.querySelectorAll<HTMLElement>('.panel, .wood-pane')].filter((e) => e.offsetWidth > 0 && !e.closest('[inert]')); // also the settings, and their drawer
      const end = Math.min(innerWidth, ...panels.map((e) => boxOf(e).x)) - 20;
      if (!this.#side || (this.#side < 0 ? left < 20 : right + w > end)) this.#side = left > 54 ? -1 : 1; // it changes sides only if it has to
      x = this.#side < 0 ? left : Math.min(end - w, right);
      y = f.y + 4 - h;
    }
    x = clamp(x, 16, Math.max(16, innerWidth - w - 16));
    y = clamp(y, top, Math.max(top, floor - h));
    style.setProperty('--left', `${x.toFixed(1)}px`);
    style.setProperty('--top', `${y.toFixed(1)}px`);
  }
  #around(): Box | null {
    if (!this.#inside) return null;
    const e = document.querySelector(`:is(#card, #basket, #shop) [data-thing="${CSS.escape(this.#id)}"]`)?.closest('.v-frame, .panel');
    return e ? boxOf(e) : null;
  }

  // ---- how the vine runs ----
  /** On a phone: once round the thing, down from it to the sheet, and along its rim. Where the thing is not to be seen, up from the foot. */
  #down(c: Box): Vine[] {
    const { x, y, wide: w } = this.#foot, s = x > innerWidth / 2 ? -1 : 1, t = c.y - 5, foot = c.y + c.h, edge = (v: number) => (s < 0 ? c.x - v : c.x + c.w + v); // `edge`: so far outside its side
    this.#twigs = [...this.#frame.children].map((_, i) => 0.18 + i * 0.13);
    const rim: Spot[] = [[edge(-34), t - 2], [edge(-4), t + 18], [edge(5), t + c.h * 0.34], [edge(0), t + c.h * 0.66], [edge(6), foot - 18]];
    const other: Vine = { points: [[edge(-c.w * 0.45), t + 1], [edge(-c.w * 0.7), t - 5], [edge(-c.w + 24), t + 1], [edge(-c.w - 4), t + 30], [edge(-c.w - 1), t + 86]], wide: 2, from: 0.5, takes: 0.8, every: 9, leaves: 0.68, bloom: [[0.97, 0.6]] };
    if (!this.#seen || y > t - 6) return [{ points: [...rim].reverse(), wide: 2.8, from: 0, takes: 0.9, every: 9, leaves: 0.8, main: true, bloom: [[0.97, 0.8]] }, other];
    const round = coil({ x, y, w }, s), from = x + s * (w * 0.5 + 9);
    const steps = joined(round.steps, [[from, y - w * 0.12], [from + s * 5, lerp(y, t, 0.5)], [from + s * 1, t - 8], ...(s * (edge(-40) - from) > 60 ? [[lerp(from, edge(-40), 0.5), t + 3] as Spot] : []), ...rim]);
    return [{ points: [], steps, wide: 3.2, from: 0, takes: 1.2, every: 8, leaves: 0.8, main: true, round: { steps: round.steps.length, behind: (i) => round.behind[i] ?? false }, bloom: [[0.97, 0.8]] }, other];
  }
  /** Out of your basket: straight to the rim of the round hole, and along it to the left. */
  #rim(f: Round, u: number): Spot[] | null {
    const host = at('basket');
    if (!host.classList.contains('on-wood') || !host.querySelector(`[data-thing="${CSS.escape(this.#id)}"]`)) return null;
    const o = boxOf(host), s = o.w / 600 / u, cx = o.x / u + 300 * s, cy = o.y / u + 300 * s, r = 292 * s, dx = f.x - cx, dy = f.y - f.w * 0.45 - cy, far = Math.hypot(dx, dy);
    const from = Math.atan2(dy, dx), to = from <= 0 ? -Math.PI + 0.12 : Math.PI - 0.12, n = Math.max(1, Math.round(Math.abs(to - from) / 0.34)), out: Spot[] = [];
    if (r - far > 70 * s) out.push([cx + (Math.cos(from) * (far + r)) / 2, cy + (Math.sin(from) * (far + r)) / 2]);
    for (let i = n > 2 ? 0.45 : 0; i <= n; i++) {
      const a = lerp(from, to, i / n), wave = r + (Math.round(i) % 2 ? 5 : -4);
      out.push([cx + Math.cos(a) * wave, cy + Math.sin(a) * wave]);
    }
    return out;
  }
  /** From a board in the old tree: over its upper edge, so that the vine leaves its words and buttons free. */
  #over(u: number): number | null {
    const board = document.querySelector(`#card .n-one [data-thing="${CSS.escape(this.#id)}"]`)?.closest('.v-drawer');
    return board ? (boxOf(board).y - 6) / u : null;
  }
  /** Everything is worked out in one unit, a pixel of the page or a little less on a low screen, and made as large as that in the end. */
  #climb(c: Box): Vine[] {
    if (screenIs.phone) return this.#down(c);
    const u = Number(this.#host.style.getPropertyValue('--zoom')) || 1, x = c.x / u, y = c.y / u, w = c.w / u, h = c.h / u;
    const f = { x: this.#foot.x / u, y: this.#foot.y / u, w: this.#foot.wide / u }, s = this.#side || -1, around = this.#around();
    const edge = s < 0 ? x + w : x, X = edge - s * (around ? 36 : 33), round = coil(f, s);
    const out: Spot[] = around ? (this.#rim(f, u) ?? wayOut(f, s, (s < 0 ? around.x : around.x + around.w) / u, this.#over(u))) : [[f.x + s * (f.w * 0.5 + 16), f.y - f.w * 0.5 - 6]];
    const y0 = around ? out[out.length - 1][1] : f.y - f.w * 0.5, n = Math.max(2, Math.round(Math.abs(y0 - y) / 85)), up: Spot[] = [];
    for (let i = 1; i < n; i++) up.push([X + (i % 2 ? -7 : 7) * s, lerp(y0, y, i / n)]);
    const steps = joined(round.steps, [...out, ...up, [X - s * 3, y - 4], [X + s * 8, y - 26], [X + s * 46, y - 37], [X + s * 104, y - 24]]);
    const main: Vine = { points: [], steps, wide: 3.8, from: 0, takes: around ? 1.05 : 1.2, every: 7, leaves: 0.92, main: true, round: { steps: round.steps.length + (around ? 26 : 0), behind: (i) => round.behind[i] ?? false }, bloom: [[0.985, 0.95]] };
    const vines = [main];
    // Up from where it left the panel, and down to the foot of the pane.
    if (around && y + h > y0 + 70) vines.push({ points: [[X - s * 8, y0 + 2], [X + s * 4, y0 + 30], [X - s * 6, lerp(y0, y + h, 0.55)], [X + s * 6, y + h - 12], [X + s * 30, y + h + 14], [X + s * 74, y + h + 12]], wide: 2.2, from: 0.5, takes: 0.7, every: 9, leaves: 0.75 });
    // A twig to each piece, which starts when the vine has come past.
    const pieces = [...this.#frame.children].filter((e) => (e as HTMLElement).offsetWidth > 0);
    this.#twigs = [];
    pieces.forEach((e, i) => {
      const b = boxOf(e), q = { x: b.x / u, y: b.y / u, w: b.w / u, h: b.h / u }, bare = !e.matches('[data-pane]');
      const Y = q.y + q.h * (bare ? 0.35 : 0.5), along = (v: number) => (s < 0 ? q.x + q.w * (1 - v) : q.x + q.w * v);
      const near = steps.reduce((best, [sx, sy], k) => { const d = Math.hypot(sx - X, sy - Y - 30); return d < best.d ? { d, k } : best; }, { d: Infinity, k: 0 }).k;
      const from = main.takes * whenAt(near / steps.length) * 0.92;
      this.#twigs[[...this.#frame.children].indexOf(e)] = from + 0.12;
      vines.push({ points: [[X - s * 2, Y + (bare ? 26 : 40)], [X + s * 14, Y + (bare ? 8 : 12)], [along(0) - s * 8, q.y + q.h * 0.16], [along(0) + s * 8, q.y - 7], [along(0.24), q.y - 12], [along(bare ? 0.42 : 0.56), q.y - 6]], wide: 1.6, from, takes: 0.6, every: 9, leaves: 0.62, bloom: [[0.98, 0.6]] });
    });
    // A short shoot on either side of its foot, so that it is rooted there.
    if (!around) for (const q of [-1, 1]) vines.push({ points: [[f.x + q * f.w * 0.12, f.y + 3], [f.x + q * f.w * 0.42, f.y + 8], [f.x + q * f.w * 0.7, f.y + 1], [f.x + q * f.w * 0.82, f.y - 13]], wide: 1.7, from: 0.05, takes: 0.5, every: 9, leaves: 0.46 });
    if (u === 1) return vines;
    return vines.map((v) => ({ ...v, wide: v.wide * u, leaves: (v.leaves ?? 1) * u, points: v.points.map(([a, b]): Spot => [a * u, b * u]), ...(v.steps && { steps: v.steps.map(([a, b, turn]): Step => [a * u, b * u, turn]) }) }));
  }
}

type Round = { x: number; y: number; w: number };
/** Once and a bit round the thing, from its foot upwards. `s`: to which side it leaves. Half of each turn passes behind it. */
function coil(f: Round, s: number): { steps: Spot[]; behind: boolean[] } {
  const TURNS = 1.3, RISE = 0.3, end = Math.PI * 0.96, span = TAU * TURNS, n = Math.ceil((span * f.w * 0.5) / 3), steps: Spot[] = [], behind: boolean[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = end - span + t * span, r = f.w * (0.4 + 0.1 * Math.sin(t * Math.PI));
    steps.push([f.x - s * Math.cos(a) * r, f.y - 2 - t * f.w * RISE + Math.sin(a) * f.w * 0.115]);
    behind.push(Math.sin(a) < -0.08);
  }
  return { steps, behind };
}
/** From a picture in a panel to the panel's edge, in small waves. `over`: not straight across, but up to this height first. */
function wayOut(f: Round, s: number, edge: number, over: number | null): Spot[] {
  const out: Spot[] = [];
  if (over !== null) {
    out.push([f.x + s * f.w * 0.42, f.y - f.w * 0.55], [f.x + s * f.w * 0.46, lerp(f.y - f.w * 0.55, over, 0.7)]);
    for (let x = f.x + s * f.w * 0.95, i = 0; s * (edge - x) > 30; x += s * 62, i++) out.push([x, over + (i % 2 ? 3 : -2)]);
    out.push([edge + s * 2, over + 4]);
    return out;
  }
  for (let x = f.x + s * f.w * 0.95, i = 0; s * (edge - x) > 30; x += s * 62, i++) out.push([x, f.y + 5 + (i % 2 ? 3 : -2)]);
  out.push([edge + s * 2, f.y - 4]);
  return out;
}
/** Two ways joined: the first is taken as it is, the second is made smooth and goes on in the same direction. */
export function joined(first: readonly Spot[], then: readonly Spot[]): Step[] {
  const a = first[Math.max(0, first.length - 5)], b = first[first.length - 1], more = way([a, b, ...then]), skip = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
  const all: Spot[] = [...first, ...more.slice(skip + 1).map(([x, y]): Spot => [x, y])];
  return all.map(([x, y], i) => {
    const next = all[Math.min(all.length - 1, i + 1)], before = all[Math.max(0, i - 1)];
    return [x, y, Math.atan2(next[1] - before[1], next[0] - before[0])];
  });
}
/** At which part of its time a vine has come so far (`creep`, the other way round). */
function whenAt(far: number): number {
  let [a, b] = [0, 1];
  for (let i = 0; i < 12; i++) creep((a + b) / 2) < far ? (a = (a + b) / 2) : (b = (a + b) / 2);
  return a;
}
