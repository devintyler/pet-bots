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

## How step 1 is built (decisions, with why)
- **One card in the page, two arrangements.** `#card` stays; on a wide screen (at least 1000 x 600) and with the creature
  not in the tree it gets the class `vine`, a frame is put into it, and today's parts (`#follow`, `#card-talk`, `#own`,
  `#card-forms`...) are *moved* into the frame, and back again for a phone or the tree. So everything that is wired to
  those ids keeps working. Today's `#card...` rules in `page.css` get `:where(#card:not(.vine))` in front, which adds no
  weight; `#who` rules the same with `:where(body:not(.mist))`.
- Shared files in `home/ui/`: `paint.ts` (light, leaves, stems, springs, sparks), `themes.ts` (day, night, cave),
  `pieces.ts` (button by `data-b`, heart, bud that opens), `sound.ts` (one level for secondary sounds), `panel.ts` (glass
  and canvas under a panel, vines, frame loop that stops when nothing moves), `ui.css`. Then `creature-card.ts`,
  `face-row.ts`, `creature-card.css`.
- Panel follows its contents with a ResizeObserver and a MutationObserver that ignores writes that change nothing
  (`talk.ts` and `page.ts` set `hidden` again and again).
- Theme: cave if the creature stands under a roof, else by the hour (night from 19.5 to 6); the row by where the view is.
- Closing: `#card` is hidden at once (other code reads `.hidden`), a copy of it fades for 240 ms. The closing sound waits a
  moment, so that going from one card to the next gives only the opening sound.
- Portrait, bond text and dirt have no place in the sample: bond text and dirt go to About, the portrait is left out. A
  wanted shop thing uses the bud too ("It wants"). Name and voice, wardrobe, what happened and goodbye open in the drawer.
- Hearts: part-filled from below; the tenth golden, dashed until given.
- No blur behind the low mist (always on screen, costs a pass every frame); behind the card it stays.
- Fonts: Literata 400/500, Fraunces 300 taken out of the sample page, licences beside them.

- Words only fade in, in their place; they do not rise as in the sample: glass and buttons are painted where the words are
  measured, so sliding words dragged them along and all jumped at the end (B33). The letters are loaded before the home shows.
- The card stands below the row of what is new and "Scenes" (`#place`); on a low screen (768 and less) those step to its right.
- In "Name and voice" and goodbye the rows "on its mind" and talk step aside, for room.
- Behind the card the blur costs about a tenth of the frames on the small server machine; kept, because the sample has it.

## How step 2 is built
- `Panel` learnt to *grow out of something* (`grows`): the vine sets off from the thing, the pieces open where it has come
  to, the thing's shape is cut out of what passes behind it, and closing folds it all back. Canvas only as large as the vine.
