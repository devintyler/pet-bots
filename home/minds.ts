// Heart 9: a small picture bubble over the head of the one you are looking at, showing what it is really about (world/mind.ts says
// what; minds-words.ts says when it may show, and the card's words). Only the owner's pages are told any thoughts at all.
//
// Pictures only, our own: whom or what (its portrait), a drawn sign for a place or a deed, and "you", which is drawn as your hand,
// the way you are in the home. A small mark in the corner says how it feels about it: a heart, a tear, a red cross.
import type { OnMind } from '../shared/mind.ts';
import type { AIMS } from '../shared/verbs.ts';
import { drawn, signNow } from './aim-signs.ts';
import { signOf } from './bubbles.ts';
import type { Screen } from './bubbles.ts';
import { mindShows } from './minds-words.ts';

/** You, as the open hand that strokes and carries it, with a heart in the palm. Our own drawing, in the ink of the page. */
export const YOU = '<svg viewBox="0 0 24 24" fill="none" stroke="#1e3b3a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8.200 21.500C5.700 19.800 3.600 16.600 3 14.200c-.4-1.500 1.300-2.300 2.300-1.100L7 15.200V6a1.300 1.300 0 0 1 2.600 0v5.500V3.900a1.300 1.300 0 0 1 2.600 0v7.600V4.700a1.300 1.300 0 0 1 2.600 0v6.900V6.700a1.300 1.300 0 0 1 2.600 0v8.300c0 3.500-1.600 6.500-4.700 6.500z" fill="#f4cfa8"/><path d="M12.300 18.600c-2.100-1.500-2.700-2.600-2.700-3.400a1.300 1.300 0 0 1 2.700-.6 1.300 1.300 0 0 1 2.700.6c0 .8-.6 1.900-2.700 3.400z" fill="#e0506c" stroke-width="1"/></svg>';

type Piece = { you: true } | { of: string } | { sign: (typeof AIMS)[number] };
/** What is drawn for a thought: one or two pictures side by side. */
export function piecesOf(m: OnMind): Piece[] {
  const of: Piece[] = m.of ? [{ of: m.of }] : [], sign: Piece[] = m.sign ? [{ sign: m.sign }] : [];
  switch (m.kind) {
    case 'you':
    case 'missed you': return [{ you: true }];
    case 'jealous': return [{ you: true }, ...of]; // your hand, on that one
    case 'throw': return [...of, { sign: 'play' }];
    case 'wants': return [...of, { sign: 'shop' }];
    case 'make': return [{ sign: 'make' }, ...of];
    case 'sleepy': return [{ sign: 'bed' }];
    case 'go':
    case 'with': return [...of, ...sign];
    default: return of; // cross, wish, low: whom or what, and the mark says the rest
  }
}

type Shown = { who: string; key: string; box: HTMLElement; asked: number };

export class MindBubbles {
  #layer: HTMLElement;
  #portrait: (id: string) => string | null;
  #eggThere: () => boolean;
  #shown = new Map<string, Shown>();

  constructor(layer: HTMLElement, portrait: (id: string) => string | null, eggThere: () => boolean) {
    this.#layer = layer;
    this.#portrait = portrait;
    this.#eggThere = eggThere;
  }
  /**
   * Every frame. `minds`: what those with nine hearts have on their minds. `focus`: whose card is open and whom the view follows.
   * `far`: how far away the view is. `busy`: it has another bubble over its head just now (it says, asks or sets off somewhere).
   */
  update(now: number, minds: ReadonlyMap<string, OnMind>, focus: readonly (string | null)[], far: number, busy: (who: string) => boolean, above: (who: string) => Screen | null, width: number): void {
    for (const [who, m] of minds) {
      const key = JSON.stringify(m), at = above(who), was = this.#shown.get(who);
      if (!at?.seen || !mindShows(m, who, focus, far, busy(who))) {
        if (was) this.#leave(who);
        continue;
      }
      if (was && was.key !== key) this.#leave(who); // it changed its mind: the old one goes, the new one pops up
      const s = this.#shown.get(who) ?? this.#add(who, key, m);
      this.#pictures(s, now);
      place(s.box, at, width);
    }
    for (const who of this.#shown.keys()) if (!minds.has(who)) this.#leave(who);
  }
  clear(): void {
    for (const s of this.#shown.values()) s.box.remove();
    this.#shown.clear();
  }
  #add(who: string, key: string, m: OnMind): Shown {
    const box = Object.assign(document.createElement('div'), { className: `bubble thinks aims mind${m.moment ? ' first' : ''}` });
    const row = box.appendChild(document.createElement('div')).appendChild(document.createElement('div'));
    const pieces = piecesOf(m);
    row.className = `picture${pieces.length > 1 ? ' pair' : ''}${m.mark === 'no' ? ' crossed' : ''}`;
    for (const p of pieces) {
      if ('of' in p) row.append(Object.assign(document.createElement('img'), { alt: '' }));
      else row.appendChild(Object.assign(document.createElement('span'), { className: pieces.length > 1 && row.childElementCount ? 'deed' : 'place' })).innerHTML = 'you' in p ? YOU : drawn(signNow(p.sign, this.#eggThere())); // our own drawings, so this may be HTML
    }
    if (!pieces.length && m.mark) row.appendChild(Object.assign(document.createElement('span'), { className: 'place' })).innerHTML = signOf(m.mark); // only a feeling: the mark, large
    else if (m.mark) row.appendChild(Object.assign(document.createElement('span'), { className: 'sign' })).innerHTML = signOf(m.mark);
    box.setAttribute('aria-hidden', 'true'); // the card says it in words
    this.#layer.append(box);
    const s = { who, key, box, asked: 0 };
    this.#shown.set(who, s);
    return s;
  }
  /** A portrait may take a moment to be drawn: ask again now and then, and show the bubble only when it has all its pictures. */
  #pictures(s: Shown, now: number): void {
    const imgs = [...s.box.querySelectorAll('img')].filter((img) => !img.src);
    s.box.classList.toggle('waiting', imgs.length > 0);
    if (!imgs.length || now - s.asked < 100) return;
    s.asked = now;
    const m = JSON.parse(s.key) as OnMind, picture = m.of && this.#portrait(m.of);
    if (picture) imgs.forEach((img) => (img.src = picture));
  }
  #leave(who: string): void {
    const s = this.#shown.get(who);
    if (!s) return;
    this.#shown.delete(who);
    s.box.classList.add('leaving');
    setTimeout(() => s.box.remove(), 260);
  }
}

/** Above the head, as the other bubbles are; kept on the screen. */
function place(box: HTMLElement, at: Screen, width: number): void {
  const half = box.offsetWidth / 2 + 6, x = Math.min(Math.max(at.x, half), Math.max(half, width - half)), y = Math.max(at.y, box.offsetHeight + 8);
  box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  box.style.setProperty('--tail', `${(at.x - x).toFixed(1)}px`);
}
