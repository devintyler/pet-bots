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

## Steps, one at a time, each tried by the owner before it goes on
1. The shared parts (drawing, motion, sounds, one level for secondary sounds) and the creature card with the face row.
2. The thing pane.
3. Shop and basket, with their game changes: the snail awake, up to 8 things; "Pay with sparks" must have its place in
   settings before it leaves the shop.
4. The card in the tree.
5. Settings, the panel and the full page as one.
Then Morning mist (album), the other surfaces and the phone, which are still to be designed.

## What holds for every step
- Nothing a player can do today is lost (on the card also: brush, its room, the wish, its question, what it knows,
  friends, forms and wardrobe, name and voice, goodbye, what happened, the one-line say, talking).
- Every touchable thing is a button, never a text link; closing resets all state and has a short sound; sounds follow
  the game's mixer and mute; repeats vary.
- The phone is not designed yet: on a narrow screen today's card and panels stay as they are, and keep working.
- Names and words come from the model and the owner: put them in as text, never as markup.
- No paid call is needed for any of this.

## Where it stands
Step 1 with a builder (branch `ui-build-1`).
