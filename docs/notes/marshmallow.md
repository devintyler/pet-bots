# toasting a marshmallow

## Why
A small, cosy happening by the fire in the tree, and something new to watch (the owner finds the repeats dull).

## Decisions (2026-12-30)
- A creature sitting by the fire holds a marshmallow on a stick over the flames; it turns from white to golden.
- Three endings: golden (most often: blows on it, eats it, happy wiggle, a bit left on its face); catches fire and is
  saved (wide eyes, puffing, eats the black one, pulls a face); catches fire and is lost (drops into the fire, a sad look
  at the empty stick).
- A friend at the fire watches, and helps blow it out: the owner prefers the friend to be the helper. The owner can also
  help by tapping, though they will mostly watch; with nobody there and no tap, the creature tries alone and can fail.
- Mostly from the afternoon into the night. It is one of the few things to do in the tree
  outside one's room, so it is frequent there: no daily limit, but once per sitting. It also happens while nobody is
  watching, and shows like any other doing (the marker at the screen's edge). A creature outside can decide to go in to
  toast, alone or with a friend. The marshmallow just appears: nothing to buy, no
  hearts, no sharing yet, no model call.

## Picked on the samples (2026-12-30)
Stick held close and careful; browns evenly; a small flame; the two blow together; sounds soft and close. The builder's
choices are kept: it catches fire because the toaster gets chatting; after the black one a face, then a giggle. The stick
must sit in a hand (the far one if that reads better), not on the feet; dipping through the floor when brought close is fine.

## Where it stands
Built into the game on `marsh-1` (not merged): the stick, the happening, and staged scenes for the test home. Not in the real game without a yes.
In the game the fire seats are wide apart, so the helper and toaster need to sit closer. Sample page: unit `pets-marsh`,
`http://100.78.201.111:8873/`, picks in that worktree's `choose-results/`.

## Built into the game (marsh-1, not merged)
- World `world/toasting.ts`, page `home/toasting/` (stick, moves, noises shared with the samples), timeline and format in
  `shared/toasting.ts` (format 36). See `docs/decisions.md`, "Toasting a marshmallow, in the game", for what holds and the numbers.
- Frequency knobs: `AT_THE_FIRE` (0.5 a sitting) and `GOES_IN` (0.025 a turn outside) in world/toasting.ts.
- Known: one interrupted ends at once and its marshmallow just goes; the game's own labels ("Name it?", names over rooms) can
  cover the flame on a phone; the view never moves by itself, so on a phone one zooms in to see it well.

## Samples (built)
- Page `home/marsh/` (see `home/README.md`): Steepwell (hands) or Beware (mouth) toasts; Selvedge is the friend beside it.
- The builder's choices kept: it catches fire because the toaster gets chatting; the black one in two bites, a face, a giggle;
  the lost one ends with the friend sending a heart; the tap only when it is alone, and a thank you.
