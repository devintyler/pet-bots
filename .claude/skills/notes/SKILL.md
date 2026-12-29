---
name: notes
description: Use when a discovery talk settles, the owner decides or changes something, work is about to go to a builder, a reminder says the context is large, or when taking over work that has a note.
---

# Working notes

A note keeps the thinking behind one piece of work, so that it survives compaction and a change of session. It is not a
list of asks (`docs/fixes.md`, `docs/backlog.md`) or the record of what holds for the whole game (`docs/decisions.md`).

One per piece of work, not per session: `docs/notes/<topic>.md`. Any work longer than a quick task gets one. **Write it
with the Write or Edit tool, never with a shell command,** or the hooks cannot find it. To take over work, read its note
first. Your own words: no quotes, no real names. Commit it with the work.

## Parts
```
# <topic>
## Why            what the owner is after, and what prompted it
## Learned        what the talk and the code showed
## Decisions      each with its reason
## Rejected       one line each, with why, so it is not tried again
## Where it stands   now, and what is next
```

## When to write
A discovery talk settles; the owner decides or changes something; before work goes to a builder. While the thing is
fresh, not at the end.

## Keeping it true
- The note says **what holds now**. A changed decision is **rewritten where it stands**, never added underneath. The old
  one becomes a line under "Rejected", with why.
- Finished steps come out of "what is next".
- **At each write, read the whole note and fix what no longer holds,** not only the new part.
- **At most 9,500 characters** (more cannot be handed back after compaction). Over that, cut before adding.
- When the work is finished, lasting decisions move to `docs/decisions.md` and the note to `docs/archive/`.
