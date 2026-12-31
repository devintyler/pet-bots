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
/** Places for things: four on the counter, and four on the shelf behind it. */
export const SLOTS = 8;
const ON_COUNTER = 4;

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

/** How high the shelf of the stall is, and how far behind the counter (home/scenery/stall.ts draws it there). */
export const STALL_SHELF = { high: 1.0, back: 0.24 } as const;
/** Where on the counter something lies, or from the fifth place on, on the shelf. The page draws the stall there, and the stage what is on it, so it exists once. */
export function onCounter(place: Place, slot: number): { x: number; y: number; z: number } | null {
  const c = place.counter;
  if (!c) return null;
  const x = c.x + (((slot % ON_COUNTER) + 0.5) / ON_COUNTER - 0.5) * c.wide;
  return slot < ON_COUNTER ? { x, y: c.height, z: c.z } : { x, y: STALL_SHELF.high, z: c.z - STALL_SHELF.back };
}
