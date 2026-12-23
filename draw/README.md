# draw: living drawings

Turns records into creatures, items and eggs that move, and lights them. Built by the **drawing** session
(`docs/briefs/drawing.md`).

**Owns**
- How everything looks and moves: outlines, ink and surfaces, the soft body, walking, turning, sleeping, every verb.
- The light of day and night, dust and hearts.
- `creature-guide.md`: what a model is told about the record. Whoever teaches the drawing a new word updates it here.

**Gives:** a `Stage`, as described in `shared/drawing.ts`, and the ink with which `home/` draws its scenery.

**Must not touch**
- `home/`, `world/`, `mind/`, `studio/`. It never asks the server for anything and never decides what happens: it shows
  the acts it is given.
- No window, page, camera or clock inside the drawing code, so that the studio can run it unseen and at any size. Pages
  for looking at drawings are fine, in `draw/look/`.
- `spikes/`: read it, rebuild from it, do not import it.
