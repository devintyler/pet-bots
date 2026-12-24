# Pocket pet (working name) — design, v2

Status: v2, written 2026-12-21 from the owner's design discussion, brought up to date 2026-12-22; **for the owner's
review** (v1 of 2026-12-19 is in git history). v2 changes the centre of gravity: the product is a **home the creatures live in**, seen in a browser from
anywhere; the pocket device is a visit with one of them. Plans written before v2 (core, contract, simulator) stay valid
as foundations; the plan order is rewritten at the end of this file.

## What changed from v1
- Home-first: a browser "home" with all the creatures is the main experience. The pocket device takes one out with you.
- Carefree, not a responsibility: no death, nothing demanding; play and emotion lead, care is optional.
- The creatures' own lives (with the model and with each other) are the point; interaction with the owner is welcome, not required.
- New: a world server that runs the home, interaction templates, items, a made-up voice, development and transformation.
- Animation direction: layered parts on springs inside a lit 3D world ("HD-2D" feel), not frame sheets. Sprite sheets remain an option for the pocket.

## Intent
Creatures that feel real, unique and full of personality, that live in a place, get up to things with each other, make
things, and grow, and that surprise the owner. The owner opens it and is wowed: by the unpredictability (an LLM mind
choosing what to do, say and make, with some chaos), and by the polish: exciting, intuitive, **squishy** animation that
is nothing like a "phone game ad" (still pictures puppeted by simple tweens).

Touchstones (the owner: do not weight any one heavily): **Animal Crossing** (a world that develops without you,
benefits from you, is sad when you are gone, never punishes absence) and **Sonic Adventure 2's Chao Garden** (individual
creatures shaped by how they are treated, wandering, interacting, evolving). Art references: Rabi-Ribi, Fields of
Mistria, BloodRayne Betrayal: Fresh Bites, Ruffy and the Riverside, Chicken Journey, Goodboy Galaxy. Open to pixel art,
high-res cute or HD-2D; the owner liked a smooth, springy creature (squishiest and most alive in the 2026-12-21 test)
inside a lit, layered 3D world, and wants to combine them.

## The experience (owner's scenarios)
1. **Home (browser, later a dedicated screen).** Open a home with all your pets: a field, cave, farm or house (undecided,
   maybe swappable). Interact with them, visit the store, get new ones, dismiss old ones. Watch them in real time play,
   fight, talk, make things for you or each other. Spontaneity over fixed interactions: "almost shocked" by what they
   decide. Close the browser: a coarse simulation ticks on; next time there are things to see.
2. **Pocket.** Pick one pet; it is "teleported" to the handheld for a simpler, one-at-a-time interaction that is still
   unpredictable. Swap which pet you carry over the internet without booting a PC.
3. **Later:** talking with a pet, it seeing you, it calling you (when allowed), a physical pet button.

## Starting alone (owner, 2026-12-22)
The game starts with **one** creature. A single creature must be fun to watch on its own (using the world: splashing,
looking at things, napping, making things); creature-to-creature life builds as more arrive.

## Goals
- A world that runs itself, benefits from the owner's attention, and is never harmed by absence.
- Spontaneity: model-chosen actions, words and made things, with some chaos, inside a reliable animation system.
- Polish: squishy motion, a place that has depth and light, intuitive controls.
- Creature-to-creature life (play, fights, gifts, hugs, arguments), personal development, rare transformations.
- A pocket device that carries one creature, works offline for days, and syncs back.
- Built and tested without hardware first (simulator and browser).

## Non-goals
- No spoken or recorded voices: invented sounds only. No Luna-style long chat memory.
- Not a general assistant. No cloud service for others. (Multi-user: a second owner is under consideration, see
  decisions.md.)
- Camera and microphone conversation are explored later.
- No breeding or combination-solving.

## Anti-goals (a failure even if it technically works)
- It feels like every other Tamagotchi: few buttons, canned interactions, demanding care.
- A responsibility: guilt, death or punishment for being away.
- "Phone game ad" animation: poorly animated stills.
- A massive process burning money when nobody is looking.
- Spending money (image/video generation, LLM beyond budget) without the owner's go.

