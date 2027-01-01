# ui-fix-7: a creature that is an egg, and going to a friend

## Why
B63 and B64 of `fixes.md`, from the owner's trying the test home. Branch `ui-fix-7`, from `hearts-tree`. No push, no merge, nothing paid.

## Learned: the causes
- **B63, two causes.** In its second egg a creature is not one of the world's `creatures`, and `togetherNow` (`world/bonds.ts`) listed only those:
  what is new about it, its row in Hearts and its place among the friends went away, and came back while the egg opened (the last two after
  it). Then the page has its name already but the stage has no picture until it is out: 9 seconds of a first letter.
- Its face was also gone from the bottom row for as long as the egg opened.
- **B64:** the picture is shifted so that a card hides nobody (`beside.ts`), and a shift stays while nothing is covered. The next creature
  kept the one before's: 5 % of the width as a rule, and 50 % when that one was not followed and had gone out of the picture. The row had the
  same fault: B53 had repaired how the shift is worked out, not that it was kept. Only a wide screen; a phone shifts up, not sideways.
- Also found: after a move by hand, a view that was then sent somewhere could miss it by the shift, when the panel closed (`Eye.settle`).

## Decisions (the builder's, for the owner to change)
- Whoever changes is shown as its egg everywhere, with its name; in Hearts it says "is changing in its egg". Pressed, the view goes to the egg.
- Who comes out of a first egg stays a surprise: not listed before it is out.
- `Room.eggOf` and `Room.nameOf` are the one place to ask; `pictureOf` in `page.ts` gives the egg for whoever has no face just now. `Pictures` goes
  on looking, so a picture changes by itself when somebody has come out.
- `Eye.sent` counts how often the view was sent somewhere: then the shift begins at nothing. A tap on a creature in the home leaves the picture be.
- A friend on a card and a row in Hearts end sitting back now, as the row of faces did.

## Checked
Chromium, 1600 x 1000 and an emulated iPhone, the same script on the old page and the new one: a real second egg, lying, opening and out; from
near, far and the other area to a friend by card, row and Hearts; a notice and a tab at the edge (for an egg told only to the page); into the
tree and out. Each ends in the middle. `sixth.test.ts` and `eye.test.ts` fail on the old code.

## Not checked
A real iPhone, Safari, Firefox; `?phone=old`; pressing what is new for somebody in its egg (it goes the same way as the tested ones); a page
loaded while an egg is just opening (the letter may show for those seconds); widths between 1000 and 1600.
- In the old tree the view moves only by hand (an earlier decision), so a friend there may stand at the side.
- The loading screen of the next visit leaves out whoever is in an egg, on purpose as before.

## Where it stands
Built and committed on `ui-fix-7`. Not pushed, not merged. Next: merge into `hearts-tree`, and the owner tries the two rows.
