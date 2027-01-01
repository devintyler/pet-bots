// The card of a creature on a phone: a low sheet from below, so that the creature itself stays in sight above it. The same parts as on a
// wide screen (creature-card.ts), closer together; what opens takes the place of what stands in the middle, and scrolls. Glass
// outside, and wood for whoever is in the old tree. Where everything stands is in phone.css.
import { ROUND } from './clearing.ts';
import { FRAME } from './creature-card.ts';
import type { Form } from './creature-card.ts';
import type { Brush } from './paint.ts';
import type { Shape } from './panel.ts';
import type { LookName } from './themes.ts';
import { Board } from './board.ts';

/** The lowest that an open part may be made, also while the keyboard is up. */
const LEAST = 110;
const room = (): number => parseFloat(document.body.style.getPropertyValue('--room')) || innerHeight;

class SheetCard implements Form {
  readonly name: 'sheet' | 'sheet-tree';
  readonly classes: readonly string[];
  readonly frame = FRAME;
  readonly shape: Shape;
  readonly twig = 20;
  readonly quick = 1.8;
  readonly words = [0.2, 0.05] as const;
  readonly wood?: HTMLElement;
  #board: Board | null = null;
  #look: LookName = 'nook';

  constructor(tree: boolean) {
    this.name = tree ? 'sheet-tree' : 'sheet';
    this.classes = tree ? ['p-sheet', 'p-wood'] : ['p-sheet'];
    this.shape = { ...ROUND, ...(!tree && { veil: (c) => c }) };
    if (!tree) return;
    this.#board = new Board();
    this.wood = this.#board.element;
  }
  /** phone.css says where: its foot stands on the row of faces, or on the keyboard. */
  place(): void {}
  drawer(frame: HTMLElement): number {
    const scroll = frame.querySelector<HTMLElement>('.v-scroll')!, faces = document.body.classList.contains('typing') ? 0 : document.getElementById('who')!.offsetHeight;
    return Math.max(LEAST, room() - faces - 14 - (frame.offsetHeight - scroll.offsetHeight));
  }
  opens(_: HTMLElement, look: LookName): void {
    this.#look = look;
  }
  look(look: LookName): void {
    this.#look = look;
  }
  /** The wood is as high as what is on it, and painted anew only when that has changed. */
  grows(_: Brush, __: number, x: number, y: number): void {
    const { offsetWidth: w, offsetHeight: h } = document.querySelector<HTMLElement>('#card .v-frame')!;
    this.#board?.lies(this.#look, x, y, w, h);
  }
}
export const sheetCard = (tree: boolean): Form => new SheetCard(tree);
