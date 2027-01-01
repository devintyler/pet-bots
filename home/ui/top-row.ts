// The buttons at the top of a wide screen, in two finished looks. `hangs` (the one that is used): a twig along the top, in a little
// mist like the faces at the bottom, and from it hangs a small thing for each button, with its word under it. `glass` (`?top=b` in the
// address): the buttons of the vine cards, with a drawn sign. And "Say to all" among the faces, to match.
//
// The buttons are those of index.html, which others fill and listen to (together.ts, shop.ts, album.ts). Here one only looks where
// they are and paints on a canvas behind them. A phone has a bar at the foot instead (phone-bar.ts).
import { HANGINGS, HANGS_AT, hanging, trumpet } from './hangings.ts';
import type { Hanging } from './hangings.ts';
import { Passing, Sparks, clamp, dice, glow, lit, plant, push, sheet, smooth, sprigs, stem, swing, thread, way } from './paint.ts';
import type { Brush, Sheet, Sprig, Step, Sway } from './paint.ts';
import { Loop, WATCHED, boxOf, calm, fineness, really, sized } from './panel.ts';
import { paintButton } from './pieces.ts';
import type { Box, Feel } from './pieces.ts';
import type { UiSounds } from './sound.ts';
import { LOOKS, themeOf } from './themes.ts';
import type { LookName, Theme } from './themes.ts';

export type TopLook = 'hangs' | 'glass';
type Button = { e: HTMLElement; is: Hanging; box: Box; feel: Feel & { spin: number; was: boolean }; hangs: Sway };

const LEFT = 190, RIGHT = 30, TALL = 124; // so far does the canvas reach past the buttons, and down
const MIST: Record<LookName, string> = { day: 'rgba(248,250,238,.9)', night: 'rgba(16,40,64,.84)', cave: 'rgba(15,56,78,.84)', nook: 'rgba(50,28,13,.88)', 'nook-day': 'rgba(50,28,13,.88)' };
/** The step of the scale of each button; the look b shows these signs, drawn with one line in 20 x 20. */
const STEPS: Record<Hanging, number> = { 'shop-open': 4, friends: 2, 'basket-open': 1, 'album-open': 3, 'sit-back': 0, look: 5 };
const SIGNS: Record<Hanging, string> = {
  'shop-open': 'M10 2.500l2.300 4.900 5.300.7-3.900 3.700 1 5.300L10 14.500l-4.700 2.600 1-5.300L2.400 8.100l5.300-.7z',
  friends: 'M10 16.500C5 12.800 2.500 10.300 2.500 7.300 2.500 5.200 4 3.700 6 3.700c1.700 0 3.200 1 4 2.600.8-1.600 2.300-2.600 4-2.600 2 0 3.500 1.500 3.500 3.600 0 3-2.500 5.500-7.500 9.200z',
  'basket-open': 'M2.500 8.500h15M4 8.500l1.500 8h9l1.500-8M6 8.500C6 1 14 1 14 8.500M8 11v3M12 11v3',
  'album-open': 'M5 3h10.500v14H5a1.500 1.500 0 0 1-1.500-1.500v-11A1.500 1.500 0 0 1 5 3zM6.500 3v14M11 7.200v5M8.700 8.400l4.600 2.600M13.300 8.400l-4.600 2.600',
  'sit-back': 'M2 5c2 9 14 9 16 0M2 5l-.5-2M18 5l.5-2M5.500 9.500l1-2.500M10 11.500V8.500M14.500 9.500l-1-2.500M6 16h8',
  look: 'M4 3.500h12v12H4zM4 7.500h12M4 11.500h12M9 5.500h2M9 9.500h2M9 13.500h2M5.500 15.500V17M14.500 15.500V17',
};
const signs = new Map<Hanging, Path2D>();

export class TopRow {
  #host: HTMLElement;
  #sounds: UiSounds;
  #style: TopLook;
  #canvas = Object.assign(document.createElement('canvas'), { className: 'top-canvas' });
  #on = false;
  #look: LookName | null = null;
  #buttons: Button[] = [];
  #wide = 0;
  #twig: { steps: Step[]; sprigs: Sprig[] } | null = null;
  #mist: { key: string; sheet: Sheet } | null = null;
  #sparks = new Sparks();
  #passing = new Passing();
  #hand = { x: 0, y: 0 };
  #loop = new Loop((_, seconds) => this.#frame(seconds));

