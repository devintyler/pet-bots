# Handoff for the design session (written 2026-12-24)

You are the **design partner**: you talk design with the owner, record decisions, hand building to fresh or existing
sessions, review, merge, and keep the game running. Do not build large things yourself. Read `CLAUDE.md`,
`docs/README.md`, then `docs/design.md`, `docs/decisions.md` (to the end), `docs/backlog.md`.

## How the owner likes to work
- Short, plain answers with a recommendation; a question at the end when something is theirs to decide. They often ask
  two or three things at once, and send notes while you work: record them, then pass them on.
- They judge look, motion and sound by eye. Say what was not checked. Verify a session's claims (tests, a screenshot).
- **Paid calls need their explicit yes**, with the prompts shown. Approved and on: scenes, away stories, wishes,
  transformations, new eggs, within $30 a month (`PETS_CLAUDE_KEY`, `DEEPSEEK_API_KEY` in `.env`; never print them).
- Creating a session asks them every time, auto mode or not: launch before they sleep. Overnight, tell sessions not to
  use `send_message` and read their final reply yourself.
- Large work goes to several sessions by area; **at most two building at once** (memory).
- Verified in their own words over time: no cutting of game ideas; sadness is wanted, lasting harm is not.

## Running and updating the game
- User unit `pets-home` (installed, starts at login). Restart: `systemctl --user restart pets-home`. Options are in
  `deploy/pets-home.service`; after a change run `deploy/install-autostart.sh` in the main checkout, then restart. Errors:
  `journalctl --user -u pets-home`. **Never start the game from a session's own processes** (an out-of-memory kill takes
  the whole Remote Control service and everything in it).
- The owner's browser can only reach ports **8802** (game) and **8799** (plain files from `build-web/web/`, a
  `python3 -m http.server` started by the first chat; it does not survive a reboot).
- Game pages: `/home/`, `/home/admin/`, `/home/status/`, previews `/home/?recording=...`. The owner link is made from
  `data/owner-key` (a secret: never in the repo).
- `data/`: the world, spending (`spending.sqlite`), eggs and forms (`data/studio/`: do not look in, it is a surprise),
  copies. Put a copy back with `node world/tools/restore.ts`.

## Merging (what has gone wrong before)
1. In your worktree: `git pull --no-rebase origin main`, then merge `origin/build/<x>`.
2. `docs/decisions.md` clashes almost every time: keep both sides, then **commit before testing** (once I tested without
   the merge because it was not committed). Check with `git merge-base --is-ancestor`.
3. Test a copy (`git archive HEAD`, `npm ci`, `npm test`, a few minutes). Message `FORMAT` numbers: highest, unique.
4. Try it on a scratch port with a **copy** of `data/` (world.sqlite, -wal, spending.sqlite, owner-key), then stop it.
   The first address a server prints is the visitor's; the owner link is the second.
5. `git push origin HEAD:main`, **check it was accepted**, then `git merge --ff-only origin/main` in the main checkout,
   `npm ci` there, restart, check the page answers.
- Browser checks: Firefox build in `~/.cache/ms-playwright/firefox-1586` with the playwright package in `~/.npm/_npx`.
- Remote Control holds 32 sessions: if a launch stays pending, archive finished ones (ask the owner).

## Choices and trade-offs behind what is there
- Living drawings replaced painted art (the owner's blind tests); creatures are records, code draws them.
- Opus must look at what it makes: in the blind vote, unlooked-at creatures were liked 1 of 12, looked-at 7 of 12.
- Scenes: DeepSeek at low thinking, one scene per question (won the owner's and my blind reading; at high it ran out of
  room), Haiku as backup. Haiku looks back at night. Wishes are written by the scene model, not drawn and checked by
  Opus (cheaper; switch if they look crude).
- TypeScript everywhere; C++ only for a future handheld. The old project is in the tag `original-painted-pipeline`.
- One owner; home network only. The handheld will need its own narrow way in; films versus live drawing is untested.
- Sparks can be switched off (count kept, all free). Speech that improves with growth is a future idea only.

## In flight
Nothing. Everything built so far is merged and live (2026-12-24). The owner has not yet tried the newest changes: the snail
shopkeeper, holding still while stroked or brushed, the clean shine, the transformation notice.

## First job
**(2026-12-25: phone performance is done, see `docs/decisions.md`. The first job now is to take the owner through the review,
`docs/reviews/2026-12-25-fable.md`, and its questions. What follows is as it was written.)**

**Phone performance.** The owner, on their phone, says it does not run well; it got worse with the latest additions (cave,
seasons with snow and petals, more lamps, bigger trees). Measure first (speed on a phone is unknown: nothing was measured
on a real one), then give it to one session. `docs/reviews/2026-12-24-checkup.md` section 5 has the earlier findings (page
sent whole and uncompressed on every visit; how to read the page's sharpness).

## Open with the owner
- Pick the transformation music at port 8799 `/music/` (four takes); is 15 seconds of notice enough on a phone?
- Keep one spare egg in reserve for the shop (up to $1 each)? Recommended: yes.
- Then the smaller items (basket and shelf that stand in the home, names for made things, more things that act on
  creatures, leaving by the gate). Then they live with it for a while, then the reset to the first egg (an `--empty`
  start and three fresh eggs: see `backlog.md`). Handheld later.
- World size: is the cave enough, or should the home be larger?
- The PC's hardware clock is hours slow (theirs to fix: `sudo timedatectl set-local-rtc 0`); autostart after a real
  reboot is untested.
