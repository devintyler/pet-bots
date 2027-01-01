# ui-fix-6: what a finger does, the phone, and the drum

## Why
The owner's next round from trying the test home: I69, I74 to I79, B57 to B59 of `fixes.md`, and the title of "Say it to everyone you see", which
wraps in the cave. Branch `ui-fix-6`, from `hearts-tree`. No push, no merge, nothing paid. The owner's phone is an iPhone 17.

## Learned: the causes
- **B59 is in `draw/`, older than the redesign, and on `main` too.** The drum's own beats are heard from the creature's feet. Its hop was worked
  out as if its time ran as fast as the clock, but everything moves at 0.7: it was still in the air when the next hop was due, and that
  hop was left out, with its sound. The new interface sounds have no part in it.
- In a script (`draw/motion/script.ts`) `yield 0.1` after a long run of bare `yield`s is over at once: the wait has gone far below zero meanwhile.
  Only gone round in the rhythm (by the clock); repairing it would change the timing of other acts.
- **B57:** the page closes every panel at a click beside them, before the button's own handler, which then turned "closed" round.
- **B58:** the buttons of the friends have a fixed height; two lines under the hearts pressed the name flat.
- **I75** scrolled already (more than five faces); new are the fading ends and that the chosen one comes into the row.

## Decisions (the builder's, for the owner to change)
- **I76** is decided in `home/grip.ts` (numbers only, tested in `grip.test.ts`): hold 250 ms; a pull is 1.1 times half the creature's height, never under
  56 px nor over 0.34 of the shorter side. Petting starts when the finger has turned back, not while it rests.
- The sign: it perks up with a soft sound (`hold` in `draw/acts/index.ts`), and a ring of light round the finger until something is done with it.
- A thing that was held and not moved opens its card on letting go, as before. Out of a basket or a card things are dragged at once, as before.
- **I78** for a finger only: from 0.5 to 1.9 screen heights a second within 2 s, and the edge is 14 % of the width. The mouse is unchanged.
- **I74:** More has three things now. "Say" still begins with whoever is followed.
- **I77:** the card is 266 px high where it was 316; nothing to press is under 44 px except the hearts (29).

## Where it stands
See the rows in `fixes.md`. Try it: `node world/main.ts 8856 --place home/places/glade-deep.json --test-hearts --practice-forms --data
/home/devin/pets-test/ui-fix6`. Left: the cave title, I78 in a browser, I79 (measure first), the rows, `npm test`.