  constructor(host: HTMLElement, sounds: UiSounds, style: TopLook) {
    [this.#host, this.#sounds, this.#style] = [host, sounds, style];
    this.#canvas.setAttribute('aria-hidden', 'true');
    this.#buttons = HANGINGS.map((is) => ({ e: document.getElementById(is)!, is, box: { x: 0, y: 0, w: 0, h: 0 }, feel: { near: 0, pressed: 0, on: 0, sway: 0, spin: 0, was: false }, hangs: { x: 0, y: 0, ang: 0, vel: 0 } }));
    new ResizeObserver(() => this.relay()).observe(host);
    new MutationObserver((records) => records.some((r) => really(r) && r.target !== host) && this.relay()).observe(host, WATCHED);
    for (const sign of ['pointerover', 'pointerout', 'focusin', 'focusout'] as const) host.addEventListener(sign, () => this.#loop.wake());
    host.addEventListener('click', (e) => this.#clicked(e));
    addEventListener('pointermove', (e) => this.#passes(e), { passive: true });
  }
  arrange(on: boolean): void {
    this.#on = on;
    this.#host.classList.toggle('grown-top', on);
    this.#host.classList.toggle(this.#style, on);
    on ? this.#host.prepend(this.#canvas) : this.#canvas.remove();
    this.relay();
  }
  look(look: LookName): void {
    if (look === this.#look) return;
    this.#look = look;
    this.#host.classList.remove(...LOOKS);
    this.#host.classList.add(look);
    this.#loop.wake();
  }
  relay(): void {
    if (!this.#on) return;
    const o = boxOf(this.#host), wide = Math.round(o.w + LEFT + RIGHT);
    for (const b of this.#buttons) {
      const r = boxOf(b.e);
      b.box = { ...r, x: r.x - o.x + LEFT, y: r.y - o.y };
      [b.hangs.x, b.hangs.y] = [b.box.x + b.box.w / 2, 30];
    }
    const album = this.#buttons.find((b) => b.is === 'album-open')!.box; // what stays while one sits back and there is something new in it (panels.css)
    this.#canvas.style.setProperty('--album', `inset(0 ${(wide - album.x - album.w - 8).toFixed(0)}px 0 ${(album.x - 8).toFixed(0)}px)`);
    if (wide !== this.#wide) {
      this.#wide = wide;
      sized(this.#canvas, wide, TALL);
      const points = [[wide + 12, 1], [wide - 60, 9], [wide - 190, 4], [wide - 330, 10], [wide - 450, 5], [LEFT + 10, 10], [LEFT - 50, 5], [LEFT - 92, 17]] as const;
      const steps = way(points.filter(([x], i) => i > 4 || x > LEFT + 40));
      this.#twig = { steps, sprigs: sprigs(steps, 11, 9, 0.62) };
    }
    this.#loop.wake();
  }

  // ---- hands ----
  #clicked(e: MouseEvent): void {
    const b = (e.target as Element).closest('button'), mine = this.#buttons.find((x) => x.e === b);
    if (!this.#on || !this.#look || !mine) return;
    mine.feel.pressed = 1;
    mine.hangs.vel += 3.4;
    if (mine.is === 'sit-back') this.#sounds.follow(this.#look, mine.e.getAttribute('aria-pressed') === 'true'); // the others open something, which sounds by itself
    if (!calm.matches) this.#sparks.add(mine.box.x + mine.box.w / 2, this.#style === 'hangs' ? 34 : mine.box.y + mine.box.h / 2, 10, 38, themeOf(this.#look).sparks);
    this.#loop.wake();
  }
  #passes(e: PointerEvent): void {
    if (!this.#on || !this.#look || !this.#twig || this.#style !== 'hangs' || e.clientY > 60) return;
    const o = boxOf(this.#host), x = e.clientX - o.x + LEFT, y = e.clientY - o.y, dx = e.clientX - this.#hand.x, far = Math.hypot(dx, e.clientY - this.#hand.y);
    if (x < 0 || far < 5) return;
    this.#hand = { x: e.clientX, y: e.clientY };
    const much = Math.sign(dx) * Math.min(26, far) * 0.085, leaves = this.#twig.sprigs;
    let n = push(leaves, x, y, 40, much);
    if (!calm.matches) n += push(this.#buttons.filter((b) => b.box.w).map((b) => b.hangs), x, y, 34, -much * 0.8);
    if (this.#passing.over(leaves, x, y)) this.#sounds.leaves(this.#look);
    if (n) this.#loop.wake();
  }

  // ---- a picture ----
  #frame(seconds: number): boolean {
    if (!this.#on || !this.#look) return false;
    const th = themeOf(this.#look), g = this.#canvas.getContext('2d')!, k = fineness();
    let moves = false;
    for (const b of this.#buttons) if (this.#feel(b, seconds)) moves = true;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, this.#wide, TALL);
    if (this.#style === 'hangs') moves = this.#hanging(g, th, seconds) || moves;
    else
      this.#buttons.forEach(({ is, box, feel }, i) => {
        if (!box.w) return;
        if (!th.day) { // here no pane lies under the glass, and the home may be bright behind it
          g.fillStyle = MIST[this.#look!];
          g.beginPath();
          g.roundRect(box.x, box.y, box.w, box.h, box.h / 2);
          g.fill();
        }
        paintButton(g, th, box, 'plain', feel, i, 1);
        g.save();
        g.translate(box.x + 15, box.y + box.h / 2 - 10 + feel.pressed);
        g.strokeStyle = getComputedStyle(this.#host).getPropertyValue('--ink');
        g.lineWidth = 1.5;
        g.lineCap = g.lineJoin = 'round';
        if (!signs.has(is)) signs.set(is, new Path2D(SIGNS[is]));
        g.stroke(signs.get(is)!);
        g.restore();
      });
    return this.#sparks.paint(g, seconds, !th.day) || moves;
  }
  #hanging(g: Brush, th: Theme, seconds: number): boolean {
    const { steps, sprigs: leaves } = this.#twig!;
    let moves = false;
    g.drawImage(this.#mistIn(this.#look!), 0, 0, this.#wide, TALL);
    for (const { box, feel } of this.#buttons) if (box.w) lit(g, !th.day, () => glow(g, box.x + box.w / 2, 34, 30 + 14 * feel.on, th.chosen, feel.near * 0.45 + feel.on * 0.75));
    for (const b of this.#buttons) {
      if (swing(b.hangs, seconds)) moves = true;
      if (!b.box.w) continue;
      const s = hanging(b.is, th), x = b.box.x + b.box.w / 2, size = 1 + b.feel.near * 0.07 - b.feel.pressed * 0.08;
      g.save();
      g.translate(x, 6);
      g.rotate(clamp(b.hangs.ang, -0.5, 0.5) * 0.5);
      g.scale(size, size);
      g.shadowColor = th.day ? 'rgba(60,70,40,.35)' : 'rgba(2,8,16,.5)';
      g.shadowBlur = 5 * fineness();
      g.shadowOffsetY = 2.5 * fineness();
      g.drawImage(s, -HANGS_AT[0], -HANGS_AT[1], s.w, s.h);
      g.restore();
    }
    if (th.water) thread(g, steps, 0.999);
    else stem(g, steps, 1, 4.2, th.stem);
    for (const s of leaves) {
      if (swing(s, seconds)) moves = true;
      plant(g, th.leaves[s.kind], s.x, s.y, s.turn + s.ang, s.size * (th.water ? 0.6 : 1.1));
    }
    return moves;
  }
  /** Thick at the top and at the right, and thinning out to the left and below. */
  #mistIn(look: LookName): Sheet {
    const key = `${look} ${this.#wide}`;
    if (this.#mist?.key === key) return this.#mist.sheet;
    const w = this.#wide, r = dice(7), made = sheet(w, TALL, (g) => {
      g.fillStyle = MIST[look];
      g.fillRect(0, 0, w, TALL);
      g.globalCompositeOperation = 'destination-in';
      const across = g.createLinearGradient(0, 0, w, 0), along = g.createLinearGradient(0, 0, 0, TALL);
      for (let i = 0; i <= 10; i++) across.addColorStop(i / 10, `rgba(0,0,0,${smooth(0, LEFT + 50, (i / 10) * w)})`);
      for (const [at, much] of [[0, 1], [0.5, 0.94], [0.72, 0.5], [1, 0]]) along.addColorStop(at, `rgba(0,0,0,${much})`);
      for (const fade of [across, along]) (g.fillStyle = fade), g.fillRect(0, 0, w, TALL);
      g.globalCompositeOperation = 'source-over';
      for (let x = LEFT * 0.6; x < w; x += 60 + r() * 50) glow(g, x, 60 + r() * 14, 46 + r() * 24, look === 'day' ? '#fbfcf0' : look === 'night' ? '#1b4366' : look === 'cave' ? '#1a6480' : '#5a3418', 0.34);
    }, 1);
    this.#mist = { key, sheet: made };
    return made;
  }
  #feel({ e, feel: s, hangs, box, is }: Button, seconds: number): boolean {
    if (!box.w) return false;
    let moves = false;
    const near = e.matches(':hover') || (e === document.activeElement && e.matches(':focus-visible')), on = e.getAttribute('aria-expanded') === 'true' || e.getAttribute('aria-pressed') === 'true' || e.classList.contains('more');
    for (const [what, to, quick] of [['near', near ? 1 : 0, 9], ['on', on ? 1 : 0, 6], ['pressed', 0, 7]] as const) {
      if (Math.abs(s[what] - to) <= 0.004) s[what] = to;
      else (s[what] += (to - s[what]) * Math.min(1, seconds * quick)), (moves = true);
    }
    if (near && !s.was) {
      s.spin += 2.2;
      if (!calm.matches) hangs.vel += 1.3;
      this.#sounds.hover(this.#look!, STEPS[is]);
    }
    s.was = near;
    s.spin += (-s.sway * 80 - s.spin * 6) * seconds;
    s.sway += s.spin * seconds;
    if (Math.abs(s.sway) + Math.abs(s.spin) > 0.01) return true;
    s.sway = s.spin = 0;
    return moves;
  }
}

/** "Say to all", among the faces: a flower like a trumpet, or in look b a bubble of glass with the drawn sign of before. */
export class CallFlower {
  #button: HTMLElement;
  #canvas = Object.assign(document.createElement('canvas'), { className: 'call' });
  #style: TopLook;
  #look: LookName | null = null;
  #on = false;
  #loud = 0;
  #feel: Feel = { near: 0, pressed: 0, on: 0, sway: 0 };
  #loop = new Loop((_, seconds) => this.#frame(seconds));

  constructor(button: HTMLElement, style: TopLook) {
    [this.#button, this.#style] = [button, style];
    for (const sign of ['pointerenter', 'pointerleave', 'focus', 'blur'] as const) button.addEventListener(sign, () => this.#loop.wake());
    button.addEventListener('click', () => ((this.#loud = 1.5), this.#loop.wake()));
  }
  arrange(on: boolean): void {
    this.#on = on;
    this.#button.classList.toggle('calls', on && this.#style === 'hangs');
    this.#button.classList.toggle('calls-glass', on && this.#style === 'glass');
    if (!on) return this.#canvas.remove();
    this.#button.prepend(this.#canvas);
    sized(this.#canvas, 92, 78);
    this.#loop.wake();
  }
  look(look: LookName): void {
    if (look === this.#look) return;
    this.#look = look;
    this.#loop.wake();
  }
  #frame(seconds: number): boolean {
    if (!this.#on || !this.#look) return false;
    const th = themeOf(this.#look), g = this.#canvas.getContext('2d')!, k = fineness(), to = this.#button.matches(':hover, :focus-visible') ? 1 : 0;
    this.#loud = Math.abs(to - this.#loud) < 0.004 ? to : this.#loud + (to - this.#loud) * Math.min(1, seconds * 7);
    this.#feel.near = clamp(this.#loud);
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, 92, 78);
    if (this.#style === 'hangs') trumpet(g, th, 44, 36, 1.18, this.#loud);
    else paintButton(g, th, { x: 18, y: 12, w: 56, h: 52 }, 'round', this.#feel, 1, 1);
    return this.#loud !== to;
  }
}
