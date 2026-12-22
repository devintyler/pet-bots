# pet-bots

Working name for a digital-creature project: creatures that live in a home (seen in a browser, from anywhere), play,
fight, talk and make things with each other, develop, and surprise the owner; one can be taken out on a small ESP32
pocket device. An LLM "world server" on the owner's mini pc decides what they do. Carefree, squishy, polished.
Started 2026-12-19 from a design discussion in the xfriend-bot repo (Luna, the Telegram companion).

## Read first
- `docs/design.md` — **v2 (2026-12-21)**: the vision, goals/non-goals/anti-goals, architecture, decisions and open
  questions, and the current plan order. Read this before anything else.
- `docs/decisions.md` — running log of owner decisions, current state and working notes. Keep it updated.
- `docs/superpowers/plans/` — Plan 1 (core and contract) and Plan 2 (simulator) are done; later plans follow the order in the design.
- `docs/parts.md` — first purchase list (specs unverified: check listings before ordering).
- `docs/borrowing-from-xfriend-bot.md` — patterns worth copying from `/home/devin/Friend/xfriend-bot` (read-only
  reference: do not edit that repo from here).

## Decisions that are settled
- C++ for the core and firmware; ESP-IDF + LVGL; one hardware-free core compiled into both a PC simulator (LVGL SDL)
  and the firmware; golden-trace tests shared by both builds. Brain in Python on the mini pc.
- Code decides, the model writes. Event log from the device is untrusted: numbers and enumerations only.
- Home-first: the browser home (three.js) is the main experience; the pocket device carries one creature. World server
  (Python) decides; the C++ core runs the pocket (and the simulator). LLM budget with per-role models.
- Carefree: no death, no punishment for absence (preservation sleep), play and emotion lead, care is optional.
- Animation direction: layered parts on springs in a lit 3D world (turn-around with real depth); NOT generated video
  (no ghosting), NOT "phone game ad" stills. Pixel vs high-res and the pocket renderer are still open.
- No breeding. Eggs: found while away + a small spark store. Items: composed from a shape catalog, rare generated art.
- Voice: invented babble synthesized from the text; English text deliberately imperfect, improving with development.
- Roster cap open (about 3-4 first); an "island" is a future option.

## Rules
- The owner reviews code to learn: keep code readable, explain non-obvious choices briefly.
- Spend (image/video generation, hardware orders) needs the owner's explicit go each time; show every paid prompt first.
- Never read Luna's conversation data (`xfriend_data/` in xfriend-bot): it is private and not needed.
- Never commit `.env` or anything with keys. No chat quotes or real names in files or commit messages.
- Private GitHub repo `devintyler/pet-bots`; `git push` after committing finished work.
- Worktrees (`.claude/worktrees/`; Remote Control sessions start in one, spawn mode `worktree`): when the work is done
  and merged into `main` (and pushed), remove your own worktree and its branch as the last step (`git worktree remove
  <path>` + `git branch -d <branch>`, never `-D`). Leave it if the work is unmerged or waiting for the owner's review.
  Never touch another session's worktree.
- Python for tests: `/home/devin/pet-env` (pytest, jsonschema). C++ tests: `tools/test.sh` once Task 1 of Plan 1 exists.
