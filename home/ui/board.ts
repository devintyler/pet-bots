// A carved board with bark round it and moss on its edge, as large as what stands on it: what a panel stands on in the old tree, where
// the others stand on glass (the small panels, clearing.ts; the card of a creature on a phone, sheet-card.ts).
import type { LookName } from './themes.ts';
import { TONES, boardShape, hollow, moss, paintOn } from './tree-wood.ts';
import type { Tone } from './tree-wood.ts';

export const isWood = (look: LookName): boolean => look === 'nook' || look === 'nook-day';
export const toneIn = (look: LookName): Tone => (look === 'nook-day' ? TONES.day : TONES.night);
const ROUND = 40; // so far may bark, moss and shadow reach past it (.w-board in ui.css)

export class Board {
  readonly element = Object.assign(document.createElement('div'), { className: 'w-board' });
  #wood = this.element.appendChild(document.createElement('canvas'));
  #moss = this.element.appendChild(document.createElement('canvas'));
  #painted = '';

  /** Cheap enough for every picture: it is painted anew only when its size or the hour has changed. Hidden where there is no wood. */
  lies(look: LookName, x: number, y: number, w: number, h: number): void {
    const { element } = this, wood = isWood(look), now = `${look} ${w} ${h}`;
    if (element.hidden === wood) element.hidden = !wood;
    if (!wood || !w) return;
    element.style.transform = `translate(${x}px, ${y}px)`;
    if (now === this.#painted) return;
    this.#painted = now;
    paintOn(this.#wood, w, h, ROUND, 1, (g) => hollow(g, boardShape(0, 0, w, h, 1.5), toneIn(look), 12));
    paintOn(this.#moss, w, h, ROUND, 1, (g) => (moss(g, [[w * 0.1, -4], [w * 0.3, -6], [w * 0.52, -4]], 13, 5), moss(g, [[w * 0.66, h + 6], [w * 0.84, h + 7], [w * 0.98, h + 4]], 14, 9)));
  }
}
