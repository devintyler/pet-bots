# To do

What is left, in the order agreed with the owner on 2026-12-24. What a thing is for stands in `docs/design.md`; where things stand now, in
`docs/decisions.md`. The list before it was tidied is in `docs/archive/backlog-2026-12-24.md`.

## 1. Now
- **Shop and care** (`build/shop`): built, waits to be merged and looked at.
- **Transformations and wardrobe** (`build/forms`): built. The owner looks at the preview, then it is merged, and `--paid forms` and `--paid eggs` are switched
  on together.

## 2. Smaller items
**Asked for by the owner, 2026-12-25 (next)**
- Creatures make far too much: 1 to 2 things a day each, fewer drawings; the row of new things top left must show that there is more.
- A spare egg for the shop; the tussle as a dust ball; eggs that creatures find.
- Then a review of the whole game by a strong model (code, speed, prompts and memory, what keeps it fun, variety).

**Saved for later at the owner's request: bring these up again**
- The leap over somebody. About a day of incubation for an egg. Big moments first when money runs low.
- Shared food, a towel after the bath, creatures that buy things. Ear shapes, markings, and a sign that somebody has grown.
**World**
- More things in the world that act on a creature: there are now weather, gusts, falling leaves and snow, soap bubbles and a snowman (branch of
  the smaller items). Further ideas are welcome.
- **To talk about, no decision yet:** the world should probably be a little larger, or it will feel crammed with more creatures. The cave as a
  second place may be the answer.

**Things and baskets**
- Shop and care, left for later: creatures that buy something themselves, a towel after the bath, food that two share.

**Growing up** (built, and off until the owner turns it on)
- Ear shape and markings; a sign on the page when somebody has grown.

**In the design and not built** (found 2026-12-24 while the documents were brought up to date; the owner has not said when)
- The tussle as a comic dust ball, and the leap over somebody.
- An egg that a creature finds, or that comes from an event. Today it simply lies in the nest.
- About a day of incubation before an egg can be opened. Today it can be tapped at once.
- When money runs low, big moments (hatching, transformations) go before everyday scenes.

## 3. Housekeeping
From `docs/reviews/2026-12-24-checkup.md`, which explains each; the number is its part there. Still open:

**Money and safety**
- A slow DeepSeek uses up the day's money on paper (3.3). Left as it is: changing it changes how the money lock counts. For the owner to decide.
- Check that the spend limit in the Claude Console is set (3). Only the owner can.
- The owner's cookie is the key itself, and other pages on the same address get to see it (4). A new key is made by deleting `data/owner-key`. A
  cookie of its own would not help much: whoever receives it can still use it.

**The saved world**
- Copies are on the same disk as the world, and that disk is nearly full (2.4). A copy that fails is now tried again every hour. Where else to put
  them is the owner's to say.
- The running game uses the files of the main checkout; one of its own would be safer (2.5).

**Speed**
- New creatures and items are not covered by the shapes made ahead, so a phone can still hitch when one appears.

**Code**
- Hard to read: `draw/stage.ts`, `world/ideas.ts`, `world/making.ts`, `perform` in `world/acts.ts`, `world/server.ts` (6).
- Dead or double: `home/stand-in.ts`, three unused functions, two money logs, two `readKey` and `CallFailed`, the price of Opus in two places, a full path in
  `studio/limits.ts` (7).
- `art/` (23 MB) belongs to the art that was set aside; the tag keeps it (7).
- No test opens the page in a browser (8).

**Documents in the folders** (each belongs to its folder's session)
- `shared/README.md` and a comment in `shared/settings.ts` say that Haiku writes everyday scenes first. It is DeepSeek.
- `mind/README.md`, `studio/README.md` and `studio/PROMPTS.md` say that no real model was asked yet, and `mind/PROMPTS.md` that away stories were not tried and that Haiku is asked first.
- Comments in `world/server.ts` and `mind/mind.ts` still say three away calls a day. It is five.
- `spikes/transform-ideas/README.md` says that the paid run never happened. It did ($1.31 of $3).

## 4. At the very end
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

## 5. Later
- **The handheld.** First the free test on the owner's phone: films beside live drawing (`docs/architecture.md`).
- Speech that improves as a creature grows: a future idea, not now.
- A cottage yard as another place.
- Talking with a pet, it seeing you, it calling you, a physical pet button.

