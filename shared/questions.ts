// A creature asks you something (from heart 5): it comes to the front, says its question, and two or three pictures stand over
// its head to tap: things, others who live here, or a place or a deed drawn as a sign (AIMS). No typing and no model: the
// questions are written by hand (world/questions.ts). What you tapped it keeps, badly at first, and well from heart 7; the card
// lists what it knows about you (`Known`, in together.ts).
import { also, id, list, maybe, object, oneOf, text, whole } from './check.ts';
import type { Typed } from './check.ts';
import { AIMS } from './verbs.ts';

/** One picture to tap: a thing or a creature (`id`), or a sign. A place has both: its point and the sign it is drawn with. */
export const Choice = also(object({ id: maybe(id()), sign: maybe(oneOf(AIMS)) }), (c, problem) => {
  if (!c.id && !c.sign) problem('a picture needs a thing, somebody or a sign');
});
export type Choice = Typed<typeof Choice>;

/**
 * A question, on the act that asks it. `guess`: it is not asking, it is trying to remember, and this is what it thinks you
 * said; tap it to say yes, or another one to put it right.
 */
export const Asks = also(object({ options: list(Choice, { least: 2, most: 3 }), guess: maybe(whole(0, 2)) }), (a, problem) => {
  if (a.guess !== undefined && a.guess >= a.options.length) problem('the guess is not one of the pictures');
});
export type Asks = Typed<typeof Asks>;

/** Something it knows about you, for its card: a few words (made by code) and its picture. */
export const Known = object({ text: text(60), about: maybe(id()), sign: maybe(oneOf(AIMS)) });
export type Known = Typed<typeof Known>;

/** A question it asked that you have not answered yet: the card shows it, and it can be answered there. `asked`: the act. */
export const Open = object({ asked: whole(1, Number.MAX_SAFE_INTEGER), words: text(60), options: list(Choice, { least: 2, most: 3 }) });
export type Open = Typed<typeof Open>;
