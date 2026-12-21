# Pocket pet (working name) — design

Status: DRAFT for the owner's approval. Written 2026-12-19 from a design discussion.
Home: this file lives in xfriend-bot for now; it moves into the new repo as its first document.
Nothing is built until this is approved.

## Intent
A small digital creature, Pokemon/Digimon in feel, pixel-art, that lives on its own. It has stats and needs, and
it *invents*: thoughts, things it made, activities, songs, gifts. A tamagotchi differs from this in one way: an LLM mind
behind it. The owner looks after it, talks to it, and carries it in a pocket or bag. It is a different feel from Luna
(the Telegram companion): non-verbal creatures (digital animal sounds, no voice) whose meaning is "translated" into
English text the owner reads.

**The real driver (owner, 2026-12-19):** the creatures doing their own thing, with the AI mind and with each other, as
much as interacting with the owner. Like Luna, the pull is coming back to surprises: something interesting happened
while away. Care (feed, pet, play; needs: hunger, energy, boredom, closeness; to be developed further) is the base, and
the creature-to-creature and solo life is the point.

The thing that must be true: **when the owner comes back after two days, the creature visibly lived those two days**
(stats moved, and it has invented things to show), whether or not it could reach the brain meanwhile.

## Goals
- A creature that runs on its own on-device for days with no connection (code + pre-written content).
- Invention on a rolling basis (thoughts, creations, activities), shown on return and as proactive notifications.
- Connected = richer: the brain adds surprises and overrides planned events. Expected to be the common case.
- Several creatures that know each other (roster, pairwise bonds), with a goodbye party and mourning when one is released.
- High polish: smooth pixel animation, synthesized creature sounds, pocket-sized, durable enough for a pocket or bag.
- Built PC-first: a simulator runs the real core, so features (mic, speaker, camera, ...) are tested before hardware is bought.
- Borrow from public repos and from xfriend-bot where it fits.

## Non-goals
- No spoken voice for the creatures. No Luna-style long chat memory (summaries, facts, diary) for this project.
- Not a general assistant or notification device. No multi-user, no cloud service for others.
- Not clip-on-a-backpack durability (pocket or bag, not dangling).
- Camera and conversation by microphone are explored later, not v1.

## Anti-goals (a failure even if it technically works)
- The creature feels like a stat counter with canned lines (invention must be visible).
- The device is unusable or dead after a trip with no internet.
- Neglect punishes the owner: the creature sleeps ("preservation"), it does not suffer on and on while they are away.
- Releasing a creature feels cheap, or the others do not react.
- Creature collecting turns into a math game (breeding combinations, optimizing for a wanted result).
- Spending money (image/video generation) without the owner's explicit go each time.

