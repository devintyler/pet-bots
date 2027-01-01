// What is new, the word beside the album, and the note for whoever only looks, on a wide screen. How they look is in bits.css; here they
// get the look of the hour, a painted leaf for it, and their sounds.
import type { UiSounds } from './sound.ts';
import { LOOKS, themeOf } from './themes.ts';
import type { LookName } from './themes.ts';

const leaves = new Map<LookName, string>();
const leafOf = (look: LookName): string => {
  if (!leaves.has(look)) leaves.set(look, `url(${themeOf(look).leaves[0].toDataURL()})`);
  return leaves.get(look)!;
};

export class Bits {
  #all: HTMLElement[];
  #look: LookName | null = null;
  #on = false;
  constructor(sounds: UiSounds, ids: readonly string[]) {
    this.#all = ids.map((id) => document.getElementById(id)!);
    for (const [i, host] of this.#all.entries()) {
      const pressable = (e: Event) => (e.target as Element).closest<HTMLElement>('button, summary');
      host.addEventListener('pointerover', (e) => {
        const b = pressable(e);
        if (this.#on && this.#look && b && !b.contains(e.relatedTarget as Node | null)) sounds.hover(this.#look, 1);
      });
      host.addEventListener('click', (e) => {
        const b = pressable(e);
        if (!this.#on || !this.#look || !b) return;
        if (b.tagName === 'SUMMARY') return (host as HTMLDetailsElement).open ? sounds.close(this.#look, true) : sounds.grow(this.#look, false);
        sounds.press(this.#look, b.matches('.more') ? 6 : [3, 5, 1, 7][(Math.max(0, [...host.querySelectorAll('button')].indexOf(b as HTMLButtonElement)) + i) % 4]);
      });
    }
  }
  arrange(on: boolean): void {
    this.#on = on;
    for (const e of this.#all) e.classList.toggle('bit', on);
  }
  look(look: LookName): void {
    if (!this.#on || look === this.#look) return; // a phone needs no leaf
    this.#look = look;
    for (const e of this.#all) {
      e.classList.remove(...LOOKS);
      e.classList.add(look);
      e.style.setProperty('--leaf', leafOf(look));
    }
  }
}
