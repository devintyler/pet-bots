# Spikes (throwaway)

Quick experiments, kept for reference. Not product code: no tests, not hardened.

- `sprites/procedural.py`: species built from parts by code, animated by code (candidate for creature variety).
- `motion/`: the three-way motion test (pixel / springs / lit world) that led to the animation direction in `docs/design.md`.
- `world3d/`: the layered creature on springs in a lit 3D world (three.js r170, vendored), with the thin card flip
  (owner-approved 2026-12-21: depth is visible only during the flip). `settings.baseline.json` is the owner-approved
  starting feel for the springs and the flip; retune when the real creature exists. Open `index.html` through a web
  server (ES modules do not load from `file://`); `#t=SECONDS`, `#poke=`, `#angle=DEG` give stills.
- `rig/`: the first real creature (the jelly, from AI concept art) in the 3D world: `cutout.py` (parts sheet -> transparent
  parts and face overlays), `faces.json` (explicit feature regions for the faces; each creature needs its own, see
  `check_faces.py`), jelly wobble, orb glow, arms (one in front and one behind by facing, inset and shoulder sliders),
  lean, presets/links tools. `settings.json` is the starting feel; the owner tuned it in the browser (presets live in the
  browser's localStorage, so ask for the page's "Copy changes" JSON to record a later tweak).
