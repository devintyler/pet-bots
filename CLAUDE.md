# pet-bots

Working name for a pocket digital-creature project: small pixel-art creatures that live on their own (stats, needs,
invented thoughts/creations, bonds with each other), carried on an ESP32 device, with an LLM "brain" on the owner's
mini pc. Started 2026-12-19 from a design discussion in the xfriend-bot repo (Luna, the Telegram companion).

## Read first
- `docs/design.md` — intent, goals/non-goals/anti-goals, architecture, decisions made and what is still open.
  Status: draft, approved in conversation; the implementation plan comes next (nothing is built yet).
- `docs/parts.md` — first purchase list (specs unverified: check listings before ordering).
- `docs/borrowing-from-xfriend-bot.md` — patterns worth copying from `/home/devin/Friend/xfriend-bot` (read-only
  reference: do not edit that repo from here).

## Decisions that are settled
- C++ for the core and firmware; ESP-IDF + LVGL; one hardware-free core compiled into both a PC simulator (LVGL SDL)
  and the firmware; golden-trace tests shared by both builds. Brain in Python on the mini pc.
- Code decides, the model writes. Event log from the device is untrusted: numbers and enumerations only.
- Animation = small low-fidelity sprite sheets, not generated video (no ghosting). Method to be spiked.
- No breeding. Eggs: found while away + a small spark shop. No death: preservation sleep.
- Roster cap ~3-4 for v1; a home screen plus pocket device later; "island" is a future option.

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
