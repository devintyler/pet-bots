// The foot of a phone, within reach of the thumb: the faces in their mist (face-row.ts), and under them a vine from which hang the five
// things one does most: Say, Follow, Basket, Shop, and More, which opens the rest (hearts, album, sit back, settings).
//
// Basket, shop and the rest are the buttons of index.html that others fill and listen to. They are moved here on a phone, and back into
// the corner on a wide screen. This file also says which panel is up (`data-up` on the page), for phone.css: with somebody's card the
// faces stay and the vine goes, with any other sheet both go.
import { here } from './arrange.ts';
import { Clearing } from './clearing.ts';
import { HANGS_AT, hanging, trumpet } from './hangings.ts';
import type { Hanging } from './hangings.ts';
import { Sparks, clamp, glow, lit, plant, push, sprigs, stem, swing, thread, way } from './paint.ts';
import type { Brush, Sprig, Step, Sway } from './paint.ts';
import { Loop, WATCHED, boxOf, calm, fineness, really, sized } from './panel.ts';
import { opens, paintBloom } from './pieces.ts';
import { footMoved, measure, screenIs } from './screen.ts';
import type { UiSounds } from './sound.ts';
import { LOOKS, themeOf } from './themes.ts';
import type { LookName, Theme } from './themes.ts';

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** Every sheet that can be up. */
const SHEETS = ['thing', 'hearts', 'basket', 'shop', 'sheet', 'spot', 'say', 'egg', 'changed', 'grown', 'more'];
const TALL = 96, ABOVE = 16; // of the canvas, and how much of that lies above the bar
const KINDS = ['bar-say', 'bar-follow', 'basket-open', 'shop-open', 'bar-more'] as const;
type Kind = (typeof KINDS)[number];
type Button = { is: Kind; e: HTMLElement; x: number; shown: boolean; pressed: number; on: number; hangs: Sway };

type Parts = {
  sounds: UiSounds;
  look: () => LookName;
  rowHeight: () => number;
  /** Whose card is open, or who is followed; otherwise whoever is nearest the middle of the picture. */
  whom: () => string | null;
  name: (id: string) => string;
  following: () => string | null;
  /** Inside the old tree nobody can be followed. */
  canFollow: () => boolean;
  follow: (id: string | null) => void;
  /** Opens the line to say something: to this one, or to everybody on the screen. */
  say: (to: string | null) => void;
};

export class PhoneBar {
  #p: Parts;
  #bar = at('bar');
  #canvas = Object.assign(document.createElement('canvas'), { className: 'bar-canvas' });
  #homes = new Map<HTMLElement, Comment>(); // where basket and shop stand on a wide screen
  #more: Clearing;
  #on = false;
  #look: LookName | null = null;
  #buttons: Button[];
  #vine: { steps: Step[]; sprigs: Sprig[] } = { steps: [], sprigs: [] };
  #wide = 0;
  #open = 0; // the bud of Follow
  #loud = 0; // the trumpet of Say
  #sparks = new Sparks();
  #loop = new Loop((_, seconds) => this.#frame(seconds));
  #asked = 0;

