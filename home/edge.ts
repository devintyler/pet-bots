// At the edge of the screen, on their side: who is saying something where one cannot see it, with a small picture of the
// face and the words; who has just thought of something or set off to do it, smaller, with the picture of that; and an egg
// that is ready to open. A tap takes the view there. A face never goes without what it is about. Words come from a model:
// they are only ever set as plain text.
import { drawn, signNow } from './aim-signs.ts';
import { signOf } from './bubbles.ts';
import type { Thought } from './bubbles.ts';
import { arrange, thoughtTabs } from './edge-place.ts';

export type Said = { who: string; words: string; arrives: number; ends: number };
/** Where somebody is as the page sees it: on the screen, or off it to one side. `y` in pixels. */
export type Where = { off: false } | { off: true; side: 'left' | 'right'; y: number; elsewhere: boolean };

type Parts = {
  layer: HTMLElement;
  where: (id: string) => Where | null;
  portrait: (id: string) => string | null;
  eggThere: () => boolean;
  name: (id: string) => string;
  go: (id: string) => void;
  /** The band between what is at the top and at the bottom of the screen. */
  room: () => { top: number; bottom: number };
};
type Shown = { id: string; words: string; box: HTMLButtonElement; until: number; since: number; wants?: string }; // wants: whose picture a thought still waits for

/** So long one stays readable after it began, also when what was said is over sooner; and a moment after the end. */
const AT_LEAST = 5000, AFTER = 1500;
const GAP = 6;

export class Edge {
  #p: Parts;
  #said = new Map<string, Shown>();
  #eggs = new Map<string, Shown>();
  #thoughts = new Map<string, Shown>(); // by the key of the thought
  #asked = -1e9;

  constructor(parts: Parts) {
    this.#p = parts;
  }
  clear(): void {
    for (const map of [this.#said, this.#eggs, this.#thoughts]) {
      for (const s of map.values()) s.box.remove();
      map.clear();
    }
  }
  /** `hidden`: a panel is open, and nothing may lie over it. */
  update(now: number, said: readonly Said[], thoughts: readonly Thought[], readyEggs: readonly string[], hidden: boolean): void {
    for (const s of said) {
      let known = this.#said.get(s.who);
      if (!known) this.#said.set(s.who, (known = this.#make(s.who, 'said-off')));
      if (known.words !== s.words) {
        known.words = s.words;
        known.since = now;
        known.box.querySelector('span')!.textContent = s.words;
        known.box.setAttribute('aria-label', `${this.#p.name(s.who)} says: ${s.words}. Go there`);
      }
      known.until = Math.max(s.ends + AFTER, s.arrives + AT_LEAST);
    }
    for (const id of readyEggs)
      if (!this.#eggs.has(id)) {
        const egg = this.#make(id, 'egg-off');
        egg.box.setAttribute('aria-label', 'An egg is ready. Go there');
        this.#eggs.set(id, egg);
      }
    for (const [id, s] of this.#eggs) if (!readyEggs.includes(id)) (s.box.remove(), this.#eggs.delete(id));
    for (const [id, s] of this.#said) if (now >= s.until) (s.box.remove(), this.#said.delete(id));
    // Only for who is out of sight, so that two who can be seen do not take up the room of those who cannot.
    const tabs = thoughtTabs(thoughts.filter((t) => this.#p.where(t.who)?.off), new Set(this.#said.keys()), now);
    for (const t of tabs) if (!this.#thoughts.has(t.key)) this.#thoughts.set(t.key, this.#thought(t));
    for (const [key, s] of this.#thoughts) if (!tabs.some((t) => t.key === key)) (s.box.remove(), this.#thoughts.delete(key));
    // a few times a second is enough, and measuring the screen every frame is not free
    if (performance.now() - this.#asked < 90) return;
    this.#asked = performance.now();
    this.#place(hidden);
  }
  #make(id: string, kind: 'said-off' | 'egg-off' | 'thought-off'): Shown {
    const box = Object.assign(document.createElement('button'), { type: 'button', className: `edge ${kind}`, hidden: true });
    box.append(document.createElement('img'), ...(kind === 'egg-off' ? [] : [document.createElement('span')]));
    box.addEventListener('click', () => this.#p.go(id));
    this.#p.layer.append(box);
    return { id, words: '', box, until: Infinity, since: 0 };
  }
  #thought(t: Thought): Shown {
    const shown = this.#make(t.who, 'thought-off'), picture = shown.box.querySelector('span')!;
    const of = t.aim ? t.aim.to : t.about, sign = t.aim?.sign;
    if (of) picture.append(document.createElement('img'));
    // Our own drawings, so these may be HTML.
    if (sign) picture.insertAdjacentHTML('beforeend', drawn(signNow(sign, this.#p.eggThere())));
    else if (t.mark) picture.insertAdjacentHTML('beforeend', signOf(t.mark));
    shown.wants = of;
    shown.box.setAttribute('aria-label', `${this.#p.name(t.who)} has something in mind. Go there`);
    return shown;
  }
  #place(hidden: boolean): void {
    // eggs first, then what is said, the newest first, and thoughts only where there is room left
    const all = [...this.#eggs.values(), ...[...this.#said.values()].sort((a, b) => b.since - a.since), ...this.#thoughts.values()];
    const there = all.map((s) => ({ s, at: hidden ? null : this.#p.where(s.id) }));
    for (const { s, at } of there) {
      s.box.hidden = !at?.off;
      if (!at?.off) continue;
      s.box.classList.toggle('left', at.side === 'left');
      s.box.classList.toggle('right', at.side === 'right');
      s.box.classList.toggle('elsewhere', at.elsewhere);
      const img = s.box.querySelector('img')!;
      if (!img.getAttribute('src')) {
        const picture = this.#p.portrait(s.id);
        if (picture) img.src = picture;
      }
      const of = s.wants && s.box.querySelector<HTMLImageElement>('span img');
      if (of) {
        const picture = this.#p.portrait(s.wants!);
        if (picture) (of.src = picture), delete s.wants;
      }
    }
    const { top, bottom } = this.#p.room();
    for (const side of ['left', 'right'] as const) {
      const here = there.filter(({ at }) => at?.off && at.side === side) as { s: Shown; at: Extract<Where, { off: true }> }[];
      const ys = arrange(here.map(({ s, at }) => ({ y: at.y, height: s.box.offsetHeight })), top, bottom, GAP);
      here.forEach(({ s }, i) => {
        const y = ys[i], height = s.box.offsetHeight;
        if (y === null) s.box.hidden = true;
        else s.box.style.top = `${(y - height / 2).toFixed(0)}px`;
      });
    }
  }
}
