// The album on a wide screen, and the bar while a moment is watched again: "Morning mist". The moments lie side by side in the mist, a
// day after the other, and are scrolled sideways. In the old tree there is no mist: there they hang on a wall of its boards. What there is, and playing it, is album.ts's. Like the small panels (clearing.ts)
// these two follow the `hidden` of their elements, which others set.
import { Arrangement, SIGNS, here, line, setHidden } from './arrange.ts';
import { isWood, toneIn } from './board.ts';
import { FADES, leave } from './leave.ts';
import { Meadow } from './meadow.ts';
import { calm } from './panel.ts';
import type { UiSounds } from './sound.ts';
import { LOOKS } from './themes.ts';
import type { LookName } from './themes.ts';
import { boardShape, fern, hollow, moss, paintOn } from './tree-wood.ts';

const at = (id: string) => document.getElementById(id)!;
const BACK = line('M12.500 4l-6 6 6 6'), ON = line('M7.500 4l6 6-6 6');
const ALBUM = `<div class="m-veil"></div><canvas class="m-meadow"></canvas><canvas class="m-wood" aria-hidden="true"></canvas>
  <div class="m-in"><div class="m-head"><h2>See it again</h2>${here('album-trouble')}</div>
  <div class="m-row"><button type="button" class="m-go" data-go="-1" aria-label="Newer ones" title="Newer ones" hidden>${BACK}</button><div class="m-scroll">${here('album-list')}</div><button type="button" class="m-go" data-go="1" aria-label="Older ones" title="Older ones" hidden>${ON}</button></div></div>
  ${here('album-close')}`;
const MOMENT = `<div class="m-veil"></div><canvas class="m-meadow"></canvas><canvas class="m-wood" aria-hidden="true"></canvas><div class="m-in">${here('moment-day', 'moment-line')}<div class="buttons">${here('moment-keep', 'moment-fast', 'moment-again', 'moment-album', 'moment-back')}</div></div>`;
type Around = { sounds: UiSounds; look: () => LookName };

/** A wall of boards along the whole foot of the screen, bark and moss on its upper edge, ferns at both ends. `top`: where it begins. */
function wall(canvas: HTMLCanvasElement, w: number, h: number, top: number, look: LookName): void {
  paintOn(canvas, w, h, 0, 1, (g) => {
    hollow(g, boardShape(-40, top, w + 80, h - top + 60, 2), toneIn(look), 14);
    for (const [from, to, high, seed] of [[0.02, 0.2, 17, 5], [0.43, 0.56, 12, 7], [0.8, 0.99, 18, 9]]) moss(g, [[w * from, top - 7], [w * (from + to) * 0.5, top - 9], [w * to, top - 7]], high, seed);
    for (const [x, turn, size] of [[14, 0.28, 1.25], [44, 0.62, 0.9], [-4, 0.05, 1], [w - 16, -0.3, 1.2], [w - 48, -0.66, 0.85], [w + 4, -0.05, 1]]) fern(g, x, h + 8, turn, w < 700 ? size * 0.4 : size); // on a phone the words go right to the edge
  });
}

