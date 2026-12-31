// The numbers that decide what is asked and what it may cost. What the owner can adjust is not here but in
// shared/settings.ts: dollars a month, a day and for one creature.
import path from 'node:path';
import { MODELS } from '../mind/models.ts';

export const EFFORT = 'high'; // how long Opus may think
export const MAX_TOKENS = 12_000; // the longest answer, thinking included
export const LAST_TOKENS = 6_000; // the last look only chooses
export const REVISIONS = 3; // how often a creature may be changed. After the last change there is always one more look
export const FORM_REVISIONS = 3; // the same for a new form (tailor.ts). One more than an egg: two left a matching look that Opus saw was not right
export const TRIES = 2; // for one question, before the egg rests for a while
export const BAD_ANSWERS = 5; // useless answers for one egg, before other dice are rolled

/** Creatures for the first days, one a day. All are finished before the first egg is laid in the nest. */
export const FIRST = 3;
/** After that, so many finished eggs are kept back for the nest, and one more for the shop. */
export const RESERVE = 1;

/**
 * Dollars per million tokens for Opus, the model of the creature test (spikes/creature-test/). The number stands once,
 * with the prices of the other models. The locks count with these: whoever hands in another model checks its price first.
 */
export const PRICE = MODELS.opus.price;

/** For making the first real eggs, all together, whatever the settings say. No switch raises it. */
export const FIRST_EGGS_CAP = 3;

/** The .env of this checkout, as `world/main.ts` works it out. */
export const KEY_FILE = path.resolve(import.meta.dirname, '../.env');
export const KEY_NAME = 'PETS_CLAUDE_KEY';
