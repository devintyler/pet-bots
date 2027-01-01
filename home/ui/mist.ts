// The album on a wide screen, and the bar while a moment is watched again: "Morning mist". The moments lie side by side in the mist, a
// day after the other, and are scrolled sideways. What there is, and playing it, is album.ts's. Like the small panels (clearing.ts)
// these two follow the `hidden` of their elements, which others set.
import { Arrangement, SIGNS, here, line, setHidden } from './arrange.ts';
import { FADES, leave } from './leave.ts';
import { Meadow } from './meadow.ts';
import { calm } from './panel.ts';
import type { UiSounds } from './sound.ts';
import { LOOKS } from './themes.ts';
import type { LookName } from './themes.ts';

const at = (id: string) => document.getElementById(id)!;
const BACK = line('M12.500 4l-6 6 6 6'), ON = line('M7.500 4l6 6-6 6');
const ALBUM = `<div class="m-veil"></div><canvas class="m-meadow"></canvas>
  <div class="m-in"><div class="m-head"><h2>See it again</h2>${here('album-trouble')}</div>
  <div class="m-row"><button type="button" class="m-go" data-go="-1" aria-label="Newer ones" title="Newer ones" hidden>${BACK}</button><div class="m-scroll">${here('album-list')}</div><button type="button" class="m-go" data-go="1" aria-label="Older ones" title="Older ones" hidden>${ON}</button></div></div>
  ${here('album-close')}`;
const MOMENT = `<div class="m-veil"></div><canvas class="m-meadow"></canvas><div class="m-in">${here('moment-day', 'moment-line')}<div class="buttons">${here('moment-keep', 'moment-fast', 'moment-again', 'moment-album', 'moment-back')}</div></div>`;
type Around = { sounds: UiSounds; look: () => LookName };

/** What both have in common: mist and meadow, and coming and going. */
class Mist {
  readonly parts: Arrangement;
  #host: HTMLElement;
  #meadow: Meadow;
  #open = false;
  #ghost: HTMLElement | null = null;
  look: LookName = 'day';
  constructor(id: string, markup: string, dress: ConstructorParameters<typeof Arrangement>[2], tall: number, groups: readonly number[], does: { look: () => LookName; opened: () => void; closed: () => void }) {
    this.#host = at(id);
    this.parts = new Arrangement(this.#host, markup, dress, 'm-frame');
    this.#meadow = new Meadow(this.parts.q<HTMLCanvasElement>('.m-meadow'), tall, groups);
    new MutationObserver(() => {
      if (!this.parts.on || this.#open === !this.#host.hidden) return;
      this.#open = !this.#open;
      if (this.#open) {
        this.#ghost?.remove();
        this.look = does.look();
        this.#host.classList.remove(...LOOKS);
        this.#host.classList.add(this.look);
        this.#meadow.grow(this.look);
        if (!calm.matches) for (const [e, delay] of [[this.parts.q('.m-veil'), 0], [this.parts.q('.m-in'), 260]] as const) e.animate([{ opacity: 0, ...(delay && { filter: 'blur(6px)' }) }, { opacity: 1, ...(delay && { filter: 'blur(0)' }) }], { duration: 480, delay, fill: 'backwards', easing: 'ease-out' });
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

    // Once it is over, or while it goes: always in the pale mist of a memory, whatever the hour.
    const moment = (this.#moment = new Mist('moment', MOMENT, {}, 210, [0.1, 0.9], { look: () => 'day', opened: () => sounds.view(moment.look, true), closed: () => at('album').hidden && sounds.view(moment.look, false) }));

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
  arrange(on: boolean): void {
    this.#album.arrange(on);
    this.#moment.arrange(on);
  }
}
