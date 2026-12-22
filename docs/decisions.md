# Decisions and state (handoff log)

Read after `docs/design.md`. Newest facts win. Updated 2026-12-22 by the design session.

## Look and feel (owner-approved)
- Layered parts on springs in a lit 3D world (three.js). Squishy, not "phone game ad" stills.
- Turn-around: a thin card flip (Y rotation). Depth is visible ONLY during the flip. A permanent thick slab was rejected.
- Arms: always exactly one in front and one behind, decided by facing; they swap at the flip's edge-on moment.
  "Arm inset" moves both arms toward/away from the body centre. No popping.
- House style for creatures: the prompt template in `spikes/concepts/generate.py` (fantasy, no real animals, soft flat
  colour, dark outline, stubby limbs). A themed, similar look across species is wanted.
- Backdrops: cozy and full of life, rich like the meadow/cave concepts; creatures may be a bit harder to find.
  A plain tree was rejected for `art/home/meadow/tree-cozy.png`. The owner saw it leans slightly right: judge in place
  before any redraw.

## Creatures
- Approved and merged 2026-12-22: sitting for both creatures, follow zoom 22%, painted hollow tree with curved roots
  (root angle 42).
- Jelly (`c03`) and leaf cat (`c04`) are rigged (`spikes/rig/`), tuned by the owner (`settings.json`, `settings.cat.json`).
- Favourites waiting: moss-pebble, capling, gem, ember-rock, fuzz-moth, stump-lantern.
- The game starts with ONE creature; it must be fun to watch alone.
- Sit: code-only pose. Owner's intent: feet out in front, side by side, toes up, pointing the way the creature faces, legs still
  under the body (first attempt splayed them; redo in progress).
- Sleep: a standing doze, and lying down (own drawn image) at a bed, after long neglect, or anywhere if beds are full.
- Recipe: parts sheet (no shadows) + expression sheet; overlay features only, regions written per creature
  (`faces.json`); extra poses need a separate pose reference image (`spikes/concepts/pose.py`), or the model draws two heads.

## Home
- Tree roots: a curved ground piece; root angle 42 degrees (owner likes 40-45). Sit feet: jelly good at -10; both feet level
  and side by side in front, soles forward.
- Scenery rule (owner liked the flat/curved roots): standing pieces have a flat base; ground-hugging parts (roots, rugs, pond) are
  separate pieces laid flat, so they do not appear to slide over paths. Follow zoom default 18% is approved.
- Meadow and crystal cave (cottage yard is a later idea). About three screens wide; two full depth lanes plus short raised
  areas (tree house, cave pocket); diagonals and crossovers are sufficient; open roaming patches where creatures move freely.
- Zones: portal, egg roost, shop, sleep spots, gift spot, display shelf, play, farewell, water.
- Camera: vertical wheel zooms, tilt-wheel/Shift+wheel/drag pan (all directions), pinch works on touch; follow keeps the
  creature centred at a constant size; default tilt +6 degrees (front-on art holds to about there). Follow should zoom
  in to a preferred size when the view is far out (slider; the owner will give the number).
- Art approach: separate pieces placed on the walk map (tree, structures sheet, nature sheet, ground textures, far hills),
  sky and lighting in code. Liveliness in code (sway, flicker, ripples, drifting motes).

- Meadow art (2026-12-22): all pieces generated (`art/home/meadow/`), being placed on the branch `spike-meadow-paint`.
  About $1.58 left in WaveSpeed. Cave art not yet drawn.

- Scenery rule (owner, 2026-12-22): standing objects are upright unstretched cards; only the ground itself (textures,
  paths, pond, roots) lies flat. Slight glide of small cards is fine. Trails must not wipe out flowers. Tree house is one
  single card (`treehouse-whole.png`).

- Hide where objects meet the ground with something in front of the base (grass tufts in the meadow; rocks, crystals or
  mushrooms in the cave). The owner called this the best idea so far. No floating shadows under props.

- The painted meadow is approved and merged (2026-12-22). Open: how the camera/scenery behaves when panning (slide vs
  rotate), depth of field, cave art.

## Later / open
- Depth of field: owner wants to discuss once more real art is in.
- Interactions (tag, tussle, argue, give, hug, leap-over), pacing and spending more time together.
- World server, voice babble, items, store, eggs, development/transformation, pocket sync (see design.md plan order).

## Working notes
- Agents: use model `claude-sonnet-5-6` for new sessions; a fresh session per spike; merge to `main`, push, then remove
  the worktree/branch (`-d`). Paid images need the owner's go and the prompt shown first (about $0.063 each, WaveSpeed key
  in the repo `.env`, gitignored; balance about $1.90 on 2026-12-22).
- Preview server: static files in `build-web/web/` on 192.168.50.92:8799 (`tools/web_serve.sh`); pages under `rig/`,
  `home/`, `concepts/`. Stop it when the owner says.
- Headless checks: Firefox only (no Playwright); the owner's eyes are the real check for motion.