## Constraints
- C++ for the core and firmware (owner's decision: polish, smooth animation and sound). I write most of the code; the owner reviews to learn.
- Portable screen 2" or smaller; small enough to carry. Home view may be bigger (see Display).
- New repo. xfriend-bot (Luna) is not touched; ideas and some code are borrowed.
- Brain runs on the owner's mini pc (Python), reachable by a public endpoint. Nothing inbound to the device.
- Paid generation needs the owner's go (see xfriend-bot memory "spend needs a go").
- Privacy: nothing from the owner's Luna data is used or read for this project.

## Architecture
Three parts and a contract between them.

1. **Core (C++, no hardware dependencies).** Stats, needs, mood, sleep stages, the timeline player, the event log, the
   roster and pairwise bonds, the sync format. Takes time as an argument. Pure functions over a flat state, integer math,
   fixed-size tables. Compiled twice: into the PC simulator and into the firmware, so there is no port.
2. **Shell.** Display, animation, audio, touch and sensors, network. LVGL for UI and animation; ESP-IDF firmware for
   audio (I2S, real-time synthesis), TLS and sleep control; LVGL's SDL simulator on the PC. The simulator fakes the mic,
   speaker, camera and sensors with the PC's own (plug-in "senses").
3. **Brain (Python, mini pc).** Writes the timeline, invents things, writes English translations of creature sounds,
   writes the retrospective after a gap, draws new creatures. Follows xfriend-bot's rule: **code decides, the model writes.**

**The contract** (the real product, versioned): state, timeline entries, event log, sync request/response. It is
specified before code and covered by *golden tests*: recorded input traces with expected states. The firmware must
pass the same traces as the simulator build.

### The loop that makes it feel alive
- **Rolling timeline.** While connected, the brain keeps a written timeline at least ~48 hours ahead (a thought,
  something it makes, an activity; each with a time and a sound/animation cue). The device plays it by its own clock.
  The brain tops it up on a tick so the buffer never runs dry.
- **Stats gate the timeline in code.** A starving or exhausted creature skips or botches creative entries. The device
  logs what actually happened.
- **Reconnect.** The brain reads the log and writes the retrospective: what it did, how it felt, what exists now.
- **Surprises.** When connected the brain can add events or override planned ones.
- **Write-ahead lines.** A stash of model-written lines per mood/situation (and English glosses for its sounds) for use offline.
- **Event log is untrusted input to the model.** Fields are numbers and enumerations, never free text, so a bad device cannot inject prompts.

### Preservation
Inactive for N days (default 2-3, configurable): active -> drowsy -> asleep. Asleep = screen off, decay frozen, deep sleep
for battery. A touch or any message wakes it. Entries that came due while it slept are dropped (logged as `Dropped`), never held
and replayed on waking. **The device reports its stage in the sync**, and the brain does not send entries to a
creature whose last reported stage is Asleep: the owner's return wakes it first, then the brain tops up the
timeline. **My call (open to the owner): no death**; the plant in xfriend-bot can
die, but here preservation sleep is the whole answer.

### Display
Art is authored at a small logical resolution and scaled by whole numbers, so one sprite set fits every screen.
The simulator has a switchable round/square mask so shape is decided from real creatures, not guesses. Portable: 2" or
under. Home: the same core on a bigger screen (3"+), or just the simulator on a spare monitor/tablet, shows the whole
roster interacting. The portable shows the one creature with the owner.

### Multiple creatures
Roster cap ~3-4 (my call). Pairwise closeness values (pairs stay few). One awake on the portable; the others "at home".
Release = goodbye party, then a mourning state of about two days on the others (brain writes their reactions);
a "meadow" record is kept on the brain side. New creature = an egg: the brain invents the species (look, temperament,
sounds), then the image pipeline draws and cuts out the sprites (xfriend-bot's gift/room pipeline, WaveSpeed Nano Banana +
cut-out, about $0.06 per draw; each paid step needs the owner's go). **Eggs (owner, 2026-12-19):** (1) found by a creature while away, as chance events in its timeline, a surprise on
return; (2) a small shop, paid with sparks earned by care and by the creatures' own creations, that gives minor control
over the randomness (mystery eggs, the brain writes the descriptions). **No breeding and no bond eggs**: no
combination-solving; the lack of control and the surprise is the point.

### Proactive
The creature tells the owner something (a gift, a song, a text) as a notification they tap or click to open.
My call for v1: a send-only notification (xfriend-bot's maintenance-bot pattern, Telegram) with a link to a small
viewer, and the same on the PC simulator as a desktop notification. Later: a proper app.

### Link and security
Device-initiated HTTPS to a public endpoint on the mini pc: per-device token, TLS, rate limits, schema-checked
payloads, revocable. Nothing inbound to the device. Offline = keeps going. BLE to a phone is a later option.

### Animation (owner, 2026-12-19)
A new path, not Luna's. Luna's room poses (generated video clips lifted onto flat colour, then cut) worked but were a
hard, costly process, and their motion sometimes ghosts; that is not wanted here. Plan: **sprite sheets**: small,
deliberately "lower quality" pixel frames per creature (idle, walk, eat, sleep, happy, sad, make-something, ...),
played by the shell at a fixed frame set, with whole-pixel sprites and no cross-fading between poses. How the sheets
are made (hand-drawn, drawn by an image model one frame at a time with a fixed palette and a clean-up step, or a
mix) is to be tried in a spike before the pipeline is designed; a new species must be producible without a hand-made
step per frame if eggs are to be a surprise. Smoothness comes from the shell (frame timing, easing of position and
particles), not from interpolated pictures.

### Future option: the island
If a home and a portable version both exist, the roster can grow into a full island with many creatures to choose
from (owner, 2026-12-19). Not v1. The v1 design keeps this open: creatures and bonds are keyed by id, the home view
shows the group, and the portable carries one.

## Approaches considered
- **Prototype in Python on the PC, port to C++.** Rejected: the core is small but a port is a second source of bugs.
- **MicroPython on the ESP32.** Rejected by the owner's polish goal: slow animation compositing, awkward audio
  synthesis and camera, memory-heavy TLS.
- **C++ with Arduino and LovyanGFX/TFT_eSPI.** Fast to start and what many pet projects use, but no ready PC
  simulator, and LVGL 9.1 compatibility issues were reported with LovyanGFX.
- **Chosen: one C++ core + LVGL + ESP-IDF + SDL simulator + Python brain.** Same code in the simulator and on the chip.
  Cost: steeper start, no hot-reload, LVGL is a UI toolkit not a game engine (heavy particle effects need custom drawing).

## Hardware (starting list, verify before ordering)
- Core board: an ESP32-S3 touch board with PSRAM, speaker driver, mics, motion sensor and battery connector.
  Candidates: Waveshare ESP32-S3-Touch-LCD-1.85B, ESP32-S3-Touch-LCD-2 (a printable case exists), a 1.75" round AMOLED
  board. Round vs square is decided after seeing creatures in the simulator. AMOLED: deep blacks and near-zero power
  asleep, but burn-in care for static UI.
- Battery: single-cell LiPo ~1000-2000 mAh with a **matching connector and polarity** (check the pinout).
- Extras, only if the board lacks them: I2S mic (INMP441), I2S amp + 3 W speaker, vibration motor + driver, light
  sensor, touch pad, fuel gauge, camera module (later).
- Tools: soldering iron (owner has), headers, jumper wires, breadboard, multimeter.
- Shell: 3D-printed. Pocket needs: a protected/recessed screen, a stiff-and-soft combination (rigid shell, TPU bumper), no
  accidental waking in a pocket (face-down/dark or a deliberate gesture puts it to sleep), battery away from heat, speaker
  and mic ports that lint cannot block. Custom shell designed after the board is chosen.
- Order one board after the simulator and a feasibility check say go. Extras only on a demonstrated need.

## What to borrow
- From xfriend-bot: code-decides/model-writes; scheduled-message and room-sitting patterns; gift drawing and cut-out
  pipeline; maintenance alerts; replay scripts for tuning prompts; "spend needs a go". Not the persona, memory tiers or long memory.
- Public repos (check licences and activity before using): beccamakes/esp32-s3-tamagotchi (LVGL, MIT), cifertech/TamaFi
  (MIT), Anthropic's Claude Desktop Buddy (open-source ESP32-S3 desk companion over BLE), Stack-chan Minimal (Apache 2.0),
  LVGL's official PC simulator.

## Testing
Golden traces for the core on both builds; unit tests; simulator for feel; a feasibility spike on a real board before
committing the stack (frame rate with the real sprites, memory, audio latency, TLS memory).

## Rough order (detail goes in the plan)
0. New repo, contract spec, golden-test harness. 1. Core + simulator with one creature on placeholder art.
2. Brain: timeline, retrospective, surprises, notification. 3. Roster and bonds, release and mourning.
4. Senses in the simulator (mic, speaker, then camera). 5. Hardware bring-up and feasibility. 6. Shell and polish.

## Left to the builder
Exact fixed-point formats, file formats, LVGL animation approach, sound synthesis design, test harness details,
timeline entry schema, how the simulator fakes time (fast-forward).

## Open items (builder)
- The core remembers the last 64 played or cancelled ids so a re-sent timeline cannot replay them. A very large
  replacement batch can push old ids out of that ring, and a re-sent old id could then play again. Decide later
  whether the ring grows or the id rule changes (for example ids that only ever increase, with a floor).
- After a clock reset the core keeps the creature's idle time, but a jump forward again (the clock restored) is
  indistinguishable from a long gap; the shell must not tick until the time is trusted (sync or NTP).
- The simulator's round mask clips the full-width need bars along the bottom edge (a circle is narrower there). A
  round screen needs its own bar layout (shorter or curved bars). Input to the round vs square decision.
- The timeline entry `anim` byte has no "no cue" value, so anim 0 (Idle) forces Idle for 4 s over Hungry or Happy.
  The contract should reserve 255 for "none" (a contract change, for Plan 3).

## Open questions for the owner
- Round or square screen (decided from simulator).
- Can a creature ever die, or is sleep the whole answer? (default: sleep only)
- Egg details still to design: how often one is found, what sparks cost, what the shop sells, how the shop rotates
  (the mix itself is decided: found while away + shop, no breeding).
- Roster cap (default 3-4; may grow into the island later).
- Notification channel beyond the v1 default.
- Repo name and where it lives (private GitHub like xfriend-bot, default yes).
