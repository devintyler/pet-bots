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
import { Sparks, clamp, glow, lay, lit, plant, pop, push, smooth, sprigs, stem, swing, thread, way } from './paint.ts';
import type { Brush, Spot, Sprig, Step, Sway } from './paint.ts';
import { paintButton } from './pieces.ts';
import type { Box, Feel, Kind } from './pieces.ts';
import type { UiSounds } from './sound.ts';
import { LOOKS, themeOf } from './themes.ts';
import type { LookName, Theme } from './themes.ts';

/** A vine through `points`, with a leaf about every `every` steps. It begins to grow after `from` seconds and `takes` so many. */
export type Vine = { points: readonly Spot[]; every: number; wide: number; from: number; takes: number };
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
  /** What lies under everything it paints, if it stands on something of its own (the wood of tree-card.ts). */
  wood?: HTMLElement;
  sounds: UiSounds;
  /** How much of the screen it may need, from the left. */
  reach: number;
  /** Everything has been measured again. */
  laid?: () => void;
  /** Something in it was changed, by whomever. */
  changed?: () => void;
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
const FADES = 240; // ms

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
  #hand = { x: 0, y: 0 };

  constructor(parts: Parts) {
    this.#p = parts;
    this.#under.setAttribute('aria-hidden', 'true');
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
    this.#fit();
    this.relay();
    this.#begun = performance.now() - (calm.matches ? 20_000 : 0);
    this.#partBegun = this.#begun;
    if (!calm.matches) {
      // The words come out of a blur, in their place from the start: glass and buttons are painted where the words are measured, so
      // words that slid in would drag those along, and all of it would jump when they arrive (B33).
      [...this.#p.content.children].forEach((e, i) => e.animate([{ opacity: 0, filter: 'blur(5px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 700, delay: 750 + i * 110, fill: 'backwards', easing: 'cubic-bezier(.2,.7,.2,1)' }));
      this.#glassComes();
    }
    if (!quiet) this.#p.sounds.open(look);
  }
  #glassComes(): void {
    const water = this.#look === 'cave';
    [...this.#glass.children].forEach((e, i) => e.animate(
      water ? [{ opacity: 0, scale: 0.3, borderRadius: '50%' }, { opacity: 1, scale: 1.03, offset: 0.7 }, { opacity: 1, scale: 1 }] : [{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }],
      { duration: 850, delay: e.classList.contains('veil') ? 80 : 350 + i * 120, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.3,1)' }));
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
    const ghost = this.#p.host.cloneNode(true) as HTMLElement, fade = [{ opacity: 1 }, { opacity: 0 }];
    ghost.removeAttribute('id');
    ghost.inert = true;
    ghost.style.pointerEvents = 'none';
    this.#p.host.after(ghost); // after it: whoever looks for an id finds the real one first
    this.#ghost = ghost;
    ghost.animate(fade, { duration: FADES, fill: 'forwards' }).onfinish = () => ghost.remove();
    this.#under.animate(fade, FADES).onfinish = () => (this.#under.hidden = !this.#open);
  }
  /**
   * A part of it has opened: it comes in, and its buttons one after the other. Everything else stays as it is. `wait`: seconds in
   * which it moves to its place by itself; only then are its buttons painted, where they are then.
   */
  part(e: HTMLElement, wait = 0): void {
    this.#partBegun = performance.now() + (calm.matches ? -20_000 : wait * 1000);
    this.relay();
    if (calm.matches) return;
    if (wait) return void setTimeout(() => this.relay(), wait * 1000 + 120);
    e.animate([{ opacity: 0, filter: 'blur(4px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 480, delay: 120, fill: 'backwards', easing: 'ease-out' });
    this.#seen(e).forEach((b, i) => void b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: 140 + Math.min(i, 8) * GAP * 1000, fill: 'backwards' }));
    this.#glass.lastElementChild?.animate([{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.1)' });
  }

  // ---- where everything is ----
  #fit(): void {
    sized(this.#canvas, Math.min(innerWidth, this.#p.reach), innerHeight);
  }
  #seen(within: ParentNode): HTMLElement[] {
    return [...within.querySelectorAll<HTMLElement>('[data-b]')].filter((e) => e.offsetWidth > 0);
  }
  /** Looks where everything is, and lets glass, vines and buttons follow. */
  relay(): void {
    if (!this.#open) return;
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
      const steps = way(v.points), grown = sprigs(steps, i * 7 + 3, Math.round(v.every * sparse));
      grown.forEach((s, k) => {
        const old = before[i]?.sprigs[k];
        if (old) [s.ang, s.vel] = [old.ang, old.vel]; // it goes on swaying
      });
      return { ...v, steps, sprigs: grown };
    });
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
  *#sways(): Iterable<Sway> {
    for (const v of this.#vines) yield* v.sprigs;
  }
  /** The mouse goes by: only leaves that are really near feel it, so moving it about the home costs nothing here. */
  #passes(e: PointerEvent): void {
    const dx = e.clientX - this.#hand.x, far = Math.hypot(dx, e.clientY - this.#hand.y);
    if (!this.#open || far < 5) return;
    this.#hand = { x: e.clientX, y: e.clientY };
    if (e.clientX > this.#p.reach || performance.now() - this.#begun < 2600) return;
    const n = push(this.#sways(), e.clientX, e.clientY, 48, Math.sign(dx) * Math.min(26, far) * 0.085);
    if (n > 1) this.#p.sounds.leaves(this.#look);
    if (n) this.wake();
  }

  // ---- a picture ----
  #frame(now: number, seconds: number): boolean {
    if (!this.#open) return false;
    const t = (now - this.#begun) / 1000, late = (now - this.#partBegun) / 1000, th = this.theme;
    let moves = t < GROWN || late < 1.5;
    for (const s of this.#sways()) if (swing(s, seconds)) moves = true;
    for (const b of this.#buttons) if (this.#feel(b, seconds)) moves = true;
    const g = this.#canvas.getContext('2d')!, k = fineness();
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
    for (const v of this.#vines) {
      const part = smooth(0, 1, (t - v.from) / v.takes);
      if (th.water) thread(g, v.steps, part * 1.02);
      else stem(g, v.steps, part * 1.02, v.wide, th.stem);
      for (const s of v.sprigs) {
        const q = pop((part - s.at) * 4);
        if (q > 0) plant(g, th.leaves[s.kind], s.x, s.y, s.turn + s.ang + (1 - q) * s.side * 0.9, q * s.size * (th.water ? 0.62 : 1.12));
      }
    }
    for (const [i, at, size] of this.#p.shape.flowers) {
      const v = this.#vines[i], q = v ? pop((t - v.from - v.takes * at - 0.35) / 0.9) : 0;
      if (q <= 0) continue;
      const [x, y] = v.steps[Math.floor(v.steps.length * at)];
      if (!th.day) lit(g, true, () => glow(g, x, y, 44 * size * q, th.glow, 0.5));
      lay(g, th.flower, x, y - (th.water ? 8 : 0), th.water ? (at - 0.5) * 0.8 : at * 9, size * q * (th.water ? 0.95 : 1));
    }
    this.#buttons.forEach((b, i) => {
      const { box, clip } = b;
      if (!box.w || (clip && (box.y + box.h < clip.y || box.y > clip.y + clip.h))) return;
      const q = b.late >= 0 ? pop((late - 0.1 - Math.min(b.late, 8) * GAP) / 0.7) : pop((t - 0.85 - Math.min(i, 12) * 0.07) / 0.8);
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
    return moves;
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
