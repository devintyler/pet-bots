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

- The chest is built anew at each opening inside `#sheet` (`display: contents`), and goes when anybody hides `#sheet`: so closing resets by
  itself. The volumes (`#mixer`) are lent to it and given back. The pages' boxes became functions that page and chest share.
- A visitor sees only mute and volumes, as today: the server refuses them the settings and the status (the sample showed them).

## What must still be reachable, and how it was checked (2026-12-31, in a real browser against a test home)
- [x] Panel: mute, held back in words, 5 volumes, body sounds, background, copy: pressed, and read back from the browser's store
- [x] Every setting but `feel.volume` (nothing uses it): changed with its control, read back from `/settings`; refusals in words (day over
      month, a bad name, home out of reach); swapping a model with its backup
- [x] See a change now: off, and on with a made-up answer, up to "Really? This costs money". **The second press was not made**
- [x] Set hearts, quickly, try a heart: read back from `/hearts`
- [x] Signing in: two that differ, set, remove, own devices, sign out others. "Only looking" was not changed, but for one sentence
- [x] Who has left: with the example record (nobody said goodbye in the test home)
- [x] To do: idea, works, still broken with a note: read back from the test home's own inbox; the number on the drawer goes down
- [x] Status: well, and in trouble with a made-up answer
- [x] A visitor: mute and volumes only, asks the server for nothing else, and gets 403 for all of it
- [x] Phone: the small sheet as before; the four old pages open and work

## Not checked, open
How it sounds and how smoothly it moves on a real PC (headless only); Firefox, Safari; touch on a wide screen; ferns do not sway, boards
do not swing after they land. The look of the wood is chosen when the chest opens and stays until it is closed.

## Where it stands
2026-12-31: both steps are built and committed on `ui-build-3`, not pushed, not merged. Next: the owner tries them.
