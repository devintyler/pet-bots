// "Something is happening": a small sign at the top, for what one should not miss while looking somewhere else, in this part of the
// place or in the other. A tap leads there. Whoever sees it already gets no sign.
import type { Stage } from '../shared/drawing.ts';
import { areaAt } from '../shared/place.ts';
import type { Clock } from './clock.ts';
import type { Eye } from './eye.ts';
import { noticesNow } from './notices-words.ts';
import type { Notice } from './notices-words.ts';
import type { Pictures } from './together.ts';
import type { Room } from './room.ts';

type Parts = { room: Room; eye: Eye; stage: Stage; clock: Clock; pictures: Pictures; rings: () => void }; // rings: a soft call, once for each

export class Notices {
  #p: Parts;
  #box = document.getElementById('notices')!;
  #shown = new Map<string, HTMLElement>();
  #dismissed = new Set<string>();
  #rung = new Set<string>();
  #asked = 0;

  constructor(parts: Parts) {
    this.#p = parts;
  }
  /** Every frame; it looks a few times a second. */
  update(wide: number): void {
    if (performance.now() - this.#asked < 250) return;
    this.#asked = performance.now();
    const { room, clock } = this.#p;
    const all = noticesNow(room, clock.now(), room.may === 'act').filter((n) => !this.#dismissed.has(n.key) && !this.#inSight(n, wide));
    for (const [key, box] of this.#shown)
      if (!all.some((n) => n.key === key)) {
        box.remove();
        this.#shown.delete(key);
      }
    for (const n of all) {
      const box = this.#shown.get(n.key) ?? this.#make(n), text = box.querySelector('b')!;
      if (text.textContent !== n.text) text.textContent = n.text;
      if (this.#rung.has(n.key)) continue;
      this.#rung.add(n.key);
      this.#p.rings();
    }
  }
  #inSight({ at }: Notice, wide: number): boolean {
    const { eye, room } = this.#p;
    if (room.place && areaAt(room.place, at.x)?.id !== undefined && areaAt(room.place, at.x)!.id !== eye.area) return false;
    return Math.abs(at.x - eye.is.x) < (eye.tall() * wide) / 2 - 0.3;
  }
  #make(n: Notice): HTMLElement {
    const { pictures, eye } = this.#p, box = document.createElement('div');
    box.className = `notice ${n.urgent ? 'now' : ''}`;
    const go = Object.assign(document.createElement('button'), { type: 'button', className: 'go' }), text = document.createElement('b');
    text.textContent = n.text; // names come from a model: only ever plain text
    go.append(...n.pictures.map((id) => pictures.of(id, '')), text);
    go.addEventListener('click', () => {
      this.#dismissed.add(n.key);
      eye.show(n.at.x, 0.9, 6.5); // also into the other part of the place
    });
    const away = Object.assign(document.createElement('button'), { type: 'button', className: 'away', textContent: '×' });
    away.setAttribute('aria-label', 'Not now');
    away.addEventListener('click', () => this.#dismissed.add(n.key));
    box.append(go, away);
    this.#box.append(box);
    this.#shown.set(n.key, box);
    return box;
  }
}
