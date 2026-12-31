// What is touched on wood: switches, sliders, drawers, planks that fold open, the bell and the jar. Each is an ordinary button or slider
// of the page with a small canvas of its own under it, so that it scrolls with the page, can be reached by keyboard, and is painted again
// only while something about it moves. Which kind it is, its markup says (`kindOf`).
import { clamp, glow, lerp, mix, plant, pop, see } from './paint.ts';
import type { Brush } from './paint.ts';
import { Loop, calm, fineness } from './panel.ts';
import { paintButton } from './pieces.ts';
import type { Kind } from './pieces.ts';
import type { Theme } from './themes.ts';
import { boardShape, grain, trace } from './tree-wood.ts';
import type { Outline, Tone } from './tree-wood.ts';

type Shape = Kind | 'opt' | 'switch' | 'bell' | 'jar' | 'slider' | 'drawer' | 'plank';
/** How it feels, each gliding: a hand near, pressed, on (with `past`: a switch goes a little past its end), and how far a slider is. */
type Feel = { near: number; pressed: number; on: number; past: number; sway: number; spin: number; value: number; was: boolean };
type Control = { e: HTMLElement; canvas: HTMLCanvasElement; kind: Shape; seed: number; sized: boolean; w: number; h: number; path: Outline; born: number; feel: Feel };
const ROUND = 24; // so much further out than the control may be painted

const TOUCHED = 'button, summary, .sl, label:has(input[type="checkbox"])';
function kindOf(e: HTMLElement): Shape {
  const is = (what: string): boolean => e.matches(what);
  if (e.dataset.p) return e.dataset.p as Shape;
  if (is('.sl')) return 'slider';
  if (is('.switch, label')) return 'switch';
  if (is('summary')) return 'plank';
  if (is('.bad')) return 'bad';
  return is('[aria-pressed]') ? 'opt' : is('.go, [type="submit"]') ? 'yes' : 'plain';
}
const isOn = (e: HTMLElement): boolean => ['aria-checked', 'aria-pressed', 'aria-expanded'].some((a) => e.getAttribute(a) === 'true') || (e.matches('summary') && (e.parentElement as HTMLDetailsElement).open) || !!e.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked;
const partOf = (e: HTMLElement): number => {
  const i = e.querySelector<HTMLInputElement>('input[type="range"]');
  return i ? (Number(i.value) - Number(i.min)) / (Number(i.max) - Number(i.min)) : 0;
};

