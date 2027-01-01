# building the new interface into the game

## Why
The owner chose a look for the interface from sample pages (`card-settings.md` holds what was said) and asked for it to
be put together, one step at a time, tried in the test home before the real game.

## References (samples; branches not merged, read with `git show <branch>:<path>`, data URIs stripped)
| Screen | Chosen | Page |
| --- | --- | --- |
| Creature card and face row | Clearings, Low mist; Moonvine day and night, Still water in the cave | `ui-ideas-opus:docs/reviews/2026-12-30-interface-card-round3.html` |
| Shop, basket | The hollow; Knotholes | `ui-ideas-opus:docs/reviews/2026-12-30-interface-nook.html` |
| Thing pane | Climbing (Arbour kept for later) | `ui-thing:docs/reviews/2026-12-30-interface-thing.html` |
| Card in the tree | One hollow | `ui-thing:docs/reviews/2026-12-30-interface-tree.html` |
| Settings | A chest of drawers | `ui-settings:docs/reviews/2026-12-30-interface-settings.html` |

## What holds for every step
- Nothing a player can do today is lost (on the card also: brush, its room, the wish, its question, what it knows,
  friends, forms and wardrobe, name and voice, goodbye, what happened, the one-line say, talking).
- Every touchable thing is a button, never a text link; closing resets all state and has a short sound; sounds follow
  the game's mixer and mute; repeats vary.
- Names and words come from the model and the owner: put them in as text, never as markup.
- No paid call is needed for any of this.

## Where it stands
**The new interface is in the real game since 2026-12-31 evening** (wide screens; backup before it:
`data/copies/replaced-before-interface.sqlite`): creature card and face row, thing pane with Throw away, shop (awake
snail, eight places) and basket, tree card, settings, the owner's chosen hover sounds. 891 tests. The owner tried most
of it in the test home; the last rounds (B43 to B47, I58 to I68) they had not all tried when they said to ship.
In the real game the phone still has the old look.
Open: B48 (the panels' room echo has been silent; repairing it changes every sound, the owner decides); one hedge edge
seen in the glade when dragged far left beside a card. Later: the Arbour thing pane, "Where they are" as an option.

## The rest of the interface, in the test home only (2027-01-01)
Everything else is built and merged into `hearts-tree`, waiting for the owner's yes to ship: bubbles, off-screen tabs,
notices, name tag (`ui-over.md`); top row, hearts (top left), say to all, album, pop-ups, sign-in, loading; the phone
(`ui-build-7.md`), the drum. The notes other than this one and `card-settings.md` are on that branch.
- Rounds of the owner's remarks: `ui-fix-5` and `draw-fix-1` (B49 to B56, I70 to I73; all confirmed), then `ui-fix-6`
  (phone, taking hold, drum, B57 to B62, I74 to I80; not yet tried). `fixes.md` has the states.
- Then `ui-fix-7` (B63, B64: a creature that is an egg, and going to a friend; not merged, not yet tried): `ui-fix-7.md`.
- I79 (phone slow and jerky) stays open: the redesign is not the cause (`?phone=old` is about the same), nearly all the
  time goes into drawing the world; what is left would cost looks (`ui-fix-6.md`). The owner will think it through later.
- B59 (the drum skips beats) is also in the real game until this ships.

The earlier builders' sessions are finished; the sample pages are on branches `ui-ideas`, `ui-ideas-opus`, `ui-thing`,
`ui-settings` (never merged: keep them, they are the references).

How each step and fix round was built: `docs/archive/ui-build-how.md`.
