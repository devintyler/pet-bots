// What the sky does, and what it leaves on the ground: rain and snow now and then, and the snowman that they build in winter.
// The world decides it; the page draws it. Under a roof (the cave) there is no weather.
import { object, oneOf, whole } from './check.ts';
import type { Typed } from './check.ts';

/** Its name, as scenes and acts point at it, while there is one. It stands at `snowman` of the place. */
export const SNOWMAN = 'snowman';
export const WEATHERS = ['clear', 'rain', 'snow', 'storm'] as const; // `storm`: a snowstorm in winter, and otherwise rain with wind
export type Weather = (typeof WEATHERS)[number];
/** A ball, a second one, a head, and last its face and scarf. */
export const SNOWMAN_DONE = 4;

export const SkyNow = object({
  weather: oneOf(WEATHERS, 'clear'),
  snowman: whole(0, SNOWMAN_DONE), // how far it has been built; 0: there is none
});
export type SkyNow = Typed<typeof SkyNow>;
