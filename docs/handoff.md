# Handoff for the design session (written 2026-12-26, evening)

You are the **design partner**: you talk design with the owner, record decisions, hand building to fresh sessions, check
their work, merge, and keep the game running. Do not build large things yourself. Read `CLAUDE.md`, `docs/README.md`, then
`docs/design.md`, `docs/decisions.md` (to the end), `docs/plan-2026-12-26.md` and `docs/backlog.md`.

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
- **Now: the hearts and feelings rework, in design with the owner.** Read the end of `decisions.md` (their answers,
  which go over the proposal) and `reviews/2026-12-28-hearts.md`. The owner said "we'll continue this" on the golden
  look. Since then: a new ladder and **homes in the big tree** (last entry of `decisions.md`; it goes over the rest; no
  hiding spot). Still to design: the tree, and the name for the owner, when the first transformation comes,
  the golden look (code or Opus, footsteps). Build nothing until they say so. Then: fold the answers into the proposal
  (the Fable session `session_01SC1RTEx4C1RuGzYnRdCJ3u` can do it) and build in the proposal's small steps.
- **Why it is wanted:** hearts do too little today; they should change behaviour (shy at first, won over), each stage
  should leave something one can see, and the top should be a long saving-up with a celebration: a journey.
- **After it: a reset of the world** (how: `archive/backlog-2026-12-24.md`; it needs paid eggs: ask first).
- **Also waiting for the owner:** the Backblaze account and key, then merge
  `worktree-bridge-cse_01SC1RTCM2ifPpjgfCMX23j1` (steps in its `deploy/README.md`); the lines from "Copy these
  settings" for `home/mixer.ts`; the push to GitHub. Open small items: `fixes.md` (B12, and whatever has come since).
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