## Constraints
- C++ for the core and the pocket firmware; the browser home is a web client; the world server is Python on the mini pc.
- Browser access from anywhere is a main benefit (no external screen needed): the world server is reachable remotely
  with proper auth (see Link and security).
- LLM spend is capped by a budget (see Models and budget). Paid generation needs the owner's go.
- New repo; xfriend-bot is a read-only source of ideas. Privacy: nothing from the owner's Luna data is used.
- The owner reviews code to learn: readable code, short comments where a choice is not obvious.

## Care model (carefree)
Replaces "needs that kill". Play and changing emotions lead; basic care is optional and shapes mood and appearance,
never health. **Absence:** a creature is sad or lonely when you are gone and glad when you return; after a few days it
falls asleep (preservation) and is never harmed. **Cleaning:** a creature gets dirty if you do not groom it, which
changes how it looks, not how it is. **Feeding:** optional comfort and a way to give gifts, not a clock. **Play and
company:** playing with the owner and with each other feeds a creature's state of mind. The existing core's four
needs (hunger, energy, boredom, closeness) are an implementation of an earlier idea: they will be reshaped into a
mood model (for example joy, energy, curiosity, affection, plus a cosmetic dirt level) in a later plan, keeping the
decay, preservation and timeline machinery.

## World and autonomy
A **world server** (Python, mini pc) owns the home: creatures, items, the store, relationships. It decides what happens:
- **Watching (a browser or the pocket is connected):** live behaviour. Fast reflexes in code; the model deliberates in
  the background (seconds) and picks the next thing (a verb, who with, how, what is said), like Luna thinking.
- **Away:** a coarse simulation. Few model calls, chunky outcomes (a long scene between pets, an egg hatching, a gift
  made), written as events to show on return. No always-on heavy process.
- **Budget:** a daily LLM target with per-role caps; when it runs low, behaviour degrades gracefully (more code-driven
  idling, cheaper model) and big moments are protected.
- **Handoff to the pocket ("teleport"):** the server marks a creature as out with the owner and stops simulating it in the
  home (shown as away); the device runs it with the C++ core and a timeline, offline if needed; on reconnect or return
  the device log is merged and the creature goes home. The server is authoritative whenever connected. Details in the
  sync plan.

## Interactions
Choreography templates with roles (initiator, target), positions and timing, run by code. The model chooses which one,
with whom, the manner (playful, grumpy, shy) and what is said; that is where the surprise comes from. Version one:
**tag and chase, a tussle (an ACME dust ball with limbs and stars: contact is hidden, so no two-body animation),
an argument (speech bubbles), giving an item, a hug, a leap-over.** More later. Creatures need hands that hold and reach,
an expressive face, legs that jump, and bodies that squash.

## Core mechanics and what each is for (owner, 2026-12-22)
All of these are core; none is optional scope. A good week:
- **Eggs: something completely new arrives.** The first creature hatches from an egg in the first week. A few more eggs
  may follow: found by a creature, from events not yet thought of, or bought. An egg gets a whole hatching moment,
  maybe after about a day of incubation, and becomes something entirely new that the model decides, **with no input from
  the owner**. Creatures can always be dismissed, so nothing is permanent.
- **Store: a little randomness from outside.** A small, limited stock: food, odd items, and sometimes (not always) one
  egg. A minor part of the experience; it gives the model a way to put surprises in front of the owner. Currency plays
  a small part and only stops the owner buying everything: it could be sparks that creatures generate (more when well
  cared for or clean) or be left out in favour of limited stock alone (open).
- **Items: a gifting game with limits.** The owner and each creature have a basket (the owner's may be unlimited at
  first, to see how the system works). Creatures make things and give them to the owner or each other; a creature with a
  full basket chooses one to gift or toss. Items need no function, but creatures should be able to take them out and
  play with them (hold them, or they bounce by themselves). Creatures may ask for things they want; if the owner agrees,
  the model makes it.

