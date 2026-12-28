// The furniture of the home that things can be in: the shelf, on which things are shown off, and your basket, out of which the
// newest ones peek. A thing on the shelf is `in` SHELF with a `slot`; a thing in your basket is `in` OWNER, as before. The page
// draws the furniture and the stage what is in it, so where each lies is worked out here, once.
import type { Place } from './place.ts';

/** A thing that is `in` this is shown off on the shelf. Anybody can look at it, and you or a creature may take it down. */
export const SHELF = 'shelf';
/** Three on the lower board and three on the upper one. */
export const SHELF_SLOTS = 6;
export const SHELF_BOARDS = [0.34, 0.76]; // the top of each, above the ground
export const SHELF_WIDE = 1.3;
/** So many of your basket can be seen in the one that stands in the home. */
export const BASKET_SHOWN = 5;
/** Nothing is drawn larger than this half width there, or it would not fit. */
export const FITS = { shelf: 0.13, basket: 0.11 };

type At = { x: number; y: number; z: number };

export function onShelf(place: Place, slot: number): At | null {
  const s = place.shelf;
  return s ? { x: s.x + ((slot % 3) - 1) * 0.38, y: SHELF_BOARDS[Math.floor(slot / 3)] ?? SHELF_BOARDS[0], z: s.z + 0.04 } : null;
}
/** `k` counts from the newest, which lies in the middle and in front. The others lie beside it and behind. */
export function inBasket(place: Place, k: number): At | null {
  const b = place.basket;
  const [dx, y, dz] = [[0, 0.17, 0.02], [-0.17, 0.18, 0], [0.17, 0.18, 0], [-0.08, 0.3, -0.03], [0.09, 0.3, -0.04]][k] ?? [0, 0.17, 0];
  return b ? { x: b.x + dx, y, z: b.z + dz } : null;
}