export class WoodControls {
  #root: HTMLElement;
  #theme: Theme;
  #tone: Tone;
  #hover: (seed: number) => void;
  #all = new Map<HTMLElement, Control>();
  #seeds = 0;
  #loop = new Loop((now, seconds) => this.#frame(now, seconds));
  #sizes = new ResizeObserver((seen) => {
    for (const { target } of seen) {
      const c = this.#all.get(target as HTMLElement);
      if (c) c.sized = false;
    }
    this.wake();
  });
  #writes = new MutationObserver(() => this.scan());

  constructor(root: HTMLElement, theme: Theme, tone: Tone, hover: (seed: number) => void) {
    this.#root = root;
    this.#theme = theme;
    this.#tone = tone;
    this.#hover = hover;
    this.#writes.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-checked', 'aria-pressed', 'aria-expanded', 'open', 'hidden', 'disabled'] });
    for (const sign of ['pointerover', 'pointerout', 'focusin', 'focusout', 'input', 'change', 'pointerup'] as const) root.addEventListener(sign, () => this.wake());
    root.addEventListener('pointerdown', () => this.wake());
    root.addEventListener('click', (e) => {
      const c = this.#all.get((e.target as Element).closest<HTMLElement>(TOUCHED)!);
      if (!c) return;
      c.feel.pressed = 1;
      if (c.kind === 'bell' || c.kind === 'jar') c.feel.spin += 4;
      this.wake();
    });
  }
  /** It is on its way out: nothing of it is painted any more. */
  end(): void {
    this.#writes.disconnect();
    this.#sizes.disconnect();
    this.#all.clear();
  }
  wake(): void {
    this.#loop.wake();
  }
  /** Gives back a part of the page as it was lent: without what is painted. */
  release(part: HTMLElement): void {
    for (const e of part.querySelectorAll<HTMLElement>('.touch')) {
      const c = this.#all.get(e);
      if (!c) continue;
      c.canvas.remove();
      e.classList.remove('touch');
      this.#all.delete(e);
      this.#sizes.unobserve(e);
      if (c.kind === 'slider') e.replaceWith(...e.childNodes);
    }
  }
  /** Looks for what is new. `wait`: ms until it may appear. */
  scan(wait = 0): void {
    for (const slider of this.#root.querySelectorAll<HTMLInputElement>('input[type="range"]')) {
      if (slider.parentElement!.matches('.sl')) continue;
      const box = Object.assign(document.createElement('span'), { className: 'sl' });
      slider.replaceWith(box);
      box.append(slider);
    }
    let n = 0;
    for (const e of this.#root.querySelectorAll<HTMLElement>(TOUCHED)) {
      const known = this.#all.get(e);
      if (known?.canvas.parentElement === e) continue;
      if (known) { // somebody has written other words into it
        e.prepend(known.canvas);
        continue;
      }
      const canvas = Object.assign(document.createElement('canvas'), { className: 'painted' });
      canvas.setAttribute('aria-hidden', 'true');
      e.classList.add('touch');
      e.prepend(canvas);
      const shown = e.offsetWidth > 0, on = isOn(e) ? 1 : 0;
      this.#all.set(e, { e, canvas, kind: kindOf(e), seed: this.#seeds++, sized: false, w: 0, h: 0, path: [], born: calm.matches ? -1e6 : performance.now() + wait + (shown ? Math.min(n++, 26) * 30 : 0), feel: { near: 0, pressed: 0, on, past: 0, sway: 0, spin: 0, value: partOf(e), was: false } });
      this.#sizes.observe(e);
    }
    this.wake();
  }

  #frame(now: number, seconds: number): boolean {
    let moves = false;
    for (const c of this.#all.values()) {
      if (!c.e.isConnected) {
        this.#all.delete(c.e);
        this.#sizes.unobserve(c.e);
        continue;
      }
      const w = c.e.offsetWidth, h = c.e.offsetHeight;
      if (!w) continue;
      const felt = this.#feel(c, seconds), age = (now - c.born) / 500;
      if (!felt && c.sized && c.w === w && c.h === h && age > 1.1) continue;
      if (felt || age <= 1.1) moves = true;
      this.#paint(c, w, h, pop(age), clamp(age * 2.5));
    }
    return moves;
  }
  /** Glides from one state to the next. True while it does. */
  #feel({ e, feel: s, seed }: Control, seconds: number): boolean {
    const near = !e.closest('[inert]') && !e.matches(':disabled') && (e.matches(':hover') || e.matches(':focus-visible') || !!e.querySelector(':focus-visible')), held = e.matches('.sl:active');
    let moves = false;
    for (const [what, to, quick] of [['near', near ? 1 : 0, 9], ['pressed', held ? 1 : 0, held ? 14 : 7], ['value', partOf(e), 18]] as const) {
      if (s[what] === to) continue;
      s[what] = Math.abs(s[what] - to) > 0.003 ? s[what] + (to - s[what]) * Math.min(1, seconds * quick) : to;
      moves = true;
    }
    const on = isOn(e) ? 1 : 0;
    if (s.on !== on || s.past) {
      s.past += ((on - s.on) * 260 - s.past * 21) * seconds;
      s.on += s.past * seconds;
      if (Math.abs(s.on - on) < 0.004 && Math.abs(s.past) < 0.05) (s.on = on), (s.past = 0);
      moves = true;
    }
    if (near && !s.was) {
      s.spin += 2.2;
      this.#hover(seed);
    }
    s.was = near;
    if (s.sway || s.spin) {
      s.spin += (-s.sway * 80 - s.spin * 6) * seconds;
      s.sway += s.spin * seconds;
      if (Math.abs(s.sway) + Math.abs(s.spin) < 0.01) s.sway = s.spin = 0;
      moves = true;
    }
    return moves;
  }
  #paint(c: Control, w: number, h: number, size: number, seen: number): void {
    const k = fineness();
    if (!c.sized || c.w !== w || c.h !== h) {
      Object.assign(c, { sized: true, w, h, path: boardShape(0, 0, w, h, 0.8) });
      c.canvas.width = Math.ceil((w + 2 * ROUND) * k);
      c.canvas.height = Math.ceil((h + 2 * ROUND) * k);
      Object.assign(c.canvas.style, { left: `${-ROUND}px`, top: `${-ROUND}px`, width: `${w + 2 * ROUND}px`, height: `${h + 2 * ROUND}px` });
    }
    const g = c.canvas.getContext('2d')!, z = 0.7 + 0.3 * size;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.canvas.width, c.canvas.height);
    if (size <= 0) return;
    c.canvas.style.opacity = String(seen);
    g.setTransform(k * z, 0, 0, k * z, k * (ROUND + (w * (1 - z)) / 2), k * (ROUND + (h * (1 - z)) / 2));
    g.save();
    const { feel: s, kind } = c, low = h < 60 ? 0.72 : 0.95;
    if (kind === 'switch' || kind === 'bell' || kind === 'jar') {
      if (s.near > 0.01) {
        g.fillStyle = `rgba(255,220,168,${0.12 * s.near})`;
        g.beginPath();
        g.roundRect(-10, -3, w + 16, h + 6, 16);
        g.fill();
      }
      this.#switch(g, w - 58, h / 2 - 13, s);
      g.translate(36 * low, h / 2 - 2);
      g.scale(low, low);
      if (kind === 'bell') bell(g, this.#theme, clamp(s.on), s.sway);
      if (kind === 'jar') jar(g, clamp(s.on), s.sway);
    } else if (kind === 'slider') this.#slider(g, c);
    else if (kind === 'drawer') this.#drawer(g, c);
    else if (kind === 'plank') this.#plank(g, c);
    else paintButton(g, this.#theme, { x: 0, y: 0, w, h }, kind === 'opt' ? (s.on > 0.5 ? 'yes' : 'plain') : kind, s, c.seed, 1);
    g.restore();
  }

  #switch(g: Brush, x: number, y: number, s: Feel): void {
    const on = clamp(s.on), leaves = this.#theme.leaves;
    groove(g, x, y, 54, 26);
    if (on > 0.01) {
      g.save();
      g.globalAlpha = on;
      const light = g.createLinearGradient(x, 0, x + 54, 0);
      light.addColorStop(0, 'rgba(120,150,62,.75)');
      light.addColorStop(1, 'rgba(222,170,76,.7)');
      g.fillStyle = light;
      g.beginPath();
      g.roundRect(x + 1, y + 1, 52, 24, 12);
      g.fill();
      g.restore();
      plant(g, leaves[0], x + 7, y + 7, -0.75 + s.sway * 0.6, 0.42 * pop(on)); // two leaves grow at its end while it is on
      plant(g, leaves[2], x + 13, y + 3, -0.15 + s.sway * 0.6, 0.34 * pop(on));
    }
    bead(g, x + 13 + 28 * s.on, y + 13, 10.5 + s.near * 0.6 - s.pressed * 1.2, on, s.near);
  }
  /** A vine grows along the groove as far as the setting goes. The small light under it is where it stands at the beginning. */
  #slider(g: Brush, { e, w, feel: s }: Control): void {
    const left = 11, right = w - 11, y = 15, x = lerp(left, right, clamp(s.value)), start = e.querySelector('input')?.dataset.start, bend = (u: number) => y + Math.sin(u * 0.085) * 2.7;
    groove(g, left - 6, y - 4.5, right - left + 12, 9);
    if (start !== undefined) {
      g.fillStyle = 'rgba(255,220,168,.75)';
      g.beginPath();
      g.arc(lerp(left, right, Number(start)), y + 13, 2.1, 0, Math.PI * 2);
      g.fill();
    }
    g.lineCap = 'round';
    for (const [colour, wide, up] of [[this.#theme.stem[0], 3.4, 0], [this.#theme.stem[1], 1.4, -0.6]] as const) {
      g.strokeStyle = colour;
      g.lineWidth = wide;
      g.beginPath();
      for (let u = left; u <= x; u += 4) g.lineTo(u, bend(u) + up);
      g.stroke();
    }
    for (let i = 0, u = left + 7; u < x - 6; i++, u += 17 + ((i * 7) % 5) * 2) {
      const side = i % 2 ? 1 : -1;
      plant(g, this.#theme.leaves[i % 3], u, bend(u), side > 0 ? 2.2 + s.sway * 0.5 : 0.55 - s.sway * 0.5, (0.3 + ((i * 3) % 4) * 0.045) * pop(clamp((x - u - 5) / 26)));
    }
    bead(g, x, y, 9.5 + s.near * 0.8 + s.pressed * 1.5, 1, s.near * 0.6 + s.pressed * 0.8);
  }
  /** The front of a drawer. Under the hand it comes out a little; open, it stands out, and light falls from behind it. */
  #drawer(g: Brush, { w, h, seed, feel: s }: Control): void {
    const tone = this.#tone, out = s.near * 0.35 + s.on, warm = 0.16 * s.near + 0.24 * clamp(s.on), front = () => (g.beginPath(), g.roundRect(0, 0, w, h, [9, 8, 11, 10]));
    groove(g, -1, -2 - s.on * 6, w + 2, h * 0.6);
    if (s.on > 0.02) {
      g.save();
      g.globalCompositeOperation = 'screen';
      glow(g, w / 2, -3, w * 0.62, '#ffb45c', 0.75 * s.on);
      g.restore();
    }
    g.save();
    g.shadowColor = 'rgba(10,4,2,.75)';
    g.shadowBlur = 6 + out * 11;
    g.shadowOffsetY = 2 + out * 7;
    const wood = g.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, mix(mix(tone.bark[0], tone.plank[1], 0.35), '#ffd9a0', warm));
    wood.addColorStop(1, mix(tone.bark[1], '#ffc27a', warm * 0.6));
    g.fillStyle = wood;
    front();
    g.fill();
    g.restore();
    g.save();
    front();
    g.clip();
    grain(g, 0, 0, w, h, seed + 3, 13);
    g.restore();
    g.lineWidth = 1.1;
    for (const [colour, inside] of [['rgba(30,14,6,.42)', 5], ['rgba(255,226,182,.2)', 6]] as const) {
      g.strokeStyle = colour;
      g.beginPath();
      g.roundRect(inside, inside, w - 2 * inside, h - 2 * inside, 6);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,234,198,.5)';
    g.beginPath();
    g.moveTo(8, 1);
    g.lineTo(w - 8, 1);
    g.stroke();
    knob(g, w / 2, h - (h < 60 ? 6 : 9), (h < 60 ? 4.2 : 6) + s.near * 0.6);
  }
  /** A small shelf that folds open; leaves grow at its corners once it is. */
  #plank(g: Brush, { w, h, path, seed, feel: s }: Control): void {
    const tone = this.#tone, warm = 0.14 * s.near + 0.12 * clamp(s.on), grown = pop(clamp(s.on)), [a, b, c] = this.#theme.leaves;
    g.save();
    g.shadowColor = 'rgba(10,4,2,.6)';
    g.shadowBlur = 7;
    g.shadowOffsetY = 3;
    const wood = g.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, mix(mix(tone.plank[1], tone.bark[1], 0.3), '#ffd9a0', warm));
    wood.addColorStop(1, mix(tone.plank[0], '#ffc27a', warm * 0.5));
    g.fillStyle = wood;
    trace(g, path);
    g.fill();
    g.restore();
    g.save();
    trace(g, path);
    g.clip();
    grain(g, 0, 0, w, h, seed + 5, h / 3.5);
    g.restore();
    trace(g, path);
    g.strokeStyle = see(tone.edge, 0.55 + s.near * 0.4);
    g.lineWidth = 1.2;
    g.stroke();
    plant(g, a, w - 4, 5, 0.85 + s.sway, 0.5 * grown);
    plant(g, c, w - 13, 2, 0.25 + s.sway, 0.44 * grown);
    plant(g, b, 3, h - 4, -2.2 - s.sway, 0.4 * grown);
  }
}

