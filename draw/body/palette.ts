// The three to five colours of a record become a whole palette: a lighter and a deeper skin, a shadow, an ink. The model
// chooses the idea; this keeps it soft and in one family.
import type { CreatureRecord } from '../../shared/creature.ts';
import { colourOf, house, lch, mix, shade, toLch, towards } from '../ink/index.ts';
import type { Colour } from '../ink/index.ts';
import type { ColourWord, Shade } from './parts/types.ts';

export type Palette = Record<ColourWord, Colour> & {
  light: Colour; // the skin towards the top
  deep: Colour; // and towards the feet
  shadow: Colour;
  ink: Colour;
  paws: Colour | null;
  hands: Colour | null;
  eye: Colour;
  cheek: Colour;
  lid: Colour;
  heart: Colour;
};

export function paletteOf({ colors, eyes, heart }: CreatureRecord): Palette {
  const main = house(colourOf(colors.main), { darkest: 0.36 }),
    second = house(colourOf(colors.second), { darkest: 0.34 }),
    accent = house(colourOf(colors.accent), { strongest: 0.19 });
  const [L, , hue] = toLch(main);
  // leaves are green, and if the creature has a green of its own, they take that
  const green = [second, accent, main].map(toLch).find(([l, c, h]) => l && h > 105 && h < 175 && c > 0.05);
  const leaf = green ? lch(Math.min(Math.max(green[0], 0.5), 0.78), Math.max(green[1], 0.09), green[2]) : lch(0.66, 0.12, 138);
  const warm = hue > 330 || hue < 115;
  const tame = (hex: string | undefined) => (hex ? house(colourOf(hex), { darkest: 0.36 }) : null);
  return {
    skin: main,
    light: towards(main, 95, 0.12, 0.055, 0.95),
    deep: tame(colors.fade) ?? towards(main, 275, 0.13, -0.075, 1.12),
    shadow: warm ? towards(main, 12, 0.32, -0.15, 1.18) : towards(main, 285, 0.22, -0.16, 1.12),
    ink: towards(lch(Math.min(Math.max(L - 0.42, 0.18), 0.335), 0.075, hue), 262, 0.55), // never black: a deep relative of the skin
    paws: tame(colors.paws),
    hands: tame(colors.hands),
    second,
    accent,
    cream: lch(0.945, 0.03, toLch(second)[2]),
    butter: colourOf('#ffdc80'),
    horn: colourOf('#f1dfa6'),
    leaf,
    leafTip: shade(leaf, 0.1, 0.95, -14),
    inner: mix(main, colourOf('#f7a8a0'), 0.5),
    tuft: Math.abs(toLch(second)[0] - L) < 0.05 ? shade(second, -0.1) : second, // or it could not be told from the skin
    eye: eyes.kind === 'glow' ? house(colourOf(eyes.color ?? '#ffe08a'), { darkest: 0.75 }) : house(colourOf(eyes.color ?? '#7a4a24'), { darkest: 0.3, lightest: 0.8, strongest: 0.2 }),
    cheek: L > 0.6 ? colourOf('#f2806a') : mix(main, colourOf('#ff9d7c'), 0.6),
    lid: shade(main, -0.075, 1.1),
    heart: heart ? house(colourOf(heart.color ?? colors.accent), { darkest: 0.7, strongest: 0.19 }) : accent,
  };
}

/** The palette for one part, if the record gives that part a colour of its own. */
export function tinted(p: Palette, color: string | undefined, isHorn: boolean): Palette {
  if (!color) return p;
  const c = house(colourOf(color), { darkest: 0.36, strongest: 0.19 });
  return { ...p, accent: c, second: c, leaf: c, leafTip: shade(c, 0.09), tuft: c, horn: isHorn ? c : p.horn };
}
export const pick = (p: Palette, s: Shade): Colour => (typeof s === 'string' ? p[s] : shade(p[s[0]], ...(s.slice(1) as [number, number?, number?])));
