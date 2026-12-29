# Working notes, so compaction can be lowered (design, 2026-12-28)

Status: approved and built; waiting for the trial.

## Why
Sessions run to 1M before auto-compaction, which costs many tokens and leaves agents muddled. The owner has avoided
compacting for fear of losing context: the early discovery talk, the decisions and their reasons. Today they let an agent
run to 1M, have it write a handoff, and start a new one; the handoff is then written when the agent is at its worst.

## Goal
Sessions compact at 400k and lose nothing that matters.
Not goals: saving transcripts, replacing `fixes.md` or `backlog.md`, changing other projects' settings.
It has failed if notes are thin, or if they keep decisions that no longer hold.

## Approaches
1. **Notes, then a fresh agent.** Simplest, each agent starts clean; the owner watches sizes and swaps agents.
2. **Notes, plus compaction at 400k with hooks.** The session carries on by itself; depends on the notes being good.
3. **Saved messages and the replies to them.** Needs no discipline; long, unsorted, reasons buried.

**Picked by the owner: 2,** to be tried before it is relied on. A fresh agent can still be started from the same note.

## The note
One per piece of work, `docs/notes/<topic>.md`, in the writer's own words (no quotes, no real names). Parts:
why; what was learned; decisions, each with its reason; rejected, each with its reason; where it stands and what is next.

**When to write:** a discovery talk settles; the owner decides or changes something; before work goes to a builder.

**Keeping it true** (the owner's main worry):
- The note says what holds now. A changed decision is **rewritten where it stands**, never added underneath. The old one
  becomes one line under "Rejected", with why.
- Finished steps are removed from "next".
- At each write, read the whole note through and fix what no longer holds, not only the new part.
- At most 9,500 characters (a hook hands back 10,000, header included). Over that, cut before adding.
- When the work is finished, lasting decisions move to `decisions.md` and the note to `docs/archive/`.

## Parts to build
- A skill `notes` in `.claude/skills/` with the rules above, and a short pointer to it in `CLAUDE.md`.
- A `SessionStart` hook (matcher `compact`) that hands the session's note back.
- A `PreCompact` hook that tells the summary to keep the note's path and the reasons behind open work.
- A reminder at about 320k to bring the note up to date.
- The window set to 400k for this project only.

## Checked while building
- After a real `/compact`, the `SessionStart` hook's text came back with the note whole, and the `PreCompact`
  instructions reached the summary.
- `CLAUDE_CODE_AUTO_COMPACT_WINDOW=400000` in `.claude/settings.local.json` gives a 400k window over the user settings'
  1M (1M without it). Compaction starts a little earlier, leaving a 33k buffer.
- The reminder speaks once above 320k, tried on a made-up transcript. It estimates size from the transcript file, which
  is not a documented use and may break; without it the writing moments above still apply.

## Trial
One long design chat. Before its first compaction the owner reads the note. After it, the owner asks about an early
reason, a changed decision and something rejected. Pass: all three right and nothing stale in the note.

## Left to the builder
How a hook finds the session's note (for example the last note the transcript shows being written), script language,
wording of the skill.
