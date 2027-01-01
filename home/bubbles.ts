// Who is saying or thinking something at this moment: shows the bubble, and lets the voice be heard once.
// Everything written in a bubble comes from a model: it is only ever set as plain text.
import type { Act } from '../shared/messages.ts';
import type { MARKS } from '../shared/verbs.ts';
import { aimShows, drawn, signNow } from './aim-signs.ts';
import { heardWith } from './babble.ts';
import { PATIENCE } from './talk.ts';

type Spoken = { act: Act; ends: number; heard: boolean; box: HTMLElement | null; asked: number; aims?: HTMLElement | null; tapped?: number };
/** You tapped a picture of its question (questions.ts): `asked` is the act that asks it. */
export type OnAnswer = { may: () => boolean; tell: (who: string, asked: number, pick: number) => void };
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
  #answer: OnAnswer | null = null;
  #now = new Map<string, Spoken>(); // one for each creature
  #mulls = new Map<string, { box: HTMLElement; since: number }>(); // who thinks about what you said to it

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
  /** Has it a bubble over its head at this moment: words, a question, a thought of its own, or where it sets off to? */
  showing(who: string, now: number): boolean {
    const s = this.#now.get(who);
    return !!s && (!!s.aims || (now >= s.act.arrives && now < s.ends && !!(s.act.about || s.act.words)));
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
    this.mull([], () => null, 0);
  }
  /** Three small lights over whoever thinks about what you said to it (talk.ts), until it says something or the patience is over. */
  mull(who: readonly string[], above: (who: string) => Screen | null, width: number): void {
    for (const [id, { box }] of this.#mulls) if (!who.includes(id)) (box.remove(), this.#mulls.delete(id));
    for (const id of who) {
      let m = this.#mulls.get(id);
      if (!m) {
        const box = this.#layer.appendChild(Object.assign(document.createElement('div'), { className: 'bubble thinks mulls' }));
        box.setAttribute('aria-hidden', 'true'); // the card says it in words
        box.appendChild(document.createElement('div')).append(...[0, 1, 2].map(() => document.createElement('i')));
        this.#mulls.set(id, (m = { box, since: performance.now() }));
      }
      place(m.box, performance.now() - m.since < PATIENCE ? above(id) : null, width);
    }
  }
  /** Does it think about what you said, for all to see? */
  mulling(who: string): boolean {
    return this.#mulls.has(who);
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
      s.box ??= s.act.asks ? this.#question(s) : this.#box(s.act);
      if (s.act.asks) this.#pictures(s, now);
      else this.#picture(s, now);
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
    snug(box);
    return box;
  }
  /** Who may answer: the owner's page (`may`). A page that only looks sees the question too, and cannot tap. */
  set answers(on: OnAnswer) {
    this.#answer = on;
  }
  /**
   * A question to you: its words, and two or three pictures in a row to tap. They bob one after the other, so that one sees they
   * can be pressed. When it is trying to remember (`guess`), the one it thinks you said stands a little higher, with a heart.
   */
  #question(s: Spoken): HTMLElement {
    const { act } = s, asks = act.asks!, box = document.createElement('div');
    box.className = 'bubble says asks';
    const inside = box.appendChild(document.createElement('div'));
    if (act.words) inside.appendChild(document.createElement('p')).textContent = act.words;
    const row = inside.appendChild(document.createElement('div'));
    row.className = 'choices';
    asks.options.forEach((choice, i) => {
      const button = row.appendChild(document.createElement('button'));
      button.type = 'button';
      button.style.setProperty('--i', String(i));
      button.disabled = !this.#answer?.may();
      if (asks.guess === i) button.classList.add('guess');
      if (choice.sign) button.innerHTML = drawn(signNow(choice.sign, this.#eggThere())); // our own drawings, so this may be HTML
      else button.append(Object.assign(document.createElement('img'), { alt: '' }));
      if (asks.guess === i) button.appendChild(Object.assign(document.createElement('span'), { className: 'sign' })).innerHTML = signOf('love');
      button.setAttribute('aria-label', `Answer with picture ${i + 1} of ${asks.options.length}`);
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        if (s.tapped !== undefined || !this.#answer?.may()) return;
        s.tapped = i;
        box.classList.add('answered');
        button.classList.add('chosen');
        const answer = this.#answer;
        setTimeout(() => answer.tell(act.who, act.act, i), 380); // a beat to see the tapped one swell before it answers
      });
    });
    this.#layer.append(box);
    snug(box);
    return box;
  }
  /** The pictures of a question: each may take a moment to be drawn. */
  #pictures(s: Spoken, now: number): void {
    if (now - s.asked < 100) return;
    s.asked = now;
    s.box!.querySelectorAll<HTMLImageElement>('.choices img').forEach((img, i) => {
      if (img.src) return;
      const choice = s.act.asks!.options.filter((c) => !c.sign)[i], picture = choice?.id && this.#portrait(choice.id);
      if (picture) img.src = picture;
    });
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
/** On a wide screen a line that had to break is balanced (ui/over.css), and its bubble draws in to it: a box as wide as it may be would stand half empty. */
function snug(box: HTMLElement): void {
  const p = document.body.dataset.over ? box.querySelector('p') : null;
  if (!p?.firstChild) return;
  const words = document.createRange(), wide = p.getBoundingClientRect().width;
  words.selectNodeContents(p);
  if (wide) p.style.width = `${Math.ceil((words.getBoundingClientRect().width / wide) * p.offsetWidth) + 1}px`; // as parts of each other, for it is just growing
}
/** How large each bubble is. Asked of the page once, and then only told when it changes: asking in every frame makes the page lay itself out anew. */
const sizes = new WeakMap<Element, { w: number; h: number }>();
let watching: ResizeObserver | null = null;
function sizeOf(box: HTMLElement): { w: number; h: number } {
  const known = sizes.get(box);
  if (known) return known;
  watching ??= new ResizeObserver((all) => {
    for (const { target } of all) if (!(target as HTMLElement).hidden) sizes.set(target, { w: (target as HTMLElement).offsetWidth, h: (target as HTMLElement).offsetHeight });
  });
  const size = { w: box.offsetWidth, h: box.offsetHeight };
  if (size.w) (sizes.set(box, size), watching.observe(box));
  return size;
}
/** Above the head. It stays on the screen even if whoever has it is half outside. */
export function place(box: HTMLElement, at: Screen | null, width: number): void {
  if (box.hidden !== !at?.seen) box.hidden = !at?.seen;
  if (!at?.seen) return;
  const { w, h } = sizeOf(box), half = w / 2 + 6, x = Math.min(Math.max(at.x, half), Math.max(half, width - half)), y = Math.max(at.y, h + 8);
  box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  const tail = `${(at.x - x).toFixed(1)}px`;
  if (box.style.getPropertyValue('--tail') !== tail) box.style.setProperty('--tail', tail); // it changes the form, not only the place
}
