// What lies over the home on a wide screen: bubbles, notices, the short lines of text (over.css has their form). This file says which
// look they wear, paints the sprig that grows on them, and gives the buttons among them their sounds. On a narrow screen `data-over` is
// not there, and everything looks as page.css says.
import { glow, lay, plant, sheet } from './paint.ts';
import type { Sheet } from './paint.ts';
import type { UiSounds } from './sound.ts';
import { themeOf } from './themes.ts';
import type { LookName } from './themes.ts';

/** Everything here that is pressed, and its step of the scale. What closes something sounds of closing instead. */
const PRESSED: readonly (readonly [string, number])[] = [
  ['.bubble.asks button', 4], ['.edge', 1], ['.notice .go', 5], ['#through', -2], ['#name-tag', 2],
];
const CLOSES = '.notice .away, #brush-done';
const ALL = [...PRESSED.map(([which]) => which), CLOSES].join(', ');

export class Over {
  #sounds: UiSounds;
  #look: LookName | null = null;
  #sprigs = new Map<LookName, string>();

  constructor(sounds: UiSounds) {
    this.#sounds = sounds;
    const button = (e: Event) => (this.#look && e.target instanceof Element ? e.target.closest<HTMLButtonElement>(ALL) : null);
    document.addEventListener('pointerover', (e) => {
      const b = button(e);
      if (!b || b.disabled || e.pointerType === 'touch' || b.contains(e.relatedTarget as Node | null)) return;
      this.#sounds.hover(this.#look!, 0);
    });
    document.addEventListener('click', (e) => {
      const b = button(e);
      if (!b || b.disabled) return;
      if (b.matches(CLOSES)) this.#sounds.close(this.#look!, true);
      else this.#sounds.press(this.#look!, PRESSED.find(([which]) => b.matches(which))![1]);
    }, true); // before the button itself, which may be gone once it has done its work
  }
  /** The look for where and when it is now; null: a narrow screen. Cheap enough for every frame. */
  wear(look: LookName | null): void {
    if (look === this.#look) return;
    this.#look = look;
    const { dataset, style } = document.body;
    if (!look) return void delete dataset.over;
    dataset.over = look;
    let sprig = this.#sprigs.get(look);
    if (!sprig) this.#sprigs.set(look, (sprig = `url(${sprigOf(look).toDataURL()})`));
    style.setProperty('--o-sprig', sprig);
  }
}

/** Two leaves and a flower (in the cave: slivers of crystal), for the corner of a bubble. They grow from the lower right. */
function sprigOf(look: LookName): Sheet {
  const { leaves, flower, water, glow: light } = themeOf(look);
  return sheet(46, 40, (g) => {
    if (water) {
      glow(g, 26, 24, 18, light, 0.5);
      for (const [kind, turn, size] of [[1, -1.05, 0.62], [2, 0.45, 0.66], [0, -0.3, 0.8]] as const) plant(g, leaves[kind], 27, 36, turn, size);
      return;
    }
    plant(g, leaves[1], 29, 27, -1.75, 0.66);
    plant(g, leaves[2], 27, 25, 0.5, 0.58);
    plant(g, leaves[0], 28, 27, -0.72, 0.6);
    glow(g, 29, 26, 13, light, 0.55);
    lay(g, flower, 29, 26, 0.3, 0.46);
  }, 3);
}
