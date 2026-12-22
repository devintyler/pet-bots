# spikes/rig (throwaway): first real creature, a jelly, in the world3d prototype
- `cutout.py PARTS.png EXPRESSIONS.png textures/`: parts sheet -> transparent parts + manifest, faceless body + 7 face overlays (~50 s).
- `main.js`: world3d with textured parts. Jelly = subdivided body mesh deformed per frame by springs (lagging top, stretch/squash,
  belly follows late, ripple, legs lift when walking). Separate feet from the sheet are NOT used (the body already has legs; legs lift by mesh deformation).
- Serve over http (textures + manifest are fetched). `hold.js` is empty; it only lets headless-Firefox stills wait for the module.
- Stills: `#t=SEC`, `#face=sad`, `#angle=DEG&t=0.3`, `#film=START,SPAN,N`.
- `faces.json` + `check_faces.py`: the per-creature face recipe (explicit eye/brow/mouth/blush ellipses per expression, in source-sheet pixels,
  written by looking at gridded 3x crops) and its verification images (region outlines at 3x, overlays on a checkerboard at 2x).
  The next creature needs its own faces.json; cutout.py reads it. Yellow glow is always excluded, blush keeps only warm pixels.
