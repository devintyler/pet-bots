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
- **Pick up and move creatures (owner's idea, 2026-12-22):** drag a creature somewhere and drop it. On drop it either
  snaps or squishes onto the nearest walking path, or lands and wanders there itself right away (open which; squishy
  landing fits the style).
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

## Handoff (2026-12-22, end of the first design chat)
- **Camera (done, merged 2026-12-22):** lens 2x and card turn 6 degrees are the defaults (sliders kept; "Compare" shows
  the earlier view, 1x and 0). The meadow log is in the middle field, a big mossy rock where it was. Watch: at 2x the front
  rock can hide part of a creature on the front path. Nothing is in flight.
- **Next talks:** depth of field (now that there is real art); cave art (rocks/crystals/mushrooms cover the object bases);
  then the real build. **Fable trial:** have `claude-fable-5-2` write the architecture plan for turning the spikes into the
  real app (home client, world server, interactions), planning only, with an Opus second opinion; decide after reading it.
- **Server:** `tools/web_serve.sh 8799 192.168.50.92` in the repo serves `build-web/web/` (pages `home/`, `rig/`,
  `concepts/`). It was started by the first design chat and may stop when that ends; restart it on the owner's go.
  Stop it when the owner says.
- **Money:** WaveSpeed about $1.46.
- **Working style that worked:** short messages with a question at the end; prompts shown before any paid image; the design
  session looks at the stills before the owner does; verify a session's claims (tests, images) before reporting.

## Outside review (owner, 2026-12-22)
- Two fresh sessions (`claude-opus-5-6` and `claude-fable-5-2`) each review the project with the same brief
  (`docs/reviews/brief.md`), goals first, without seeing each other's work. Then pause and compare with the owner.
- The architecture plan afterwards is likely Opus 5.6 only.

## Under consideration: a second owner (owner, 2026-12-22)
Someone the owner knows, on the home network, in the same world: both act as owners with separate inventories, and
creatures recognize each individually. Not decided or thought through further; the outside reviewers are asked about it.

## Negative emotions are wanted (owner, 2026-12-22)
Creatures have negative emotions, including being sad when the owner is gone: it feels more real. The limit is on lasting
harm only: no death and no permanent side effects. Temporary effects are good. Both outside reviews read "no guilt" more
strictly than the owner means it (the brief had left this out).

## Owner's answers to the outside reviews (2026-12-22)
- Store, eggs, items and transformations are all core mechanics: none is cut.
- Watching counts as attention; a creature may still choose to nap.
- Eyes that follow: unsure, worth a try; more expressions may matter more. Sound can come early but ranks below visuals
  and engine/model work. New scenery paused except inside the visual test.
- The handheld is a core part of the experience: do not oversimplify it. The owner assumed it has internet access and a
  model; home-only private access (Tailscale) suits the browser only if the handheld has its own way in. Open.
- The real app is built fresh, not ported from spikes. Server language: whatever the builders work best in.
- Proposed: a clean-slate visual test by Opus (creatures, motion, HD-2D and cozy feel). Open: model calls while away.

## Living drawings adopted (owner, 2026-12-22)
- The clean-slate visual test (`spikes/visual-test/`: creatures drawn live by code from a short record) replaces the
  painted-parts pipeline. The owner: it did everything and more than the original.
- The original is kept as a record: git tag `original-painted-pipeline`. Nothing is deleted.
- Turn-around: **card flip** (not the face-rolls-round default the test shipped with).
- Eyes that follow: **whole face**; pupils-only also liked in some cases (undecided).
- Speed: **0.7** feels right; 1.0 was a little fast. Keep a few such settings in the app early on.
- To clean up: performance, shadows, some creatures' body parts flail wildly.
- Still open: what else of the original is set aside (C++ core, painted meadow); whether a real model writes records as
  well as Opus did.

## Next steps (owner, 2026-12-22)
- The real app is planned around living drawings, and its architecture is designed from scratch, by Opus.
- The previous way of generating and running the world, and the old art, are set aside. The game's ideas all stay.
- The ESP32 handheld stays a goal (later). What runs on it must be efficient and just as nice; keeping C++ there is fine
  if the architecture calls for it.
- Idea, not decided: Opus itself creates each new creature, triggered by the app, using the subscription rather than
  paid API calls, while the egg "incubates" (deliberately not too quick).
- The corner runs well on the owner's phone. Glitch artifacts appear on phone and PC: add to the cleanup list.

## Before the architecture plan (owner, 2026-12-22)
- No second owner to design for: someone may occasionally look on their phone, nothing more.
- Opus creates new creatures on the owner's monthly API credits (about $100). Interactions use DeepSeek for now.
- Architecture plan: by the visual test session, from `docs/reviews/architecture-brief.md`.

## Answers on the architecture plan (owner, 2026-12-22)
The plan (`docs/architecture.md`, branch `plan/architecture`) is agreed with these:
- Eggs are random: no "examples of your taste". The owner dismisses creatures they do not like.
- The handheld approach (pre-made films) is an idea to test first, not a decision.
- Monthly budget for the pets: $30, may go higher. Adjustable in an admin panel (or by asking Claude).
- Away days before everyone sleeps: 3 (adjustable).
- Creatures at home: 3 to start; they arrive one per day.
- Everything else as proposed: TypeScript, Haiku in the story test, limited stock and no sparks yet, old code leaves
  `main` (the tag keeps it). The two paid tests still need their own go, with prompts shown.
- Glitches: very brief black hexagons at random (PC and phone). Ears and other appendages (not arms or legs) flap
  rapidly all the time, with little or no movement of the body.

## Full home, and the visual test fixes (owner, 2026-12-22)
- When the home is full, a new egg rests in the nest until there is room. It never spoils.
- The black-shape and flapping fixes go into the visual test now, with a springiness slider (`spike/visual-test-fixes`).

## Creature test result (owner's blind vote, 2026-12-22)
- Liked: visual test's own 9 of 12; Opus through the API with looking 7 of 12; Opus blind 1 of 12. $3.00 spent.
- Reading: looking is essential and works well enough to build on (the gap of 2 is within luck, and the owner had seen
  the visual test's twelve before). Records written blind are not good enough: never ship a creature unlooked-at.
- Owner on the blind ones: they felt too random and their appendages made little sense. The liked ones had a clear theme,
  an actual object or animal they were based on, with new or changed parts. Put this in the creature guide as a craft
  rule; egg ideas stay random (dice), with no other owner taste passed in.
- Favourites are saved in `spikes/creature-test/favourites.json` (may move into the home later); all 36 with results
  in `results.json`.
- Creature style (owner, 2026-12-22): should not resemble a real animal too closely, and should lean further into
  **fantasy** than any in this test did. A clear, readable theme is still wanted: recognizable ideas turned into things
  that do not exist. This is house style for the creature guide, not per-egg taste.

## Ongoing feedback on the look (fix in the rebuild)
- 2026-12-22: the card flip always spins the same way; the spin direction should follow the way the creature is facing.

## Story test result (owner's blind judging, 2026-12-22)
- Model-written scenes beat dice 10 of 12 (DeepSeek 5 of 6, Claude Haiku 5 of 6); luck gives that about 1 time in 52.
  The owner: some pairs were not even close. Both first tests of the architecture plan have passed.
- Cost: $0.032 for 12 scenes, about $0.0018 a scene with Haiku and $0.0037 with DeepSeek (busy-hour price), with thinking.
- Everyday scenes use **Claude Haiku**; DeepSeek stays as the backup, for when Haiku does not perform well or is down.
- Build started: the formats session first, alone (`docs/architecture.md`, section 7).

## Formats session (2026-12-22, branch `build/formats`)
What now exists, and choices the builder made that the owner may overrule:
- `shared/` holds the formats, each with a checker and examples; every folder has a README that says what it owns. Briefs
  for the next three sessions are in `docs/briefs/`. Test command: `npm test`.
- The old code has left the tree. Notes above that name `spikes/rig`, `spikes/home`, `spikes/concepts`, `art/home` or the
  simulator speak of files in the tag. `tools/web_serve.sh` stayed: it serves the owner's test pages.
- **Backup model:** two bad answers from Haiku and DeepSeek does that job; if 3 of the last 10 jobs went that way, Haiku
  rests for an hour. "Bad" means no answer, or a scene that cannot be played: code cannot tell a dull one. If the budget is
  reached, nobody is asked, the backup included.
- **Looked at first:** a creature file without a note of who looked at it is refused by the checker.
- Every creature has a voice in its record; where it is missing, code works one out from its size and weight.

## World session (2026-12-23, branch `build/world`)
What the builder chose; the owner may overrule all of it:
- **Habits** are small intentions with an end, about 35 of them, plus one running story per creature that lasts a day or so
  (collecting, a rock as a friend, learning to juggle, the best seat, hiding something). Things that lie about at first:
  plum, rock, paper boat, jar of evening.
- **They mutter without a model:** a small phrase book, made imperfect by code. How often follows the setting "How much
  they talk".
- **When nobody has the page open** they take longer pauses, so the log stays short.
- **Coming back:** after more than three hours they greet you; after about a day one may sulk first, and always comes
  round. Stroking ends a sulk.
- **Night walks:** up to two times a night one gets up for a look at the dark. Stroking lets a sleeper sleep, poking wakes.
- **Owner's link:** the server prints it at every start. Opening it once makes a browser the owner's.
- Nightly copies: after 4 in the morning, the last 14 are kept, on the same disk. A copy elsewhere is still open.
- Not yet: eggs (the state has room for them), and saying goodbye (the server answers "in a later round").

## Home page and sound session (2026-12-23, branch `build/home`)
What now exists, and choices the builder made while the owner slept, which the owner may overrule:
- **The place is "The lantern glade"** (`home/places/glade.json`), about three screens wide: pond with a waterfall and a
  jetty, the old tree with a lit hollow, a small tree house with a ladder, a berry bush, a springy toadstool, a blossom tree
  with the nest, a ring of stones, a ledge with crystals, a gate. Room is kept for later: shelf, gift stone, portal (the
  ring), farewell (the gate), shop (the open spot by the lamp post).
- **Touch:** a tap pokes, holding still strokes, dragging picks up. Tapping also opens a small card with the name, the note,
  "Follow" and "What happened?". Small portraits at the bottom left go to a creature and follow it.
- **Blur:** the middle of the slider is the strength of the visual test. The sliders for look and sound are also in the home
  itself ("Look"), so that one sees the difference; everything else is on `/home/admin/`. Status: `/home/status/`.
- **Sound** is on by default and starts with the first touch, as browsers demand. `/home/voices/` plays every voice.
- **Small sounds without words** (a laugh, a yawn, "hmph") are babbled too.
- **Not judged by anybody yet:** how it moves, how it sounds, and how fast it is on the owner's phone.

## Drawing session (2026-12-23, branch `build/drawing`)
What now exists, and choices the builder made that the owner may overrule:
- `draw/` is the rebuilt living drawings: a `Stage` that follows the news, every verb and answer, items, eggs, the ink for
  `home/`, and a page to look at it all (`/draw/look/`). Parts are data now.
- **Card flip:** the side with the face comes towards the watcher first; left to right mirrors right to left.
- **Sleep:** blobs settle into a bun, bipeds lay their head on their arms, four-legged ones put their chin on the ground,
  floaters hang asleep in the air.
- **Four-legged creatures carry things on their back**, and slide them forward to give or show them.
- **Shadows:** creatures no longer go into the shadow map, where a thin card has a shadow that vanishes when it turns.
  Everything that moves gets a soft patch of its own. Scenery keeps real shadows, drawn again only when the light changes.
- **Impossible colours:** a test that looks at every pixel found two more faults after the dust puffs, now fixed: a strong
  blush, and highlights on glowing eyes.
- The creature guide has the new house style. It has not been tried with a model.
- Open: not measured on a phone. Nobody has watched the motion yet. A creature with `bounce` near 1 wobbles for about three
  seconds after a hop (1 of 40 rolled with dice fails the soak test's rest check for it); left as it was, for the owner to judge.

## First play of the real game (owner, 2026-12-23; one creature, no model)
Verdict: entertaining, "really impressed".
- **Keep:** the words (slightly wrong, childlike wonder); going to things and sometimes not finding them; "i see you" and
  waving at the owner; the spin (right now); the sounds; petting; the glade feels full.
- **Want:** friends in time; more to play with and in, including things that are not items (butterflies, fireflies) to
  watch, comment on and play with; strong variation in the voices; more room (the glade is a bit small).
- **Change:** do not spend too long hidden behind the bush; hearts, notes and other reaction symbols get blurred over a
  blurred background (the blur works from depth and they likely write none); default volume 1.0; default blur 0.15
  (maybe growing as the camera comes closer).
- **Optional:** more detail on the tree.

## Polish session (2026-12-23, branch `build/polish`)
The owner's notes from the first play, worked in. What the builder chose; the owner may overrule all of it:
- **Symbols** (hearts, notes, stars, question marks) are as sharp as the creature they belong to. Dust and steam stay soft.
- **Volume 1.0, blur 0.15,** also in the saved world: a setting the owner never touched follows the starting values. Close
  up the blur is up to about double.
- **Hiding:** a few seconds, with peeks over the top and round the side. Hiding places are no longer strolled to, rested at
  or anybody's favourite seat.
- **Visitors, which are not items:** butterflies, a dragonfly, a ladybird and a frog by day; fireflies from half past seven.
  At most four at a time, and only while somebody looks. Creatures watch and comment, run and jump after them (and never
  catch one), or sit still in the hope that a butterfly lands on their head.
- **Places to play:** the toadstool (each jump goes higher), a puddle, a heap of leaves. New verb `hop`; format 2.
- **The glade is half again as wide,** and deeper at the front: a willow and the puddle on the left, stepping stones to an
  island in the pond, a maple, leaves and a log on the right. Everything else stands where it stood, except the gate.
  Nobody creeps or trudges long ways any more.
- **Voices:** each creature has a manner of its own, worked out from its name (melody, rhythm, endings, mouth), on top of
  its kind of voice. Moods change pitch, speed, breath and roughness much more than before. Steepwell sounds different too.
- **The old tree** has a round window, mushrooms, a knot and a small heart.
- For `mind/`: visitors are in the situation as fixed things, so a scene may look at one but not take it.
- **Not judged by anybody yet:** how the voices sound, how the motion looks, and the speed on the phone.

## Mind session (2026-12-23, branch `build/mind`, not merged)
What now exists, and choices the builder made that the owner may overrule. No model has been asked; nothing was spent.
- `mind/` is there, with a pretend model. To read: `mind/samples/week.md` (a week as text) and `mind/PROMPTS.md`
  (every prompt, costs, and the first real trial, which waits for the owner's go; at most $1 in all).
- **Speech:** a model writes plain thoughts, and code makes them short and a little wrong, with the same rules as the habits.
- **Three scenes per question,** and code takes the one least like the last ones. A dice-picked "spark" says which kind of story.
- **Nights:** one question per creature after 5 in the morning. Opinions need events behind them and fade in about six
  nights without use. A creature can have a project, up to five words of its own, and a diary of one line a night.
- **Games:** a scene that worked can get a name and comes back without a model, so it costs nothing.
- **Expected cost:** about 5 cents an hour of watching, and under a cent a night for three creatures.
- **Not wired into the world yet:** `mind/wiring.patch`, tried in a copy; `mind/README.md` explains each point.
- **Fault found in `world/`, there today:** things that lie in the hollow or at the end of the jetty can never be picked up
  again. The fix is in the patch.
- `shared/`: a scene may set a thing down right there (`put` without `to`). Merged.

## Studio and eggs session (2026-12-23, branch `build/studio`)
What now exists, and choices the builder made that the owner may overrule. **No paid call was made;** `studio/PROMPTS.md` has
every prompt, the costs and the cap ($3 for the first three eggs), and waits for the owner's go.
- `studio/` makes creatures: dice, Opus writes, the studio draws and tests, Opus looks and changes (at most 3 times). Proven
  with a pretend Opus: three creatures from an empty home to hatching on three days, a fourth egg that rests in a full home.
- **The last look only chooses** which picture hatches, or none. In the creature test the last change was not looked at again.
- **Dice:** a place, a thing everybody knows, a material, an odd word. None comes back until half of its list was used.
- **The first egg waits until three are finished.** The next one comes on the morning after a hatching; after three, about every
  `eggDays`. One egg lies in the nest at a time, and while it rests no other is found.
- **An egg is given up** and other dice are rolled if it fails the soak test to the end, uses up its dollar, or Opus finds it
  not fit to be seen. The owner is not told.
- Not wired into the running world: `studio/WIRING.md` says what to do, for whoever owns `world/`.

## First real trials (2026-12-23)
- Eggs: three made with Opus for $0.71 (cap $3); they are in `data/studio/`, unread.
- Mind: two days of a three-day trial (stopped by a time limit), $0.19 (cap $1). No scene much like another in 28; about
  $2.6 a month at that rate of watching. A Haiku scene took 36 s on average (70 s at most), so scenes must be asked for
  ahead of time. 6 of 37 answers could not be used.
- Owner, 2026-12-23: loved a butterfly landing on Steepwell's head ("i a flower now"). More of this: things in the world
  that act on a creature and that it answers to (visitors, weather, leaves and the like), not only items it picks up.

## Connect session (2026-12-23, branch `build/connect`)
`mind/` and the eggs are now part of the running game. No paid call was made. What the builder chose; the owner may overrule it:
- **Paid calls need a word at the start:** `--paid scenes` (Haiku with DeepSeek as the backup, for scenes and nights) and, apart
  from that, `--paid eggs` (Opus makes a new creature when none is left in reserve). Without them a pretend model writes the
  scenes, and forgets everything at the next start, so nothing of it stays in the creatures' heads.
- **One budget:** scenes, nights and new creatures count together against the day and the month, the first eggs too.
- **Finished eggs hatch in any case,** also without paid calls. With Steepwell at home two hatch, a day apart; the third rests
  until there are more "Creatures at home".
- **Hatching:** the newcomer is left alone until it is out, whoever is near stops and looks, and its button and name appear only
  when it can be seen.
- **The first look back** happens right after the first start with real models, over everything that has happened so far.
- The nightly copy takes the eggs and their spending along.
- **Looked at in Firefox** with a copy of the owner's world and made-up eggs: egg, tap, hatching, in the corner and in the glade.
- The owner's saved world lives in the small corner. `--place home/places/glade.json` moves it into the glade, with everybody in it.
- **Fault found and fixed:** with three creatures, two could stand inside each other while giving or hugging, since the fix for
  picking things up from small spots.

## Real scenes turned on (owner, 2026-12-23)
- Everyday scenes: **DeepSeek at low thinking, one scene per request**, Haiku as the backup. The owner can swap them in the
  admin panel if the wait or the spend is too much. Nightly look back stays with Haiku.
- The game runs with `--paid scenes`, within $30 a month. New eggs are not bought automatically yet.
- Owner loves the first hatched friend, Rustlewhirl: its record is kept in `docs/keepers/`.
- Gap found: the planned model-written happenings while the owner is away are not built. While away: habits, a nightly
  look back, and sleep after 3 days.

## Look and feel session (2026-12-23, branch `build/look`, not merged)
The owner's notes on the look, hatching and layers. No paid call was made. What the builder chose; the owner may overrule it:
- **Zoom:** about twice as far out as before. The mist now begins behind the creatures wherever the camera is.
- **The old tree** has a real door: whoever sleeps in the hollow lies inside the tree, behind its front. **The jetty** stands on
  legs, 0.4 high, with a step and a lamp post. **The tree house** is 2.3 wide, with the ladder at the right, out of the way.
- **Eggs** shine softly, in slow breaths; one that has to rest shines less.
- **Hatching:** the tap calls everybody. They drop what they do (also a scene, and sleep) and run to seats left and right of the
  nest. The egg waits at most 28 seconds at speed 1, so 40 at 0.7: then it hatches, also if somebody dangles from a hand. All of
  them wave and say something, then come close one after the other for a hug, a bow or a dance. No scene is asked for meanwhile.
- **Format 3:** an egg can be `called`. An open page loads itself again after the restart.
- **Layers, an experiment:** "The deep glade" (`home/places/glade-deep.json`) is a place of its own where nobody lives. The low
  ground goes on behind the trees, and behind it lies a grassy bank with eight places to hop up. In 30 tries of eight minutes with
  three creatures they spent 22% of their time in the back. To decide: use it, change it, or leave it.
- Open: nobody has watched the motion, and it was not measured on a phone (on the mini PC the deep glade costs about 14% of the
  frames). A creature cannot be carried from the front to the bank by hand: the hand keeps its depth.

## Away and goodbye session (2026-12-23, branch `build/away`)
What now exists, and choices the builder made that the owner may overrule. No model was asked; nothing was spent.
- **While the owner is away** (three hours or more, by day) a model writes a bigger story every 3.5 to 6 hours, until the away days
  are over and everyone sleeps. At most three calls in any 24 hours, second tries and the backup included. It uses the models,
  budget and pause switch of everyday scenes. The nightly look back is not among the three and goes on as before.
- **It has a word of its own at the start:** `--paid scenes --paid away`, so merging and restarting spends nothing new. About 3 cents
  a day away. The prompt is in `mind/PROMPTS.md`, "While nobody watches".
- **A trace is left:** at least one thing has to lie somewhere else at the end, or the answer counts as bad; and if it does not work out in the world, the story is not told. Habits leave it there until the
  owner has been back for a quarter of an hour. Whoever was cross then still is. The one who began the story leads the owner to it.
- **"What happened?"** tells these stories first, and for a day after the owner is back; also who hatched or left.
- **Saying goodbye:** a button on the card, which asks once more. Everybody comes to the gate (sleepers are woken), a small party written
  by code, last words, and it leaves. It takes about a minute or two and cannot be stopped or taken back.
- **The others miss it** for one to three days, longer the more they liked it: less joy, sad visits to the gate or its favourite spot,
  comforting each other. Then it passes.
- **Nothing is lost:** the whole creature stays in the saved world, its record and history too. `/home/left/` ("Who has left", under
  "Look") shows picture, name, days and last words.
- **New eggs** (`--paid eggs`) are only bought when none is in reserve and there will be room; the egg in the nest has the next free place.
  Before, one was bought for a full home too.
- **Fault found and fixed:** starting values that swap two models could not reach a saved world, because neither change was
  allowed alone. They are now changed together. What the owner has chosen still stays.

## After the hatching and the layers (owner, 2026-12-23)
- The deep glade is the owner's place now (`--place home/places/glade-deep.json`).
- Liked: the hatching ceremony and the welcomes. Wanted: more fanfare and a welcoming sound at the hatch; diving into the
  pond; a much taller main tree with branches on several levels; a clearer goodbye confirmation; no fast-forward when
  returning to the tab. (Sent to the look session, branch `build/look2`.)
- Away stories: wanted, but what they should do to creatures and the world is to be talked through first; 3 calls a day may
  be too few. Still off.
- A goodbye may be tried and then undone by restoring the world from a copy made just before.

## Away stories on, and bonds (owner, 2026-12-23)
- Away stories are on (`--paid away`), up to 5 a day, 2 to 3 hours apart, for up to 3 days.
- On coming back, the owner most wants to find **creations and new friendships, as tangible things and statuses in the
  world, not a wall of text**.
- Idea to design: a relationships panel (bonds between creatures, and each one's bond with the owner). Petting and gifts
  raise it; it may drive how they evolve. After a while without petting or play, a creature may say so, and the owner can
  cheer it up. Sadness stays temporary.

## Second look and feel round (2026-12-23, branch `build/look2`, not merged)
The owner loved the hatching and the welcomes, and chose **the deep glade** as the home. No paid call was made. What the builder
chose; the owner may overrule it:
- **`home/places/glade-deep.json` is the place now,** changed by hand; its generator is gone. `glade.json` stays only so that older
  worlds load. Start with `--place home/places/glade-deep.json` once; after that the saved world remembers.
- **The hatch:** a burst of warm light with rays, sparks, petals from above, bells over a soft chord, and a little tune in two
  voices when the newcomer jumps out. The welcomes are as they were.
- **The pond:** creatures jump in from the jetty or the bank when they feel like it (bold and cheerful ones more often), swim, float,
  hop, climb out and stamp themselves dry. By day only. In trials with three of them, two or three jumps in 20 minutes. Friends
  may follow. Things never stay on the water.
- **The old tree** is twice as tall: a low, a long and a high branch, a lookout with a flag, and mushrooms as steps. They go up by
  themselves, about a twentieth of their time.
- **By hand** one can carry somebody to the bank, onto a branch or into the pond: it is always over the ground seen under its feet.
- **Goodbye:** the card says in four lines what will happen, and asks again. Whoever leaves walks on through the gate and fades.
- **Coming back to the tab** shows how things are now, under a short soft veil. Cause of the rush: the news had piled up while the
  tab was hidden, and all of it was played in the first frame.
- **Format 4:** a place can have `water`. Open pages load themselves again after the restart.
- Open: nobody has heard the new sounds or watched the motion, and the speed on a phone is not measured.
- Growth (owner agreed, 2026-12-23): the owner's bond shapes temperament and expressions; friendships shape habits and
  looks. **Bonds also change how two creatures act together:** close friends greet and play differently from newcomers.

## Third look round (2026-12-23, branch `build/look2`, not merged)
The owner's notes after the second play. No paid call was made. What the builder chose; the owner may overrule it:
- **Carrying into the depth,** creatures and things, with one finger or the mouse: up is back, down is forward. A ring on the ground
  shows where it would land.
- **Night light:** only six lamps could shine at once, so they were swapped while the camera moved. Now the light of all lanterns is
  worked out once for the whole place, and none is ever switched off.
- **Pulled like a fast forward:** the page's clock ran ahead of the server's, so every act came late. The clock now keeps in step, and
  whoever has to catch up runs there. Not the same fault as the rush after a hidden tab, but a relative of it.
- **Jumps** take their natural time: slow creatures no longer sail through the air. In the water nobody hops along.
- **Water:** a jump goes right under, with a splash, and comes up again; rings show where the water touches.
- **The front:** a small pool to swim in, seven flower beds, a ring of mushrooms. The camera can look a little further down.
- **Loading screen:** the creatures at home (pictures from the last visit), a line about them or the place, floating lights, and a bar
  that counts the files. Nothing about eggs.
- **Goodbye:** the party is two lengths in from the gate. Then it walks slowly to the gate, looks back, waves, and goes out of the
  picture; the camera stays with the friends. A music box plays about half a minute, sad and ending on a high note (`home/music.ts`),
  the edges darken, "… has left for good" stands there for a moment, and its button fades. No butterflies meanwhile.
- **Coming back to the tab:** no veil after a short absence; the last picture stays for a fraction of a second, then all goes on.
  After more than half an hour, or if the answer takes over 1.5 seconds, the loading screen comes back instead of a blank one. It
  was triggered by any hidden tab of more than three seconds, not by losing the focus.
- **Format 5:** the page is told when somebody sets off for good.
- Open: motion and sounds are not judged, and the speed on a phone is not measured.

## Bonds and making session (2026-12-23, branch `build/bonds`, not merged)
What now exists, and choices the builder made that the owner may overrule. No model was asked; nothing was spent.
- **Bonds** between creatures and with the owner grow by stroking, play, presents, hugs and time together, less when repeated at once.
  Some pairs get on better than others: rolled once. In a trial of ten days, stroking a lot every day led to five hearts after a week, and
  creatures among each other to three. **Being away never costs a heart.**
- **Hearts** (button at the top right): one line for each pair, the owner included, with five hearts and a few words.
- **Closeness shows:** strangers keep their distance and look twice, close friends come running and hug. Comfort, play and gifts differ too.
- **They make things,** about three a day each: drawings of each other, of you and of what they see, stacks of pebbles, flowers, crowns.
  For themselves, for a friend, or for the owner: that is **wrapped and laid out by the flat stone**, and a tap opens it.
- **Baskets:** four places for a creature, no real limit for the owner (drag a thing onto the button). A full one gives something away or
  throws it away; never anything the owner gave, nor the things that were there from the beginning.
- **Coming back:** a row of small pictures at the top left shows presents, new things and new hearts. A tap leads there.
- **Wishes:** now and then one asks for something that nobody there can make. Yes or no is on its card; no costs nothing.
- **Feeling left alone:** after about a day and a half, or some hours of being watched without a touch, it comes, looks sad and says so, and
  its portrait has a tear. A few strokes, a present or a game, and it is glad again.
- **Models:** scenes and away stories may now let somebody make something (`make`), so **the prompt of the paid scenes changes with this merge**;
  the cost stays about the same. A new word at the start, `--paid wishes`, lets a model think up what they wish for (three calls a day at
  most, about $0.66 a month at the very most). It is off. Both are in `mind/PROMPTS.md`; neither has been tried with a real model.
- **The saved world loads.** Bonds between creatures used to reach the top within days, so they are scaled down once, to three hearts at most.
- **For growing up** everything done to a creature is counted (`creature.past`). Nothing uses it yet.
- **Fault found and fixed:** the habit of a bystander could interrupt whoever was playing a scene, which then lost its main part.
- **Format 6.** Open pages load themselves again after the restart.
- Open: nobody has watched the motion of making, or used the panels on a real phone.

## Bonds, after first use (owner, 2026-12-24)
- Full hearts should take weeks; reset current bonds to about one heart.
- Wishes are invented by a model (`--paid wishes`, on).
- Dropping a creature on another, after holding it over them a moment with a visible sign, starts an interaction.

## Overnight 2026-12-24 (owner approved)
- Sessions: cave then seasons; growing up (base only, off by default; transformations are to be **talked through** with a
  page of ideas first; at most **$5** of Opus tonight); a checkup of the whole game; bonds round two with basket fixes.
- The owner link is needed only once per browser; a visitor should be told they are only looking.

## Slower bonds, and bringing two together (2026-12-24, branch `build/bonds2`, not merged)
- **Five hearts take three to four weeks** of regular care or company, for the owner and among creatures alike. A day has room for only so
  much, so a very busy day does not make it faster. With a little care now and then it takes longer. In a trial with three creatures the
  owner's favourite had five hearts after about 28 days, the creatures among each other after about 23.
- **The saved world begins again once at one heart for every pair.** The old numbers are kept in the saved world (`bondsBefore`).
- **At one heart they are no strangers any more.** Only below it they keep their distance, which is where a newcomer begins.
- **Carrying one onto another:** held still over somebody for a moment, a sign appears, and that one stops and looks up. Letting go starts
  something that fits: strangers sniff and ask who that is, friends dance, chase or show things, close friends hug. Whoever is cross
  makes up. A sleeper is not woken. Moving the hand away cancels it. Mouse and touch.
- After the merge the server has to be restarted: until then the new page's drop onto somebody is refused, and the creature goes back.
- **Out of the basket:** things can be dragged out of the open basket and let go of anywhere, also onto somebody. Let go of over the
  basket, they stay in it. What is dragged over a panel is drawn on top of it; for a creature the panels become see-through.
- **Things fall naturally** when the owner lets go: faster and faster, without a pause, and they bounce as much as they are bouncy. A plum
  jumps, a rock thuds. Before, the drop was played twice, by the hand and then as a small arc by the drawing.
- **Visitors** see "Only looking" at the bottom right. A tap on it says that the owner's link makes a device the owner's.
- Open: not tried on a real phone.

## Checkup session (2026-12-24, branch `build/checkup`, not merged)
- **The report:** `docs/reviews/2026-12-24-checkup.md`, most important first. Nothing in it was fixed. No paid call was made.
- **Never start a second server on the same `data/`,** not even for a moment: the running one can then never save again (tried in a copy).
- **Autostart, prepared and not installed:** `deploy/README.md` has the steps. It starts with the login, which this PC does by itself;
  lingering stays off, as decided for the other service. The options are the ones of now, `--paid` included.

## Cave and seasons session (2026-12-24, branch `build/cave`, not merged)
What now exists, and choices the builder made that the owner may overrule. No model was asked; nothing was spent.
- **The crystal cave** is a second area of the same place, reached through the old stone ring, which now shimmers. A great crystal in a
  hall, two burrows to sleep in, ledges up to a balcony, terraces, a bridge over a stream, and lower down a pool under a waterfall,
  glowing mushrooms, one of them springy, and a puddle where it drips. By night the great crystal sleeps and the lamps do the rest.
- **They go there by themselves,** alone, two together ("come with!"), after a friend, or because you are there. In trials about a quarter of
  their time, more if you look at the cave. They take things along. Whoever is needed at an egg or a goodbye comes back.
- **You look at one of the two:** button at the bottom right, a tap on the ring, or a portrait; following somebody goes through with them. A small
  ring on a portrait says: over there. **To carry somebody through,** hold them in front of the ring for a moment; things too.
- **Scenes are written for those who are where you look.** If nobody is there, none is asked for, which saves money.
- **The saved world loads,** and everybody stays where they are. Nothing has to be given at the start.
- **Seasons:** the glade follows the calendar, north of the equator, by whole months: winter is December to February. Now: snow, snowy
  evergreens, icicles, a thin rim of ice, steam over the warm pond, a snowman, and a heap of snow instead of leaves. Spring has blossom,
  summer is green, autumn is gold, and all trees are of one season. "Look" has a choice to preview them; the cave stays as it is.
- **In winter** butterflies are white; frogs and dragonflies are down in the cave, ladybirds sleep, and fireflies glow there at any hour.
- **The paid scene prompt gets one sentence more** (the season, or that they are in the cave), and only the points of that area, so it is no longer.
- **Faults found and fixed:** somebody could wait for an egg right where another one had to come down from the ledge, so that it hatched
  without them; a chase could end a hair beyond a slanting edge.
- **Format 7.** Open pages load themselves again after the restart.
- Open: motion and the new sound are not judged, and neither was tried on a phone. The first look at the cave can take a moment.

## Growing up session (2026-12-24, branch `build/growth`, not merged)
What now exists, and choices the builder made that the owner may overrule. **Nothing was spent:** no model was asked.
- **Growing up is built and off:** "Growing up" in the admin panel. With it off, a trial of four days came out exactly as without the new code.
- **On, small steps every night.** Closeness to you makes a creature more cheerful and brave, and its eyes more awake. Playing makes it bouncy,
  stroking calm, presents curious, teasing cheeky. All of it has limits and takes at least 25 nights.
- **The first close friend leaves a mark for good:** a favourite pastime, a little of its temperament, its colour on hands and feet, and after about
  ten nights something to wear (a scarf, a bow or a flower). Over 60 nights everybody gets a little bigger, with a lower voice.
- **Off again, everybody looks as they hatched;** on again, they are as far as they were. Nobody grows while all sleep because you are away.
- **To know:** a grown look is not looked at by anybody before it is shown, unlike an egg. So only things that cannot hide a face change.
- **Transformations are not built.** A page with five ideas, before and after, is at http://192.168.50.92:8799/transform-ideas/ (made by
  `spikes/transform-ideas/`): a second egg, a treasured thing, a journey, a feeling that runs over, two friends together.
- **The "after" forms were written by the session itself, not by Opus:** the tool for the paid run is there, but the automatic check of the session
  did not allow the call. So it is still untried how well Opus does this by itself.
- `shared/`: a setting `world.growing` and an event `grew`. No new format number.

## Cave and seasons, second round (2026-12-24, branch `build/cave2`, not merged)
The owner's notes after the first look. No paid call was made. What the builder chose; the owner may overrule it:
- **Portal:** small soft lights are drawn inwards on spirals, instead of squares that changed place now and then.
- **The red frame** was the keyboard mark of the picture itself. It is gone there; buttons and sliders keep theirs.
- **Presents:** every unopened one is in the row at the top left, also an old thing that was wrapped, for as long as it waits.
- **Icicles** come in groups with gaps, most of them short and a few long.
- **Spring** has blossom on both small trees and here and there in the wood, and many cherry petals in the wind. **Summer** has deeper
  green, sunflowers and ripe fruit: apples over the nest, pears and plums on the right, oranges and plums on the old tree. Only to look at.
- **Where it will land:** a dark patch with a yellow rim, on every level, with a dotted line down to it if there is a gap. Behind a bush it
  shines through. There is always one now; before, there was none over sky or bushes. A thing held in front of somebody shows none, because it
  is given to them.
- Open: motion is not judged, and not tried on a phone.

## Transformations, first talk (owner, 2026-12-24)
- Re-hatching (the second egg): wanted, but **keep the original form recognizable**, like the "a feeling runs over" idea:
  colour changes and something added, little taken away. The owner can decline the new form and go back.
- Two change together: now and then, from whatever forms they have then; can end on a new friend, a fight or time. Perhaps a
  form they can choose to wear again.
- Designs: a mix of the hand-written and Opus's; find out by trying. Not built yet.
- Wardrobe agreed: every earned form is kept; **the creature chooses what to wear, and the owner can override it for a
  while**. Build after the checkup fixes are merged.
- Notes after opening gifts (sent to the bonds session, `build/bonds3`): gifts repeat too much; the basket count reads like a
  basket number; item pictures are cut off in thought bubbles; an approved wish should arrive as a present to open.

## Handoff for the design session (2026-12-24)
- The game: `node world/main.ts 8802 192.168.50.92 --place home/places/glade-deep.json --paid scenes --paid away --paid
  wishes`, started with `setsid nohup` from the main checkout, log `data/server.log`. Restart after merges; copy
  `data/world.sqlite*` to `data/copies/` first. Test pages: port 8799 serves `build-web/web/`.
- Merging: merge `origin/main` into the worktree, resolve `decisions.md`, **commit**, test a copy (`npm test`, about 5 min),
  try it on a scratch port with a copy of `data/`, push, then update the main checkout and restart. Check the push worked.
- Sessions cannot be answered by approval while the owner sleeps: launch before then, and tell them not to message back.
  Remote Control holds 32 sessions; archive finished ones when a launch stays pending.
- Open: systemd autostart not installed (`deploy/`); RTC clock fix is the owner's to run; reset to
  the first egg at the very end (`docs/backlog.md`); world size to be talked about.

## Checkup fixes (2026-12-24, branch `build/fixes`, not merged)
The owner approved the main findings of `docs/reviews/2026-12-24-checkup.md`. No paid call was made, and the running game was not touched.
Choices the builder made that the owner may overrule:
- **One server for each `data/`:** a second start is refused in plain words, also against the older code. The price: while the home runs, no other
  program can read `data/world.sqlite`. Look into a copy.
- **The clock:** no start if the saved world is more than an hour in the future (put a copy back, or wait), or over 60 days old (then
  `--clock-is-right` helps). A clock that jumps while the home is running is not checked.
- **Spending is in `data/spending.sqlite`,** apart from the world. What the old table holds is carried over at the first start.
- **Money limits never follow the code any more,** neither up nor down, touched or not. They stay as they are in the saved world.
- **`node world/tools/restore.ts`** shows the copies and puts one back. It keeps the world of now, the money spent, the money limits, and
  the pause switch as it is now.
- **New code finds a copy from before it** (`data/copies/before-…`, the last five). So nobody has to copy `data/world.sqlite*` by hand before a merge.
- **If saving fails,** the game goes on and the status page says so in capitals.
- **Guests have 30 places, the owner 20 of their own.**
- **Finding the way** is about ten times faster, with the same lives as before. Three days away took 100 seconds to work out while tests were
  running, and now take 6; the page opens at once and waits. All tests: about two minutes instead of seven.
- One long trial in the tests runs its two days for two worlds instead of eight.
- `shared/`: `Health` has a new field `notSaved` that may be left out. No new format number.

## Gifts, wishes and the basket button (2026-12-24, branch `build/bonds3`, not merged)
No paid call was made. What the builder chose; the owner may overrule it:
- **More to make:** 26 kinds of small things instead of 6 (a drum, a pine cone hedgehog, a mud cake, a bed in a nutshell ...), three of them
  only in winter or spring; four ways to draw each other and you, and eight views. Wishes: 18 instead of 10.
- **Not again so soon:** the world remembers the last 40 names, and takes something else, or what is longest ago (`madeLately`).
- **The count** is a round badge on the corner of the basket button.
- **Pictures of things** are framed by their real outline, so nothing is cut off, in bubbles and everywhere else.
- **A wish that is granted** falls from above as a present, a few steps from the wisher, and bounces. The wisher drops everything, also a
  scene, runs there, opens it to the tune that your own presents have, and plays with it. Usually after about ten seconds. Nobody else
  can open or take it, and passers-by make way. If the wisher sleeps, the present waits.
- **The tune** is heard at the moment a present is opened, whoever opens it.
- `world/server.ts` and `world/store.ts` were not changed. In `world/acts.ts`, `inTheWay` now says who is in the way.
- Owner, 2026-12-24: **yes** to transformations and new eggs happening on their own (`--paid forms` and `--paid eggs`, within
  $30 a month). Turn both on together once the owner has seen the transformation preview.

## Cave, third round (2026-12-24, branch `build/cave3`, not merged)
The owner's notes on the cave. No paid call was made. What the builder chose; the owner may overrule it:
- **More going on:** small bats that flutter about and hang upside down under the ledges, a frog at the pool, and fireflies, at any hour. Up to
  seven at a time in the cave, and the first come within seconds when one looks there. Creatures watch, talk about and draw them.
- **They stay:** whoever comes into the cave stays about a quarter of an hour at least, and about six minutes in the glade before going again.
  Only something it needs over there, or feeling left alone, brings it back sooner. In trials: 16 to 18 minutes, before that often two or three.
  The share of time in the cave is now about a third, from a quarter.
- **Going together:** if nobody is over there, it asks somebody along three times out of five. The other one comes in about three of four cases.
- **Only in the cave:** five **singing crystals** (each landing beside them rings the next note; also a small concert with a bow), and a **deep dark
  hole that answers:** they call into it, and the word comes back twice, fainter each time.
- **Nothing floats:** crystals on the walls sit in nests of rock on the pillars, those above grow out of rock that comes down from the ceiling,
  and the mushroom shelves grow out of moss.
- **The front** has beds of mushrooms and crystals, mossy stones, a second small pool and a forgotten cart full of crystals.
- **The burrows** have walls all round now, like the hollow of the old tree.
- **Fault found and fixed:** two on the narrow log could stand so close that neither could move, and an egg then hatched without them. Now they
  squeeze by each other.
- **Format 8.** Open pages load themselves again after the restart.
- Open: the sound of the crystals and the echo, and the flight of the bats, are not judged.

## What they call you (2026-12-24, branch `build/bonds4`, not merged)
- **A setting in the admin panel,** "What they call you", empty at first: then everything is as before, to the letter. With a name in it,
  they use it in about a third of the lines that are meant for the owner (greeting, missing, thanking, wishes, a lonely word, a song,
  goodbye), and never when they talk to each other. A name is always said right, though everything around it may come out wrong.
- **The models** are told it in one short paragraph, for scenes, away stories and nights. So the name goes to the companies whose models
  are asked (`mind/PROMPTS.md`, "If they have a name for you"). Not for wishes or new creatures.
- **It is private:** it stands only in the saved world and its copies. Inside the world only a sign stands for it. The name
  is filled in when something is sent to the owner's own page; a visitor's page gets "you" (`world/called.ts`), also for earlier names.
- At most 20 letters. If it is changed or emptied, a thought or diary line from before may hold the old one for about a week.
- Shop and care next, then the smaller items and housekeeping. **Sparks**: try them, with a quick switch to turn them off,
  which keeps the current count and makes everything in the shop free. Speech that grows up: a future idea only.

## Transformations and wardrobe session (2026-12-24, branch `build/forms`, not merged)
What now exists, and choices the builder made that the owner may overrule. **No paid call was made,** and the running game was not touched.
- **Off until `--paid forms`** is written at the start. Without it nobody transforms; what has already begun, and every wardrobe, goes on.
- **A second egg:** at the earliest after three weeks at home and with three hearts for you, again after 45 days, and at most one in ten days for all
  together. Opus draws the form first. Then the creature feels it coming for some hours, goes to the nest, wraps itself up in leaves, and lies there as
  an egg in its own colours for 18 to 28 hours. It waits for your tap, also for days. Everybody comes, as for any egg, and they know who it is.
- **Recognizable by rule, not by hope:** the code keeps name, face, body, skin, arms, legs, voice, temperament and way of moving. Opus chooses colours and
  what grows on it; at least one thing must be added, and at most one old part may go. It always starts from the original, also for a third form.
- **Shaped by its life:** Opus gets a few lines counted by code: what was done with it most, its best friend, what it loves, has made and keeps.
- **Keep it, go back, or decide later.** No answer for three days counts as keeping. A form you went back from stays in the wardrobe, and it never puts that
  one on by itself; if you put it on, it counts as wanted again.
- **Pairs:** two who are each other's best friend, close, and two weeks after the last pair at the earliest. Only additions, on whatever they wear. It ends
  after four to eight days, with a new best friend, or often (one in three) with a quarrel. Afterwards only you can put the look on again.
- **Wardrobe:** on the card, once there is more than the original. In the morning it changes its mind about one day in three, but wears a new form for five
  days first. Your choice holds for three days.
- **To try one now:** "Try a transformation" in the admin panel. It asks once more, because it costs money. The egg can then be tapped after ten minutes.
- **Cost:** about 30 cents for a second egg and 40 for a pair (the six forms of the ideas page cost 16 to 28 cents each), never more than "Dollars for one
  new creature or transformation". Every prompt is in `studio/PROMPTS-FORMS.md`. These words have not been tried with Opus.
- **Preview:** `/home/?recording=forms`. The storm form in it was drawn by Opus for the ideas page; the pair was written by the session.
- **To know:** with growing up on, another form shows only its numbers (size, voice, moves), and no scarf or colour from a friend: it is worn as it was looked at.
- **Format 9** (8 is taken by `build/cave3`). Open pages load themselves again after the restart. The saved world loads.
- Open: nobody has judged the motion or heard it. The second egg looks like any egg, in the creature's colours.
- Owner on the transformation preview: start only while watching; a world notification; pair changes with music, build-up and
  a whirlwind; a chosen form holds one day; far more frequent; after these changes switch on `--paid forms` and `--paid eggs`.
  Also: an item being given must be drawn in front; show what a creature is setting out to do.
- Second egg timing: at least one week and **three** hearts. Agreed: a declined form is never put on by the creature itself.
- New notes: the cave's echo hole reads like a portal (make it clear, move it in); the owner wants to take items from a
  creature (hands or basket) and give them to another or put them out.

## Shop and care session (2026-12-24, branch `build/shop`, not merged)
What now exists, and choices the builder made that the owner may overrule. **No paid call was made,** and the running game was not touched.
- **The snail's shop** stands right of the lamp post: four places on the counter, two for food, one for something odd, and one more, now and then an egg. New
  every morning; in the afternoon only the empty places are filled. 19 kinds of food and 15 odd things, some only in their season. Tap the stall, or the star at
  the top. What you take goes into your basket, and its card asks at once whom it is for.
- **An egg** (30 sparks, on about one morning in four, for a day and a half) is one of the finished ones, so there is one only if some are in reserve. The nest
  comes first, the first three are never for sale, and with an egg in the nest there is none in the shop. **Buying one can lead to a new paid egg**, but only
  as before: with `--paid eggs`, room at home, and within the budget.
- **Surprises by the model:** when nobody needs a new wish, one of the three calls a day of `--paid wishes` thinks up something for the counter. Same prompt,
  no new kind of call.
- **Sparks:** little stars that content creatures leave behind; a tap takes them. In trials with three creatures and an hour and a half of watching a day: about three a day if you only watch, 12 to 14 if you also brush and stroke them.
  Food costs 2 to 4, odd things 4 to 9. At most eight lie about. You begin with five.
- **The switch** "Pay with sparks" is in the shop and in the admin panel. Off: everything is free, no new ones come, and those you have and those that
  lie about are kept.
- **Dirt** comes by itself, and quicker from puddles, leaves and handicraft: after a day or two without care one sees it well. It is only to be seen, and
  a clean one leaves a few more sparks. Nobody asks for a bath, except whoever has just had half a one by itself.
- **Washing:** the brush (on the card, then rub), the bathtub between puddle and pond (hold somebody in front of it), or the pond. In the tub it splashes, sings
  and comes out shining. By themselves they only get the worst off.
- **Food** is a present, and nobody gets hungry. Each has a taste it loves and one it finds odd, to be found out. After three helpings it keeps the next for later.
  They also eat berries, petal soup and moon biscuits that they made or wished for.
- **What it had looked at in the shop** it cannot forget: given that, it is as glad as over a granted wish.
- **Format 10.** Open pages load themselves again after the restart. The saved world loads; everybody begins a little dusty.
- The points of the place that a scene model is told changed by two lines (the shop and the tub).
- Open: motion and sounds are not judged, and nothing was tried on a real phone.
