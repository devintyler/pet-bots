// What opens in a pane of its own on a wide screen: who likes you how much, the line to everybody, a name for a spot, a second egg,
// somebody who has changed, and somebody who has grown. What they say and do is together.ts's, words.ts's, forms.ts's and grown.ts's;
// here is only how they look, where they stand, and how they sound.
import { SIGNS, here } from './arrange.ts';
import { Clearing } from './clearing.ts';
import type { Around } from './clearing.ts';
import { trumpet } from './hangings.ts';
import { clamp, glow, lerp, lit, pop, smooth, stem, thread, way } from './paint.ts';
import { boxOf, calm } from './panel.ts';
import type { LookName } from './themes.ts';

const at = (id: string) => document.getElementById(id)!;
const SHUT = { kind: 'tiny', step: 3, says: SIGNS.close, label: 'Close' } as const;
/** Below what is new at the top left (page.css), and as far from the edge as the card's vine needs. */
const LEFT = 58, BELOW = 100;

type Parts = Around & {
  /** The picture of an egg in the home. */
  portrait: (id: string) => string | null;
  /** The cross of the hearts: the panels at the side close (together.ts). */
  closePanels: () => void;
};

export class PopUps {
  #all: Clearing[];
  constructor(p: Parts) {
    const floor = () => innerHeight - p.rowHeight();
    /** At the left, where a card stands too: as high as it can be, but not above `least`. */
    const left = (h: number) => ({ x: LEFT, y: Math.max(BELOW, Math.min(floor() - h - 30, innerHeight * 0.34)) });
    const right = ({ w, h }: { w: number; h: number }) => ({ x: innerWidth - w - 62, y: Math.max(BELOW, (floor() - h) * 0.62) });
    let called = 0; // how loud the trumpet of the line to all is just now
    const say: Clearing = new Clearing(p, {
      id: 'say', closer: 'say-close',
      markup: `<canvas class="c-room" aria-hidden="true"></canvas><div class="c-words"><div class="c-top">${here('say-close')}</div><h2><span class="c-wide">Say it to everyone you see</span><span class="c-phone">Say something</span></h2>${here('say-to', 'say-hear')}<div class="c-line" data-pane="soft">${here('say-line')}</div></div>`,
      dress: { 'say-close': SHUT, '#say-line button': { kind: 'tiny', step: 6, says: SIGNS.send, label: 'Say to all' } },
      place: ({ w, h }) => ({ x: (innerWidth - w) / 2, y: floor() - h - 72 }), // above the line that says what goes on
      pressed: (b, sounds, look) => {
        if (b.id) return false;
        called = 1;
        return sounds.answer(look, true), true;
      },
      paint: (g, th, t, seconds) => {
        const b = boxOf(say.frame.querySelector('.c-room')!), q = pop((t - 0.5) / 0.9), typing = document.activeElement?.closest('#say-line') ? 0.45 : 0;
        called = called > typing ? Math.max(typing, called - seconds * 0.9) : Math.min(typing, called + seconds * 2);
        if (q > 0) {
          lit(g, !th.day, () => glow(g, b.x + b.w / 2, b.y + b.h / 2, 70 * q, th.glow, 0.5));
          trumpet(g, th, b.x + b.w / 2 - 6, b.y + b.h / 2 - 2, 2.1 * q, called);
        }
        return called !== typing;
      },
    });
    this.#all = [
      new Clearing(p, {
        id: 'hearts',
        markup: `<div class="c-top"><button type="button" data-b="tiny" id="hearts-close" data-step="3" aria-label="Close" title="Close">${SIGNS.close}</button></div><h2>Hearts</h2><p class="c-soft">How much they like you</p><div class="c-list" data-clip>${here('hearts-you')}</div>`,
        dress: {}, closer: 'hearts-close',
        place: ({ h }) => ({ x: LEFT, y: Math.max(BELOW, Math.min(innerHeight * 0.17, floor() - h - 30)) }),
        pressed: (b) => b.classList.contains('row'), // its card opens, and sounds
      }),
      say,
      new Clearing(p, {
        id: 'spot', closer: 'spot-close', escapes: false, // words.ts closes it
        markup: `<div class="c-top">${here('spot-close')}</div><div class="c-who">${here('spot-picture')}<div>${here('spot-name', 'spot-text')}</div></div><div class="c-line" data-pane="soft">${here('spot-naming')}</div>`,
        dress: { 'spot-close': SHUT, '#spot-naming button': { kind: 'plain', step: 5 } },
        place: ({ h }) => left(h),
        pressed: (b, sounds, look) => !b.id && (sounds.answer(look, true), true),
      }),
      new Clearing(p, {
        id: 'egg', closer: 'egg-close',
        markup: `<div class="c-top">${here('egg-close')}</div><div class="c-who"><span class="c-egg" aria-hidden="true"></span><div>${here('egg-name')}<p class="c-soft">in its second egg</p></div></div>${here('egg-text')}`,
        dress: { 'egg-close': SHUT },
        place: ({ h }) => left(h),
        tidy: (frame) => {
          const id = at('egg').dataset.egg, src = id && p.portrait(id), box = frame.querySelector('.c-egg')!;
          if (src && box.querySelector('img')?.src !== src) box.replaceChildren(Object.assign(new Image(), { src, alt: '' }));
        },
      }),
      this.#two(p, 'changed', `${here('changed-text', 'changed-note', 'changed-why')}<div class="buttons">${here('changed-keep', 'changed-back', 'changed-later')}</div>`, {
        'changed-keep': { kind: 'yes', step: 3 }, 'changed-back': { kind: 'plain', step: 0 }, 'changed-later': { kind: 'plain', step: -2 },
      }, right),
      this.#two(p, 'grown', `${here('grown-title', 'grown-list')}<div class="buttons">${here('grown-close')}</div>`, { 'grown-close': { kind: 'yes', step: 4 } }, right),
    ];
    this.#all[0].frame.querySelector('#hearts-close')!.addEventListener('click', p.closePanels);
  }
  /** Two pictures, how it was and how it is, and a vine that leads from one to the other and blossoms there. */
  #two(p: Parts, id: 'changed' | 'grown', words: string, dress: ConstructorParameters<typeof Clearing>[1]['dress'], place: (size: { w: number; h: number }) => { x: number; y: number }): Clearing {
    const before = at(`${id}-before`).closest('figure')!;
    const one: Clearing = new Clearing(p, {
      id, dress, place, markup: `${here(`${id}-two`)}${words}`,
      sound: (sounds, look) => (id === 'changed' ? sounds.ask(look) : sounds.good(look)),
      pressed: (b, sounds, look) => {
        if (b.id !== 'changed-keep' && b.id !== 'changed-back') return b.id === 'grown-close' || b.id === 'changed-later';
        return sounds.answer(look, b.id === 'changed-keep'), true;
      },
      paint: (g, th, t) => {
        if (before.hidden) return false;
        const a = boxOf(before.querySelector('span')!), b = boxOf(at(`${id}-now`)), part = smooth(0, 1, (t - 0.8) / 1.3), y = b.y + b.h - 6, from = a.x + a.w * 0.86, to = b.x + b.w * 0.3;
        const steps = way([[from, y + 6], [lerp(from, to, 0.35), y + 14], [lerp(from, to, 0.7), y + 2], [to, y + 7]]);
        th.water ? thread(g, steps, part) : stem(g, steps, part, 2.4, th.stem);
        lit(g, !th.day, () => glow(g, b.x + b.w / 2, b.y + b.h * 0.56, b.w * 0.62 * clamp(part * 1.4), th.chosen, 0.6));
        for (const [u, size] of [[0.3, 0.42], [0.62, 0.55], [0.96, 0.72]]) {
          const q = pop((part - u) * 3), [x, yy] = steps[Math.floor((steps.length - 1) * u)];
          if (q > 0) g.drawImage(th.flower, x - 20 * size * q, yy - 22 * size * q, 40 * size * q, 40 * size * q * (th.flower.h / th.flower.w));
        }
        return t < 3 && !calm.matches;
      },
    });
    return one;
  }
  arrange(on: boolean): void {
    for (const one of this.#all) one.arrange(on);
  }
  look(look: LookName): void {
    for (const one of this.#all) one.look(look);
  }
}
