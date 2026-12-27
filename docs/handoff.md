# Handoff for the design session (written 2026-12-26, evening)

You are the **design partner**: you talk design with the owner, record decisions, hand building to fresh sessions, check
their work, merge, and keep the game running. Do not build large things yourself. Read `CLAUDE.md`, `docs/README.md`, then
`docs/design.md`, `docs/decisions.md` (to the end), `docs/plan-2026-12-26.md` and `docs/backlog.md`.

## How the owner likes to work
- Short, plain answers with a recommendation; a question at the end when something is theirs to decide. They often ask
  several things at once, and send notes while you work: record them, then pass them on.
- They judge look, motion and sound by eye and ear. Say what was not checked. Verify a session's claims.
- **While a session is working, check on it about every 10 minutes** (send_later). Read its result with `list_events`,
  kinds `result`. **After a page for choosing has been up, look in its `choose-results/` or settings files before asking the
  owner again:** a second sending was once missed.
- **Paid calls need their explicit yes, with the prompts shown.** Approved: scenes, away stories, wishes, transformations,
  new eggs, within $30 a month; each trial of the plan just before its round.
- At most two sessions building at once (memory). Creating a session asks the owner each time.
- Fable is used for reviews, planning and hard problems; Sonnet builds. Fable counts against the normal weekly limit (up to
  half of it).
- On their phone (iPhone 17) they use the Tailscale address; at home also the home network. Their notes and words are never
  copied into files or commit messages: write them in your own words.

## The running game
- User unit `pets-home`: port 8802 on 192.168.50.92 and (with `--also`) 100.78.201.111. Restart:
  `systemctl --user restart pets-home`. Options in `deploy/pets-home.service`; after a change run
  `deploy/install-autostart.sh` in the main checkout. Errors: `journalctl --user -u pets-home`.
- **Never start the game from a session's own processes.** Test pages run as their own user units and only on the
  Tailscale or home address (`pets-choose`, port 8815, is the listening and choosing page at the moment).
- Port 8799 is the owner's old test page: leave it. The Tailscale Funnel on port 10000 belongs to something else.
- Sign-in: the owner's link (from `data/owner-key`, a secret) or the password they set in the admin panel.
- `data/`: never look in `data/studio/` (eggs are a surprise).

## Merging
1. In your worktree: `git fetch`, `git merge --ff-only origin/main`, merge `origin/<branch>`. `docs/decisions.md` often
   clashes: keep both sides.
2. **Commit before testing.** Test a copy (`git archive HEAD`, `npm ci`, `npm test`; about 8 minutes, so give it its own
   command with a long timeout). Saved-format numbers (`FORMAT`) must be highest and unique.
3. Try it on a scratch port with a **copy** of `data/` (world.sqlite, -wal, spending.sqlite), look at a still, stop it.
4. `git push origin HEAD:main`, check it was accepted, then `git merge --ff-only origin/main` in the main checkout, `npm ci`
   there if the packages changed, restart, check the page answers.
- **Auto mode has refused pushes** several times for possible leaking of information, also after the owner's yes, and once
  refused creating a session. Never work around a refusal: stop, tell the owner what was refused and why, and let them
  decide. They can push with `git -C /home/devin/Friend/pet-bots push origin main`.
- A refused command inside a building session: say so to the owner.

## In flight (2026-12-26, about 20:30 local)
1. **Voices into the game** — session "pet-bots: voice tuning page" (`session_01SC1RTEvrFxtej71ytGc2kz`, its own branch).
   Decided: today's voices, with the noise and ticks removed for all, "Gentle" smoothing for the buzzy kinds (also new
   creatures), and the owner's slider settings (`voice-tune/settings.json` in that worktree) as data of each creature.
   It is to give a tool that writes those settings into a saved world: run it **with the game stopped, after a copy**.
   Then merge, restart, stop `pets-choose`.
2. **Thought pictures** — the owner's choices are in the `choose-results/signs-*.json` of the worktree
   `bridge-cse_01SC1RTD26DPQtTo6qaUieBa` (two files; the later one adds the second round): side-by-side bubble layout
   ("B"), new pictures, and one more pass wanted for "play" (perhaps also "make"). First-round picks are already in
   `home/aim-signs.ts` on that branch, unmerged. A session is to build the rest and put up the one more page.
3. **Round 2** of the plan (touchable world, jealousy, naming and saying things): approved to start. One world session
   first (formats commit, then `world/`, `mind/`), then one page session from its formats commit. Its prompts are shown to
   the owner before they are sent; trial 2 (about 5 cents) is approved for just before. Build the phone bench page for more
   parts (`plan` part 4) with the page side.

**Stopped, waiting for the owner (about 20:40):**
- The voice session's work is built (its report: 489 tests pass) but its commit of the slider part was refused by auto mode.
  It waits for the owner's answer in that session. Nothing of the voices is in the game. After it has committed and pushed:
  merge, then `node world/tools/tune-voices.ts <that worktree>/voice-tune/settings.json --data data` in the main checkout with
  `pets-home` stopped.
- The thought pictures session was not created (refused by auto mode); ask the owner before trying again.
- Round 2 is not started. Nothing else is building.

## After that
- Rounds 3 to 6 (`docs/plan-2026-12-26.md`). Dust-ball tussle and found eggs are in round 3.
- Open for the owner: whether the calmer pace feels right; dreams written by the model (trial 3, about 2 cents); Backblaze
  and asking for the current password (when they are home); the Claude Console spend limit.
- Saved for later, and to be brought up again: see `backlog.md`.
- Tidied 2026-12-26 with the owner's yes: finished sessions archived and 29 worktrees removed. Kept: the voice tuning one
  (unsaved work and settings), the choosing and clean-voice ones (the owner's marks) and a few of older sessions. A
  worktree with `choose-results/` or `voice-tune/` is kept until its choices are in the game.
- Disk: 94 % full, almost all of it outside this project (the owner's `~/Emu`, about 690 GB). This project is small.
