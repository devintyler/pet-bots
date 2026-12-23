# world: the server

Decides what happens, where and when, and remembers it. Built by the **world** session (`docs/briefs/world.md`).

**Owns**
- The state of the home: creatures, things, eggs, feelings, the time of day, time away.
- Habits, playing scenes, who is in whose way.
- The saved data: one SQLite file in `data/` (not in git), with events that are only ever added, and its nightly copy.
- The web server: `/news`, `/tell`, `/settings`, `/health`, and the files of the page through `tools/serve.ts`.
- `world/dice/`: the pretend model that writes scenes with dice.

**Uses:** the places in `home/places/`, and later scenes from `mind/` and creature files from `studio/`.

**Must not touch**
- `draw/`, `home/`, `mind/`, `studio/`. It knows nothing about pixels, springs or three.js.
- No model is called from here. Whoever writes scenes is handed in: today the dice, later `mind/`.
- It lets no creature in that does not pass `CreatureFile`: one that nobody has looked at has no place here.
- It listens on the one address it is given, never on all of them.
