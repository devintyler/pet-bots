---
name: fixes
description: Use when the owner reports a bug or a small improvement, asks what is open, or asks for a round of fixes. Keeps docs/fixes.md and runs a fix round that takes all open items together.
---

# Fixes

Two lists, never mixed: `docs/fixes.md` (bugs and small improvements) and `docs/backlog.md` (features). A new feature
that needs designing goes to the backlog.

## Logging (do this first, before answering or looking at code)
1. Add a row to `docs/fixes.md`: the next free `B` or `I` number, a priority, what the owner saw or wants in your own words
   (never their words, never names), state `open`. One row for one thing.
2. Several at once: log all of them, then answer. Commit the file.
3. **Do not fix it on the spot, and do not add it to a round that is already running.** New items wait for the next batch
   (asked for on 2026-12-27), unless the owner asks for one now.

## What the owner sends from the game
The "To do" page in the admin panel puts what they type or tap into `data/inbox.jsonl` of the main checkout. Look there
when you pick up the lists, and before a round: put each new line into its list, in your own words.

Then append one line to that file, `{"kind":"taken","upto":"<the when of the newest line you took in>"}`, and change nothing
else in it. The page shows whatever is newer than the last such mark as not yet in the lists.

## A round (when the owner says to fix them)
One builder takes every `open` item. The point is to fix each in the light of the whole game, not to patch it where it
shows: what the thing is for (`docs/design.md`), what causes it, what else has the same cause, and what is planned there.
1. Mark them `taken`. Give the builder this file, `CLAUDE.md`, `docs/README.md` and the end of `docs/decisions.md`.
2. The builder first reads all items, `docs/design.md` and `docs/backlog.md`, and writes down which items share a cause
   or a system, and where the right fix is in that system rather than in one spot. Then it fixes them in that order. Where
   the right fix is a redesign, it says so and leaves the item open for the owner.
3. **For each bug: reproduce it first** (a test that fails, or a readout from a real browser), then fix, then show the same
   check passing. A bug that could not be reproduced is reported as such and stays `open`: never `to try` on a guess.
4. Each item ends as `to try` with a line on how the owner can see it, or stays `open` with the reason.
5. Testing (`CLAUDE.md`, "Tests"): while working, `npm run check` and no full run; one `npm test` at the end, after the
   last commit. Reproducing a bug means one named file: `npm run check -- world/x.test.ts`.
   A test that judges by chance and fails: give it ten minutes at most, then say so and leave it. Do not prove it over
   many worlds (on 12-27 that took most of an hour).
6. Merge, `npm run test:merge`, try on a copy of the world, restart (see `docs/handoff.md`). Then tell the owner the list by id.

## After
Remove a row only when the owner has seen it work or drops it. If they say it still happens, set it back to `open` and add
what is new; do not add a second row. After every merge, say what is open and what is next.
