// The shop: a small stall in the glade with a few things on its counter, and the sparks that they cost.
//
// What is for sale is a thing like any other (ThingNow), `in` the SHOP, with a `slot` on the counter. So the page can draw it and
// make a picture of it. Here is only what makes it an offer. An egg on the counter is only the picture of one, in its two
// colours; the real one comes into the nest when it is bought.
import { id, list, maybe, moment, object, oneOf, whole, yesNo } from './check.ts';
import type { Typed } from './check.ts';
import { Spot } from './place.ts';
import type { Place } from './place.ts';

/** The counter, wherever a basket could stand too: a thing that is `in` this can be looked at, and has to be bought. */
export const SHOP = 'shop';
export const SLOTS = 4;

export const Offer = object({ thing: id(), kind: oneOf(['food', 'odd', 'egg'], 'odd'), price: whole(0, 999) });
export type Offer = Typed<typeof Offer>;
export const ShopNow = object({
  offers: list(Offer, { most: SLOTS }),
  sparks: whole(0, 1_000_000), // how many the owner has. The count stays while everything is free
  free: yesNo(false), // the owner has switched sparks off
  next: maybe(moment()), // when new things come
});
export type ShopNow = Typed<typeof ShopNow>;

/** A spark that a happy creature has left lying about. The owner taps it. */
export const SparkNow = object({ id: id(), at: Spot });
export type SparkNow = Typed<typeof SparkNow>;

/** Where on the counter something lies. The page draws the stall there, and the stage what is on it, so it exists once. */
export function onCounter(place: Place, slot: number): { x: number; y: number; z: number } | null {
  const c = place.counter;
  return c ? { x: c.x + ((slot + 0.5) / SLOTS - 0.5) * c.wide, y: c.height, z: c.z } : null;
}
