# ui-fix-5: the owner's first round on the new panels

## Why
The owner tried the new panels and pop-ups on a PC: rows B49 to B54 and I70 to I73 of `fixes.md` (B55 and B56 are another builder's:
`draw/` is not touched here). Branch `ui-fix-5`, from `hearts-tree`. Not pushed, not merged.

## The brief, beyond the rows
- B52: the gold notice with a face, two lines of words, a round countdown and a ×; only the ×'s outline is oval.
- I72: find which name sign they hover (the tag for naming a spot, or the name signs in the old tree), and say which was changed.
- B50: the tree versions look like the other tree screens (carved wood, as the tree card and the settings). The album in glade and cave stays
  Morning mist; each place gets fitting tones. Check **every** panel and pop-up for the same two faults (does not follow the place while open;
  no tree look), wide and phone.
- The default looks are chosen: take out `?bubbles=b` and `?top=b` and what only they used.
- Each bug: reproduce in a real browser or a test, fix, show the same check passing. Not reproduced: it stays open. Finished: `to try`, with how to see it.
- No installs, no paid calls, no push, no merge, no messages. Commit as it goes; `npm run check` while working, `npm test` once at the end.
  End with a short report: fixed, not fixed, not checked. Stop the server.

## How to try it
- Server (own one, port 8854 only): `node world/main.ts 8854 --place home/places/glade-deep.json --test-hearts --practice-forms --data
  /home/devin/pets-test/ui-fix5`. The data is a copy of `combined-before-ui45-2026-12-31`, without its key and password. Owner link: the
  `owner-key` file in that folder, `/owner?key=`.
- Browser: `NODE_PATH=/tmp/owl7/pw/node_modules`, Chromium with `--enable-gpu --ignore-gpu-blocklist --use-angle=gl-egl`, 30 s to warm up.
  Scratch files in `/tmp/uf5/`. `&hour=20` sets the hour. `window.pets` (room, eye, stage, camera, hand) and `window.treeVisit` are there for scripts.

## Causes, from reading (none reproduced yet)
- **B50:** `popUps` and `mist` in `page.ts` get `lookIn` (in the tree: `night`), not `cardLook` (wood). `Clearing` and `Mist` take their look
  only when they open; `Panel.change(look)` exists and only the card calls it. The thing pane, shop and basket also get `lookIn` once.
- **B51 and I71, one cause:** in `mist.css` the rule `.misty :is(.keep, .m-go, #album-close, .buttons button)` weighs as much as its id, so it wins over
  the yellow of `.keep[aria-pressed='true']` and the red of `.keep.sure`: pale words on a pale button by day.
- **B52:** `.notice .away` is 36 px wide but may shrink in its flex row when the words are long.
- **I72:** `#name-tag` is placed by `transform: translate(...)`, and its hover sets `scale: 1.05`, which is applied outside that: it also moves the tag by
  5 % of its distance from the corner. `#through` scales too, but is placed by right and bottom. `.tree-name` still to be looked at.
- **B53:** `slideFor` (`beside.ts`) against `#keepInside` and `eye.past` in `eye.ts`; a face in the row follows, a tap in the home does not.
- **B54:** `Card.#dress` returns early unless the card's creature is followed (B45, on purpose). Carried in by your hand is the case to add.
- **B49:** `#hearts.clearing` has z-index 2, as `.clearing.vine` all have, and the card has less; `chosen` in `page.ts` keeps side panels open when a
  creature is tapped on a wide screen (`beside`).
- **I73:** `[data-over] #line::before` in `over.css`.

## Where it stands
Read, server running, nothing changed yet. Next: reproduce all in the browser, then fix in this order: B51 with I71, B52, I72, B49, B53, B54, I70, I73, B50,
then the two looks out.
