// Who is saying or thinking something at this moment: shows the bubble, and lets the voice be heard once.
// Everything written in a bubble comes from a model: it is only ever set as plain text.
import type { Act } from '../shared/messages.ts';
import type { MARKS } from '../shared/verbs.ts';
import { aimShows, drawn, signNow } from './aim-signs.ts';
import { heardWith } from './babble.ts';

type Spoken = { act: Act; ends: number; heard: boolean; box: HTMLElement | null; asked: number; aims?: HTMLElement | null };
/** What is on somebody's mind: a picture of whom or what, a mark, or what it has set out to do. */
export type Thought = { who: string; key: string; from: number; about?: string; mark?: keyof typeof MARKS; aim?: NonNullable<Act['aim']> };
export type Screen = { x: number; y: number; seen: boolean }; // in pixels; just above the head

const SIGNS: Record<keyof typeof MARKS, string> = {
  love: '<path d="M12 20C5 15 3 11 3 8a4.5 4.5 0 0 1 9-1.5A4.5 4.5 0 0 1 21 8c0 3-2 7-9 12z" fill="#e0506c"/>',
  ask: '<path d="M8 8.5a4 4 0 1 1 5.5 3.700c-1 .5-1.5 1.200-1.5 2.800M12 19v.1" stroke="#4b6fb8"/>',
  wow: '<path d="M12 4v10M12 19v.1" stroke="#e08a2e"/>',
  no: '<path d="M4 4l16 16M20 4L4 20" stroke="#cf3f3f"/>',
  sad: '<path d="M12 4c4 5 5 7.5 5 10a5 5 0 0 1-10 0c0-2.5 1-5 5-10z" fill="#6aa9e0"/>',
};

/** The drawing of a mark, for other bubbles. */
export const signOf = (mark: keyof typeof MARKS): string => `<svg viewBox="0 0 24 24" fill="none" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${SIGNS[mark]}</svg>`;

export class Bubbles {
  #layer: HTMLElement;
  #portrait: (id: string) => string | null;
  #say: (act: Act, words: string) => void;
  #eggThere: () => boolean;
  #now = new Map<string, Spoken>(); // one for each creature

  constructor(layer: HTMLElement, portrait: (id: string) => string | null, say: (act: Act, words: string) => void, eggThere: () => boolean) {
    this.#layer = layer;
    this.#portrait = portrait;
    this.#say = say;
    this.#eggThere = eggThere;
  }
  /** A new act ends what the creature was saying. */
  act(act: Act): void {
    const before = this.#now.get(act.who);
    if (before && act.starts > before.ends) before.ends = Math.min(before.ends, act.starts);
    else if (before) this.#drop(act.who);
    if (act.about || act.words || act.aim || heardWith(act)) this.#now.set(act.who, { act, ends: Math.max(act.ends, act.arrives + 1200), heard: false, box: null, asked: 0 });
  }
  /** Is it saying something at this moment? */
  speaking(who: string, now: number): boolean {
    const s = this.#now.get(who);
    return !!s?.act.words && now >= s.act.arrives && now < s.ends;
  }
  /** Everything that is being said aloud at this moment, wherever its speaker is. */
  said(now: number): { who: string; words: string; arrives: number; ends: number }[] {
    return [...this.#now].flatMap(([who, { act, ends }]) => (act.words && act.do !== 'think' && now >= act.arrives && now < ends ? [{ who, words: act.words, arrives: act.arrives, ends }] : []));
  }
  /** What anybody has just thought, or decided to do, wherever it is (edge.ts). Words that are said aloud are not here. */
  thoughts(): Thought[] {
    return [...this.#now].flatMap(([who, { act }]): Thought[] => {
      const key = `${who} ${act.act}`;
      if (act.aim) return [{ who, key, from: act.starts, aim: act.aim }];
      return act.about && (act.do === 'think' || !act.words) ? [{ who, key, from: act.arrives, about: act.about, ...(act.mark && { mark: act.mark }) }] : [];
    });
  }
  clear(): void {
    for (const who of [...this.#now.keys()]) this.#drop(who);
  }
  update(now: number, above: (who: string) => Screen | null, width: number): void {
    for (const [who, s] of this.#now) {
      this.#aim(s, now, above(who), width);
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
      place(s.box, above(who), width);
      s.box.classList.toggle('leaving', s.ends - now < 250);
    }
  }
  /** What it has in mind, while it is on its way. */
  #aim(s: Spoken, now: number, at: Screen | null, width: number): void {
    const { aim, starts, arrives } = s.act;
    if (!aim) return;
    if (!aimShows(starts, arrives, now)) {
      s.aims?.remove();
      s.aims = null;
      return;
    }
    s.aims ??= this.#aimBox(aim);
    const img = s.aims.querySelector('img');
    if (img && !img.src && now - s.asked > 100) {
      s.asked = now;
      const picture = this.#portrait(aim.to!);
      if (picture) img.src = picture;
    }
    place(s.aims, img && !img.src ? null : at, width);
  }
  #aimBox({ to, sign }: NonNullable<Act['aim']>): HTMLElement {
    const box = Object.assign(document.createElement('div'), { className: 'bubble thinks aims' }), row = box.appendChild(document.createElement('div')).appendChild(document.createElement('div'));
    row.className = 'picture';
    if (to) row.append(document.createElement('img'));
    // Whom it goes to and what it will do there stand side by side, the same size (the owner's choice); alone, either is larger.
    if (to && sign) row.classList.add('pair');
    if (sign) row.appendChild(Object.assign(document.createElement('span'), { className: to ? 'deed' : 'place' })).innerHTML = drawn(signNow(sign, this.#eggThere())); // our own drawings, so this may be HTML
    this.#layer.append(box);
    return box;
  }
  #drop(who: string): void {
    this.#now.get(who)?.box?.remove();
    this.#now.get(who)?.aims?.remove();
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
        sign.innerHTML = signOf(act.mark);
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
/** Above the head. It stays on the screen even if whoever has it is half outside. */
function place(box: HTMLElement, at: Screen | null, width: number): void {
  box.hidden = !at?.seen;
  if (!at) return;
  const half = box.offsetWidth / 2 + 6, x = Math.min(Math.max(at.x, half), Math.max(half, width - half)), y = Math.max(at.y, box.offsetHeight + 8);
  box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  box.style.setProperty('--tail', `${(at.x - x).toFixed(1)}px`);
}
