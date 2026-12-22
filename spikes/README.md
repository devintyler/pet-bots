# Spikes (throwaway)

Quick experiments, kept for reference. Not product code: no tests, not hardened.

- `sprites/procedural.py`: species built from parts by code, animated by code (candidate for creature variety).
- `motion/`: the three-way motion test (pixel / springs / lit world) that led to the animation direction in `docs/design.md`.
- `world3d/`: the layered creature on springs in a lit 3D world (three.js r170, vendored), with the thin card flip
  (owner-approved 2026-12-21: depth is visible only during the flip). `settings.baseline.json` is the owner-approved
  starting feel for the springs and the flip; retune when the real creature exists. Open `index.html` through a web
  server (ES modules do not load from `file://`); `#t=SECONDS`, `#poke=`, `#angle=DEG` give stills.
- `home/`: greybox of the home (meadow, crystal cave) with both rigged creatures wandering it; `home/README.md`.
- `rig/`: real creatures from AI concept art in the 3D world: the jelly (wobbling one-piece body) and the leaf cat (separate
  head, mane, tail). `cutout.py` + `creatures/*.json` cut the parts; `rig/README.md` has the recipe for the next creature.
  The owner tunes in the browser (presets live in localStorage, so ask for the page's "Copy changes" JSON to record a tweak).
