# Architecture

How the game is built, as of 2026-12-25. It follows the plan agreed on 2026-12-22, which is kept with its reasons, first cost estimates and
tests in `docs/archive/architecture-plan-2026-12-22.md`. What the game is for stands in `docs/design.md`. Details of each part
are in the README of its folder; this file only says how they fit together.

## In short
- **One language, TypeScript,** for the server, the page and the formats they share. Node and the browser run it as it is, with no build
  step. C++ only on the handheld, later.
- **The server decides what happens, where and when. The page decides how it looks.** Every screen shows the same world.
- **The model proposes, code decides what happens.** Models write data that is checked, never code.
- **Without a model, without money, without a connection, life goes on:** habits need none of them.

## The parts

```mermaid
flowchart LR
  subgraph PC[Mini PC]
    World["world/<br/>what happens, where, when"]
    Mind["mind/<br/>prompts, memory, money"]
    Studio["studio/<br/>makes creatures, draws unseen"]
    DB[("data/<br/>world, spending, eggs, copies")]
  end
  Page["home/ with draw/<br/>page on PC and phone"]
  Models["DeepSeek and Haiku: scenes, nights<br/>Opus: new creatures"]
  Pocket["Handheld, later"]
  World -- "news: what starts, and when" --> Page
  Page -- "touches, is somebody watching" --> World
  World <--> DB
  World <--> Mind
  Mind <--> Models
  Studio <--> Models
  Studio -- "finished eggs" --> World
  Pocket -. "what happened, as numbers" .-> World
```

| Folder | What it holds | State |
| --- | --- | --- |
| `shared/` | The formats: creature, item, scene, event, place, messages, settings. Each with a checker and examples | Built (`FORMAT` in `shared/messages.ts` is the number an open page checks) |
| `draw/` | Creatures, items, eggs, light, as living drawings; `creature-guide.md` | Built |
| `home/` | The page: the places, camera, touch, sound, hearts and basket, admin panel, status page | Built |
| `world/` | The server: habits, playing scenes, bonds, making things, eggs, time away, goodbyes, growing up, saving | Built |
| `mind/` | What the everyday models are asked, memory, spending | Built |
| `studio/` | A browser without a window that draws and tests what Opus writes; the store of finished eggs | Built |
| `tools/` | The small web server for pages; shapes worked out ahead for the page (`made.ts`) | Built |
| `deploy/` | Starts the home by itself after a reboot | Installed: the user unit `pets-home` |
| `spikes/`, `art/` | Tests and pictures from before. Read them, do not import from them | Kept as a record |

**Two examples**
- *A walk.* The server says: from 14:03:20 to 14:03:26 this one walks to the pond, sneaky. The page makes the steps, springs, ears and
  glances. If you pick it up, the page reacts at once and tells the server, which decides what that means and remembers it.
- *A scene.* The server hands `mind/` a situation: who is there, what they want, what lies about, what happened lately. A model answers
  with a short scene made of the 32 verbs in `shared/verbs.ts`. Code throws out what is impossible and plays the rest beat by beat. If
  the plum is held too tightly, that step fails.

## Who writes what

| Job | Asked first | Backup | Switched on by |
| --- | --- | --- | --- |
| Everyday scenes, while somebody watches | DeepSeek, thinking low, one scene for each question | Haiku | `--paid scenes` |
| Looking back at night: opinions, a project, own words, games, a diary line | Haiku | DeepSeek | `--paid scenes` |
| Bigger stories while the owner is away, at most 5 calls in 24 hours | as for scenes | as for scenes | `--paid away` |
| What somebody wishes for, at most 3 calls in 24 hours | as for scenes | none | `--paid wishes` |
| New creatures | Opus | none | `--paid eggs` |
| Transformations | Opus | none | `--paid forms` |
| Talking at nine hearts, at most 1000 lines a day | Haiku | none | `--paid talk` |
| Why a creature takes the colour of its room, once for each, at most 6 calls in 24 hours | Haiku | none: plain words of the game's own | `--paid rooms` (**not switched on**; the prompt waits for the owner) |

- Without a word, that job makes no paid call. `--paid away` and `--paid wishes` need `--paid scenes`. **The running game has all but `rooms`.**
- Which model does which job is a setting in the admin panel. Exact models and prices are in `mind/models.ts`.
- **Backup:** after two bad answers the job goes to the backup; after three such jobs in ten the first model rests for an hour. "Bad" means no
  answer, or one that cannot be played. Code cannot tell a dull one.
- **Prompts** are written down in `mind/PROMPTS.md` and `studio/PROMPTS.md`, made from the code that sends them.

**Money**
- Before each call the most it could cost is set aside, and must fit under the day and the month. If not, nobody is asked, the backup included.
- Start values: $30 a month, $3 a day, $1 for one creature. They are kept in the saved world and never follow the code.
- What was spent is written down outside the saved world (`data/spending.sqlite`, and `data/studio/` for creatures), so putting back a copy
  forgets nothing.
