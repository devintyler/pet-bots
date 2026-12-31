# Handoff for the design session (written 2026-12-26, evening)

You are the **design partner**: you talk design with the owner, record decisions, hand building to fresh sessions, check
their work, merge, and keep the game running. Do not build large things yourself. Read `CLAUDE.md`, `docs/README.md`, then
`docs/design.md`, `docs/decisions.md` (to the end), `docs/plan-2026-12-26.md` and `docs/backlog.md`.

## Now (2026-12-31, evening) — read this first
- The new interface (steps 1 to 5) is **in the real game** on wide screens; the phone keeps the old look. Notes:
  `docs/notes/ui-build.md` (how it stands, what is left) and `docs/notes/card-settings.md` (what the owner wants).
- No builders or reminders are pending. Test home: unit `pets-hearts-test`, port 8840, from the `hearts-tree` worktree
  (a transient unit: after `stop` start it again with `systemd-run`, options as in its last journal entry). Sample pages:
  served when needed from the scratchpad by a user unit on port 8874 (stopped now).
- Builders and design: **`claude-opus-5-6` or `claude-sonnet-5-6` by name**, never 5.5. Fixes go in rounds; merge the fix
  list with care (never commit conflict marks).
- The owner's things to try are on the "Pet bots try-it list" page (ticked rows move to "Completed" on the next open).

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

## In flight (2026-12-26, about 22:30 local)
1. **Voices are in the running game** (merged, settings written into the saved world, restarted). Not yet listened to in
   the game. The world from before is `data/copies/replaced-voices-*.sqlite`. Still there, to remove once the owner is
   content: the listening page (unit `pets-choose`, port 8815) and the voice tuning worktree it runs from.
2. **Thought pictures are in the running game** (merged without the pages that served choosing; restarted). Not yet seen
   by the owner in the game or on the phone.
3. **Round 2 is in the running game** (both sides merged 2026-12-27, about 00:20). Not judged by the owner: the touch
   effects and sounds, jealousy, naming, saying. The new words for the models are **switched off**
   (`mind/prompts/approved.ts`, `yourWord`), so a said line gets a made-up scene and no model sees names or lines. The
   owner has been shown the new prompt text; trial 2 has run
   (2026-12-27; answers in `mind/trial/` of the main checkout); the words were switched on with their yes. What they
   asked for after trying round 2 is at the end of `decisions.md`: to be built.

The world from before round 2 is `data/copies/replaced-before-round2.sqlite`. Nothing is building. The page session's
test server (unit `pets-finger-page`, port 8818) is still up.

**In the running game since 2026-12-27, about 11:20** (format 22; the world from before is
`data/copies/replaced-before-heard.sqlite`): saying to all or to one, speech at the screen's edge, jealousy that shows,
eggs that incubate (a setting, `eggHours`) and show their state, faster walking (`BRISK` in `shared/verbs.ts`), less
crowding, stronger wind, see-through only for large things, and each creature's "Name & voice" sheet. Waiting for the
owner: judging all of it; the three choices of jealousy faces and sign (test page: unit `pets-page-look`, port 8824;
`draw/look/jealous.html`). (Judged since: see the end of `decisions.md`.) The test pages were stopped and the finished
sessions' folders removed on 2026-12-27, with the owner's yes. Building now: "pet-bots: jealousy that goes back and
forth" (`session_01SC1RTEFiYWi3fnTbfQhqDp`).

Next, when the owner wants it: a bigger world (round 6), first made to load only the part looked at.

**As of 2026-12-28, about 09:45:**
- The running game holds everything built up to the overnight round (I14 to I16, "to try"). Nothing is building.
- **Now (2026-12-30, afternoon): all of hearts 1 to 9 and the tree home so far are in the real game, with talking on**
  (`--paid talk`; backup before: `data/copies/replaced-before-talk.sqlite`; format 35). The test home (port 8840) was
  reset to a fresh copy of the real world (old one: `~/pets-test/combined-before-reset-2026-12-30`). Read
  `notes/hearts-and-tree.md`. Next batch: B30 (settings page counts as looking away), B26 (check the Opus model id
  before a paid heart 6 look). Unbuilt: the golden tenth, pairs, the tree's later rounds; then the reset.
- **Waiting for the owner:** the push to GitHub, the Backblaze lifecycle rule, sound mixes and auto sign-in (I16,
  I19). Everything else on the checklist is confirmed. Builders' worktrees under `.claude/worktrees/` for finished
  rounds are merged and can be cleared by their own sessions; the look-back copy of the old test world is in
  `~/pets-test/`.
- **Paid, standing:** real game limits $6 a day, $30 a month, $2 a creature; talking 1000 lines a day; the test home
  $2 a day, $20 in all. Before saying something paid is on, send one real call through it.
- How it works now: log every ask first (`fixes` skill); fixes wait for a round and are seen in the whole; tests
  `npm run check`, `npm test`, `npm run test:merge`; **the owner pushes**
  (`git -C /home/devin/Friend/pet-bots push origin main`); auto mode may also refuse messages to sessions, so give a
  builder a complete brief at the start; be sparing of CPU and memory with several builders.

## After that
- Rounds 3 to 6 (`docs/plan-2026-12-26.md`). Dust-ball tussle and found eggs are in round 3.
- Open for the owner: whether the calmer pace feels right; dreams written by the model (trial 3, about 2 cents); Backblaze
  and asking for the current password (when they are home); the Claude Console spend limit.
- Saved for later: see `backlog.md`.
- Tidied 2026-12-26 with the owner's yes: finished sessions archived and 29 worktrees removed. Kept: the voice tuning one
  (unsaved work and settings), the choosing and clean-voice ones (the owner's marks) and a few of older sessions. A
  worktree with `choose-results/` or `voice-tune/` is kept until its choices are in the game.
- Disk: 94 % full, almost all of it outside this project (the owner's `~/Emu`, about 690 GB). This project is small.
