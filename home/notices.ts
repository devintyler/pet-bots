// A small sign at the top for what one should not miss, in this part of the place or in the other. For the great moments it comes some
// 15 seconds ahead and counts down, also if one looks at the spot already: nothing in the picture says yet that something is coming. A tap
// leads there. The picture never goes there by itself.
import { SIGNS } from './ui/arrange.ts';
import type { Stage } from '../shared/drawing.ts';
import type { Clock } from './clock.ts';
import type { Eye } from './eye.ts';
import { noticesNow } from './notices-words.ts';
import type { Notice } from './notices-words.ts';
import type { Pictures } from './together.ts';
import type { Room } from './room.ts';

// toRoom: into the old tree, to this one's room; false: it could not be, and the sign stays.
// rings: a soft call, once for each. out: if one is inside the tree, out of it first and then `then`; false if one was not inside
type Parts = { room: Room; eye: Eye; stage: Stage; clock: Clock; pictures: Pictures; rings: () => void; out?: (then: () => void) => boolean; toRoom: (who: string, opens: boolean) => Promise<boolean> };

/** ms after which a sign that was put away comes again, if it is one that does. */
const AGAIN = 20 * 60_000;

export class Notices {
  #p: Parts;
  #box = document.getElementById('notices')!;
  #shown = new Map<string, HTMLElement>();
  /** What has been answered or has rung already, and when it was last there. The next time, some days later, it is something new. */
  #dismissed = new Map<string, number>();
  #rung = new Map<string, number>();
  /** Put away for a while (`again`): until then. Otherwise a room would never be opened once its sign was closed. */
  #later = new Map<string, number>();
  #asked = 0;

  constructor(parts: Parts) {
    this.#p = parts;
  }
  /** Every frame; it looks a few times a second. */
  update(): void {
    if (performance.now() - this.#asked < 250) return;
    this.#asked = performance.now();
    const { room, clock } = this.#p;
    const there = noticesNow(room, clock.now(), room.may === 'act'), now = performance.now();
    for (const known of [this.#dismissed, this.#rung]) for (const [key, at] of known) there.some((n) => n.key === key) ? known.set(key, now) : now - at > 60_000 && known.delete(key);
    const all = there.filter((n) => !this.#dismissed.has(n.key) && !(now < (this.#later.get(n.key) ?? 0)) && (n.soon !== undefined || n.seen || !this.#p.eye.sees(n.at.x)));
    for (const [key, box] of this.#shown)
      if (!all.some((n) => n.key === key)) {
        box.remove();
        this.#shown.delete(key);
      }
    for (const n of all) {
      const box = this.#shown.get(n.key) ?? this.#make(n), text = box.querySelector('b')!;
      if (text.textContent !== n.text) text.textContent = n.text;
      const left = box.querySelector('.soon')!, says = n.soon === undefined ? '' : String(n.soon);
      if (left.textContent !== says) left.textContent = says;
      if (this.#rung.has(n.key)) continue;
      this.#rung.set(n.key, now);
      this.#p.rings();
    }
  }
  #make(n: Notice): HTMLElement {
    const { pictures, eye } = this.#p, box = document.createElement('div');
    box.className = `notice ${n.urgent ? 'now' : ''}`;
    const go = Object.assign(document.createElement('button'), { type: 'button', className: 'go' }), text = document.createElement('b');
    text.textContent = n.text; // names come from a model: only ever plain text
    go.append(...n.pictures.map((id) => pictures.of(id, '')), text, Object.assign(document.createElement('span'), { className: 'soon' }));
    go.addEventListener('click', () => {
      this.#dismissed.set(n.key, performance.now());
      if (n.room) return void this.#p.toRoom(n.room.who, n.room.opens).then((went) => went || this.#dismissed.delete(n.key));
      const there = () => eye.show(n.at.x, 0.95, Math.max(eye.close, eye.farFor(3.6))); // also into the other part of the place; wide enough for two
      if (!this.#p.out?.(there)) there();
    });
    const away = Object.assign(document.createElement('button'), { type: 'button', className: 'away', innerHTML: SIGNS.close });
    away.setAttribute('aria-label', 'Not now'); // a drawn cross: the letter × stands where its font puts it, not in the middle (B60)
    away.addEventListener('click', () => (n.again ? this.#later.set(n.key, performance.now() + AGAIN) : this.#dismissed.set(n.key, performance.now())));
    box.append(go, away);
    this.#box.append(box);
    this.#shown.set(n.key, box);
    return box;
  }
}
