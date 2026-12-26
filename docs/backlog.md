# To do

What is left, in the order agreed with the owner on 2026-12-24. What a thing is for stands in `docs/design.md`; where things stand now, in
`docs/decisions.md`. The list before it was tidied is in `docs/archive/backlog-2026-12-24.md`.

## 1. Now
- **The review of 2026-12-25** (`docs/reviews/2026-12-25-fable.md`): the owner reads it and picks. Its order, short:
  1. Ask for a scene when the owner arrives, keep an answer that is paid for, tidy "Just before" in the prompt.
  2. A blind trial: which model and how much thinking for scenes (under 10 cents; needs the owner's go).
  3. Speed: what the owner's phone says (rows C to G of part 1).
  4. Memory: impressions apart from beliefs; its own words, its project and what it likes reach the habits; a life book with a slow layer.
  5. More to say and to make where the review shows it thin. Later: skills over weeks, rare days, wishes in steps, a home that keeps marks.

- **The plan of 2026-12-26** (`docs/plan-2026-12-26.md`): six rounds built from the ideas the owner chose. Waiting for the owner's answers to its
  questions (part 8), the phone measurement for a world with more parts (part 4), and the go for its prompts and trials (part 6).
- **From the ideas of 2026-12-26, not chosen yet and not dropped** (`docs/reviews/2026-12-26-ideas.md`): see it again and the album (1c); one small
  question a day (2b); drawing them something (2d); something they want for a week (4c); the show (4e); a screen of its own (7a); one picture
  when something happened (7b); somebody else is looking (7c). The weather at your window (3f) was declined.

## 2. Smaller items
**Asked for by the owner, 2026-12-25 (next)**
- The tussle as a dust ball; eggs that creatures find.

**Saved for later at the owner's request: bring these up again**
- The leap over somebody. About a day of incubation for an egg. Big moments (hatching, transformations) first when money runs low.
- Shared food, a towel after the bath, creatures that buy things. Ear shapes and markings.

**World**
- More things in the world that act on a creature: there are weather, gusts, falling leaves and snow, soap bubbles and a snowman.
  Further ideas are welcome.
- **To talk about, no decision yet:** the world should probably be a little larger, or it will feel crammed with more creatures. The cave as a
  second place may be the answer. (The review, part 3, says: yes, and let it arrive as an event.)

## 3. Housekeeping
From `docs/reviews/2026-12-24-checkup.md` (the number is its part there) and the review of 2026-12-25. Still open:

**Money and safety**
- A slow DeepSeek uses up the day's money on paper (3.3). Left as it is: changing it changes how the money lock counts. For the owner to decide.
- Check that the spend limit in the Claude Console is set (3). Only the owner can.
- The owner's cookie is the key itself, and other pages on the same address get to see it (4). A new key: "Sign out every other browser" in
  the admin panel.
- Changing the password does not ask for the current one.

**The saved world**
- Copies are on the same disk as the world, and that disk is nearly full (2.4). They are to go to Backblaze; nothing is set up yet.
- The running game uses the files of the main checkout; one of its own would be safer (2.5).
- The log grows by about 3,000 events a day, more than a third of them bare feelings. Thin them, or write fewer down.

**Speed**
- New creatures and items are not covered by the shapes made ahead, so a phone can still hitch when one appears.

**Code**
- `draw/stage.ts` is long, and its parts share private state. Water, leaving and portraits could become helpers of their own: half a day, with
  the owner looking at stills afterwards.
- Two money logs (`mind/money.ts`, `studio/money.ts`). They count each other and a test holds them together. One log would change how the
  locks count: for the owner to decide.
- `art/` (23 MB) belongs to the art that was set aside; the tag keeps it (7).
- No test opens the page in a browser (8).
- The status page says nothing about the memory: whether last night's look back worked, and what was refused.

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

