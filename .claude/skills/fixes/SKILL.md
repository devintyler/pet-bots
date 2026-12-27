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
3. Do not fix it on the spot unless it is P1 and blocks the owner, or they ask for it now.

## What the owner sends from the game
The "To do" page in the admin panel puts what they type or tap into `data/inbox.jsonl` of the main checkout. Look there
when you pick up the lists, and before a round: put each new line into its list, in your own words.

Then append one line to that file, `{"kind":"taken","upto":"<the when of the newest line you took in>"}`, and change nothing
else in it. The page shows whatever is newer than the last such mark as not yet in the lists.

## A round (when the owner says to fix them)
One builder takes every `open` item, so that fixes that touch the same code are thought of together.
1. Mark them `taken`. Give the builder this file, `CLAUDE.md`, `docs/README.md` and the end of `docs/decisions.md`.
2. The builder first reads all items and writes down which share a cause or a file, then fixes them one by one.
3. **For each bug: reproduce it first** (a test that fails, or a readout from a real browser), then fix, then show the same
   check passing. A bug that could not be reproduced is reported as such and stays `open`: never `to try` on a guess.
4. Each item ends as `to try` with a line on how the owner can see it, or stays `open` with the reason.
5. Merge, test a copy, try on a copy of the world, restart (see `docs/handoff.md`). Then tell the owner the list by id.

## After
Remove a row only when the owner has seen it work or drops it. If they say it still happens, set it back to `open` and add
what is new; do not add a second row. After every merge, say what is open and what is next.
