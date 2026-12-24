# pet-bots

Working name for a digital-creature project: creatures that live in a home (seen in a browser on PC or phone), play,
fight, talk and make things with each other, develop, and surprise the owner; one can later be taken out on a small ESP32
pocket device. Code runs the world and language models write what happens. Carefree, squishy, polished.

## Read first
- `docs/decisions.md` — running log of owner decisions and current state. Read it to the end: newest facts win. Keep it
  updated.
- `docs/architecture.md` — the agreed plan for the real app (2026-12-22): parts, folders, order of work, sessions.
- `docs/design.md` — the vision, goals, anti-goals and "Core mechanics and what each is for". Its technology, art and
  plan-order sections are out of date: where they differ from the two files above, those win. Not yet rewritten.
- `spikes/visual-test/` — the living drawings the owner adopted (README and RECORD). A throwaway: rebuild it, do not
  copy it.
- `docs/borrowing-from-xfriend-bot.md` — patterns worth copying from `/home/devin/Friend/xfriend-bot` (read-only
  reference: do not edit that repo from here).

## Decisions that are settled
- TypeScript for the server, the browser page and the formats they share. C++ only on the handheld, later. The old C++
  core, simulator, contract and painted art have left `main`; the tag `original-painted-pipeline` keeps them.
- Creatures are living drawings: code draws them from a short record. No painted parts and no generated creature art.
  Card flip to turn around, eyes follow with the whole face, speed 0.7 (adjustable).
- The model proposes, code decides what happens. Event logs from a device are numbers and enumerations only.
- Unattended model runs produce checked data, never code.
- Claude (Opus) creates each new creature; Claude Haiku writes everyday scenes, with DeepSeek as the backup.
  Model per role is configuration.
- Every game idea stays (eggs, store, items and gifting, requests, development, transformation): do not cut or shrink them.
- Carefree: no death and no lasting harm. Negative emotions are wanted, including sadness when the owner is away.
  Watching counts as attention.
- Voice: invented babble synthesized from the text; English text deliberately imperfect, improving with development.
- Transformations keep a creature recognizable: code keeps the face and the body, and every form stays in its wardrobe, the
  original too. They need `--paid forms`; no form is shown that was not looked at.
- No breeding. One owner; others may only look.
- The browser page stays on the home network and Tailscale. Only the handheld will get its own narrow way in.

## Rules
- The owner reviews code to learn: keep code readable, explain non-obvious choices briefly.
- Spend (model API calls, image or video generation, hardware orders) needs the owner's explicit go each time; show every
  paid prompt first. The pets' monthly model budget does not replace this while building and testing.
- Claude API calls for the pets use `PETS_CLAUDE_KEY` from `.env`, never `ANTHROPIC_API_KEY` or another sign-in.
- Never read Luna's conversation data (`xfriend_data/` in xfriend-bot): it is private and not needed.
- Never commit `.env` or anything with keys, and never print key values. No chat quotes or real names in files or commit
  messages.
- Large work is split by area across several sessions, each owning its folders and committing as it goes. Formats in
  `shared/` change only in a small commit of their own, with examples.
- Private GitHub repo `devintyler/pet-bots`; `git push` after committing finished work.
- Worktrees (`.claude/worktrees/`; Remote Control sessions start in one, spawn mode `worktree`): when the work is done
  and merged into `main` (and pushed), remove your own worktree and its branch as the last step (`git worktree remove
  <path>` + `git branch -d <branch>`, never `-D`). Leave it if the work is unmerged or waiting for the owner's review.
  Never touch another session's worktree.
- Tests: `npm ci` once per worktree, then `npm test` (checks the types, then runs every `*.test.ts`; free, two to three minutes).
  The spikes have their own: `npm ci` and `npm test` inside their folder.