- The keys are in `.env`, under names of their own (`PETS_CLAUDE_KEY`, `DEEPSEEK_API_KEY`). The outer lock is a spend limit in the Claude Console, with auto-reload
  off; nobody has checked from here that it is set.
- **Seen so far:** the first three creatures cost $0.71 together. A two-day trial of scenes came to about $2.6 a month at that rate of watching, with the
  models as they were then set. The running game spent $0.14 on scenes, stories, wishes and nights in its first two and a half days (to 2026-12-25).

## Creatures
A creature is a **record**: words and numbers that `draw/` turns into a drawing. Nothing is painted.
1. Code rolls dice for a starting point, so that Opus does not drift to its favourites.
2. Opus writes a record. Code checks the format, repairs the numbers, draws it and puts it through every movement (the soak test).
3. Opus looks at the pictures and changes the record, at most three times. A last look only chooses.
4. The egg waits in store. **Nobody hatches who was not looked at;** the checker refuses such a file.

Growing up (on, and a switch turns it off) is code only. It changes numbers and small things that cannot hide a face, always worked out from the record
the creature hatched with.

## Saving, starting, connecting
- **One SQLite file** for the world. Events are only ever added. State and events are saved together or not at all.
- **Copies:** every night (the last 14), and before new code starts on the world (the last 5). `node world/tools/restore.ts` puts one back. All of them are
  on the same disk; a copy elsewhere is still open.
- **One server for each `data/`.** A second start is refused.
- **Time is passed in,** so the same start and the same touches give the same week. Missed time is worked out at the start.
- **News** goes to the page over a plain web connection that reconnects by itself. The server listens only on the addresses it is given:
  the home address, and with `--also` the Tailscale one (tailnet only).
- **The owner's link** makes a browser the owner's, once, and so does the short password. Everybody else may look.

## Rules between the parts
- Each session owns its folders and does not edit another's. It works on a branch, commits as it goes, and merges when its part passes.
- `shared/` changes only in a small commit of its own, with examples. A field that may be left out harms nobody; if an old page could
  no longer follow, raise `FORMAT` in `shared/messages.ts`.
- `world/` knows nothing about pixels, `draw/` never decides what happens, and only `mind/` and `studio/` ask models.
- What the owner may want to adjust is a setting (`shared/settings.ts`) and appears in the admin panel by itself. Not there on purpose: keys, exact
  model names, and the limits that protect the drawing and the saved data.

## The handheld: an idea to test, not a decision
It has to be efficient and just as nice, with its own will, and work offline for days. Three ways to draw on it:

| Way | Good | Weak |
| --- | --- | --- |
| **A. Films made ahead** by the studio, chosen on the device | Looks exactly the same. Should be easy on the chip. Works offline | **Could feel canned:** the same clips come back. Cannot squash exactly under your finger |
| **B. Drawn on the chip** | Never repeats, answers your finger | A second copy of the motion code to keep in step. The look must be simplified. Not tried |
| **C. Live frames from the server** | The same, and never repeats | Nothing without a connection. Uses the radio all the time |

They can be mixed: films or chip drawing offline, live frames when connected.

![Frames from the visual test at 240 by 240, the size of a small square screen](img/pocket-240.jpg)

- **The test, before any board is bought:** two pages at 240×240 on the owner's phone with the same creature, one playing films, the other drawn live. Use each
  for a few days. If films feel canned beside the live one, they lose. It is free, and can come at any time.
- **What keeps all three open:** drawing works without a screen and at any size, `draw/motion/` works out movement without drawing anything, a
  creature is in one place at a time, and event logs hold numbers and fixed choices only.
- **Then, in order:** one board with a memory card, speaker and touch; travelling and coming home with memories; a separate, tiny door to
  the internet for the device alone.

## Order of work
Done: formats, drawing, world, home page and sound; mind, studio and eggs; making things, baskets, wishes, bonds, stories
while away, goodbyes, the cave and seasons, growing up; the shop and care; transformations and the wardrobe; the smaller items;
speed on the phone; signing in with a password.
1. **Now:** what the owner picks from the review of 2026-12-25 (`docs/reviews/2026-12-25-fable.md`), and the extras in `docs/backlog.md`.
2. Housekeeping.
3. The owner lives with it for a while. Then the reset to the first egg.
4. The handheld.

## Known weak spots
From the checkup of 2026-12-24 (`docs/reviews/2026-12-24-checkup.md`) and the review of 2026-12-25 (`docs/reviews/2026-12-25-fable.md`), and
still open. The list is in `docs/backlog.md`.
- The running game uses the files of the main checkout, so a merge changes the page at once and the server only at its restart.
- Copies of the world are on the same disk as the world, and that disk is nearly full.
- A scene is asked for by a timer and takes about half a minute to arrive, so a short visit sees none, and an answer that arrives
  after the owner has gone is paid for and thrown away (the review, part 2).
