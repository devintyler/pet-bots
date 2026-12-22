# Architecture plan: brief

Plan the real app around your living drawings. **Plan only: build nothing, spend nothing.**

## Read first
`docs/design.md` (what the game is) and `docs/decisions.md` (newest facts win: read it to the end). Where either, or
`CLAUDE.md`, conflicts with this brief on technology, art or process, this brief wins. The older work is tagged
`original-painted-pipeline`; you may now read any of it.

## Starting point
- Your living drawings replace the painted-parts pipeline. Design the architecture **from scratch**; keep old pieces
  (the C++ core, its contract, the spikes) only where they earn it, and say what you drop.
- Every game idea stays: eggs, store, items and gifting, creature requests, creature-to-creature life, development and
  rare transformations. See "Core mechanics and what each is for". Do not cut or shrink them.
- Creatures have negative emotions and are sad when the owner is gone. Only lasting harm is ruled out.
- Watching counts as attention. A creature may still nap while watched; long sleep is for night and absence.
- The world keeps moving while the owner is away, up to a maximum number of days, so there are things to come back to.
  A few model calls per away day are fine.
- One owner. Another person may occasionally look on their phone on the home network; do not design for two owners.
- The browser (PC and phone) stays private (Tailscale or home network).

## Models and money
- **Opus creates each new creature.** It happens while the egg incubates, which may deliberately take a while, so it
  can render the result, look at it and revise. It runs on the owner's monthly API credits (about $100, shared with
  anything else on the key), with a hard cap in code. The server reads the key from its own variable, not
  `ANTHROPIC_API_KEY`, so Claude Code sessions never pick it up.
- Everyday interactions use DeepSeek for now; model per role is configuration.
- Unattended model runs produce validated data, never code.

## The handheld (later, but it must not be designed out)
An ESP32 device with its own internet access takes a creature along. It is a core part of the experience: efficient and
just as nice, not a cut-down toy. It may work offline for days. It cannot run the browser drawing code; frames drawn by
the server are one idea to challenge. Say whether this changes any choice now. If it does, include a future plan for it.

## Cleanup list from the visual test
Performance; shadows; some creatures' parts flail wildly; glitch artifacts (seen on PC and phone); sleep poses;
creatures passing through each other. Owner's settings: **card flip** to turn around, eyes follow with the **whole
face** (pupils only liked in some cases, perhaps per creature), speed **0.7**. Keep a few such settings in the app.

## What the plan must answer
1. The parts and how they talk: world server, browser client, creature records and their validation, saved data.
   You choose the languages; the owner reads code to learn, so keep it readable.
2. How the model drives behaviour so it surprises, and how things that happen leave traces and memories.
3. How the drawing code grows so creatures keep surprising.
4. The biggest risks and the cheapest test of each, early. Two known: whether model-written records stay as good as
   yours, and whether model-driven behaviour beats random choices in a blind test.
5. The order of work, **split by area across several sessions** (the owner's preference), with shared data formats
   agreed first and each session committing as it goes.
6. What should change in `CLAUDE.md` and `design.md` (propose; do not edit).

## Output
`docs/architecture.md`, short enough to read in one sitting, with diagrams where they help and the open questions for
the owner at the end. Commit on branch `plan/architecture`, started from the latest `origin/main`, and push. Do not
merge.
