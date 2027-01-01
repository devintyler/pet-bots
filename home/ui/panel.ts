// What a panel of the interface stands on: panes of glass, and a canvas over them on which vines grow, buttons are painted and
// sparks fly. The words, pictures and buttons themselves are ordinary parts of the page above it, so that they can be read,
// reached by keyboard and changed by anybody. This file looks where they are and paints accordingly.
//
// In the page's markup:   data-b="main"        this is a button, of that kind (pieces.ts)
//                         data-step="3"        its note on the scale (sound.ts)
//                         data-pane="soft"     a pane of glass lies under this: `soft` a light one, `glass` a clear one
//                         data-late            a part that opens later, on its own: what is in it grows when `part` is called
//                         data-clip            it scrolls, or is folded: nothing in it is painted outside it
//
// Nothing is drawn while nothing moves: the loop stops by itself, and `wake` starts it again.
import { Passing, Sparks, clamp, glow, lay, lerp, lit, plant, pop, push, smooth, sprigs, stem, swing, thread, way } from './paint.ts';
import type { Brush, Spot, Sprig, Step, Sway } from './paint.ts';
import { paintButton } from './pieces.ts';
import type { Box, Feel, Kind } from './pieces.ts';
import { FADES, leave } from './leave.ts';
import type { UiSounds } from './sound.ts';
import { LOOKS, themeOf } from './themes.ts';
import type { LookName, Theme } from './themes.ts';

/** A vine through `points`, with a leaf about every `every` steps. It begins to grow after `from` seconds and `takes` so many. */
export type Vine = {
  points: readonly Spot[]; every: number; wide: number; from: number; takes: number;
  /** Its way worked out already, instead of `points`. */
  steps?: Step[];
  /** The part of it that goes round something: so many steps with hardly a leaf, and which of them pass behind it. */
  round?: { steps: number; behind: (step: number) => boolean };
  /** How large its leaves are, and a flower on it: how far along, how large. */
  leaves?: number;
  bloom?: readonly (readonly [at: number, size: number])[];
  /** It holds the rest: when the panel folds up, it goes last. */
  main?: true;
};
export type Shape = {
  /** The large soft pane under everything, if there is one. */
  veil?: (content: Box) => Box;
  vines: (content: Box) => Vine[];
  /** Flowers: on which vine, how far along it, how large. */
  flowers: readonly (readonly [vine: number, at: number, size: number])[];
};
type Parts = {
  /** The whole panel, a copy of which fades when it closes; and what is in it, whose children come in one after the other. */
  host: HTMLElement;
  content: HTMLElement;
  shape: Shape;
  /** How much quicker than it was drawn it comes (I54). */
  quick?: number;
  /** Seconds, as it was drawn, until its first words come, and between two of them. */
  words?: readonly [first: number, each: number];
  /** What lies under everything it paints, if it stands on something of its own (the wood of tree-card.ts). */
  wood?: HTMLElement;
  sounds: UiSounds;
  /** How much of the screen it may need, from the left. */
  reach: number;
  /** Everything has been measured again. */
  laid?: () => void;
  /** Something in it was changed, by whomever. */
  changed?: () => void;
  /** Called before anything is measured: a panel that belongs to something in the home goes to its place here. */
  place?: () => void;
  /**
   * It grows out of something and folds back into it: `arrives` says after how many seconds the vine has come to the i-th part of
   * its content; `it` is the thing itself, whose shape is cut out of what passes behind it; and the light it stands in.
   */
  grows?: { arrives: (child: number) => number; it: () => { x: number; y: number; wide: number; shape: CanvasImageSource | null; box: Box } | null };
  /** Paints more on top, after `t` seconds of being open. True while that moves. */
  paint?: (g: Brush, th: Theme, t: number, seconds: number) => boolean;
};
type Button = { e: HTMLElement; kind: Kind; box: Box; clip: Box | null; feel: Feel & { spin: number; was: boolean }; late: number };

