// Shy of you: a creature with fewer than three hearts for you. Shy is never "will not": every deed still works and still counts. What
// changes is how it takes it, and how near it comes. Hearts 0 to 2 only; at three it is shy no more (and gets its room: see moment.ts).
//
//   0 hearts   watches from behind something, you and the others; does not yet start anything with them
//   1 heart    joins the others (plays, is in their scenes); from you it keeps a few steps off, and peeks when you come
//   2 hearts   likes attention: holds still for a stroke and leans in, then scurries off pleased; takes food from your hand
//
// Held over a creature: how shy, 0 to 1. The numbers are one place to tune it, so that it is never boring (the owner: "not overdone").
import { yourHearts } from './bonds.ts';
import type { Creature } from './state.ts';

/** From this many hearts it is not shy any more. */
export const NO_LONGER_SHY = 3;
/** How shy for 0, 1 and 2 whole hearts; a whole heart is what counts, not the part of the next one. */
const SHYNESS = [1, 0.65, 0.35] as const;

export const heartsOf = (c: Creature): number => Math.floor(yourHearts(c));
/** 0 (not at all) to 1 (as shy as it gets). */
export const shyOf = (c: Creature): number => SHYNESS[heartsOf(c)] ?? 0;
/** Too shy to be stroked: at 0 and 1 hearts it startles and scurries off instead of holding still. */
export const tooShyToBeStroked = (c: Creature): boolean => heartsOf(c) < 2;
/** Too shy to be picked up: it wriggles free (up to the third heart). */
export const tooShyToBeCarried = (c: Creature): boolean => shyOf(c) > 0;
/** It does not yet start things with the others (heart 0): it watches. */
export const onlyWatches = (c: Creature): boolean => heartsOf(c) < 1;
