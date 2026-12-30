// The bubble over somebody who dreams: a soft round one with two small ones leading to it, the pictures one after the other,
// and what it says in its sleep. Which picture, and for how long, is dreaming.ts.
import type { Feel } from '../shared/verbs.ts';
import type { MARK_NAMES } from '../shared/verbs.ts';
import { signOf } from './bubbles.ts';
import type { Screen } from './bubbles.ts';
import { Sleepers } from './dreaming.ts';
import type { Act, DreamNow } from '../shared/messages.ts';

const BUTTONS = 60; // pixels at the top that are left to the buttons

type Shown = { box: HTMLElement; picture: HTMLElement; of: string; asked: number };
type Parts = {
  layer: HTMLElement;
  /** A small picture of somebody, a thing or a point of the place, as markup for the inside of the bubble. Null for a moment, or if there is none. */
  picture(id: string, feel: Feel): HTMLElement | null;
  /** It talks in its sleep: called once for each dream. */
  murmur(who: string, words: string): void;
};

export class Dreams {
  #parts: Parts;
  #sleepers = new Sleepers();
  #shown = new Map<string, Shown>();

  constructor(parts: Parts) {
    this.#parts = parts;
  }
  dream(dream: DreamNow, now: number): void {
    this.#drop(dream.who);
    this.#sleepers.dream(dream, now);
    if (dream.words && dream.until > now) this.#parts.murmur(dream.who, dream.words);
  }
  act(act: Act): void {
    this.#sleepers.act(act);
  }
  pop(who: string): void {
    this.#sleepers.pop(who);
  }
  /** Is a dream over its head just now? */
  showing(who: string): boolean {
    return this.#shown.has(who);
  }
  clear(): void {
    this.#sleepers.clear();
    for (const who of [...this.#shown.keys()]) this.#drop(who);
  }
  update(now: number, above: (who: string) => Screen | null, width: number): void {
    const on = this.#sleepers.now(now);
    for (const who of [...this.#shown.keys()]) if (!on.some((d) => d.who === who)) this.#drop(who);
    for (const d of on) {
      const shown = this.#shown.get(d.who) ?? this.#make(d.who, d.mark, d.words);
      if (shown.of !== d.picture && now - shown.asked > 150) {
        shown.asked = now;
        const picture = this.#parts.picture(d.picture, d.feel);
        if (picture) {
          picture.className = 'dreamt';
          shown.picture.replaceChildren(picture);
          shown.of = d.picture;
        }
      }
      const at = above(d.who);
      shown.box.hidden = !at?.seen || !shown.of;
      if (!at) continue;
      // With no room above, as for somebody up in the tree, it goes to the side and not over the face.
      const tall = shown.box.offsetHeight + 8, aside = at.y < tall ? (at.x < width / 2 ? 90 : -90) : 0;
      const half = shown.box.offsetWidth / 2 + 6, x = Math.min(Math.max(at.x + aside, half), Math.max(half, width - half)), y = Math.max(at.y, aside ? tall + BUTTONS : tall);
      shown.box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      shown.box.style.setProperty('--tail', `${(at.x - x).toFixed(1)}px`);
    }
  }
  #make(who: string, mark: (typeof MARK_NAMES)[number] | undefined, words: string | undefined): Shown {
    const box = document.createElement('div');
    box.className = 'dream';
    const cloud = box.appendChild(document.createElement('div'));
    cloud.className = 'cloud';
    const picture = cloud.appendChild(document.createElement('div'));
    picture.className = 'of';
    if (mark) {
      const sign = cloud.appendChild(document.createElement('span'));
      sign.className = 'sign';
      sign.innerHTML = signOf(mark); // our own drawing, so this may be HTML
    }
    box.append(document.createElement('i'), document.createElement('i'));
    if (words) box.appendChild(Object.assign(document.createElement('p'), { textContent: words })); // from a model: only ever plain text
    this.#parts.layer.append(box);
    const shown = { box, picture, of: '', asked: 0 };
    this.#shown.set(who, shown);
    return shown;
  }
  #drop(who: string): void {
    this.#shown.get(who)?.box.remove();
    this.#shown.delete(who);
  }
}