## Items
Anything physical the model invents (food, an object, a useless rock). To render "anything": a catalog of a couple of
hundred base shapes, tinted and with small accessories, composed from the model's choice (instant, free, works
offline); rare or special items may get a generated picture, once, cached, from the budget (owner's go per paid step).
Code owns the category (food, object, curio) and the effect; the model names and describes. Items can be regifted, fed,
or displayed. A simple basket per creature and per owner for now.

## Voice and text
Invented, adorable, unrealistic sounds (cute chittering, growling), not animal recordings. A **babble synthesizer** (in
the manner of Animal Crossing's Animalese): each creature has a voice (pitch range, timbre family such as cute or
gruff, speed, wobble); sound is generated from its short text, one chirp or growl per syllable, with contour from
punctuation and emotion. The brain sends text and an emotion; the browser (WebAudio) or the device (I2S, C++) makes the
sound, so the pocket talks offline. Text is English, short, deliberately imperfect, a blend of baby and adult
language. A code filter degrades the model's line by the creature's language level (dropped letters, mangled words,
shorter sentences), so a cheap model stays consistent and a creature visibly learns as it develops.

## Development and transformation
Creatures change on their own, shaped by what they do and with whom (Chao-like). **Subtle change** is continuous and
parameter-driven: size, proportions, ear shape, markings, tint, accessories, voice. **Transformation** is a rare event
(a few per lifetime, with a build-up) that swaps to a new set of parts or new art, in the Digimon manner. Code tracks
traits (for example fighter, lover, maker) and decides the form; the model names it and writes how it feels.
New forms need new art: that is where generated-art budget goes, with the owner's go.

## Roster, store, eggs
Roster cap is open (v1 about 3-4; may grow into an island). Pairwise relationships. **Release:** a goodbye party, then
the others are sad for a couple of days; a "meadow" record is kept. **Eggs:** found by a creature while away (chance
events) plus a small store paid with sparks earned by play and by the creatures' own creations, giving minor control over
randomness (mystery eggs). No breeding. Store contents, prices and rotation are still open.

## Architecture
1. **Core (C++, no hardware dependencies).** Per-creature state, mood, sleep stages, timeline player, event log,
   persistence, sync format. Time is an argument. Integer math, fixed tables. Built and tested (Plan 1). It runs
   the pocket device and the simulator; the browser may also run it as WebAssembly.
2. **Pocket shell.** LVGL UI, ESP-IDF firmware, audio, touch, sensors, network; the SDL simulator and a WebAssembly
   build run the same code on a PC (built in Plan 2).
3. **World server and brain (Python).** Creature decisions, interaction choice, chapters, items, the store, budget,
   notifications. Code decides, the model writes.
4. **Home client (browser, WebGL, three.js).** The lit 3D home with layered creatures on springs, the tuning panel
   during development, the store and controls, WebAudio voices. Talks to the world server.
5. **The contract** (versioned): creature state, timeline entries, event log, sync, plus the home protocol. Golden traces
   keep the C++ builds honest.

## Animation and look (direction, owner 2026-12-21)
B + C: a **layered-parts creature on springs** (squash and stretch, anticipation, overshoot, ears/arms/tail lag) in a
**lit, layered 3D world** with depth blur and warm light. **Turn-around:** a creature is flat to the camera but, when it
changes direction, it turns over like a thin flat card (Paper Mario / HD-2D): a Y-axis rotation of the visual container
only, double-sided or with the mirrored art swapped at the 90 degree midpoint. **Depth must be visible only during the
flip, and thin** (owner, 2026-12-21: a permanent slab with thick edges was tried and rejected). Between flips the
character looks flat, with the layered parts (an arm passing in front of or behind the body) giving the light 3D
feel the owner liked. Two creatures from AI
concept art (a jelly and a leaf cat) are rigged, tuned and approved in the browser; the recipe is in `spikes/rig/`. The home
is painted high-res art: the meadow is painted and approved, the crystal cave is still flat polygons. Depth of field
exists in the spike (grows with zoom, focus follows the creature, blurred foreground); its strength is still to be
tuned. Open: how the pocket renders a creature (simplified layers or sprite frames). AI parts-sheet and layer-splitting tools exist (Scenario rigging sheets, Layer.ai Spine components, AI layer
splitters) but are vendor claims: trial one at a time with the owner's go. Luna's video-clip pipeline is not used.

## Home backdrops (owner, 2026-12-22)
The backdrops should feel **cozy and full of life**, rich in detail like the meadow and cave concept paintings
(`art/concepts/homes/`), not pared down to make the creatures stand out: it is fine if creatures are a little harder to
find. Liveliness also comes from motion in code (swaying leaves and grass, flickering lanterns, water ripples, drifting
petals, motes, small passing critters). A plain first tree was judged to be missing the coziness.

## Display
Home: any browser screen. Pocket: a 2" or smaller **square** screen for now (the owner prefers square; round is
revisited when the hardware is known; it affects UI layout only, not the core). Text and controls in the simulator are
too small and space is wasted: rework with larger elements.

