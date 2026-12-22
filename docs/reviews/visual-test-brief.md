# Visual test: brief

A clean-slate, throwaway experiment. Show the best you can do with this game's creatures, their motion and its feel.
The owner will compare it with what exists and decide what the real app's visuals are built on.

## The game, in brief
Digital creatures that feel real and individual live in a cozy place in the browser, get up to things, and surprise
their owner. Eggs hatch into **something completely new that a language model decides, with no input from the owner**.
Creatures make, hold, give and play with items.

## Direction
- **HD-2D feel:** flat, soft, outlined characters with life in layers, inside a lit world with real depth, warm light
  and depth of field.
- **Cozy and full of life**, never sparse. Squishy, springy motion; nothing like a phone-game ad (still pictures pushed
  around by tweens).
- Turn-around is liked as a thin card flip, with depth visible only during the flip. Better it if you can show why.
- Look at `art/concepts/homes/` and `art/concepts/round2/` (`c03-jelly-*`, `c04-leaf-cat-*`) for taste and style.

## Show, in this order of importance
1. **New creatures from a short description** (a small data record a model could write), generated with no hand fixes
   and no paid images. A page showing a batch of at least 12, with a button for more. They must be charming and clearly
   different from each other, and every one must do everything in 3 and 4. State plainly where the approach breaks.
2. **The jelly, remade**, to compare with the painted one, plus **one creature of your own** given your full care.
3. **Motion:** idle that is never blank, walk, turn, hop, sit, nap, several clearly readable emotions including sad,
   eyes that can follow something (with a switch, so the owner can compare), and squash and stretch with real weight.
4. **Items and moments:** hold an item, play with it, give it to another creature; an egg that hatches.
5. **A small stage** that shows the light, depth and depth of field. A corner is enough; do not build a whole home.

## Rules
- **Clean slate: do not open `spikes/`** or the spike plans, so you are not steered by how we did it.
  `CLAUDE.md` is in your context: its technology decisions do not bind this experiment.
- **No paid image or API calls.** No installs that cost money. Never read `xfriend_data/` or `.env`.
- Work in `spikes/visual-test/` only. A static web page that opens through a plain web server, desktop and phone
  width. Any vendored library goes inside that folder, with its licence.
- Sliders or buttons for the things the owner would want to tune or compare.
- Check your own work with screenshots and film strips, and be honest that you cannot judge motion from stills: list
  what the owner should look at by eye.

## Output
Commit on branch `spike/visual-test` and push; do not merge. Add `spikes/visual-test/README.md`: how to view it, what
approach you took and why, what you would do differently, what it would take to use it for real, and what you could not
make good. Do not start a long-running server; say how to.
