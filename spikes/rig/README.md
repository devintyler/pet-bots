# spikes/rig (throwaway): real creatures (jelly, leaf cat) in the world3d prototype

One page, a creature switch in the panel (remembered; `#creature=cat` / `#creature=jelly`). Each creature has its own baseline,
presets (localStorage `rigPresets`, `rigPresets_cat`) and sliders; the sim, the world, the card flip and the panel tools are shared.

- `main.js`: shared (sim, world, panel). `creature_jelly.js`, `creature_cat.js`: how one creature is built and posed.
- `cutout.py creatures/NAME.json`: parts sheet -> transparent parts + face overlays + manifest. Jelly: `textures/`, cat: `textures/cat/`.
- `check_faces.py creatures/NAME.json OUT_PREFIX`: verification images for the face recipe.
- Jelly = one subdivided body mesh deformed by springs; separate feet from its sheet are not used.
- Cat = tail, arms, feet, body, star, mane, head as separate layers; firm body; head, mane and a 3-spring leaf tail lag behind.
- `settings.cat.json` is the owner's final tuned leaf cat (pasted from the page's Copy all, 2026-12-22; the page's own cat
  default in `creature_cat.js` is still the session's earlier guess: load this file's values as a preset or copy them in).
- `settings.json` is the owner's tuned jelly; the cat starts from it (the jelly page's own baseline is still `DEF` in `main.js`).
- Serve over http (textures + manifest are fetched). `hold.js` is empty; it only lets headless-Firefox stills wait for the module.
- Stills: `#t=SEC`, `#face=sad`, `#angle=DEG&t=0.3`, `#film=START,SPAN,N` (use a 1800 px wide window for 12 frames), `#hidepanel=1`.

## Adding a creature (the recipe)
1. **Parts sheet prompt:** every part separate, not touching, on flat light grey, **no drop shadows**, no glow spilling out:
   head (with horns/ears and face), each ring/collar piece with its centre empty, tail, body without limbs, two arms, two feet.
2. **Expressions sheet:** the same head (front or the same 3/4 angle as the parts sheet) per mood. Features may be redrawn; the
   head itself is never swapped, so drift in horns etc. does not matter. No props across the face (floating z's off to the side are fine).
3. **Config** `creatures/NAME.json`: `layout` (which blob is which), `design` (the concept image as coordinate system: floor, top,
   centre line), `place` (each part's pivot on the sheet -> where it goes on the concept, and a scale), `mirror` if the art faces left.
   Check with `cutout.preview(...)` next to the concept before touching the page.
4. **Faces** `creatures/NAME_faces.json`: from 3x gridded crops, the nose of every face and an ellipse around each eye, brow and
   mouth; plus, in the config, the flat light skin patches (`face.patches`) used to fill in under the idle eyes and mouth.
   Run `check_faces.py` and look at all three images.
5. **Page** `creature_NAME.js`: pivots (neck, collar centre, body base), layer order, which parts lag, sliders and baseline.

Face extraction assumes flat art: features are dark or cool/white, the skin is warm and light (`face.lum_hi`). A dark-skinned
creature needs a different rule.
5. **Extra poses (lying asleep):** do not ask an edit model to "draw this creature lying down" (it keeps the reference's
   standing head and adds a second creature). Give two references, a pose image and the character image, and say the result
   is a completely new drawing with exactly one creature (`spikes/concepts/pose.py`). The jelly's sleeping image is a good pose reference.
