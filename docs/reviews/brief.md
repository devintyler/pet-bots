# Outside review: brief

You are reviewing this project from outside. The owner wants to know whether you see something they and their design
partner missed, or a better or cheaper way to get what they want. Disagreeing is useful; so is saying "this part is
right" briefly. Another model is doing the same review separately: do not fetch or read other `review/*` branches.

## Rules
- Read and write only. No product code, no paid API or image calls, no changes to other files.
- Never read `xfriend_data/` or `.env`.
- Work in two parts, in order. **Do not open `docs/design.md`, `docs/decisions.md`, `docs/superpowers/`, `spikes/` or
  `art/` until Part 1 is committed.** `CLAUDE.md` is already in your context: treat its "settled decisions" as the
  current team's choices, not as requirements.

## What the owner wants
A game-like home for digital creatures that feel real, individual and full of personality. They live in a place, play,
fight, talk and make things with each other, develop over time, and surprise the owner. The owner opens it and is wowed:
by the unpredictability (a language model choosing what they do and say) and by the polish: squishy, lively animation
and a cozy place full of life. They can take one creature with them on a small handheld device.

Touchstones (none weighted heavily): Animal Crossing's living world, Sonic Adventure 2's Chao Garden.

**Goals:** a world that runs itself, gains from attention and is never harmed by absence; spontaneity inside a reliable
animation system; creature-to-creature life, personal development, rare transformations; starts with ONE creature that
is fun to watch alone; reachable in a browser from anywhere; the handheld works offline for days and syncs back.

**Failures, even if it technically works:** feels like every other Tamagotchi (few buttons, canned interactions,
demanding care); a responsibility (guilt, death, punishment for absence); animation like a phone-game ad (still
pictures pushed around by tweens); money burning while nobody is looking.

**Fixed:** a private home project, not a service for the public; no death or punishment; capped spend, and paid generation only with the
owner's go; invented creature sounds, no recorded or spoken voices.

**Being considered, not decided (owner, 2026-12-22):** a second owner, someone the owner knows, on the same home
network, sharing the same world. Each would act as an owner with a separate inventory, and creatures would recognize
each of them individually. Nothing beyond that is thought through. In both parts, say what this would take, what should
be designed in now, what can wait, and which questions the owner should answer.

**Context:** the server runs on the owner's Linux mini PC. The work is built by Claude sessions; the owner reviews code
to learn and judges look and feel by eye. It is a hobby project, so effort and money both matter.

## Part 1: your own approach (before reading ours)
How would you build this? Cover what makes or breaks it, the architecture and technology, the art and animation
pipeline, how the model drives behaviour without feeling canned or costing much, the handheld, and what you would build
first to learn the most. About 1,200 words. Commit it.

## Part 2: review of ours
Now read the docs, the spikes and the art (run the spikes and look at them if you can). Then say:
1. What you would change, most important first: what, why it matters to a goal above, and the cost of changing now.
2. What we missed: risks, unasked questions, ideas that would make it more surprising or alive.
3. What to stop doing or cut.
4. What is right and should not be touched.
Mark what you checked yourself and what you are inferring. About 1,500 words; do not rewrite Part 1 to match what you
found, but say where reading ours changed your mind.

## Output
One file, `docs/reviews/2026-12-<day>-<opus|fable>.md`, committed on branch `review/<opus|fable>` and pushed. Do not
merge it into `main`. End your last message with your three most important points.
