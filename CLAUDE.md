# pet-bots

Working name for a digital-creature project: creatures that live in a home (seen in a browser on PC or phone), play,
fight, talk and make things with each other, develop, and surprise the owner; one can later be taken out on a small ESP32
pocket device. Code runs the world and language models write what happens. Carefree, squishy, polished.

## Read first
- `docs/README.md` — what each document is for, and what to read first.
- `docs/decisions.md` — owner decisions and current state, short. Read it to the end: newest facts win. Keep it
  updated. Older notes are in `docs/archive/`.
- `docs/notes/` — the thinking behind each piece of work in hand. Keep one for anything longer than a quick task (the
  `notes` skill); to take work over, read its note first.
- `docs/architecture.md` — how the game is built now: parts, folders, which model does what, money, order of work.
- `docs/design.md` — the vision, goals, anti-goals and "Core mechanics and what each is for", with what is built and what is
  not. Where it differs from the two files above, those win.
- `docs/fixes.md` — bugs and small improvements, and `docs/backlog.md` — features. **Write every one the owner mentions into
  its list at once** (the `fixes` skill in `.claude/skills/`). The README of each folder says how that part works.
- `spikes/visual-test/` — the living drawings the owner adopted (README and RECORD). A throwaway: `draw/` is the rebuilt
  version; do not copy from the spike.
- `docs/borrowing-from-xfriend-bot.md` — patterns worth copying from `/home/devin/Friend/xfriend-bot` (read-only
  reference: do not edit that repo from here).

## Decisions that are settled
- TypeScript for the server, the browser page and the formats they share. C++ only on the handheld, later. The old C++
  core, simulator, contract and painted art have left `main`; the tag `original-painted-pipeline` keeps them.
- Creatures are living drawings: code draws them from a short record. No painted parts and no generated creature art.
  Card flip to turn around, eyes follow with the whole face, speed 0.7 (adjustable).
- The model proposes, code decides what happens. Event logs from a device are numbers and enumerations only.
- Unattended model runs produce checked data, never code.
- Claude (Opus) creates each new creature; DeepSeek writes everyday scenes, with Claude Haiku as the backup, and Haiku looks
  back at night. Model per role is configuration.
- Every game idea stays (eggs, store, items and gifting, requests, development, transformation): do not cut or shrink them.
- Carefree: no death and no lasting harm. Negative emotions are wanted, including sadness when the owner is away.
  Watching counts as attention.
- Voice: invented babble synthesized from the text; English text deliberately imperfect, improving with development
  (the improving is a later idea, not built).
- Transformations keep a creature recognizable: code keeps the face and the body, and every form stays in its wardrobe, the
  original too. They need `--paid forms`; no form is shown that was not looked at.
- No breeding. One owner; others may only look.
- The browser page stays on the home network and Tailscale. Only the handheld will get its own narrow way in.

## The running game
- It is the systemd user unit `pets-home` (`deploy/pets-home.service` has its options; restart with `systemctl --user restart pets-home`):
  `node world/main.ts 8802 192.168.50.92 --also <the Tailscale address> --place home/places/glade-deep.json --paid scenes --paid away --paid wishes --paid forms --paid eggs --paid talk --paid rooms`,
  from the main checkout, with its `data/`. The place is the deep glade with the crystal cave.
- **Paid calls happen only with `--paid`** and a word: `scenes`, `away`, `wishes`, `eggs`, `forms`, `talk`, `rooms`. Without it a pretend model writes the scenes. Try things
  without it, on another port, with another `--data` folder.
- **Never start a second server on the running game's `data/`.** Port 8799 and `build-web/` are the owner's test pages: leave both alone.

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
- **Builders:** how to test and how to look at a test home quickly is in `docs/testing.md`; read it before you start.
- Tests (free; `npm ci` once per worktree). Output is a summary, with detail only for failures. Do not use `node --test` on
  the whole of it, and do not run everything while working:
  - **While working:** `npm run check -- <the test files of what you are changing>`, as often as you like. Before a commit
    `npm run check`: types, and what the changes since `main` can affect, without the long tests (under 2 minutes).
  - **At the end, once:** commit, then `npm test`: everything (about 3 minutes; give it a 10 minute timeout). Not again for
    changes to documents only.
  - **Merging:** `npm run test:merge` on the committed result. It runs nothing if this very tree has already passed.
  - A test that takes over 5 seconds is marked with `long()` (`tools/long.ts`), unless it is about privacy, money limits or
    saved worlds. The spikes have their own: `npm ci` and `npm test` inside their folder.
