# the card in the tree, and the settings, built into the game

## Why
Steps 4 and 5 of `ui-build.md` (read it first: what holds for every step stands there). What the owner said:
`card-settings.md`. Branch `ui-build-3`, from `hearts-tree`; one commit for each of the two. Not pushed, not merged.

## References
- Tree: `ui-thing:docs/reviews/2026-12-30-interface-tree.html`, layout A "One hollow" (`VIEW3.A`, `hollow`, `roomIn`, `ownBasket`,
  `boardWords`, `picture`, `SND`). Settings: `ui-settings:docs/reviews/2026-12-30-interface-settings.html`, layout "chest"
  (`PLACE`, `GROUPS`, `quick`, `PAINT`, `WOOD.hollow`, `WOOD.tray`, `NS`), and that branch's note. Without pictures inside:
  `/tmp/uib3/tree.html`, `/tmp/uib3/settings.html` (made with sed; make them again if they are gone).

## Learned
- `home/card.ts` holds the old card and `CreatureCard` (`home/ui/creature-card.ts`), which *moves* the elements of `#card` into
  its frame and back. `#mayGrow` decides: wide, creature not in the tree, view not in the tree. In the tree the old small
  card shows, also on a wide screen. `#dress` arranges anew when it goes in or out.
- Its room: `room.tree.rooms` (`RoomNow`: wall, pattern, rug, cushion, built). Things in its room: `t.in === id && t.room`; carried:
  the same without `room`. The shelf holds 8 (`ROOM_SHELF`), the rest are in its chest. Patterns: plain, stripes, dots, diamonds, waves, leaves.
- A tap on a thing opens `#thing` (`belongings.show`), which closes the card. There: take back (`keep-thing`, only out of its room),
  name it. Things are dragged out by `belongings.canBeDragged`. Another builder makes the new thing pane.
- Settings today: `#look` opens `#sheet`. Others read or set `#sheet`.hidden: `occupied`, `panelOpen`, sat-back, `closeOthers` (two places),
  `homeCovered` and its observer, `together.ts` (`#toggle`). `#sheet`: mute, sound held back, mixer, form of `feel`, links.
- The admin page: `/settings` (GET), change by `change-setting`; `/forms`, `/hearts` (GET), `/sign-in`, `/password`, `/own-devices`,
  `/sign-out-others`, `/left`, `/todo`, `/health`. `world.sparks` also has its switch in the shop: not to be touched.
- Swapping a model with its backup takes several single changes (`changeRole`).

## Decisions
- The card has two forms (`Form` in `home/ui/creature-card.ts`): `clearings`, and `hollow` in `home/ui/tree-card.ts` (its frame, its wood, where
  it stands, the boards). Same code for what the parts do. Wood, moss, board, basket: `home/ui/wood.ts`, for both steps. The shop's
  builder may make the like: to be joined at the merge.
- Two looks more, `nook` and `nook-day` (themes, sounds, colours in `ui.css`). A card's class must not have the name of a look: looks are
  taken off and put on (`carved`, not `nook`).
- A thing tapped on its shelf is shown on a board in the card (leave it, take it back); "More" opens the thing's own card. "+2" turns the page.
- In the tree the room button keeps the card open, and leads back to the fire.
- Panels stay on their `#` elements, so that whoever reads `.hidden` keeps working. A narrow screen keeps today's card and sheet.
- Settings are drawn from `shared/settings.ts` (limits, steps by `stepFor`), with the sample's words over it; a setting that has no
  words here still appears, with its `about`. A test holds that every setting has a place.
- Owner-only places are not made for a looker, and the server goes on refusing by itself.

## What must still be reachable (tick with how it was checked)
- [ ] Panel: mute; sound held back by the browser; 5 volumes; little body sounds; play in the background; copy the volumes
- [ ] Panel: feel: speed, turn, follow, softness, springiness, blur, season, near, story line, view, see-through (tried out while sliding)
- [ ] Admin: money 4; models 3 jobs x 6 and the rule in words; world 12 (calls you, saying, creatures, away days, night from and to,
      egg days and hours, weather, sparks, growing); forms 7; pace 3; a refusal says why, in words
- [ ] Admin: see a change now (only with `--paid forms`; asks once more; busy and last); set hearts, quick ones, try a heart (test home)
- [ ] Signing in: set, change, remove; own devices; sign out others; and the "Only looking" note for a looker
- [ ] Who has left: picture, name, note, how long, last words
- [ ] To do: tell a bug or idea; sent; works, still broken with a note; bugs, improvements, next, later, upkeep; problems
- [ ] Status: words, 6 facts, asks again twice a minute while open
- [ ] A looker: sees settings but cannot change them; sound is theirs; no signing in, to do, who has left, hearts, forms

## Where it stands
2026-12-31: the tree card is built and tried (night, day, 1366 x 768, phone as before; every part, take back, Escape, closing, no
painting while idle). Next: the settings, commit; `npm test` once at the end; a short report. Tools: `/tmp/uib3` (`serve.sh` port 8861,
`browser.cjs` stays open on 9461, `go.sh steps.cjs`).
