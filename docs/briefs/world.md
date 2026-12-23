# Brief: world

You own `world/`. Read [README.md](README.md) in this folder first.

**Your job:** the server that decides what happens, where and when, and remembers it. In this round without any model: one
creature with habits that are worth watching, and simple company when there are two.

**Done when** a simulated week runs in seconds and gives the same result twice; and two creatures can meet, look, follow
and play side by side.

## What to build
1. **The world as pure rules:** state in, time in, luck in (a seeded dice), new state and events out. No clock, network or
   file inside. That is what makes the same week come out twice.
2. **Habits:** wander, look at things, nap, play with what lies about, talk to itself, look for company. Driven by joy,
   energy, curiosity and affection, by `mind` in the record, and by feelings that have a cause and wear off. **One
   creature alone must be fun to watch for ten minutes.** That is what the owner will judge, so spend your time here:
   small intentions with a beginning and an end, not random steps. Calm is part of it.
3. **Walking:** paths over patches and joins and around blocks; personal space, so that nobody walks through anybody.
   Times come from `walkSeconds` and the speed setting.
4. **Playing a scene:** a `Situation` out, a scene in through `readScene`, beats to acts. Plans can fail: whether the plum
   comes loose is decided here, while it is played (`canPull`), and whoever something is done to gets an act of its own
   from `ANSWERS`. If the owner lifts somebody out of a scene, it breaks off gracefully.
5. **A pretend model that rolls dice,** in `world/dice/`, so that scenes can be tried for free. `spikes/story-test/dice.js`
   is a good start. In the owner's round it is switched off: they judge one creature without scenes.
6. **The server** of `shared/messages.ts`: `/news` as server-sent events, `/tell`, `/settings`, `/health`, and the page's
   files through `sendFile` from `tools/serve.ts`.
7. **Saving:** one SQLite file (`node:sqlite`), in `data/`. Events are only ever added. State survives a restart, and there
   is a copy every night. Settings go through `changeSetting`, and every change is logged.
8. **Time away:** habits run quickly for up to `awayDays`, then everyone sleeps. An open, visible page is attention.
   Creatures are sad when the owner is gone, may sulk, and are glad again. Nothing does lasting harm.

Eggs and the shop come later, but do not build anything that makes them hard.

## Rules that are easy to miss
- **No creature gets in that was not looked at first.** Load creatures only through `must(CreatureFile, …)`. For the
  owner's round start with one, Steepwell from `shared/examples/creatures/`; for company add Selvedge.
- **The owner acts, others only look.** Suggestion: at its first start the server makes a random key, keeps it in `data/`
  and prints a link with it. Opening that link once sets a cookie (HttpOnly, SameSite=Strict); without it `may` is `look`,
  and every word except `watching` is refused. A looker does not count as the owner's attention.
- **Being on the home network is no protection against other web pages** open in the owner's browser. `/tell` accepts only
  `application/json` from our own origin, and the server answers only to host names it knows.
- It listens on the one address it is given (`mayListenOn`).
- **The spin of the card flip follows the way a creature faces.** The page needs to know that at every moment: `facing` in
  a `welcome` is where it stands now, and `faces` in an act is where it ends up.
- Events have no free text. What a person reads ("What happened?") is made from them when somebody asks.

## Until the others are ready
- **Place:** `shared/examples/places/corner.json`, and `two-floors.json` for heights. Later the files in `home/places/`.
- **Page:** none needed. Write a small tool that prints a day as text, and one that saves a real `Recording`. Put a first
  good recording of ten minutes in `shared/examples/recordings/` early (a small commit of its own): `home/` can use it at
  once.