## Link and security
Pocket and browser reach the world server over HTTPS with per-device tokens and rate limits; nothing inbound to the
device; browser sign-in on a public-reachable endpoint needs real auth and no Funnel-style exposure of unauthenticated
routes. Event logs from devices are untrusted (numbers and enumerations only).

## Models and budget
Choose the model per role: bulk live behaviour (cheap, DeepSeek by default), rare high-value moments (hatching, big
scenes, special items), offline chapters (one batched call), image generation (decided by the art spike). Model per
role is configuration; quality is measured with replays (the xfriend-bot pattern). A daily budget with per-role caps.

## Hardware
See `docs/parts.md` (first purchase list, specs unverified). Order boards once the simulator and the feasibility
checks say go; the pocket firmware plan comes after the home exists.

## Testing
Golden traces for the core; unit tests; replays for model behaviour (real model, made-up worlds, a few cents a run);
frame-time evidence plus the owner's eye in a real browser (VNC is not representative); tuning sliders so feel is set
by the owner and recorded as settings.

## Plan order (rewritten for v2)
Done: Plan 1 (core and contract), Plan 2 (simulator, desktop and browser build).
Done since (throwaway spikes, not product code): the layered 3D creature with turn-around (`spikes/world3d/`), two rigged
creatures (`spikes/rig/`), and a home with both wandering it, sitting, sleeping and meeting (`spikes/home/`), with the
painted meadow. Next: an outside review of this design, then an architecture plan for the real app.
Proposed next:
- **A. Hero creature and art direction:** concept art, the parts pipeline, the first real creature (paid steps need the go).
- **B. Home prototype v1 (browser):** the lit world, the hero creature on springs, the six interaction templates with scripted
  behaviour, no model yet; tuned with the owner.
- **C. World server v1:** creature state and mood model, the interaction chooser (model), chapters while away, items,
  budget; contract v2 (including the "no cue" anim value). Owner can watch the home live.
- **D. Voice:** the babble synthesizer in WebAudio, then C++ for the pocket.
- **E. Items, store and eggs; development and transformation.**
- **F. Pocket integration:** teleport and sync, a simpler renderer, notifications; then hardware bring-up and the shell.

## Open items (builder)
- The core remembers the last 64 played or cancelled ids; a very large replacement batch can push old ids out and a
  re-sent old id could play again. Decide later (ids that only increase, with a floor, is one answer).
- After a clock reset the core keeps idle time, but a forward jump is indistinguishable from a long gap; the shell must
  not tick until the time is trusted (sync or NTP).
- The timeline entry `anim` byte has no "none" value (anim 0 forces Idle for 4 s); reserve 255 for none in contract v2.
- The simulator's round mask clips the full-width need bars; a round screen needs its own bar layout.

## Open questions for the owner
- How the pocket renders a creature. (Home settings are decided: meadow and crystal cave; a cottage yard is a later idea.)
- Roster cap; store contents and prices; how often eggs are found.
- Daily LLM budget target.
- Notification channel beyond the first default.
