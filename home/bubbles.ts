// Who is saying or thinking something at this moment: shows the bubble, and lets the voice be heard once.
// Everything written in a bubble comes from a model: it is only ever set as plain text.
import type { Act } from '../shared/messages.ts';
import type { MARKS } from '../shared/verbs.ts';
import { heardWith } from './babble.ts';

type Spoken = { act: Act; ends: number; heard: boolean; box: HTMLElement | null; asked: number };
export type Screen = { x: number; y: number; seen: boolean }; // in pixels; just above the head

const SIGNS: Record<keyof typeof MARKS, string> = {
  love: '<path d="M12 20C5 15 3 11 3 8a4.5 4.5 0 0 1 9-1.5A4.5 4.5 0 0 1 21 8c0 3-2 7-9 12z" fill="#e0506c"/>',
  ask: '<path d="M8 8.5a4 4 0 1 1 5.5 3.700c-1 .5-1.5 1.200-1.5 2.800M12 19v.1" stroke="#4b6fb8"/>',
  wow: '<path d="M12 4v10M12 19v.1" stroke="#e08a2e"/>',
  no: '<path d="M4 4l16 16M20 4L4 20" stroke="#cf3f3f"/>',
  sad: '<path d="M12 4c4 5 5 7.5 5 10a5 5 0 0 1-10 0c0-2.5 1-5 5-10z" fill="#6aa9e0"/>',
};

export class Bubbles {
  #layer: HTMLElement;
  #portrait: (id: string) => string | null;
  #say: (act: Act, words: string) => void;
  #now = new Map<string, Spoken>(); // one for each creature

  constructor(layer: HTMLElement, portrait: (id: string) => string | null, say: (act: Act, words: string) => void) {
    this.#layer = layer;
    this.#portrait = portrait;
    this.#say = say;
  }
  /** A new act ends what the creature was saying. */
  act(act: Act): void {
    const before = this.#now.get(act.who);
    if (before && act.starts > before.ends) before.ends = Math.min(before.ends, act.starts);
    else if (before) this.#drop(act.who);
    if (act.about || act.words || heardWith(act)) this.#now.set(act.who, { act, ends: Math.max(act.ends, act.arrives + 1200), heard: false, box: null, asked: 0 });
  }
  clear(): void {
    for (const who of [...this.#now.keys()]) this.#drop(who);
  }
  update(now: number, above: (who: string) => Screen | null, width: number): void {
    for (const [who, s] of this.#now) {
      if (now < s.act.arrives) continue;
      if (now >= s.ends) {
        this.#drop(who);
        continue;
      }
      if (!s.heard) {
        s.heard = true;
        const words = heardWith(s.act);
        // Somebody who comes in late does not hear old words, but may still read them.
        if (words && now - s.act.arrives < 700) this.#say(s.act, words);
      }
      if (!s.act.about && !s.act.words) continue;
      s.box ??= this.#box(s.act);
      this.#picture(s, now);
      const at = above(who);
      s.box.hidden = !at?.seen;
      if (!at) continue;
      // Stays on the screen even if its owner is half outside.
      const half = s.box.offsetWidth / 2 + 6;
      const x = Math.min(Math.max(at.x, half), Math.max(half, width - half));
      const y = Math.max(at.y, s.box.offsetHeight + 8);
      s.box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      s.box.style.setProperty('--tail', `${(at.x - x).toFixed(1)}px`);
      s.box.classList.toggle('leaving', s.ends - now < 250);
    }
  }
  #drop(who: string): void {
    this.#now.get(who)?.box?.remove();
    this.#now.delete(who);
  }
  #box(act: Act): HTMLElement {
    const box = document.createElement('div');
    box.className = `bubble ${act.do === 'think' || act.do === 'make' ? 'thinks' : 'says'}`;
    const inside = box.appendChild(document.createElement('div'));
    if (act.about) {
      const row = inside.appendChild(document.createElement('div'));
      row.className = `picture ${act.mark === 'no' ? 'crossed' : ''}`;
      row.append(document.createElement('img'));
      row.hidden = true; // until there is a picture
      if (act.mark) {
        // Our own drawing from the table above, so this may be HTML.
        const sign = row.appendChild(document.createElement('span'));
        sign.className = 'sign';
        sign.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${SIGNS[act.mark]}</svg>`;
      }
    }
    if (act.words) {
      const words = inside.appendChild(document.createElement('p'));
      words.textContent = act.words;
    }
    this.#layer.append(box);
    return box;
  }
  /** The picture may take a moment to be drawn, so ask again now and then. */
  #picture(s: Spoken, now: number): void {
    const img = s.box!.querySelector('img');
    if (!img || img.src || now - s.asked < 100) return;
    s.asked = now;
    const picture = this.#portrait(s.act.about!);
    if (!picture) return;
    img.src = picture;
    img.parentElement!.hidden = false;
  }
}