export const boxOf = (e: Element): Box => {
  const r = e.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
};
/** Whoever has asked their device for less movement gets everything grown at once. */
export const calm = { get matches(): boolean { return matchMedia('(prefers-reduced-motion: reduce)').matches; } };
/** How finely the canvases are painted: enough for sharp edges, and no more than that. */
export const fineness = (): number => clamp(devicePixelRatio || 1, 1, 1.5);
/** Sizes a canvas, which also wipes it. */
export function sized(canvas: HTMLCanvasElement, w: number, h: number): void {
  const k = fineness();
  canvas.width = Math.round(w * k);
  canvas.height = Math.round(h * k);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
}
/** Whether this record of a MutationObserver changed anything: writing the same value again is reported too. */
export const really = (r: MutationRecord): boolean => r.type !== 'attributes' || r.oldValue !== (r.target as Element).getAttribute(r.attributeName!);
export const WATCHED: MutationObserverInit = { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true, attributeFilter: ['hidden', 'class', 'aria-pressed', 'aria-expanded', 'disabled'] };
/** Runs `frame` once a picture for as long as it says that something still moves. */
export class Loop {
  #asked = 0;
  #last = 0;
  #frame: (now: number, seconds: number) => boolean;
  constructor(frame: (now: number, seconds: number) => boolean) {
    this.#frame = frame;
  }
  wake(): void {
    if (this.#asked) return;
    this.#last = performance.now();
    this.#asked = requestAnimationFrame(this.#run);
  }
  #run = (now: number): void => {
    this.#asked = 0;
    const seconds = clamp((now - this.#last) / 1000, 0, 0.05);
    this.#last = now;
    if (this.#frame(now, seconds) && !this.#asked) this.#asked = requestAnimationFrame(this.#run);
  };
}

const GROWN = 4; // after so many seconds everything has grown
const GAP = 0.1; // seconds between two buttons of a part that opens
const LAG = 0.22; // from a button's bubble to the word on it: the bubble is always first (B44)
const QUICK = 1.35;
const FOLDS = 0.36; // seconds to fold back into the thing it grew from
/** How far a vine has come after part `u` of its time, when it sets off from a thing: at once, and slower at the end. */
export const creep = (u: number): number => {
  const t = clamp(u);
  return lerp(t * (2 - t), t * t * (3 - 2 * t), 0.45);
};

export class Panel {
  #p: Parts;
  #under = Object.assign(document.createElement('div'), { className: 'ui-under', hidden: true });
  #glass = this.#under.appendChild(document.createElement('div'));
  #canvas = this.#under.appendChild(document.createElement('canvas'));
  #look: LookName = 'night';
  #open = false;
  #begun = 0;
  #partBegun = 0;
  #vines: (Vine & { steps: Step[]; sprigs: Sprig[] })[] = [];
  #buttons: Button[] = [];
  #feels = new WeakMap<HTMLElement, Button['feel']>();
  #sparks = new Sparks();
  #loop = new Loop((now, seconds) => this.#frame(now, seconds));
  #ghost: HTMLElement | null = null;
  #shutAt = 0; // when it began to fold up
  #goes: ReturnType<typeof setTimeout> | undefined;
  #renewed = 0; // when its words were changed last
  #area: Box = { x: 0, y: 0, w: 0, h: 0 }; // what the canvas covers
  #falls: { x: number; y: number; vx: number; vy: number; turn: number; kind: number; age: number; size: number }[] = [];
  #hand = { x: 0, y: 0 };
  #passing = new Passing();

  constructor(parts: Parts) {
    this.#p = parts;
    this.#under.setAttribute('aria-hidden', 'true');
    this.#under.dataset.of = parts.host.id; // for the styles: one element may have several of these in front of it
    if (parts.wood) this.#under.prepend(parts.wood);
    parts.host.before(this.#under); // under the panel, and over what comes before it in the page
    new ResizeObserver(() => this.relay()).observe(parts.content);
    new MutationObserver((records) => {
      if (!this.#open || !records.some(really)) return;
      parts.changed?.();
      this.relay();
    }).observe(parts.content, WATCHED);
    for (const sign of ['pointerover', 'pointerout', 'focusin', 'focusout'] as const) parts.host.addEventListener(sign, () => this.wake());
    parts.content.addEventListener('scroll', () => this.relay(), { capture: true, passive: true });
    addEventListener('pointermove', (e) => this.#passes(e), { passive: true });
    addEventListener('resize', () => this.#open && (this.#fit(), this.relay()));
    addEventListener('foot', () => this.relay()); // on a phone it stands on the keyboard, or on the bar (screen.ts)
  }
  get look(): LookName {
    return this.#look;
  }
  get theme(): Theme {
    return themeOf(this.#look);
  }
  get isOpen(): boolean {
    return this.#open;
  }
  get #quick(): number {
    return this.#p.quick ?? QUICK;
  }

  // ---- opening and closing ----
  /** Everything grows. The panel's own parts have to be in the page already, and shown. */
  open(look: LookName, quiet = false): void {
    this.#ghost?.remove();
    this.#ghost = null;
    this.#under.getAnimations().forEach((a) => a.cancel());
    this.#open = true;
    this.#under.hidden = false;
    this.#wear(look);
    this.#feels = new WeakMap();
    this.#vines = [];
    this.#glass.replaceChildren();
    this.#sparks.clear();
    this.#falls = [];
    this.#shutAt = this.#renewed = 0;
    this.#fit();
    this.relay();
    this.#begun = performance.now() - (calm.matches ? 20_000 : 0);
    this.#partBegun = this.#begun;
    if (!calm.matches) {
      // The words come out of a blur, in their place from the start: glass and buttons are painted where the words are measured, so
      // words that slid in would drag those along, and all of it would jump when they arrive (B33).
      const [first, each] = this.#p.words ?? [0.75, 0.11], shown = ([...this.#p.content.children] as HTMLElement[]).filter((e) => this.#p.grows || !e.hidden);
      shown.forEach((e, i) => e.animate([{ opacity: 0, filter: 'blur(5px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: (this.#p.grows ? 480 : 700) / this.#quick, delay: (this.#p.grows ? this.#p.grows.arrives(i) * 1000 + 130 : (first + i * each) * 1000) / this.#quick, fill: 'backwards', easing: 'cubic-bezier(.2,.7,.2,1)' }));
      this.#labels(this.#buttons.map((b) => b.e));
      this.#glassComes();
    }
    if (!quiet) this.#p.sounds.open(look);
  }
  #glassComes(): void {
    const water = this.#look === 'cave', { grows, content } = this.#p;
    if (grows) {
      // Each piece opens out of the corner where the vine holds it, as soon as it has come there.
      const held = [...content.children].flatMap((e, i) => (e.matches('[data-pane]') ? [i] : []));
      return [...this.#glass.children].forEach((e, i) => e.animate([{ opacity: 0, scale: water ? 0.5 : 0.8 }, { opacity: 1, scale: 1.02, offset: 0.7 }, { opacity: 1, scale: 1 }], { duration: 550 / this.#quick, delay: (grows.arrives(held[i] ?? 0) * 1000) / this.#quick, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.3,1)' }));
    }
    [...this.#glass.children].forEach((e, i) => e.animate(
      water ? [{ opacity: 0, scale: 0.3, borderRadius: '50%' }, { opacity: 1, scale: 1.03, offset: 0.7 }, { opacity: 1, scale: 1 }] : [{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }],
      { duration: 850 / this.#quick, delay: (e.classList.contains('veil') ? 80 : 350 + i * 120) / this.#quick, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.3,1)' }));
  }
  /** Whoever it is about went into the cave, or night fell: the other vine grows, and the words stay. */
  change(look: LookName): void {
    if (!this.#open || look === this.#look) return;
    this.#wear(look);
    this.#vines = [];
    this.#begun = performance.now() - (calm.matches ? 20_000 : 0);
    this.relay();
    if (!calm.matches) this.#glassComes();
  }
  #wear(look: LookName): void {
    this.#look = look;
    themeOf(look); // painted now, before the first frame
    for (const e of [this.#under, this.#p.host]) {
      e.classList.remove(...LOOKS);
      e.classList.add(look);
    }
  }
  /** Call it while the panel still shows: a copy of it fades, so that the real one can be hidden and emptied at once. */
  close(): void {
    if (!this.#open) return;
    this.#open = false;
    if (calm.matches) return void (this.#under.hidden = true);
    if (this.#p.grows) this.#shutAt = performance.now();
    this.#ghost = leave(this.#p.host, this.#shutAt ? { ms: 150 } : {});
    // It goes by the clock, whether pictures are drawn meanwhile or not (B36). Leaves that fall take a little longer.
    clearTimeout(this.#goes);
    this.#goes = setTimeout(() => this.#open || (this.#under.hidden = true), !this.#shutAt ? FADES : this.#falls.length ? 1700 : FOLDS * 1000 + 100);
    if (!this.#shutAt) return void this.#under.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADES, fill: 'forwards' });
    for (const e of this.#glass.children) e.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.86 }], { duration: 180, fill: 'forwards' });
    this.#loop.wake();
  }
  /** Other words in the same panel: they come in anew, and so do the buttons. The vine stays. */
  renew(): void {
    if (!this.#open) return;
    this.#renewed = performance.now();
    this.relay();
    if (calm.matches) return;
    for (const e of this.#p.content.children) e.animate([{ opacity: 0 }, { opacity: 1 }], 280);
    this.#labels(this.#buttons.map((b) => b.e));
  }
  /** Leaves (or slivers of crystal) that fall where something was thrown away. They go on falling while the panel folds up. */
  shed(x: number, y: number): void {
    if (calm.matches) return;
    for (let i = 0; i < 11; i++) this.#falls.push({ x: x + (Math.random() - 0.5) * 50, y: y - 10 - Math.random() * 30, vx: (Math.random() - 0.5) * 110, vy: -60 - Math.random() * 70, turn: Math.random() * 6, kind: (Math.random() * 3) | 0, age: 0, size: 0.4 + Math.random() * 0.35 });
    this.wake();
  }
  /**
   * A part of it has opened: it comes in, and its buttons one after the other. Everything else stays as it is. `wait`: seconds in
   * which it moves to its place by itself; only then are its buttons painted, where they are then.
   */
  part(e: HTMLElement, wait = 0): void {
    this.#partBegun = performance.now() + (calm.matches ? -20_000 : wait * 1000);
    this.relay();
    if (calm.matches) return;
    this.#labels(this.#seen(e), wait);
    if (wait) return void setTimeout(() => this.relay(), wait * 1000 + 120);
    e.animate([{ opacity: 0, filter: 'blur(4px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 480, delay: 120, fill: 'backwards', easing: 'ease-out' });
    this.#glass.lastElementChild?.animate([{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.1)' });
  }

  /** When the bubble of a button begins to grow, in seconds as drawn: after the panel has opened, its part (`late`), or other words. */
  #comes(b: Button, i: number, piece: number): number {
    if (piece >= 0) return (this.#renewed ? 0 : this.#p.grows!.arrives(piece)) + 0.12 + this.#nth(b, piece) * 0.065;
    if (b.late >= 0) return 0.1 + Math.min(b.late, 8) * GAP;
    return (this.#p.words?.[0] ?? 0.75) + 0.1 + Math.min(i, 12) * 0.07;
  }
  #pieceOf(b: Button): number {
    return this.#p.grows ? [...this.#p.content.children].findIndex((e) => e.contains(b.e)) : -1;
  }
  /** The words on buttons come a moment after their bubbles, which are painted on the canvas and know nothing of the page's own fading. */
  #labels(which: readonly HTMLElement[], wait = 0): void {
    this.#buttons.forEach((b, i) => {
      if (!b.box.w || b.kind === 'bare' || !which.includes(b.e)) return;
      const pace = this.#renewed ? 1 : this.#quick; // other words in an open panel are timed as they are
      b.e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: (wait + (this.#comes(b, i, this.#pieceOf(b)) + LAG) / pace) * 1000, fill: 'backwards' });
    });
  }

  // ---- where everything is ----
  #fit(): void {
    if (this.#p.grows) return; // as large as its vines, each time they are laid
    this.#area = { x: 0, y: 0, w: Math.min(innerWidth, this.#p.reach), h: innerHeight };
    sized(this.#canvas, this.#area.w, this.#area.h);
  }
  /** The canvas of a panel that grows from a thing covers its vines and no more: it may be anywhere, and move with the home. */
  #fitVines(c: Box): void {
    let [l, t, r, b] = [c.x, c.y, c.x + c.w, c.y + c.h];
    for (const v of this.#vines) for (const [x, y] of v.steps) [l, t, r, b] = [Math.min(l, x), Math.min(t, y), Math.max(r, x), Math.max(b, y)];
    const [x, y] = [Math.floor(l - 60), Math.floor(t - 60)], w = Math.ceil((r - x + 60) / 40) * 40, h = Math.ceil((b - y + 170) / 40) * 40; // in steps, so that it is not made anew for every pixel; and room below for what falls
    if (w !== this.#area.w || h !== this.#area.h) sized(this.#canvas, w, h);
    this.#area = { x, y, w, h };
    this.#canvas.style.transform = `translate(${x}px, ${y}px)`;
  }
  #seen(within: ParentNode): HTMLElement[] {
    return [...within.querySelectorAll<HTMLElement>('[data-b]')].filter((e) => e.offsetWidth > 0);
  }
  /** Looks where everything is, and lets glass, vines and buttons follow. */
  relay(): void {
    if (!this.#open) return;
    this.#p.place?.();
    const { content, shape } = this.#p, middle = boxOf(content);
    const panes = [...content.querySelectorAll<HTMLElement>('[data-pane]')].filter((e) => e.offsetWidth > 0).map((e) => ({ box: boxOf(e), kind: e.dataset.pane === 'soft' ? 'soft' : '' }));
    if (shape.veil) panes.unshift({ box: shape.veil(middle), kind: 'veil' });
    const more = this.#glass.childElementCount > 0 && !calm.matches; // a pane that is added to an open panel comes softly
    while (this.#glass.children.length < panes.length) {
      const e = this.#glass.appendChild(document.createElement('div'));
      if (more) e.animate([{ opacity: 0 }, { opacity: 1 }], 300);
    }
    while (this.#glass.children.length > panes.length) this.#glass.lastElementChild!.remove();
    panes.forEach(({ box, kind }, i) => {
      const e = this.#glass.children[i] as HTMLElement;
      e.className = `pane ${kind}`;
      Object.assign(e.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
      e.style.setProperty('--wx', `${-(box.x * 0.4) % 200}px`); // each pane looks at another part of the water
      e.style.setProperty('--wy', `${-(box.y * 0.3) % 200}px`);
    });
    const sparse = this.theme.water ? 2.1 : 1, before = this.#vines;
    this.#vines = shape.vines(middle).map((v, i) => {
      const steps = v.steps ?? way(v.points), grown = sprigs(steps, i * 7 + 3, Math.max(4, Math.round(v.every * sparse)), v.leaves);
      if (v.round) grown.forEach((s, k) => s.at * steps.length < v.round!.steps + 4 && (s.size *= k % 3 ? 0 : 0.42)); // so that what it goes round can be seen
      grown.forEach((s, k) => {
        const old = before[i]?.sprigs[k];
        if (old) [s.ang, s.vel, s.under] = [old.ang, old.vel, old.under]; // it goes on swaying, under the same hand
      });
      return { ...v, steps, sprigs: grown };
    });
    if (this.#p.grows) this.#fitVines(middle);
    const inPart = new Map<Element, number>(); // which one it is within its part
    this.#buttons = [...content.querySelectorAll<HTMLElement>('[data-b]')].map((e) => {
      let feel = this.#feels.get(e);
      if (!feel) this.#feels.set(e, (feel = { near: 0, pressed: 0, on: isOn(e) ? 1 : 0, sway: 0, spin: 0, was: false }));
      const part = e.closest('[data-late]'), clip = e.closest('[data-clip]'), box = boxOf(e);
      const late = part && box.w ? (inPart.get(part) ?? 0) : -1;
      if (part && box.w) inPart.set(part, late + 1);
      return { e, kind: e.dataset.b as Kind, box, clip: clip && boxOf(clip), feel, late };
    });
    this.#p.laid?.();
    this.wake();
  }

  // ---- hands ----
  wake(): void {
    if (this.#open) this.#loop.wake();
  }
  /** It was touched there: the leaves around it move, and the button goes in. */
  touch(x: number, y: number, button: HTMLElement | null): void {
    push(this.#sways(), x, y, 110, 1.3);
    const feel = button && this.#feels.get(button);
    if (feel) feel.pressed = 1;
    this.wake();
  }
  sparkle(x: number, y: number, many: number, fast: number): void {
    if (calm.matches) return;
    this.#sparks.add(x, y, many, fast, this.theme.sparks);
    this.wake();
  }
  *#sways(): Iterable<Sprig> {
    for (const v of this.#vines) yield* v.sprigs;
  }
  /** The mouse goes by: only leaves that are really near feel it, so moving it about the home costs nothing here. */
  #passes(e: PointerEvent): void {
    const dx = e.clientX - this.#hand.x, far = Math.hypot(dx, e.clientY - this.#hand.y);
    if (!this.#open || far < 5) return;
    this.#hand = { x: e.clientX, y: e.clientY };
    if ((e.clientX > this.#p.reach && !this.#p.grows) || performance.now() - this.#begun < 2600) return;
    const n = push(this.#sways(), e.clientX, e.clientY, 48, Math.sign(dx) * Math.min(26, far) * 0.085);
    if (this.#passing.over([...this.#sways()].filter((s) => s.size), e.clientX, e.clientY)) this.#p.sounds.leaves(this.#look);
    if (n) this.wake();
  }

  // ---- a picture ----
  #frame(now: number, seconds: number): boolean {
    const folding = this.#shutAt ? (now - this.#shutAt) / 1000 / FOLDS : 0;
    if (!this.#open && !this.#shutAt) return false; // it fades as it is (`close`), and is hidden when that is over
    if (!this.#open && folding >= 1 && !this.#falls.length) return void (this.#under.hidden = true), false;
    const c = this.#shutAt ? 1 - smooth(0, 1, folding) : 1; // 1 while it is open, falling to 0 as it folds back
    const t = ((now - this.#begun) / 1000) * this.#quick, late = ((now - this.#partBegun) / 1000) * this.#quick, th = this.theme;
    let moves = t < GROWN || late < 1.5 || c < 1 || (now - this.#renewed) / 1000 < 1.5;
    for (const s of this.#sways()) if (swing(s, seconds)) moves = true;
    for (const b of this.#buttons) if (this.#feel(b, seconds)) moves = true;
    const g = this.#canvas.getContext('2d')!, k = fineness();
    const { x: ax, y: ay } = this.#area, { grows } = this.#p;
    g.setTransform(k, 0, 0, k, -ax * k, -ay * k);
    g.clearRect(ax, ay, this.#area.w, this.#area.h);
    if (grows) this.#growth(g, th, t, c, grows.it());
    else for (const v of this.#vines) {
      const part = smooth(0, 1, (t - v.from) / v.takes);
      if (th.water) thread(g, v.steps, part * 1.02);
      else stem(g, v.steps, part * 1.02, v.wide, th.stem);
      for (const s of v.sprigs) {
        const q = pop((part - s.at) * 4);
        if (q > 0) plant(g, th.leaves[s.kind], s.x, s.y, s.turn + s.ang + (1 - q) * s.side * 0.9, q * s.size * (th.water ? 0.62 : 1.12));
      }
    }
    if (!grows) for (const [i, at, size] of this.#p.shape.flowers) {
      const v = this.#vines[i], q = v ? pop((t - v.from - v.takes * at - 0.35) / 0.9) : 0;
      if (q <= 0) continue;
      const [x, y] = v.steps[Math.floor(v.steps.length * at)];
      if (!th.day) lit(g, true, () => glow(g, x, y, 44 * size * q, th.glow, 0.5));
      lay(g, th.flower, x, y - (th.water ? 8 : 0), th.water ? (at - 0.5) * 0.8 : at * 9, size * q * (th.water ? 0.95 : 1));
    }
    this.#buttons.forEach((b, i) => {
      const { box, clip } = b;
      if (!box.w || (clip && (box.y + box.h < clip.y || box.y > clip.y + clip.h))) return;
      const piece = this.#pieceOf(b), since = piece >= 0 ? (this.#renewed ? (now - this.#renewed) / 1000 : t) : b.late >= 0 ? late : t;
      const q = pop((since - this.#comes(b, i, piece)) / (piece < 0 && b.late < 0 ? 0.8 : 0.7)) * (piece >= 0 ? clamp(c * 2.2 - 1.2) : 1);
      if (q <= 0) return;
      g.save();
      if (clip) {
        g.beginPath();
        g.rect(clip.x - 14, clip.y, clip.w + 28, clip.h);
        g.clip();
      }
      if ((b.e as HTMLButtonElement).disabled) g.globalAlpha = 0.45;
      paintButton(g, th, box, b.kind, b.feel, i, q);
      g.restore();
    });
    if (this.#p.paint?.(g, th, t, seconds)) moves = true;
    if (this.#sparks.paint(g, seconds, !th.day)) moves = true;
    return this.#falling(g, th, seconds) || moves;
  }
  /** Which button it is of its piece, so that they come one after the other. */
  #nth(b: Button, piece: number): number {
    return this.#buttons.filter((o) => o.box.w && this.#p.content.children[piece].contains(o.e)).indexOf(b);
  }
  /** The vines of a panel that grows out of a thing: first what passes behind it, then its shape is cut out, then the rest. */
  #growth(g: Brush, th: Theme, t: number, c: number, it: ReturnType<NonNullable<Parts['grows']>['it']>): void {
    if (it) glow(g, it.x, it.y - it.wide * 0.42, it.wide * 1.05, th.chosen, (th.day ? 0.85 : 0.6) * smooth(0, 0.5, t) * c);
    const upTo = (v: Vine) => Math.min(creep((t - v.from) / v.takes) * 1.02, v.main ? c * 1.05 : clamp(c * 1.8 - 0.8) * 1.02);
    const pass = (back: boolean) => {
      for (const v of this.#vines) {
        const part = upTo(v), here = (i: number) => (!!v.round && i < v.round.steps && v.round.behind(i)) === back;
        if (back && !v.round) continue;
        if (th.water) thread(g, v.steps, part, v.wide / 3, here);
        else stem(g, v.steps, part, v.wide, th.stem, here);
        for (const s of v.sprigs) {
          if (!here(Math.floor(s.at * v.steps.length)) || s.size < 0.01) continue;
          const q = pop((part - s.at) * 4) * clamp((part - s.at) * 30);
          if (q > 0) plant(g, th.leaves[s.kind], s.x, s.y, s.turn + s.ang + (1 - q) * s.side * 0.9, q * s.size * (th.water ? 0.62 : 1.12));
        }
      }
    };
    pass(true);
    if (it?.shape) {
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.drawImage(it.shape, it.box.x, it.box.y, it.box.w, it.box.h);
      g.restore();
    }
    pass(false);
    for (const v of this.#vines)
      for (const [at, size] of v.bloom ?? []) {
        const q = pop((t - v.from - v.takes * 0.9 * at) / 0.8) * clamp(c * 2.5 - 1.5), [x, y] = v.steps[Math.min(v.steps.length - 1, Math.floor(v.steps.length * at))];
        if (q <= 0) continue;
        if (!th.day) lit(g, true, () => glow(g, x, y, 42 * size * q, th.glow, 0.5));
        lay(g, th.flower, x, y - (th.water ? 7 * size : 0), th.water ? ((v.from * 9) % 1) - 0.5 : v.from * 9 + 1, size * q * (th.water ? 0.95 : 1));
      }
  }
  #falling(g: Brush, th: Theme, seconds: number): boolean {
    this.#falls = this.#falls.filter((f) => (f.age += seconds / 1.5) < 1);
    for (const f of this.#falls) {
      f.vy += 170 * seconds;
      f.vx *= 0.985;
      f.x += (f.vx + Math.sin(f.age * 11 + f.turn) * 34) * seconds;
      f.y += f.vy * seconds * 0.75;
      g.save();
      g.globalAlpha = Math.min(1, (1 - f.age) * 2.5);
      plant(g, th.leaves[f.kind], f.x, f.y, f.turn + Math.sin(f.age * 8) * 1.2, f.size * 1.3);
      g.restore();
    }
    return this.#falls.length > 0;
  }
  /** A button's glide from one state to the next. True while it moves. */
  #feel({ e, feel: s, box }: Button, seconds: number): boolean {
    if (!box.w) return false;
    let moves = false;
    const near = e.matches(':hover') || (e === document.activeElement && e.matches(':focus-visible'));
    for (const [what, to, quick] of [['near', near ? 1 : 0, 9], ['on', isOn(e) ? 1 : 0, 6], ['pressed', 0, 7]] as const) {
      if (Math.abs(s[what] - to) <= 0.004) s[what] = to;
      else {
        s[what] += (to - s[what]) * Math.min(1, seconds * quick);
        moves = true;
      }
    }
    if (near && !s.was) {
      s.spin += 2.2;
      this.#p.sounds.hover(this.#look, stepOf(e));
    }
    s.was = near;
    s.spin += (-s.sway * 80 - s.spin * 6) * seconds;
    s.sway += s.spin * seconds;
    if (Math.abs(s.sway) + Math.abs(s.spin) > 0.01) return true;
    s.sway = s.spin = 0;
    return moves;
  }
}
const isOn = (e: HTMLElement): boolean => e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-expanded') === 'true' || e.classList.contains('chosen');
/** The note of a button: its own, or by its place among the others of its part, so that neighbours differ. */
export function stepOf(e: HTMLElement): number {
  if (e.dataset.step) return Number(e.dataset.step);
  const all = [...(e.closest('[data-late]')?.querySelectorAll('[data-b]') ?? [])];
  return [1, 4, 7, 2, 6, 9][Math.max(0, all.indexOf(e)) % 6];
}
