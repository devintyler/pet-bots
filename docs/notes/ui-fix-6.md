# ui-fix-6: what a finger does, the phone, and the drum

## Why
The owner's next round from trying the test home: I69, I74 to I80, B57 to B62 of `fixes.md`, and the title of "Say it to everyone you see", which
wraps in the cave. Branch `ui-fix-6`, from `hearts-tree`. No push, no merge, nothing paid. The owner's phone is an iPhone 17.

## Learned: the causes
- **B59 is in `draw/`, older than the redesign, and on `main` too.** The drum's own beats are heard from the creature's feet. Its hop was worked
  out as if its time ran as fast as the clock, but everything moves at 0.7: it was still in the air when the next hop was due, and that
  hop was left out, with its sound. The new interface sounds have no part in it.
- In a script (`draw/motion/script.ts`) `yield 0.1` after a long run of bare `yield`s is over at once: the wait has gone far below zero meanwhile.
  Only gone round in the rhythm (by the clock); repairing it would change the timing of other acts.
- **B57:** the page closes every panel at a click beside them, before the button's own handler, which then turned "closed" round.
- **B58:** the buttons of the friends have a fixed height; two lines under the hearts pressed the name flat.
- **B61** is B58 on the PC: there too the friends had a fixed height. Now as high as what they say, one rule for all cards.
- **B62:** the tree let go of every room whose creature is not in the home; one that changes is kept in its egg (`forms.wrapped`). It then got a
  new room in new colours. Nothing in the saved world's format has changed; a room lost before this does not come back as it was.
- **I80:** a friend's button opened only the card; now it does what a face in the row does (`#goTo` in `card.ts`).
- **I75** scrolled already (more than five faces); new are the fading ends and that the chosen one comes into the row.

## Decisions (the builder's, for the owner to change)
- **I76** is decided in `home/grip.ts` (numbers only, tested in `grip.test.ts`): hold 250 ms; a pull is 1.1 times half the creature's height, never under
  56 px nor over 0.34 of the shorter side. Petting starts when the finger has turned back, not while it rests.
- The sign: it perks up with a soft sound (`hold` in `draw/acts/index.ts`), and a ring of light round the finger until something is done with it.
- A thing that was held and not moved opens its card on letting go, as before. Out of a basket or a card things are dragged at once, as before.
- **I78** for a finger only: from 0.5 to 1.9 screen heights a second within 2 s, and the edge is 14 % of the width. The mouse is unchanged.
- **I74:** More has three things now. "Say" still begins with whoever is followed.
- **I77:** the card is 266 px high where it was 316; nothing to press is under 44 px except the hearts (29).

- The cave's title is 24 px, in one line; only the wide panel has it.

## I79: where the time goes
Emulated iPhone (402 x 740, three pixels to one, sharpness 1.75), CPU four times slower than this mini PC, two rounds each, new and `?phone=old`:
- **17 to 20 ms a picture, both looks the same; the interface itself 0.1 to 0.2 ms.** The drawing calls are about half of it, the
  creatures' movement a third. Here that is just 60 a second; a real iPhone 17 measured far quicker in December (`decisions.md`).
- **While a card opens 33 pictures a second in place of 59,** for about 2.5 s: its vines grow on a canvas.
- **Done:** the wardrobe behind a closed door is not drawn when a card opens (it held the picture up for about 0.45 s, slowed down); a
  picture is packed in 2 ms and not 40 (the same bytes); the echo of the interface is built ahead (0.14 s at the first button); eight things
  were written to the page with every picture though nothing had changed: 120 style passes a second, now none at rest.
- **The graphics card** (this mini PC's, so only the shares count), 7.5 ms at sharpness 1: every step of 0.25 costs 1.8 ms more. Of 6.6 ms the scenery
  is 4, the blur 0.9, the creatures 0.9, the glow 0.4.
- **Left, each for the owner to decide:** sharpness 1.75 to 1.5 on the phone: about a seventh less for the graphics card, lines a little softer.
  Without the blur: about a seventh, and the depth is gone. Fewer triangles in the scenery: the most to win, coarser edges
  close up, a piece of work of its own. Vines that do not grow on the phone: a card opens smoothly, and a charm is lost.

## Checked
Chromium with touch and mouse: the four things a finger does, by phone and by PC; a thing carried to the edge (2.7 to 8.6 lengths a second in
2 s); twelve faces, eight of them made up; the card by day, in the cave, in the tree, sideways. A real second egg with its room
in the tree; a friend pressed from cave, tree and inside the tree.

## Not checked
A real iPhone and Safari; any sound by ear; the rhythm game played in a browser (its beats only in a test); whether the hold feels right; the
jerkiness the owner sees: it was not seen here, so I79 stays open.

## Where it stands
Built and committed on `ui-fix-6`. Not pushed, not merged. Next: merge into `hearts-tree`, and the owner tries the rows marked `to try`. To run it:
`node world/main.ts 8856 --place home/places/glade-deep.json --test-hearts --practice-forms --data /home/devin/pets-test/ui-fix6`.