/** A groove cut into the wood: dark, with light on its lower edge. */
function groove(g: Brush, x: number, y: number, w: number, h: number): void {
  const dark = g.createLinearGradient(0, y, 0, y + h);
  dark.addColorStop(0, '#120703');
  dark.addColorStop(1, '#3a2012');
  for (const [down, fill] of [[1.4, 'rgba(255,220,168,.34)'], [0, dark]] as const) {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x, y + down, w, h, h / 2);
    g.fill();
  }
}
function ball(g: Brush, x: number, y: number, r: number, colours: readonly [string, string, string]): void {
  g.save();
  g.shadowColor = 'rgba(12,5,2,.7)';
  g.shadowBlur = 5;
  g.shadowOffsetY = 2;
  const body = g.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r * 1.05);
  colours.forEach((c, i) => body.addColorStop(i / 2, c));
  g.fillStyle = body;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
/** The bead that runs in a groove: dull wood while off, amber with a light in it while on. */
function bead(g: Brush, x: number, y: number, r: number, on: number, near: number): void {
  if (on > 0.01) {
    g.save();
    g.globalCompositeOperation = 'screen';
    glow(g, x, y, r * (2.6 + near * 0.7), '#ffbe6a', on * (0.5 + near * 0.35));
    g.restore();
  }
  ball(g, x, y, r, [mix('#d9b184', '#fffdf0', on), mix('#a3754a', '#ffd98a', on), mix('#5e3b22', '#dc8a32', on)]);
  g.strokeStyle = 'rgba(255,246,222,.6)';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(x, y, r - 1.6, -2.6, -0.9);
  g.stroke();
}
/** The brass knob of a drawer. */
export const knob = (g: Brush, x: number, y: number, r: number): void => ball(g, x, y, r, ['#fff6d4', '#efbf62', '#8a5520']);