- In the home it goes along with the view exactly, and with a thing in somebody's hands only when it really moves. Inside the
  old tree it is the same pane by night (only the *creature's* card there waits for step 4), where the finger tapped.
- **Throw away** (`tossThing`, `world/baskets.ts`; `world/throw-away.test.ts`): from anywhere. Not: an egg, a wish, a wrapped
  present (it is somebody's surprise), what is in the shop. The holder is surprised and pouts for a moment; a story that
  still needs the thing ends. A kept moment of the album is a recording with its own copy and goes on showing it. No new
  save or message format. On a phone still only out of the basket.

## How step 3 is built
- `Nook` (`home/ui/nook.ts`) is the wooden brother of `Panel`: wood and moss painted once per look on a sheet, in idle time.
- Eight places: slots 0 to 3 as before (saved shops stay as they are; the new places fill at the next delivery), 4 to 7 on
  the stall's shelf. The stall's roof is 17 cm higher for it, the painted jars are gone. **Message format 39**: an open page
  of before would refuse more than four offers, so it has to load anew. All from `goods.ts`, no model.
- A thing somebody would love shows that one's face, and is for that one ("Give it to"), or "Keep it".
- "Pay with sparks" is gone from the wide shop; the phone's shop keeps it until the settings on a phone have it.
- Shop or basket stay open beside the card; the thing pane goes between, and closes the card where there is no room.
- Left out of the sample: dragging things straight off the shop's shelves (the game never had it), the small drawn basket
  in the corner (the button is there).

## Trying it
Test home (free): `node world/main.ts 8851 --data <own folder> --place home/places/glade-deep.json --test-hearts --with selvedge ...`;
"Scenes" sets nine hearts, a wish, talking. `&hour=22` for night. After hearts are lowered and raised again there, load the
page anew: talking does not come back by itself (test homes only, older than this work).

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
Builders' sessions are finished; the sample pages are on branches `ui-ideas`, `ui-ideas-opus`, `ui-thing`,
`ui-settings` (never merged: keep them, they are the references).

## How the two halves were joined
- Two woods stay: `shop-wood.ts` (shop, basket) and `tree-wood.ts` (card in the tree, settings). Shelves, boards and lamps differ to the eye.
- `nook` was a form (shop, basket) on one side and a look on the other: the form's class is `on-wood` now.
- The card's two forms (`Form`) use `Arrangement` (`arrange.ts`) like the shop and the thing pane.
- Looks in `page.ts`: `lookIn` for glass, shop and basket (in the tree: night), `cardLook` for the card and the row of faces (in the tree: wood).
- In the tree a thing's board stays; its "More" opens the thing pane, which grows out of the picture on the board, beside the card. If the
  thing goes, so does its board.
- The settings count as a panel at the right for the thing pane, as shop and basket do.
- There the vine runs along the upper edge of the board, not across its buttons. Shop and basket lie over the names on the rooms.

### Checked in a browser (own test home, no paid calls), 2026-12-31
Card, card in the tree, thing pane (from basket and board), shop, basket and settings: together, one after another, closed and opened anew.
In the glade no word or button moved after opening. Wood slides in, and things in the tree hop onto their shelves, as designed. 1600 x 1000,
1920 x 1080, 1366 x 768; phone 390 x 844: the small forms. Sounds of all of them arrive at the interface's level; "Mute all" stops all.

### Not checked
By ear; how smooth it is on a real PC; Firefox, Safari; touch on a wide screen; the cave; a visitor's page after the merge.

2026-12-31, morning: **all five steps are in the test home** (881 tests), for the owner to try. Not in the real game.
Then: Morning mist (album), the other surfaces and the phone, still to be designed.

## Fix round `ui-fix-1` (2026-12-31; rows B34-B40, I53-I57 in `docs/fixes.md`)
- **One way out for all panels**, `home/ui/leave.ts`: the panel is hidden at once, a copy fades. The copy keeps its id (its look hangs on
  it) and is `inert`: a selector that looks for something open leaves out `[inert]`.
- How quickly a panel comes is one number, `quick` (`panel.ts`, `nook.ts`; the tree card has its own, and its own beat for the words).
- Shop and basket have a piece of the shape of their wood under the words (`n-solid`), which takes the taps.
- While you look into the tree, choosing somebody outside leads out (`Card.show`); the small card is only for narrow screens now.
- The interface's two volumes are not gains but numbers that `UiSounds` multiplies with (`forUi`: `main`, `soft`).
- `ownWay` (`page.ts`): every way in which the owner goes somewhere calls it, and it ends Sit back (B41). A new way has to call it too.
- `takesHold` (`hand.ts`, `tree/visit.ts`): what a resting finger is meant for makes no wind; asked once, when the finger comes down.
- An open card changes its form or look only while you follow (`#dress` in `card.ts`, B45); otherwise when it is opened anew.
- **Beside a panel** (I61): `home/beside.ts` has the sums, `slideBeside` in `page.ts` the measuring. The finished picture is shifted
  (`setViewOffset`), not the place, so it is one way for glade, cave, tree and rooms, and fingers meet what is drawn. `Eye.slides` is where it
  goes, `past` how far one may look over the edge, `settle` makes it the view's own place once the hand has moved it. Whoever is out of
  the picture close up in the tree is brought in first (`bringNear`). `woodAround` (`tree/hollow/surfaces.ts`) is the wood past the hollow.
- `TOPS` (`leave.ts`) is the foot of the buttons in the corner: every panel stays below it with all that grows on it. Small words have a least size
  (`max(15px, 12.4px / var(--zoom))`).
- Words on buttons are timed by their bubbles (`#comes`, `#labels` in `panel.ts`), not by the part they stand in (B44).
- B36 is open. Of I56 the vine cards are open; knuckle and sand are in (I59).

2026-12-31 afternoon: two rounds of the owner's fixes are in the test home. Open: B36 (not reproduced), I56 (vine hover
sound, the owner to choose), one hedge edge seen in the glade when dragged far left beside a card. Builder
`session_01SC1RTG9rczQwqt47qx9mBp` is near 700k of 1M: give a further round to a fresh one.

## Fix round `ui-fix-2` (2026-12-31; B46, I62, I63)
- `#tree-signs` (`index.html`) holds what the old tree writes and lights over its rooms. It stands before `#bubbles` and nothing in it has a
  z-index, so every bubble, edge tab and panel lies over it.

## Fix round `ui-fix-3` (2026-12-31; B47, I64, I65, I66)
- The leaves and the sand rest equally long (420 ms). For a while the sand rested 1 to 1.7 seconds: too rare for the owner. It is soft now.
- On hover a button sounds of what its card is made of: a leaf (vine), sand (cave), a knuckle (wood). Only the faces in the row sing. After a
  button the leaves around it stay silent for a moment (`#rustlesFrom` in `sound.ts`).
- In the row of faces the leaves and crystals move without a sound.
- A click on a face never ends following (B47); the card's "Follow", moving the view, or choosing somebody or something else does (`chosen` in `page.ts`).
- A better sand is for the owner to choose by ear: `docs/reviews/2026-12-31-sand.html` (five ideas, three echoes, at the game's level and rest).

## Fix round `ui-fix-4` (2026-12-31; I68)
- **What passes by has one voice** (`#passes` in `sound.ts`): no rest; the next one shuts the one before, with its echo, in 4 ms. This replaces the
  420 ms. Pressing, opening and the slider's tick do not go through it.
- Many in a row would still be louder than one, for the ear adds up. So each is made softer by what the ear still holds of those before
  (`EAR`, set by measuring): on its own it is as loud as ever, at one every 80 ms about 6 dB softer.
- `Passing` (`paint.ts`) says which leaves a hand comes to: each once, also those between two moves of a quick hand. Two in one move are one sound.
- The sand is "a pinch on sand" with the echo of a small cave.
- **Found, not changed:** the room of the interface's sounds is silent in Chrome. `#roomIn` hands the buffer over before it is filled, and it is
  copied at that moment. The listening pages do the same, so all was chosen without a room. Mending it changes every sound: for the owner to
  decide. If it is mended, measure the fast sweeps again.
