# ui-build-6: panels and pop-ups in the new interface

## Why
The rest of the interface, in the owner's chosen styles (`card-settings.md` says what every screen is judged by, `ui-build.md`
how the steps before were built). Built while the owner could not look. For the test home, not the real game yet.

## What is built (branch `ui-build-6`, from `hearts-tree`; wide screens only)
| Screen | How it looks | Files in `home/ui/` |
| --- | --- | --- |
| Top row | small painted things hang from a twig in a little mist, each with its word; `?top=b`: glass buttons with a drawn sign | `top-row.ts`, `hangings.ts` |
| "Say to all" | a trumpet flower; in look b a glass bubble | `top-row.ts` (`CallFlower`) |
| Hearts, `#say`, `#spot`, `#egg`, `#changed`, `#grown` | a pane of glass with a vine round it | `clearing.ts` (the helper), `pop-ups.ts` (each one) |
| `#found`, `#album-says`, `#looker` | glass drops with a leaf | `bits.ts`, `bits.css` |
| Album, watching again | Morning mist: mist and a meadow along the bottom, days side by side; pale mist at the edges while one plays | `mist.ts`, `meadow.ts` |
| Loading | dusk, grasses, and a vine that grows in place of the bar | `loading.css` |

## Decisions, with why
- `Clearing` and `Mist` watch the `hidden` of their element, so the code that shows and hides them did not change. To fade, the
  element is shown again for a moment while `leave` copies it; nothing is drawn in between.
- They are arranged ahead and not at opening: moving a line to type in takes the cursor out of it.
- Old rules in `page.css` for these elements got `:where(:not(.vine))`, which adds no weight: the phone keeps them.
- The hearts panel stands at the left now (it was at the right): the card that a tap opens comes in the same place.
- The album lies over the row of faces, which steps aside while it is open. It does not count as a panel beside the view.
- `TOPS` is 76 (was 56), also in `settings.css`: shop, basket and settings begin 20 px lower.
- The memory colours while watching changed from dark brown corners to pale mist, on a wide screen only.
- `#own` and goodbye were built with the card (`creature-card.ts`): looked at, not changed.

## Left as it was
"Cave" (`#through`), the bar while brushing, the drum and "Scenes" still have the old look: in nobody's task.

## Checked
In Chromium at 1600 x 1000 and 1366 x 768, day, night, cave, and the hearts in the tree; no errors in the page. Phone (390 x 844)
and a small window (800 x 700): the computed styles of all these elements compared with the version before, the same.

## Not checked
By ear; smoothness on a real PC; Firefox and Safari; touch on a wide screen; signing in with a real password.

## Where it stands
Finished on the branch, not merged, not pushed. Pictures: `/home/devin/pets-test/ui-popups-pictures/`. Next: merge with `ui-build-5`
into the test home; the owner chooses a look for the top row, then the other goes.