/** What both have in common: mist and meadow, or the wall in the tree, and coming and going. */
class Mist {
  readonly parts: Arrangement;
  #host: HTMLElement;
  #meadow: Meadow;
  #open = false;
  #ghost: HTMLElement | null = null;
  look: LookName = 'day';
  #painted = ''; // for what the wall was painted
  constructor(id: string, markup: string, dress: ConstructorParameters<typeof Arrangement>[2], tall: number, groups: readonly number[], does: { look: () => LookName; opened: () => void; closed: () => void }) {
    this.#host = at(id);
    this.parts = new Arrangement(this.#host, markup, dress, 'm-frame');
    this.#meadow = new Meadow(this.parts.q<HTMLCanvasElement>('.m-meadow'), tall, groups);
    new ResizeObserver(() => this.#wall()).observe(this.parts.frame);
    new MutationObserver(() => {
      if (!this.parts.on || this.#open === !this.#host.hidden) return;
      this.#open = !this.#open;
      if (this.#open) {
        this.#ghost?.remove();
        this.#wear(does.look());
        if (!calm.matches) for (const [e, delay] of [[this.parts.q('.m-veil'), 0], [this.parts.q('.m-wood'), 0], [this.parts.q('.m-in'), 260]] as const) e.animate([{ opacity: 0, ...(delay && { filter: 'blur(6px)' }) }, { opacity: 1, ...(delay && { filter: 'blur(0)' }) }], { duration: 480, delay, fill: 'backwards', easing: 'ease-out' });
        return does.opened();
      }
      this.#meadow.stop();
      if (!calm.matches) {
        this.#host.hidden = false; // as in clearing.ts: shown for a moment, so that it can be copied as it was
        this.#ghost = leave(this.#host, { ms: FADES });
        this.#host.hidden = true;
      }
      does.closed();
    }).observe(this.#host, { attributes: true, attributeFilter: ['hidden'] });
  }
  /** You have gone somewhere else with it open, or it is another hour. */
  goes(look: LookName): void {
    if (this.#open && look !== this.look) this.#wear(look);
  }
  #wear(look: LookName): void {
    this.look = look;
    this.#host.classList.remove(...LOOKS);
    this.#host.classList.add(look);
    isWood(look) ? this.#meadow.stop() : this.#meadow.grow(look);
    this.#wall();
  }
  #wall(): void {
    const { offsetWidth: w, offsetHeight: h } = this.parts.frame, now = `${this.look} ${w} ${h}`;
    if (!isWood(this.look) || !w || now === this.#painted) return;
    this.#painted = now;
    wall(this.parts.q('.m-wood'), w, h, Math.max(16, parseFloat(getComputedStyle(this.parts.q('.m-in')).paddingTop) - 34), this.look);
  }
  get on(): boolean {
    return this.parts.on && this.#open;
  }
  arrange(on: boolean): void {
    this.parts.set(on);
    this.#host.classList.remove('vine'); // it is no vine (arrange.ts)
    this.#host.classList.toggle('misty', on);
    this.#host.classList.toggle('bit', on); // its colours (bits.css)
  }
}

const remembered = (look: LookName): LookName => (isWood(look) ? look : 'day');

export class MistAlbum {
  #album: Mist;
  #moment: Mist;
  constructor({ sounds, look }: Around) {
    const album = (this.#album = new Mist('album', ALBUM, { 'album-close': { kind: '', says: SIGNS.close, label: 'Close' } }, 430, [0.004, 0.996], {
      look,
      opened: () => ((scroll.scrollLeft = 0), edges(), sounds.open(album.look)),
      closed: () => document.body.classList.contains('watching') || sounds.close(album.look),
    }));
    at('album-close').classList.add('m-shut');
    const scroll = album.parts.q('.m-scroll'), [back, on] = album.parts.frame.querySelectorAll<HTMLElement>('.m-go');
    /** An arrow is there only where there is more. */
    const edges = () => {
      const more = scroll.scrollWidth - scroll.clientWidth;
      setHidden(back, scroll.scrollLeft < 8);
      setHidden(on, scroll.scrollLeft > more - 8);
      scroll.style.setProperty('--l', back.hidden ? '0px' : '60px');
      scroll.style.setProperty('--r', on.hidden ? '0px' : '60px');
    };
    scroll.addEventListener('scroll', edges, { passive: true });
    new ResizeObserver(edges).observe(scroll);
    new MutationObserver(edges).observe(at('album-list'), { childList: true });
    // The wheel turns the days, whichever way it goes.
    album.parts.frame.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      e.preventDefault();
      scroll.scrollLeft += e.deltaMode ? e.deltaY * 40 : e.deltaY;
    }, { passive: false });
    for (const b of [back, on]) b.addEventListener('click', () => scroll.scrollBy({ left: Number(b.dataset.go) * scroll.clientWidth * 0.75, behavior: calm.matches ? 'auto' : 'smooth' }));

    // Once it is over, or while it goes: always in the pale mist of a memory, whatever the hour; on wood if it was in the old tree.
    const moment = (this.#moment = new Mist('moment', MOMENT, {}, 210, [0.1, 0.9], { look: () => remembered(look()), opened: () => sounds.view(moment.look, true), closed: () => at('album').hidden && sounds.view(moment.look, false) }));

    for (const [one, id] of [[album, 'album'], [moment, 'moment']] as const) {
      const host = at(id), pressable = (e: Event) => (e.target as Element).closest<HTMLElement>('button');
      host.addEventListener('pointerover', (e) => {
        const b = pressable(e);
        if (one.on && b && !b.contains(e.relatedTarget as Node | null)) sounds.hover(one.look, 2);
      });
      host.addEventListener('click', (e) => {
        const b = pressable(e);
        if (!one.on || !b || b.matches('#album-close, .picture, #moment-back, #moment-album')) return; // those open or close something, which sounds
        if (!b.matches('.keep, #moment-keep')) return sounds.press(one.look, 3);
        // album.ts has answered already: it asks once more, or it is being kept or let go.
        b.classList.contains('sure') && !b.dataset.asked ? ((b.dataset.asked = 'yes'), sounds.sure(one.look)) : (delete b.dataset.asked, sounds.answer(one.look, b.getAttribute('aria-pressed') !== 'true'));
      });
    }
  }
  look(look: LookName): void {
    this.#album.goes(look);
    this.#moment.goes(remembered(look));
  }
  arrange(on: boolean): void {
    this.#album.arrange(on);
    this.#moment.arrange(on);
  }
}
