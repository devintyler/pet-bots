// The "To do" page of the admin panel (world/todo.ts, home/todo/): the two lists of docs/, and what the owner sends back
// about them. Only the owner gets or sends any of this.
//
//   GET  /todo   TodoNow: the lists as the files are now, and what was sent and is not yet taken into them
//   POST /todo   TodoWord: a new bug or idea, or whether something that waits to be tried works
import { kinds, list, maybe, object, oneOf, text } from './check.ts';
import type { Typed } from './check.ts';

export const SENT_KINDS = ['bug', 'idea', 'works', 'broken'] as const;
/** The longest thing the owner can send, in characters. Also the longest name of an item that can be answered. */
export const SENT_MOST = 500;

/** One row of a list. `id` is `B1` or `I3` for fixes; `state` and `since` are the words in the file. */
export const TodoItem = object({ text: text(2000), id: maybe(text(12)), p: maybe(text(12)), state: maybe(text(300)), since: maybe(text(40)) });
export type TodoItem = Typed<typeof TodoItem>;

export const Sent = object({ when: text(40), kind: oneOf(SENT_KINDS), text: maybe(text(SENT_MOST)), item: maybe(text(SENT_MOST)) });
export type Sent = Typed<typeof Sent>;

const rows = () => list(TodoItem, { most: 500 });
export const TodoNow = object({
  bugs: rows(),
  improvements: rows(),
  toTry: rows(), // from both lists: what is in the game and waits for the owner
  next: rows(),
  later: rows(),
  upkeep: rows(),
  sent: list(Sent, { most: 500 }), // oldest first
  problems: list(text(200), { most: 30 }), // what could not be read
});
export type TodoNow = Typed<typeof TodoNow>;

export const TodoWord = kinds({
  bug: { text: text(SENT_MOST) },
  idea: { text: text(SENT_MOST) },
  works: { item: text(SENT_MOST) },
  broken: { item: text(SENT_MOST), text: maybe(text(SENT_MOST)) }, // text: a note
});
export type TodoWord = Typed<typeof TodoWord>;
