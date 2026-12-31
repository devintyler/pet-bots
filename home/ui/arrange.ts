// One panel in the page, two arrangements. Its parts stand in index.html as the small panel (a phone) has them, each with an id
// that other code fills and listens to. For the grown panel they are moved into a frame, and dressed for it; and back again.
// So whatever is wired to them works in both.

/** How a button is dressed in the frame: which kind (`data-b`, pieces.ts), which note (sound.ts), and what it says if it is something else. */
export type Dress = { kind: string; step?: number; says?: string; label?: string; part?: string };

const at = (id: string) => document.getElementById(id)!;
/** `<i data-for="follow">`: the element with that id comes here. */
export const here = (...ids: string[]): string => ids.map((id) => `<i data-for="${id}"></i>`).join('');
/** A small sign, drawn with one line. */
export const line = (d: string, wide?: number): string => `<svg viewBox="0 0 20 20" aria-hidden="true"${wide ? ` style="stroke-width:${wide}"` : ''}><path d="${d}"/></svg>`;
export const SIGNS = { close: line('M5 5l10 10M15 5L5 15'), send: line('M3 10h13M11 5l5 5-5 5'), more: line('M5 10h.01M10 10h.01M15 10h.01', 3), fold: line('M5 8l5 5 5-5') } as const;

export class Arrangement {
  readonly frame: HTMLElement;
  #host: HTMLElement;
  #dress: Record<string, Dress>;
  #places = new Map<HTMLElement, Comment>(); // where each part belongs in the small panel
  #gapOf = new Map<HTMLElement, HTMLElement>(); // and where in the frame. Kept, for one part may stand inside another
  #plain = new Map<HTMLElement, { html?: string; label: string | null }>(); // and what it says there
  on = false;

  /** `markup` is our own, with a `here` for each part that is moved in. `dress`: by id, or by a selector that begins with something else. */
  constructor(host: HTMLElement, markup: string, dress: Record<string, Dress>, className = 'v-frame') {
    this.#host = host;
    this.#dress = dress;
    this.frame = Object.assign(document.createElement('div'), { className, innerHTML: markup });
    for (const gap of this.#gaps()) {
      const e = at(gap.dataset.for!);
      this.#gapOf.set(gap, e);
      const place = document.createComment(e.id);
      e.before(place);
      this.#places.set(e, place);
    }
  }
  #gaps(): HTMLElement[] {
    return [...this.frame.querySelectorAll<HTMLElement>('[data-for]')];
  }
  q<T extends HTMLElement>(selector: string): T {
    return this.frame.querySelector<T>(selector)!;
  }
  /** Moves the parts into the frame, or back. True if that changed anything. */
  set(on: boolean): boolean {
    if (on === this.on) return false;
    this.on = on;
    this.#host.classList.toggle('vine', on);
    if (!on) {
      for (const [e, place] of this.#places) place.after(e);
      for (const [e, { html, label }] of this.#plain) {
        if (html !== undefined) e.innerHTML = html; // as index.html has it
        label === null ? e.removeAttribute('aria-label') : e.setAttribute('aria-label', label);
      }
      this.#plain.clear();
      this.frame.remove();
      return true;
    }
    for (const [gap, e] of this.#gapOf) gap.after(e);
    this.#host.prepend(this.frame);
    for (const [which, { kind, step, says, label, part }] of Object.entries(this.#dress)) {
      const e = document.getElementById(which) ?? this.#host.querySelector<HTMLElement>(which)!;
      this.#plain.set(e, { ...(says !== undefined && { html: e.innerHTML }), label: e.getAttribute('aria-label') });
      e.dataset.b = kind;
      if (step !== undefined) e.dataset.step = String(step);
      if (part) e.dataset.part = part;
      if (says !== undefined) e.innerHTML = says; // our own words and drawings
      if (label) e.setAttribute('aria-label', label);
    }
    return true;
  }
}
/** Writes only what is different, so that whoever watches for changes sees none where there is none. */
export const setHidden = (e: HTMLElement, hidden: boolean): void => void (!!e.hidden !== hidden && (e.hidden = hidden));
export const setText = (e: HTMLElement, words: string): void => void (e.textContent !== words && (e.textContent = words));
