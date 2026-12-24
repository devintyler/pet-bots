# To do (owner's notes, collected by the design session)

## Look and controls
- Built on `build/look`, to be judged by the owner: zooming out further, the vines, the glowing egg, the jetty, the hollow, the
  tree house for two.
- Later: the place follows the real season (now winter: snowy pines, snow on the ground). The trees mix seasons today.

## Hatching
- Built on `build/look`, to be judged by the owner: after the tap the egg waits until every creature has come running, then it
  hatches and they all welcome their new friend. To see it without an egg: `/home/?recording=hatching`.

## World
- Experiment with more layers, such as a second walking row behind. It need not be two separate rows: **keep the free
  room to move forward and back**, which the owner likes a lot in this version. **Ready to compare, not in use:**
  `/home/?recording=deep` (more room behind) and `/home/?recording=glade` (as it is now).
- Things in the world that act on a creature and that it answers to (like the butterfly landing on a head).
- The cave, as a second place. To decide then: everybody moves together, or a portal they travel through alone. Layers
  first, so the cave starts with them.

- Saying goodbye: whoever leaves by the gate vanishes abruptly (`gone` in draw/stage.ts).

## Second play (sent to the look session)
- Move a creature or item forward and back in depth.
- Night lights flicker as they come on screen.
- Creatures should dip into the water with splashes, not float over it.
- A creature was pulled quickly to another: it should run there.
- The front of the scene feels thin: flowers, a small pond, or something new there.

## Next round: bonds and making
- Relationships panel; bonds grown by petting, play and gifts; neglected creatures say so.
- Creations to find (piles, drawings, gifts), made at home and while away; statuses instead of text.

## Gaps and later rounds
- Built, waiting for the owner's go for paid calls: happenings while the owner is away (`--paid away`). Bought eggs (`--paid eggs`)
  work too, if there is room at home.
- Leaving through the gate: the creature vanishes from one moment to the next at the end of the path. A soft way out (walking
  on, fading) is work for `draw/`: `gone` in `stage.ts`.
- Items, gifting and requests; the shop; growing up and transforming; grooming and food; the handheld.

## At the very end
- **Reset the world to the first egg.** The owner taps and hatches it; the second pet comes the next day, the third the
  day after. Needs: a start with an empty home, three fresh finished eggs made beforehand (paid, ask first), memories
  cleared, a copy of the old world kept.
  What it takes, looked up 2026-12-23 (nothing done):
  - **A new data folder does nearly all of it.** Rename `data/` to `data-old/` (that is the copy, with everybody in it) while the
    server is stopped. World, memories, diaries, games and stories are all in there, so all of them start empty.
  - **Three eggs first:** `studio/tools/first-eggs.ts --folder NEW/studio --model ... --paid` (paid; the first three cost $0.71, cap $3).
    The nest then does the rest by itself: one egg waits at once, the next comes on the morning after each hatching.
  - **Missing: a way to start empty.** `world/main.ts` puts Steepwell into a new world. It needs an `--empty` option, a line or two.
    An empty home itself works (tested), and also the page has no trouble with it.
  - **Take along by hand:** `owner-key`, or every browser needs the owner's link again; and the settings the owner has changed, because
    a new world has the starting values.
  - **Money:** the month's spending is counted in the old folder. The new one starts at $0, so for the rest of that month the limit
    is too generous. Lower it by hand, or do it on the first of a month.
  - The dice for new eggs also forget what came up before, so a theme of an old creature could return.
