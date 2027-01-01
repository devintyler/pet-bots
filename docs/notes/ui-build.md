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
**All of the new interface is in the real game since 2027-01-01**, wide screens and phone, with the drum and the rule
for taking hold (backup before the last step: `data/copies/replaced-before-interface-rest.sqlite`; 917 tests; a trial
on a copy of the real world had no page errors). The owner still has some rows to try (`fixes.md`, the try-it list).
- Open: I79 (the phone is much better, not perfect; what is left would cost looks, `ui-fix-6.md`); B48 (the panels'
  room echo has been silent, the owner decides); one hedge edge in the glade far left beside a card.
- Later: the Arbour thing pane, "Where they are" as an option, the drum's look again.

The earlier builders' sessions are finished; the sample pages are on branches `ui-ideas`, `ui-ideas-opus`, `ui-thing`,
`ui-settings` (never merged: keep them, they are the references).

How each step and fix round was built: `docs/archive/ui-build-how.md`.
