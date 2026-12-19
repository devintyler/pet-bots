# Pocket pet — what to borrow from xfriend-bot (DRAFT, 2026-12-19)

For the session that builds the new repo. Paths are in xfriend-bot (`/home/devin/Friend/xfriend-bot`). All of it is
Python, built around Luna's chats, so most of it is a **pattern to copy, not code to import**: the device core is C++,
and only the brain (Python, mini pc) can reuse code directly. "Read" = I opened the file; "from CLAUDE.md" = described
there, not re-read: check it before relying on it. Never read xfriend_data (Luna's conversation data): the privacy rule
in xfriend-bot's CLAUDE.md applies, and none of it is needed.

## Principle to keep: code decides, the model writes
Every Luna feature that works has code owning the clock, the caps and the state, and the model only choosing words.
For the pet: stats, needs, which event happens and whether a creature is able to do it are code; the brain writes the
thought, the creation, the English gloss of a sound, the retrospective.

## Patterns (read)
- `src/xfriend/engine/plans.py` — scheduled things in pure, testable rules (`parse_when`, caps, lateness windows),
  one atomic store, counters for refusals, never-reused ids. Model for the **timeline entries and their lateness
  rules** (a planned event whose time passed while the device slept: play late, or drop and tell once).
- `src/xfriend/engine/occasions.py` (+ `occasion_store.py`) — cue windows seeded per entry/date/cue so a restart changes
  nothing, every window open long enough for a 1-minute tick, state keyed by occurrence date. Model for the
  **rolling timeline's windows** and for "cue already done, mark it and never double-send".
- `src/xfriend/engine/room_world.py` — a hand-written world where code rolls good/neutral/bad events with weights and
  the model never decides what happened (`advance`, `offer`). Model for **stat-gated creative events** (a starving
  creature's creation goes badly) and for the **found-egg chance events**.
- `src/xfriend/engine/gift_making.py` — vision describe step -> image draw on flat magenta -> `cut_out` (key magenta,
  trim, box down to pixel-art cells, hard alpha, Pillow). This is the **sprite pipeline** for new creatures; it needs a
  new prompt for creatures. **Not for animation:** the owner wants a new path for motion (sprite sheets of small
  low-fidelity frames, no video clips, no cross-fade ghosting; see the design doc, "Animation"). Luna's pose recipe
  (`scripts/room_art/`, `spikes/her/`) was hard and about $0.30 per 15 s clip: do not repeat it. Paid steps need the
  owner's go.
- `src/xfriend_telegram/notify.py` — send-only maintenance bot with a retry queue (`flush`), state in a json file,
  never raises. Model for the **v1 notification** to the owner.
- `src/xfriend/retry.py` — `retry_call`, `is_transient_http`. Usable as is in the brain.
- `scripts/replay_plans.py` (+ `replay_letters.py` `Meter`, `replay_persona.py`) — real model, made-up inputs, a
  scratch folder, counts instead of eyeballing, a few cents a run. Copy the shape for **tuning timeline and gloss
  prompts** ("no example lists or numbers in the prompts" is a lesson from CLAUDE.md).
- `src/xfriend/tools/base.py` — the tool contract the LLM gets; check before reusing in the brain.

## From CLAUDE.md (check the source first)
- Atomic 0600 json stores with a file lock; a damaged file is never overwritten (`JsonFileStore`, `engine/letters.py`
  shared rules). Good model for the device sync files.
- Her room: daily "sitting", <= 5 steps, a junk reply is dropped, "nothing from it reaches the chat". Model for a
  creature's **own-life sitting** (what it does on its own) kept apart from talking to the owner.
- Stars (`engine/stars.py`): a weekly model call that turns changes into a diary line + mood. Model for the
  **retrospective** after a gap.
- Gifts: owner gives a thing, a helper draws it, it arrives in a bundle. Model for creatures **making gifts for the owner**.
- Calendar/occasions: cues that "ride along" a reply vs texted first. Model for proactive vs ride-along notifications.
- Motion rule (smooth, display-rate rAF, sub-pixel) and the bundled `scripts/room_preview.py` approach: the same spirit
  for LVGL animation (frame-time-based, never fixed steps).
- Backups, off-site backup (`deploy/offsite-backup.sh`), watchdog heartbeat, maintenance alerts on repeated errors:
  worth replicating for the brain service.

## Do not borrow
Persona, summaries, facts, diary, long memory, lingo, phrase tracker, texting-first limits, Telegram handlers.
Luna's memory tiers exist because a chat is long and personal; a creature's life is short events and numbers.

## Ideas that have no Luna precedent (build new)
The C++ core and its golden tests, the sync contract and its versioning, the device-side playing of a pre-written
timeline offline, pairwise bonds and mourning, the simulator with fake senses, audio synthesis of creature sounds.
