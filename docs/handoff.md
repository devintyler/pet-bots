# Handoff for the design session (written 2026-12-26, evening)

You are the **design partner**: you talk design with the owner, record decisions, hand building to fresh sessions, check
their work, merge, and keep the game running. Do not build large things yourself. Read `CLAUDE.md`, `docs/README.md`, then
`docs/design.md`, `docs/decisions.md` (to the end), `docs/plan-2026-12-26.md` and `docs/backlog.md`.

## Now (2027-01-01, evening) — read this first
- The room ceremony is in the real game (2027-01-01, late), with `--paid rooms`; backup before it:
  `data/copies/replaced-before-ceremony.sqlite`. One real room waits for the owner's tap, its words written by Haiku on
  the second try (B65). No builders are pending.
- The room ceremony's building animation and jingle (C) are in the code of the real game but only the test home's Scenes
  button plays them (`notes/room-ceremony.md`). Next slice: notice, colour choosing and words (show the prompt), existing
  rooms, album. The whole ceremony (`ceremony-2`, saved format: messages 40) is in the test home only, waiting for the owner; the
  paid why-line (`--paid rooms`) the owner read the prompt and one real trial call worked ($0.000085, 2027-01-01). At ship time add the word
  to the service file and CLAUDE.md, before the existing rooms are opened. Quicker testing is in `hearts-tree`
  (`docs/testing.md`, `tools/look.ts`): point builders at it. No builders are pending.
- All of the new interface is in the real game (2027-01-01), phone included. The owner has some rows still to try.
  Notes: `docs/notes/ui-build.md` and `docs/notes/card-settings.md`.
- One builder agent at work inside the design session: `ceremony-1` (`notes/room-ceremony.md`). Otherwise; the test home runs the same code as the real game. Test home: unit `pets-hearts-test`, port 8840, from the `hearts-tree` worktree (transient:
  after `stop` start it again with `systemd-run`, options as in its last journal entry).
- The owner loosened `~/.claude/settings.json` (2027-01-01). Message sessions with `SendMessage`, not the remote MCP
  send (`~/.claude/CLAUDE.md`); leave old check-ins alone. Since then I push `main` myself (never force),
  and builders are started with the built-in Agent tool.
- Next idea to design: a ceremony when a room opens at three hearts (`backlog.md`).
- Builders and design: **`claude-opus-5-6` or `claude-sonnet-5-6` by name**, never 5.5. Fixes go in rounds; merge the fix
  list with care (never commit conflict marks).
- The owner's things to try are on the "Pet bots try-it list" page (ticked rows move to "Completed" after three seconds).
- Waiting for the owner: the Backblaze lifecycle rule, sound mixes and auto sign-in (I16, I19).
- **Paid, standing:** real game $6 a day, $30 a month, $2 a creature; talking 1000 lines a day; the test home $2 a day,
  $20 in all. Before saying something paid is on, send one real call through it.
- Fixes wait for a round and are seen in the whole; tests `npm run check`, `npm test`, `npm run test:merge`; give a
  builder a complete brief at the start.

## How the owner likes to work
- **Keep a working note** for each piece of work (`docs/notes/`, skill `notes`); to take work over, read its note first.
- **Two lists: `docs/fixes.md` (bugs, small improvements) and `docs/backlog.md` (features).** Write every ask into one of them the moment it is said, before anything else (skill `fixes`); after every merge,
  say what is next. (Asked for on 2026-12-27: things were being dropped.)
- Short, plain answers with a recommendation; a question at the end when something is theirs to decide. They often ask
  several things at once, and send notes while you work: record them, then pass them on.
- They judge look, motion and sound by eye and ear. Say what was not checked. Verify a session's claims.
- **While a session is working, check on it about every 10 minutes** (send_later). Read its result with `list_events`,
  kinds `result`. **After a page for choosing has been up, look in its `choose-results/` or settings files before asking the
  owner again:** a second sending was once missed.
- **Paid calls need their explicit yes, with the prompts shown.** Approved: scenes, away stories, wishes, transformations,
  new eggs, within $30 a month; each trial of the plan just before its round.
- At most two sessions building at once (memory). Creating a session asks the owner each time.
- Fable is used for reviews, planning and hard problems; Sonnet builds. Never 5.5: name `claude-sonnet-5-6` or `claude-opus-5-6`
  exactly. Fable counts against the normal weekly limit (up to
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
2. **Commit before testing**, then `npm run test:merge` in that worktree (`npm ci` first if it has no packages or they
   changed; 10 minute timeout). If a building session's full run passed on exactly this tree, it says so and runs nothing:
   the usual case when `main` had not moved. Otherwise it runs everything, about 3 minutes. No separate copy is needed; the
   mark is only left when `git status` is clean, new files included. Saved-format numbers (`FORMAT`) must be highest and
   unique.
3. Try it on a scratch port with a **copy** of `data/` (world.sqlite, -wal, spending.sqlite), look at a still, stop it.
4. `git push origin HEAD:main`, check it was accepted, then `git merge --ff-only origin/main` in the main checkout, `npm ci`
   there if the packages changed, restart, check the page answers.
- **Auto mode has refused pushes** several times for possible leaking of information, also after the owner's yes, and once
  refused creating a session. Never work around a refusal: stop, tell the owner what was refused and why, and let them
  decide. They can push with `git -C /home/devin/Friend/pet-bots push origin main`.
- A refused command inside a building session: say so to the owner.

## After that
- Rounds 3 to 6 (`docs/plan-2026-12-26.md`). Dust-ball tussle and found eggs are in round 3.
- Open for the owner: whether the calmer pace feels right; dreams written by the model (trial 3, about 2 cents); Backblaze
  and asking for the current password (when they are home); the Claude Console spend limit.
- Saved for later: see `backlog.md`.
- Tidied 2026-12-26 with the owner's yes: finished sessions archived and 29 worktrees removed. Kept: the voice tuning one
  (unsaved work and settings), the choosing and clean-voice ones (the owner's marks) and a few of older sessions. A
  worktree with `choose-results/` or `voice-tune/` is kept until its choices are in the game.
- Disk: 94 % full, almost all of it outside this project (the owner's `~/Emu`, about 690 GB). This project is small.
