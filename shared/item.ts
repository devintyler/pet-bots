// The item record: a thing that can be found, made, carried, given and thrown. Drawn by the same code as the creatures,
// from one to eight simple forms on top of each other.
import { colour, list, maybe, number, object, oneOf, text, yesNo } from './check.ts';
import type { Typed } from './check.ts';
import { SURFACES } from './creature.ts';

export const FORMS = ['round', 'oval', 'drop', 'star', 'heart', 'moon', 'box', 'gem', 'leaf', 'pebble', 'jar', 'cup', 'boat', 'cap', 'stick'] as const;
export const SOUNDS = ['none', 'ring', 'squeak', 'rattle', 'hum', 'plop'] as const;

/** What food tastes of. Everybody has a taste of their own, and nobody ever has to eat. */
export const TASTES = ['sweet', 'fresh', 'warm', 'strange'] as const;
export type Taste = (typeof TASTES)[number];

export const ItemRecord = object({
  name: text(24),
  note: text(120, 'It is what it is.'),
  size: number(0.08, 0.24, 0.14), // half its width, in the measure of the place (see place.ts)
  // The first layer is the thing itself; the others lie on top. Every form fills a box from -1 to 1 before it is sized.
  layers: list(
    object({
      form: oneOf(FORMS, 'round'),
      w: number(0.03, 1.5, 1),
      h: maybe(number(0.03, 1.5)), // left out: the same as w
      x: number(-1.5, 1.5, 0),
      y: number(-1.5, 1.5, 0),
      rot: number(-180, 180, 0),
      color: colour(),
      surface: oneOf(SURFACES, 'smooth'),
    }),
    { least: 1, most: 8 },
  ),
  // What it does. These few properties are what creatures can play with.
  bounce: number(0, 1, 0.5),
  rolls: yesNo(false),
  floats: yesNo(false), // on water, and it falls slowly
  light: maybe(colour()), // it glows in this colour
  sound: oneOf(SOUNDS, 'none'), // when it is shaken, dropped or thrown
  food: maybe(oneOf(TASTES)), // it can be eaten, and then it is gone. Left out: it cannot
});
export type ItemRecord = Typed<typeof ItemRecord>;
