# ui-build-7: the phone, and the drum

## Why
The interface is redesigned on wide screens; narrow screens still have the old look (`ui-build.md`, `card-settings.md`).
The phone is an iPhone 17 (Safari, 402 x 874, with its bars about 402 x 700). Not talked through: they mostly play on the
PC; on the phone quick actions near the hand are crucial. `?phone=old` on `/home/` must give the look of today.
The wide look must not change. Nothing a player can do is lost. No paid calls, no install, no push, no merge.

## Learned
- `WIDE` (`home/ui/creature-card.ts`) decides everything: page.ts `wideScreen.matches` (bubbles `over.wear`, `arrangeAll`,
  shop `bought`, `panelsBeside`, settings, clicks that close), card.ts `#wide`/`#formFor`, `Belongings` through `wide()`, and
  media queries in `loading.css`, `mist.css`. "Is the screen wide" and "is it the new look" have to come apart.
- `Clearing`, `Mist`, `Panel`, `Nook`, `ThingPane`, `WoodPane` place themselves in px by `innerWidth/innerHeight`, `rowHeight()`,
  `TOPS` (76, leave.ts). `Panel` paints glass and buttons where the real elements are measured, so CSS may lay them out freely.
- Shop (560 x 748), basket (600 x 776, spiral) and tree card (476 x 750) are painted at fixed sizes and scaled: on a phone words
  and crosses would be too small, so they need their own measures, not a scale.
- A lean page (phone) loads all of `home/ui/*.ts` and the letters already: the new look needs no more files.
- The keyboard: `lifted()` in page.ts sets `--keyboard` and `body.typing`; grown panels stand by `top`, so they must be told.
- `homeCovered` measures `#sheet`, which is `display: contents` under the chest: measure the wood instead.
- `beside.ts` slides the picture only sideways; `eye.slides.y` exists and is unused: use it for a sheet from below.
- Worktree has no `node_modules`: a link to the main checkout's (never commit it). `/lib/` needs it in the worktree.

## Decisions
- `home/ui/screen.ts`: one place for `isWide`, `isGrown` (wide, or narrow without `?phone=old`), `isPhone` (narrow and new); classes
  on `<html>` set before the first paint. Small PC windows get the same narrow look.
- Bar at the foot (`home/ui/phone-bar.ts`): faces that scroll sideways on the low mist, with the ring to the other side at the end;
  under them, hanging from a vine as the buttons at the top of a wide screen do: Say, Follow, Basket, Shop, More. More opens
  Hearts, Album, Settings, Sit back. Sideways (low screen) all in one row.
- Follow: whoever is chosen, else whoever is nearest the middle. Say: a row of faces and All, to pick who hears it.
- One panel at a time, as a sheet from below. With a creature's card the faces stay and the actions fold away; the other sheets cover the bar.
- The card has one short narrow form in two skins (glass; wood in the old tree), form names `sheet` and `sheet-tree`.
- No `backdrop-filter` on a phone: the glass is a little denser instead, for speed.
- Settings: the chest over the whole width; a drawer opens over it and not beside it.

## Rejected
- Scaling the wide panels down: words under 13 px, crosses under 30 px.
- Panels above the whole bar: nothing of the home would be left to see.

## Checks
Server: port 8853, data `/home/devin/pets-test/ui-phone`, `--test-hearts --practice-forms`, no `--paid`; stop it at the end. Browser: Playwright through
`NODE_PATH=/tmp/owl7/pw/node_modules`, `--enable-gpu --ignore-gpu-blocklist --use-angle=gl-egl`, 30 s warm-up; a browser that
stays open as in `/home/devin/pets-test/ui-words/driver.mjs` + `go.sh`. Pictures in `/home/devin/pets-test/ui-phone-pictures/`.
Before/after: wide screens unchanged; `?phone=old` unchanged; frame time at CPU x4; portrait and sideways.

## Where it stands
All the code read; nothing built yet. Next: pictures and frame times from before, then `screen.ts` and the bar.
