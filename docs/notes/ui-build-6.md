# ui-build-6: panels and pop-ups in the new interface

## Why
The rest of the interface, in the owner's chosen styles (`card-settings.md` says what every screen is judged by, `ui-build.md`
how the steps before were built). Built while the owner cannot look: decide and finish. Into the test home only.

## The task (branch `ui-build-6`, from `hearts-tree`; wide screens only, commit each)
1. Top row (`#corner`) and "Say to all": two finished looks, the recommended one by default, the other with `?top=b`.
2. Hearts panel. 3. Say to all (`#say`). 4. Album, its note, watching again (`#album`, `#album-says`, `#moment`, `#flashback`):
   Morning mist. 5. What is new (`#found`). 6. `#egg`, `#changed`, `#grown`, `#spot`, `#own`, goodbye (deep red, asked once
   more). 7. Sign-in (`#looker`) and the loading screen (`loading.ts` stays small and comes first).
- The phone keeps today's look exactly. Everything touchable is a button; nothing that can be read or done today is lost;
  closing resets and has a short sound; names and words are set as text.
- `ui-build-5` has bubbles, edge, notices, caption, name tag: leave `home/bubbles.ts`, `edge.ts`, `notices.ts`, `caption.ts` and their
  elements alone. Own files in `home/ui/`; in `page.css` delete only rules of my own elements.
- No npm install, downloads, `playwright install`, send_message, paid calls, push or merge. Server only on port 8852 with
  `--data /home/devin/pets-test/ui-popups`; stop it at the end. Not the `pets-home` or `pets-hearts-test` units.
- `npm run check` while working, `npm test` once at the end. Finish with: what was built, where the screenshots are, what to try
  (plain words, how to see each), what was not checked.

## Decisions
- Top row, default: small painted things that hang from a twig at the top right, each with its word under it. `?top=b`: glass
  buttons with a drawn sign and a word. `TOPS` (`leave.ts`, and 56px in `settings.css`) grows to fit.
- "Say to all": a trumpet flower that calls (in the cave of crystal); in look b a glass bubble.
- One helper for the small panels: `Panel` + `Arrangement`, which watches `hidden` on its element (as `settings.ts` does), so that the
  code that shows and hides them need not change. It shows the element for a moment to let `leave` copy it.
- Hearts panel stands at the left, below what is new, as the task says (today's is at the right): a tap opens the card in the same place.
- Album: mist and a meadow along the whole bottom, over the row of faces; moments side by side by day, scrolled sideways.
- `#own` and goodbye stand in the creature card already (`creature-card.ts`): look at them, polish, no second panel.

## Practical
- `node_modules` here is a hard-linked copy of the main checkout's (`cp -al`), since nothing may be installed.
- Morning mist sample: `git show ui-ideas-opus:docs/reviews/2026-12-30-interface-card-round2.html`, variant 5 (`V.push({name:'Morning mist'`,
  CSS `.v5`); stripped copy in `/tmp/uib6/round2.html`. Pale mist rolling in from both sides, umbels, bells, poppies, daisies,
  grasses, ferns; flute-like notes.
- Browser: Playwright through `NODE_PATH=/tmp/owl7/pw/node_modules`; Chromium `--enable-gpu --ignore-gpu-blocklist --use-angle=gl-egl`,
  about 30 s of warm-up. Screenshots go to `/tmp/uib6/`.
- Server: `node world/main.ts 8852 --data /home/devin/pets-test/ui-popups --place home/places/glade-deep.json --test-hearts
  --practice-forms --with selvedge ...`. `&hour=22` for night, `&area=cave`, `&look` with a recording for a visitor.

## Where it stands
2026-12-31: everything read, nothing built yet. Next: start the server, then step 1.
