// The moment a heart fills, as it is seen: a heart rises from the creature, swells, and bursts into small ones (more of them, a ring and
// gold for the big ones, 3, 6, 9 and 10). The creature itself stops and looks out at you (world/moment.ts); the sound is `Sounds.heart`.
//
// THE PLACE FOR WHAT A HEART BRINGS BEYOND THE MOMENT: `AFTER_BURST`. Heart 3 (the room in the old tree) hooks in there: it is called
// once, when the heart has burst, with who it was and the heart; nothing in it has to be drawn here.
import { BIG_HEARTS } from '../shared/together.ts';
import { BURST } from './heart-notes.ts';
import type { Screen } from './bubbles.ts';

export const AFTER_BURST: Partial<Record<number, (who: string) => void>> = {};

const HEART = '<svg viewBox="0 0 24 24"><path d="M12 21C5 15.500 3 11.500 3 8.500a4.800 4.800 0 0 1 9-2.300A4.800 4.800 0 0 1 21 8.500c0 3-2 7-9 12.500z"/></svg>';
const PINK = '#e0506c', GOLD = '#e9b93a';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

type Shown = { who: string; box: HTMLElement; until: number };

export class HeartMoments {
  #layer: HTMLElement;
  #shown: Shown[] = [];
  constructor(layer: HTMLElement) {
    this.#layer = layer;
  }
  /** `hearts` has just filled for `who`. */
  show(who: string, hearts: number): void {
    const big = BIG_HEARTS.includes(hearts), gold = hearts === 10, colour = gold ? GOLD : PINK, quiet = calm();
    const box = Object.assign(document.createElement('div'), { className: `heart-fx${big ? ' big' : ''}${gold ? ' gold' : ''}` });
    const heart = Object.assign(document.createElement('span'), { className: 'rising', innerHTML: HEART });
    heart.style.color = colour;
    box.append(heart);
    this.#layer.append(box);
    const rise = quiet ? 0 : (big ? 90 : 62);
    heart.animate(
      [
        { transform: 'translate(-50%, 0) scale(0.3)', opacity: 0 },
        { transform: `translate(-50%, ${-rise * 0.5}px) scale(0.9)`, opacity: 1, offset: 0.35 },
        { transform: `translate(-50%, ${-rise}px) scale(${big ? 1.9 : 1.5})`, opacity: 1 },
      ],
      { duration: BURST * 1000, easing: 'ease-out', fill: 'forwards' },
    );
    const total = (BURST + (big ? 2.6 : 1.5)) * 1000;
    setTimeout(() => this.#burst(box, heart, colour, big, gold, rise), BURST * 1000);
    setTimeout(() => {
      box.remove();
      this.#shown = this.#shown.filter((s) => s.box !== box);
    }, total + 200);
    this.#shown.push({ who, box, until: performance.now() + total });
    setTimeout(() => AFTER_BURST[hearts]?.(who), BURST * 1000);
  }
  #burst(box: HTMLElement, heart: HTMLElement, colour: string, big: boolean, gold: boolean, rise: number): void {
    heart.animate([{ transform: `translate(-50%, ${-rise}px) scale(${big ? 1.9 : 1.5})`, opacity: 1 }, { transform: `translate(-50%, ${-rise}px) scale(${big ? 2.6 : 2})`, opacity: 0 }], { duration: 220, fill: 'forwards' });
    const quiet = calm(), count = big ? (gold ? 18 : 14) : 7, reach = big ? 120 : 70;
    if (big) {
      const ring = Object.assign(document.createElement('span'), { className: 'ring' });
      ring.style.borderColor = colour;
      ring.style.top = `${-rise}px`;
      box.append(ring);
      ring.animate([{ transform: 'translate(-50%, -50%) scale(0.2)', opacity: 0.9 }, { transform: `translate(-50%, -50%) scale(${quiet ? 1 : 3.2})`, opacity: 0 }], { duration: 1100, easing: 'ease-out', fill: 'forwards' });
    }
    for (let i = 0; i < count; i++) {
      const bit = Object.assign(document.createElement('span'), { className: 'bit', innerHTML: HEART });
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5, far = reach * (0.55 + Math.random() * 0.5), size = (big ? 15 : 11) + Math.random() * 6;
      bit.style.cssText = `color:${gold && i % 3 === 0 ? '#fff3b0' : colour};width:${size}px;height:${size}px;top:${-rise}px`;
      box.append(bit);
      const dx = Math.cos(angle) * far, dy = Math.sin(angle) * far * 0.8 - (quiet ? 0 : 14);
      bit.animate(
        [
          { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 1 },
          { transform: `translate(calc(-50% + ${quiet ? 0 : dx}px), calc(-50% + ${quiet ? 0 : dy}px)) scale(1)`, opacity: 1, offset: 0.55 },
          { transform: `translate(calc(-50% + ${quiet ? 0 : dx * 1.15}px), calc(-50% + ${quiet ? 0 : dy * 1.15 + 18}px)) scale(0.7)`, opacity: 0 },
        ],
        { duration: (big ? 1700 : 1200) + Math.random() * 400, easing: 'ease-out', fill: 'forwards' },
      );
    }
  }
  /** Every frame: each one stays over its creature's head. */
  update(above: (who: string) => Screen | null, width: number): void {
    for (const s of this.#shown) {
      const at = above(s.who);
      s.box.hidden = !at?.seen;
      if (!at) continue;
      const x = Math.min(Math.max(at.x, 30), width - 30), y = Math.max(at.y, 120);
      s.box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }
  /** Is a heart rising or bursting over its head just now? */
  showing(who: string): boolean {
    return this.#shown.some((s) => s.who === who && s.until > performance.now());
  }
  clear(): void {
    for (const s of this.#shown) s.box.remove();
    this.#shown = [];
  }
}