  constructor(parts: Parts) {
    this.#p = parts;
    this.#canvas.setAttribute('aria-hidden', 'true');
    for (const id of ['basket-open', 'shop-open']) {
      const place = document.createComment(id);
      at(id).before(place);
      this.#homes.set(at(id), place);
    }
    this.#buttons = KINDS.map((is) => ({ is, e: at(is), x: 0, shown: false, pressed: 0, on: 0, hangs: { x: 0, y: 0, ang: 0, vel: 0 } }));
    const tiles = ['friends', 'album-open', 'sit-back', 'look'] as const;
    this.#more = new Clearing(parts, {
      id: 'more', closer: 'bar-more',
      markup: `<div class="p-tiles">${here(...tiles)}</div>`,
      dress: Object.fromEntries(tiles.map((id, i) => [id, { kind: 'pal', step: [2, 3, 0, 5][i] }])),
      place: () => ({ x: 0, y: 0 }), // phone.css says where
      paint: (g, th, t) => {
        tiles.forEach((id, i) => {
          const b = boxOf(at(id)), grown = clamp((t - 0.3 - i * 0.07) * 3);
          if (b.w && grown) hang(g, th, id, b.x + b.w / 2, b.y + 8, 1.05 * grown, 0);
        });
        return t < 1.2;
      },
      pressed: (b, sounds, look) => {
        if (b.id === 'sit-back') sounds.follow(look, b.getAttribute('aria-pressed') === 'true');
        return true; // the others open something, which sounds
      },
    });
    at('more').addEventListener('click', (e) => (e.target as Element).closest('button') && this.#unfold(false));
    // A touch anywhere else folds it up.
    addEventListener('pointerdown', (e) => !at('more').hidden && !(e.target as Element).closest?.('#more, #bar-more') && this.#unfold(false), { capture: true, passive: true });


    at('bar-say').addEventListener('click', () => parts.say(parts.following()));
    at('bar-follow').addEventListener('click', () => {
      const now = parts.following(), to = now ? null : parts.whom();
      if (!now && !to) return;
      parts.sounds.follow(this.#look ?? 'day', !!to);
      parts.follow(to);
    });
    at('bar-more').addEventListener('click', () => this.#unfold(!!at('more').hidden));
    this.#bar.addEventListener('click', (e) => this.#pressed(e));
    new ResizeObserver(() => this.#lay()).observe(this.#bar);
    new MutationObserver((records) => records.some(really) && this.#lay()).observe(this.#bar, WATCHED);
    const up = new MutationObserver(() => this.#up());
    for (const id of ['card', ...SHEETS]) up.observe(at(id), { attributes: true, attributeFilter: ['hidden'] });
  }
  arrange(on: boolean): void {
    this.#on = on;
    this.#bar.hidden = !on;
    for (const [e, place] of this.#homes) on ? at('bar-goods').before(e) : place.after(e);
    on ? this.#bar.prepend(this.#canvas) : this.#canvas.remove();
    if (!on) this.#unfold(false);
    this.#more.arrange(on);
    this.#up();
    if (on) measure();
    this.#lay();
  }
  look(look: LookName): void {
    this.#more.look(look);
    if (look === this.#look) return;
    this.#look = look;
    this.#bar.classList.remove(...LOOKS);
    this.#bar.classList.add(look);
    this.#loop.wake();
  }
  #unfold(open: boolean): void {
    if (at('more').hidden === !open) return;
    at('more').hidden = !open;
    at('bar-more').setAttribute('aria-expanded', String(open));
  }
  /** Which panel is up. Called before the next picture, so nobody sees it stand in the wrong place. */
  #up(): void {
    const is = !this.#on ? '' : SHEETS.some((id) => !at(id).hidden && id !== 'more') ? 'sheet' : !at('card').hidden ? 'card' : '', { dataset } = document.body;
    if ((dataset.up ?? '') === is) return;
    if (is) dataset.up = is;
    else delete dataset.up;
    footMoved();
  }

  /** Every frame; it looks only now and then. */
  update(): void {
    if (!this.#on || performance.now() - this.#asked < 150) return;
    this.#asked = performance.now();
    const { following, whom, name, canFollow } = this.#p, now = following(), button = at<HTMLButtonElement>('bar-follow'), may = canFollow();
    const words = now ? 'Following' : 'Follow', to = now ?? whom(), label = now ? `Stop following ${name(now)}` : to ? `Follow ${name(to)}` : 'Follow';
    if (button.textContent !== words) button.textContent = words;
    if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
    if (button.getAttribute('aria-pressed') !== String(!!now)) button.setAttribute('aria-pressed', String(!!now));
    if (button.disabled === may) button.disabled = !may;
    const silent = at('say-open').hidden; // a visitor, or no lines at all (words.ts)
    if (at('bar-say').hidden !== silent) at('bar-say').hidden = silent;
    const news = at('album-open').classList.contains('more') && !at('album-open').hidden; // a light on More while something new is in the album
    if (at('bar-more').classList.contains('news') !== news) at('bar-more').classList.toggle('news', news);
    const ring = !at('through').hidden;
    if (document.body.classList.contains('has-ring') !== ring) document.body.classList.toggle('has-ring', ring);
  }

  // ---- a picture ----
  #lay(): void {
    if (!this.#on || !this.#bar.offsetWidth) return;
    const o = boxOf(this.#bar), wide = Math.round(o.w);
    for (const b of this.#buttons) {
      const r = boxOf(b.e);
      b.shown = r.w > 0;
      b.x = r.x - o.x + r.w / 2;
      [b.hangs.x, b.hangs.y] = [b.x, 34];
    }
    if (wide !== this.#wide) {
      this.#wide = wide;
      sized(this.#canvas, wide, TALL);
      const n = Math.max(4, Math.round(wide / 62)), steps = way(Array.from({ length: n + 1 }, (_, i) => [-12 + (i * (wide + 24)) / n, ABOVE + (i % 2 ? 3.5 : -2)] as const));
      this.#vine = { steps, sprigs: sprigs(steps, 5, 8, 0.58) };
    }
    this.#loop.wake();
  }
  #pressed(e: MouseEvent): void {
    const b = (e.target as Element).closest('button'), mine = this.#buttons.find((x) => x.e === b);
    if (!mine || !this.#look) return;
    mine.pressed = 1;
    if (mine.is === 'bar-say') this.#loud = 1.5;
    if (mine.is === 'bar-more') this.#p.sounds.press(this.#look, 2);
    if (!calm.matches) {
      mine.hangs.vel += 3.4;
      push(this.#vine.sprigs, mine.x, ABOVE, 60, 1.1);
      this.#sparks.add(mine.x, ABOVE + 24, 9, 34, themeOf(this.#look).sparks);
    }
    this.#loop.wake();
  }
  #frame(seconds: number): boolean {
    if (!this.#on || !this.#look || !this.#wide) return false;
    const th = themeOf(this.#look), g = this.#canvas.getContext('2d')!, k = fineness();
    let moves = false;
    const glide = (now: number, to: number, quick: number): number => {
      if (Math.abs(to - now) < 0.004) return to;
      moves = true;
      return now + (to - now) * Math.min(1, seconds * quick);
    };
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, this.#wide, TALL);
    const followed = at('bar-follow').getAttribute('aria-pressed') === 'true' ? 1 : 0, before = this.#open;
    this.#open = opens(before, followed, seconds);
    if (this.#open !== followed) moves = true;
    this.#loud = glide(this.#loud, 0, 5);
    for (const b of this.#buttons) {
      if (!b.shown) continue;
      if (swing(b.hangs, seconds)) moves = true;
      b.pressed = glide(b.pressed, 0, 7);
      b.on = glide(b.on, b.e.getAttribute('aria-expanded') === 'true' || b.e.classList.contains('news') ? 1 : 0, 6);
      const { x } = b, y = ABOVE + 1, size = 0.95 * (1 - b.pressed * 0.09);
      if (b.on || b.pressed) lit(g, !th.day, () => glow(g, x, y + 24, 34, th.chosen, b.on * 0.7 + b.pressed * 0.5));
      if (b.is === 'bar-say') trumpet(g, th, x + 1, y + 20, 0.82 * size, this.#loud);
      else if (b.is === 'bar-follow') {
        g.save();
        if ((b.e as HTMLButtonElement).disabled) g.globalAlpha = 0.45;
        lit(g, !th.day, () => glow(g, x, y + 20, 25 + this.#open * 9, th.glow, 0.4 + this.#open * 0.5));
        paintBloom(g, th, x, y + 20, this.#open, 0.62 * size);
        g.restore();
      } else if (b.is === 'bar-more') lights(g, th, x, y, size, b.hangs.ang);
      else hang(g, th, b.is, x, y, size, b.hangs.ang);
    }
    if (th.water) thread(g, this.#vine.steps, 0.999);
    else stem(g, [...this.#vine.steps], 1, 3.4, th.stem);
    for (const s of this.#vine.sprigs) {
      if (swing(s, seconds)) moves = true;
      plant(g, th.leaves[s.kind], s.x, s.y, s.turn + s.ang, s.size * (th.water ? 0.6 : 1.05));
    }
    return this.#sparks.paint(g, seconds, !th.day) || moves;
  }
}

/** One of the things that hang at the top of a wide screen (hangings.ts), from (x, y). */
function hang(g: Brush, th: Theme, which: Hanging, x: number, y: number, size: number, turn: number): void {
  const s = hanging(which, th);
  g.save();
  g.translate(x, y);
  g.rotate(clamp(turn, -0.5, 0.5) * 0.5);
  g.scale(size, size);
  g.shadowColor = th.day ? 'rgba(60,70,40,.35)' : 'rgba(2,8,16,.5)';
  g.shadowBlur = 4 * fineness();
  g.shadowOffsetY = 2 * fineness();
  g.drawImage(s, -HANGS_AT[0], -HANGS_AT[1], s.w, s.h);
  g.restore();
}
/** More: three drops of light on threads, as the three dots that say so elsewhere. */
function lights(g: Brush, th: Theme, x: number, y: number, size: number, turn: number): void {
  for (const [i, long] of [[-1, 20], [0, 29], [1, 22]] as const) {
    const a = turn * (0.6 + i * 0.2), px = x + i * 12 * size + Math.sin(a) * long, py = y + Math.cos(a) * long * size;
    g.strokeStyle = th.stem[1];
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x + i * 10 * size, y - 1);
    g.lineTo(px, py);
    g.stroke();
    glow(g, px, py, 13 * size, th.day ? '#ffc95c' : th.glow, 0.85);
    const drop = g.createRadialGradient(px - 1.5, py - 2, 0.4, px, py, 5.4);
    drop.addColorStop(0, '#fffdf0');
    drop.addColorStop(0.5, '#ffe08a');
    drop.addColorStop(1, '#e09a35');
    g.fillStyle = drop;
    g.beginPath();
    g.arc(px, py, 5 * size, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = th.day ? '#8a5a1c' : 'rgba(255,255,255,.7)';
    g.lineWidth = 0.9;
    g.stroke();
  }
}

/** Three who listen: our own drawing. */
const EVERYBODY = '<svg viewBox="0 0 46 46" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="23" cy="16" r="9"/><circle cx="12" cy="31" r="8"/><circle cx="34" cy="31" r="8"/><path d="M20 15v1.500M26 15v1.500M9.500 30v1.500M14.500 30v1.500M31.500 30v1.500M36.500 30v1.500"/></svg>';
/** Who hears what you say, on a phone: all who are on the screen, or one of them. The row of faces above the line. */
export function sayTo(row: HTMLElement, all: readonly { id: string; name: string; picture: () => HTMLElement }[], chosen: string | null, pick: (id: string | null) => void): void {
  const one = (id: string | null, name: string, picture: Node) => {
    const b = Object.assign(document.createElement('button'), { type: 'button' });
    b.dataset.b = 'pal';
    b.setAttribute('aria-pressed', String(id === chosen));
    b.setAttribute('aria-label', id ? `Only ${name} hears it` : 'Everybody on the screen hears it');
    b.append(picture, Object.assign(document.createElement('span'), { textContent: name }));
    b.addEventListener('click', () => pick(id));
    return b;
  };
  row.replaceChildren(one(null, 'All', Object.assign(document.createElement('span'), { className: 'portrait', innerHTML: EVERYBODY })), ...all.map((c) => one(c.id, c.name, c.picture())));
  row.hidden = !screenIs.phone;
}
