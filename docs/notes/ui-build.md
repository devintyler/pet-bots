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
- The phone is not designed yet: on a narrow screen today's card and panels stay as they are, and keep working.
- Names and words come from the model and the owner: put them in as text, never as markup.
- No paid call is needed for any of this.

## Where it stands
**The new interface is in the real game since 2026-12-31 evening** (wide screens; backup before it:
`data/copies/replaced-before-interface.sqlite`): creature card and face row, thing pane with Throw away, shop (awake
snail, eight places) and basket, tree card, settings, the owner's chosen hover sounds. 891 tests. The owner tried most
of it in the test home; the last rounds (B43 to B47, I58 to I68) they had not all tried when they said to ship.
**The phone keeps the old look**: not designed yet.
Still to design, then build: the album (Morning mist is the chosen style), the hearts panel top left, "say to all", the
top row of buttons, thought and speech bubbles, notices and alerts, off-screen bubbles, the pop-ups (egg, grown,
changed, name this, goodbye), sign-in and loading, and the phone (quick actions near the hand are crucial).
Open: B48 (the panels' room echo has been silent; repairing it changes every sound, the owner decides); one hedge edge
seen in the glade when dragged far left beside a card. Later: the Arbour thing pane, "Where they are" as an option.

## The rest (2026-12-31, night)
Built while the owner could not look much, **in the test home only**, merged into `hearts-tree` (893 tests; the merged
screens opened in a browser with no page errors). Nothing goes to the real game without their yes.
- Over the home (`docs/notes/ui-over.md` on that branch): bubbles, off-screen tabs, notices, short lines, name tag.
  Second look for bubbles: `/home/?bubbles=b`.
- Panels and pop-ups: top row hanging from a twig (second look, glass buttons: `/home/?top=b`), hearts (now top left),
  say to all, album in Morning mist, what is new, egg, changed, grown, name this, sign-in, loading.
- The second looks need `/home/` in the address: the short address drops the option.
- Phone (`docs/notes/ui-build-7.md` on that branch; 895 tests): faces and a five-button bar by the thumb (Say, Follow,
  Basket, shop as the sparks jar, More with hearts, album, sit back, settings), one sheet at a time from below, sideways
  too; the drum restyled everywhere. `/home/?phone=old` shows the old look. Narrow PC windows get the phone look. How the
  owner uses the phone was still not talked through. Seen only in iPhone emulation.

The owner chose the default looks for both bubbles and the top row (2027-01-01; the `?bubbles=b` and `?top=b` looks
come out). First round of their remarks: B49 to B56, I70 to I73 (`ui-fix-5`, `draw-fix-1`). They are still trying it;
then their yes to ship.

The earlier builders' sessions are finished; the sample pages are on branches `ui-ideas`, `ui-ideas-opus`, `ui-thing`,
`ui-settings` (never merged: keep them, they are the references).

How each step and fix round was built: `docs/archive/ui-build-how.md`.
