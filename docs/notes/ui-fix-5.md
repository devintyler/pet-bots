# ui-fix-5: the owner's first round on the new panels

## Why
The owner tried the new panels and pop-ups on a PC: rows B49 to B54 and I70 to I73 of `fixes.md` (B55 and B56 are another builder's:
`draw/` is not touched here). Branch `ui-fix-5`, from `hearts-tree`. They want tree versions that look like the other tree screens, the album
in Morning mist in glade and cave, every panel checked for the same faults, and the looks that were not chosen taken out.

## Learned: the causes
All ten were seen in a real browser before they were changed, and the same check passed afterwards.
- **B51 and I71, one cause:** a rule in `mist.css` had an id inside `:is(...)`. The whole rule then weighs as much as an id, and won over the
  yellow of "Kept" and the red of "Sure?": pale words on a pale button.
- **B52:** the × may shrink in its row when the words are long (21 by 36 px). Now `flex: none`.
- **I72:** the "Name it" tag is placed by `transform`, and its hover used `scale`, which scales that place too: it jumped 125 px. The name signs in the
  tree take no mouse at all. Never `scale` on something placed by `transform`.
- **B53:** the slide that keeps somebody clear of a panel (`beside.ts`) was worked out from where they were while the view was still on its way, and
  then kept: up to half a screen too much. `boxOnScreen` in `page.ts` now asks where they will be once the view has arrived.
- **B54:** a card changes with the place only if its creature is followed (B45, on purpose). Carried by your hand counts now too.
- **B49:** hearts and card stand at the same side. A card that opens closes the hearts, also from a face in the row, and a second egg's pane.
- **B50:** panels took their look once, when they opened, and in the tree they asked for the night look.

## Decisions (the builder's, for the owner to change)
- `page.ts` tells every panel the look of the place twice a second (`look`). The card of a creature sees to itself.
- In the tree the small panels stand on a board (`ui/board.ts`, shared with a phone's card), the album is a wall of boards with its pictures in
  frames of bark, and one thing hangs on small planks (styles only, for its pieces move).
- The bar under a memory stays pale mist at any hour, for it is the past; it is wood only for a memory in the tree.
- Shop and basket are wood everywhere: in the tree they go by the hour, as the other wood there. The settings are left as they were.
- The line at the bottom: heavier letters, and a mist that is dense as far as the words reach.

## Rejected
- Glass in warm colours for the tree: it would not match the card and the settings.

## Checked
1600 x 1000 by day, 1366 x 768 at night, an emulated iPhone: hearts, say to all, album, shop and basket opened in the glade and taken to the cave
and the tree; the others opened in the tree. No page errors. The pop-ups "second egg", "changed" and "grown" were filled by hand, not by a real event,
and so was the notice.

## Not checked
A real iPhone, Safari, Firefox; the sounds by ear; how smooth it is on the owner's PC; a real memory that happened in the tree; `?phone=old`.

## How to try it
`node world/main.ts 8854 --place home/places/glade-deep.json --test-hearts --practice-forms --data /home/devin/pets-test/ui-fix5` (a copy of
`combined-before-ui45-2026-12-31`). A worktree needs a `node_modules` (a link to the main one will do), or the page stays on its loading screen.

## Where it stands
Built and committed on `ui-fix-5`. Not pushed, not merged. Next: merge into `hearts-tree`, and the owner tries the rows marked `to try`.