/** A harebell that nods while there is sound, and hangs its head, shut and pale, while there is none (`asleep` from 0 to 1). */
function bell(g: Brush, th: Theme, asleep: number, sway: number): void {
  const awake = 1 - asleep, ring = sway * 0.9 * awake, x = lerp(9, 14, asleep), y = lerp(-15, -5, asleep), w = lerp(15, 8.5, asleep), h = lerp(27, 25, asleep);
  if (awake > 0.02) {
    g.save();
    g.globalCompositeOperation = 'screen';
    glow(g, 6, 4, 36, '#b9a4ff', 0.4 * awake);
    g.restore();
  }
  g.lineCap = 'round';
  for (const [colour, wide] of [['#3f5a2a', 3], ['#a8c56a', 1.2]] as const) {
    g.strokeStyle = colour;
    g.lineWidth = wide;
    g.beginPath();
    g.moveTo(-15, 28);
    g.bezierCurveTo(-17, 4, -10, -22, 1, -22);
    g.quadraticCurveTo(x - 1, -22, x, y);
    g.stroke();
  }
  plant(g, th.leaves[2], -15, 18, -0.9 + ring * 0.3, 0.55);
  plant(g, th.leaves[2], -14, 8, 0.8 + ring * 0.3, 0.46);
  g.save();
  g.translate(x, y);
  g.rotate(ring + lerp(-0.08, 0.05, asleep));
  if (awake > 0.05) {
    g.strokeStyle = '#ffe9a8';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, h * 0.5);
    g.lineTo(-ring * 8, h + 3 * awake);
    g.stroke();
    g.fillStyle = '#ffd877';
    g.beginPath();
    g.arc(-ring * 8, h + 4 * awake, 2.6 * awake, 0, Math.PI * 2);
    g.fill();
  }
  const body = g.createLinearGradient(-w, 0, w, h), pale = ['#b9b3c4', '#857e96', '#554f66'];
  ['#e9e2ff', '#9a86ea', '#5b48b4'].forEach((c, i) => body.addColorStop([0, 0.45, 1][i], mix(c, pale[i], asleep * 0.8)));
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(0, -1);
  g.bezierCurveTo(w * 0.95, 0, w * 0.72, h * 0.58, w, h * 0.88);
  g.quadraticCurveTo(w * 0.8, h * 0.8, w * 0.5, h * 1.04);
  g.quadraticCurveTo(w * 0.22, h * 0.84, 0, h * 1.08);
  g.quadraticCurveTo(-w * 0.22, h * 0.84, -w * 0.5, h * 1.04);
  g.quadraticCurveTo(-w * 0.8, h * 0.8, -w, h * 0.88);
  g.bezierCurveTo(-w * 0.72, h * 0.58, -w * 0.95, 0, 0, -1);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.lineWidth = 0.8;
  for (const q of [-0.42, 0, 0.42]) {
    g.beginPath();
    g.moveTo(q * 3, 2);
    g.quadraticCurveTo(q * w * 1.3, h * 0.5, q * w, h * 0.9);
    g.stroke();
  }
  g.fillStyle = '#5f8238';
  g.beginPath();
  g.ellipse(0, 0, 4.6, 3, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
/** A jar of sparks: they float and shine while the shop takes them, and lie at the bottom while it does not. */
function jar(g: Brush, on: number, sway: number): void {
  const glass = () => {
    g.beginPath();
    g.moveTo(-11, -16);
    g.bezierCurveTo(-12, -9, -20, -9, -20, 2);
    g.lineTo(-19, 21);
    g.quadraticCurveTo(-18, 27, -12, 27);
    g.lineTo(12, 27);
    g.quadraticCurveTo(18, 27, 19, 21);
    g.lineTo(20, 2);
    g.bezierCurveTo(20, -9, 12, -9, 11, -16);
    g.closePath();
  };
  g.save();
  g.rotate(sway * 0.12);
  if (on > 0.02) {
    g.save();
    g.globalCompositeOperation = 'screen';
    glow(g, 0, 4, 40, '#ffc35c', 0.55 * on);
    g.restore();
  }
  g.fillStyle = 'rgba(190,226,226,.2)';
  glass();
  g.fill();
  for (const [x, y, r, turn, floor] of [[-7, 13, 7, 0.2, 20], [7, 5, 7.5, -0.3, 21], [-2, -3, 6, 0.5, 18.5], [9, 16, 5, 0.9, 22]] as const) star(g, x + sway * 3 * on, lerp(floor, y, on), r, turn + sway * on, on);
  const shine = g.createLinearGradient(-20, 0, 20, 0);
  for (const [at, much] of [[0, 0.38], [0.25, 0.04], [0.8, 0.02], [1, 0.26]]) shine.addColorStop(at, `rgba(255,255,255,${much})`);
  g.fillStyle = shine;
  glass();
  g.fill();
  g.strokeStyle = 'rgba(240,252,250,.75)';
  g.lineWidth = 1.3;
  g.stroke();
  g.translate(0, -17 - (1 - on) * 4);
  g.rotate((1 - on) * -0.28); // its cork
  const cork = g.createLinearGradient(0, -9, 0, 2);
  cork.addColorStop(0, '#e6b67c');
  cork.addColorStop(1, '#93602f');
  g.fillStyle = cork;
  g.beginPath();
  g.roundRect(-13, -8, 26, 9, 3.5);
  g.fill();
  g.strokeStyle = 'rgba(60,30,10,.5)';
  g.stroke();
  g.restore();
}
function star(g: Brush, x: number, y: number, r: number, turn: number, on: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 ? r * 0.5 : r;
    g.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  g.closePath();
  g.lineJoin = 'round';
  g.fillStyle = mix('#8d7f6c', '#ffcf4e', on);
  g.strokeStyle = mix('#5d5144', '#a5651a', on);
  g.lineWidth = 1.3;
  g.stroke();
  g.fill();
  g.restore();
}
