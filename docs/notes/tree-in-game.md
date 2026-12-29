# tree-in-game

## Why
The owner chose the look of the homes in the old tree (Deep, the "picture" fire, the round tufted cushion; see
`tree-look.md` and the end of `decisions.md`) and said to build it into the game. First round: the structure, in the
order of `reviews/2026-12-28-tree-home.md`: the format; the hollow emptied once and the door; rooms being built and
earned at heart 3; the inside drawn with the real creatures. Shelves, sleeping there, giving away, the golden thing and
the yearly look changes come later. Must stay light on an upright iPhone (count memory and frame time). B17 must not
happen in the game. Saved format 27 (another builder has 26). No paid calls.

## Learned
- The page has one renderer, one stage (all creatures, all areas, world coordinates) and one camera (`eye.ts`). The cave
  is an *area* of the place: far away in x, its own scenery (`AREAS` in scenery.ts); edge tabs, sounds and the stage's
  portal fade work by area.
- The world and the page assumed one portal (`portalFrom`, `ring()`, `otherArea()`); `roof` was taken to mean the cave in
  `make-surfaces.ts`, `phone.test.ts`, `sounds.around` (cave drips).
- The look page's `Inside3D` owns renderer, lens, camera and a stage; its shaders read world positions (`at`).
- The stage takes a creature's height from the patch it stands on.
- Some world tests are sensitive to the world's dice: the tree must not roll `w.luck` in everyday turns.
- The merge of main with the hearts groundwork left `world/wants.test.ts` calling `bondOf` the old way (fixed).

## Decisions
- **The tree is a third area of the place**, `tree` (x 160 to 190), roof, one round floor patch, portal from the hollow
  patch. Creatures walk in and out by the game's own movement and fade at the door as at the portal.
- **World units in the tree are the look page's divided by FOLK (0.58)**; layout in `shared/tree.ts` (one copy for world
  and page). **The door stays put; the trunk grows backwards from it.**
- **Format 27** (commit 70bd890): `tree` in the welcome and as news, always whole; `RoomNow` (who, built, wall, pattern,
  rug, cushion, cushionKind, since, lit, home). Word `go-home`. Cushion kinds stay in code; the game uses round.
- **World** (commit b223530, `world/tree.ts`): rooms for all in order of coming, built at 3 hearts (colours picked with
  dice of its own, near its own colours, unlike neighbours), back to building if "Set hearts" lowers it; the hollow
  emptied once (`tree.emptied`); hollow point is now `open` on the glade in front of the door; `treeIdea`: goes home by
  day (8 % of new ideas, at most every 25 min), round the fire to its cushion, sits 2-6 min, comes out; `wayTo` refuses
  the way in without a built room; `portalFrom(…, toward)`; no scene, no visitor in the tree; told with `together`.
- **Page**: `Inside3D` gets a game mode (no renderer/lens/stage; `root` scaled 1/FOLK at the tree; lamps baked in the
  world with a box of their own; `TREE_AT` gives shaders the tree's own measure; `aimFor(camera)`, `lensFor`,
  `fireLight`, `roomAt(…, camera)`). The look page keeps working as before (identity transform).
- Cushion height on the stage: the page gives the stage the place plus a patch per cushion, and moves spots in the tree
  lying on a cushion onto it.

## Rejected
- Inside3D as an overlay with its own stage: acts, touches and bubbles would all need a second route.
- A third place held alone on a phone: the glade is kept while the tree is shown (it is small).
- Rolling the world's dice for the tree: it changed unrelated tests' outcomes.

## Where it stands
- All four steps built and committed on the branch; `npm run check` green; tried in headless Firefox at phone and PC
  size on a test home (door by touch and mouse, rooms opened and kept, the moment of heart 3, going in and out, B17).
- Measured at phone size in headless Firefox (software drawing, so only as a comparison): the page's own work per frame
  5 ms in the glade, 6 ms in the tree, 4 ms with a room open; the tree's shapes 1.4 MB (47 meshes) and one light texture
  of 3 MB; working out the light about 25 ms, now only when a room's light changes. The game's own pacing (sharpness)
  applies inside, which the look page did not have.
- Not checked: a real iPhone, the sound by ear, the windows' look up close, twelve rooms in the game, a creature asleep
  in its room (later round).
- Test home: `node world/main.ts 8831 192.168.50.92 --place home/places/glade-deep.json --test-hearts --data
  /home/devin/pets-tree-test` from this worktree; "Set hearts" in the admin panel.
- Next rounds: see the last entry in `decisions.md`.

## Two faults the owner found in a test copy (fix round, 2026-12-29; branch `hearts-tree-fixes`, from `hearts-tree`)
- **The hollow was still ground.** It was emptied once (`tree.emptied`) and then left as ordinary walkable ground, so
  `somewhere`, `freeSpot` (drops, things set down, scenes' places "beside"), and plans already in a saved world kept
  leading creatures to stop, play and answer there. Now `isDoorway` / `outOfDoorway` (shared/place.ts: a patch where a
  portal starts that is not the main ground of its area) is honoured by `somewhere`, `freeSpot`, `wayTo` and the wind;
  `tendTree` sweeps the doorway on **every** turn, not once (a thing lying there goes to the foot of the tree; a creature
  that stands still there walks out; one crossing it to the door is left alone). `world/doorway.test.ts`. The room it was
  as a resting place is made up for by a second moss bed among the bushes on the left (`bush-bed`, glade-deep.json and
  scenery).
- **A name stayed on the screen.** `frame()` returned before `#label()` whenever the page was not inside the tree, so the
  tags were hidden only by a later call that never came; every way out (door, "through" button, album replay, following
  somebody) left them. Seen in headless Firefox first (hidden false after leaving), then fixed: tags are a class of their
  own (`tree/names.ts`, test `names.test.ts`) and hidden on every frame outside. The heart moment's boxes die by a timer
  and are hidden when their creature is not on the screen: no fault found. Only the tree's names are an overlay of the
  tree. Not tried: the album replay itself (no kept moment in a fresh test home), a real phone.
