# To do (owner's notes, collected by the design session)

## Look and controls
- Seasons are built; left for later: weather (rain, a snowstorm), and creatures that build the snowman themselves.

## World
- Things in the world that act on a creature and that it answers to (like the butterfly landing on a head).

- **To talk about (owner, 2026-12-24), no decision yet:** the world should probably be a little larger, or it will feel
  crammed with more creatures. The cave as a second place may be the answer.

## Bonds and making: left for later
- Growing up is built and off (`world.growing`). Later: speech that improves, ear shape and markings, a sign on the page when somebody has grown.
- Transformations: to be talked through with the page of ideas (`spikes/transform-ideas/`).
- Things a model has made up in a scene get no name of their own yet: code draws and names them.
- A real basket that stands in the home, instead of a button; the shelf in the glade is still empty.

## Gaps and later rounds
- Built, waiting for the owner's go for paid calls: happenings while the owner is away (`--paid away`). Bought eggs (`--paid eggs`)
  work too, if there is room at home.
- The handheld.
- Shop and care, left for later: creatures that buy something themselves; a towel; food that two share.

## At the very end
- **Reset the world to the first egg.** The owner taps and hatches it; the second pet comes the next day, the third the
  day after. Needs: a start with an empty home, three fresh finished eggs made beforehand (paid, ask first), memories
  cleared, a copy of the old world kept.
  What it takes, looked up 2026-12-23 (nothing done):
  - **A new data folder does nearly all of it.** Rename `data/` to `data-old/` (that is the copy, with everybody in it) while the
    server is stopped. World, memories, diaries, games and stories are all in there, so all of them start empty.
  - **Three eggs first:** `studio/tools/first-eggs.ts --folder NEW/studio --model ... --paid` (paid; the first three cost $0.71, cap $3).
    The nest then does the rest by itself: one egg waits at once, the next comes on the morning after each hatching.
  - **Missing: a way to start empty.** `world/main.ts` puts Steepwell into a new world. It needs an `--empty` option, a line or two.
    An empty home itself works (tested), and also the page has no trouble with it.
  - **Take along by hand:** `owner-key`, or every browser needs the owner's link again; and the settings the owner has changed, because
    a new world has the starting values.
  - **Money:** what was spent is in `spending.sqlite` and `studio/spending.jsonl` of the old folder. Copy the first one along, or the new
    folder starts at $0 for that month. The second one belongs to the old eggs: lower the limit by hand by what it holds for this month.
  - The dice for new eggs also forget what came up before, so a theme of an old creature could return.

## Order agreed (owner, 2026-12-24)
1. Shop (sparks, with a quick off switch) and care. 2. The smaller items. 3. Housekeeping. All ideas in before the owner
lives with it for a while; then the reset to the first egg; the handheld later.

## Future idea, not now
- Speech that improves as a creature grows.

