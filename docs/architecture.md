# Architecture plan

For the owner's review, 2026-12-22. Follows `docs/reviews/architecture-brief.md`. Nothing here is built, and nothing was
spent. "Measured" means I ran it on the mini PC with the existing visual test; "guess" means a starting number to tune.

## The plan in short
- **One language, TypeScript,** for the server, the page and the formats they share. C++ only on the handheld, later.
- **The server decides what happens, where and when. The page decides how it looks.** Every screen shows the same world.
- **Small stories, not single actions.** A model writes short scenes from about 30 verbs. Code checks them, plays them
  and lets them fail. Every scene may leave a mark: a moved thing, an opinion, a habit.
- **A "studio" on the server draws creatures without a screen.** Opus uses it to see what it made, the tests use it to
  find faults, and later it makes films for the handheld.
- **Two blind tests come first,** before anything big is built: can Opus write creatures as good as mine, and does a
  model beat dice?

## 1. The parts and how they talk

```mermaid
flowchart LR
  subgraph PC[Mini PC]
    World["World<br/>what happens, where, when"]
    Mind["Mind<br/>prompts, memory, money"]
    Studio["Studio<br/>draws without a screen"]
    DB[("One database file")]
  end
  Page["Home page<br/>PC and phone"]
  Models["DeepSeek: everyday<br/>Opus: new creatures"]
  Pocket["Handheld, later"]
  World <-- "out: what starts, and when<br/>back: touches, is someone watching" --> Page
  World <--> DB
  World <--> Mind
  Mind <--> Models
  World --> Studio
  Studio -- "pictures to look at" --> Mind
  Studio -. "films" .-> Pocket
  Pocket -. "what happened, as numbers" .-> World
```

**An example.** The server says: "Hush walks to the pond, sneaky, from 14:03:20 to 14:03:26." The page makes the steps,
springs, ears and glances. If you pick Hush up, the page reacts at once and tells the server, which decides what it
means and remembers it.

| Folder | What it holds |
| --- | --- |
| `shared/` | The formats: creature record, item, scene, event, place, messages. With a checker and example files for each |
| `draw/` | Creatures, items, eggs, light. Rebuilt from the visual test, file by file |
| `home/` | The page: the place, camera, touch, sound, panels |
| `world/` | The server: state, habits, playing scenes, time away, eggs, shop |
| `mind/` | What each model is asked, memory, spending |
| `studio/` | A hidden browser running the same drawing code, and the automatic checks that use it |

**Why TypeScript.** The page must be JavaScript anyway. With one language, the verbs, walking rules and record checks
exist once instead of twice. Its types also show a reader what each thing contains. Node on this machine runs it
directly with no build step, and can hand it to the browser the same way (checked). The cost: you know Python better
from Luna.

**Saved data.** One SQLite file. Every event is added and never changed: who, what, where, when, and what caused it.
Beside it are the current state, every version of every record, and a line for each model call with its cost. Copied
every night, because history is the one thing we cannot make again.

**Records are checked in three steps.** The format is right; the numbers are in range (code repairs these); the drawn
result behaves (no broken shapes, no wild parts, not too like a creature you already have).

**Connection.** The server pushes news to the page over a plain web connection that reconnects by itself and asks for
what it missed. It listens only on the home network and Tailscale.

**When a model is slow, down or out of money,** habits carry on and an egg simply takes longer. You never see an error
in the world, only on a small status page.

## 2. How the model surprises, and what stays

Three layers, so there is always life:

| Layer | Where | How often | Model |
| --- | --- | --- | --- |
| **Reflexes:** breathing, glances, flinching, springs | page | every frame | none |
| **Habits:** wander, nap, play, look for company | server | every few seconds | none |
| **Scenes:** short stories with a reason | server | every few minutes while watched | DeepSeek |

A scene looks like this:

```json
{ "who": "hush", "why": "wants the plum that Jelly is guarding",
  "beats": [
    { "do": "hide", "at": "mushrooms", "how": "sneaky" },
    { "do": "look", "at": "plum", "feel": "curious" },
    { "do": "take", "at": "plum", "how": "hasty" },
    { "do": "run",  "at": "pond", "say": "mine mine" } ],
  "leaves": { "opinion": "Jelly does not share", "about": "jelly" } }
```

**What makes it surprising instead of random**
- The model gets a **situation**, not "what next?": what it wants, who annoyed it, what lies nearby, what it did lately.
- Each creature has a **project** lasting days, such as collecting round things.
- **`how` changes the motion:** sneaky is low, slow and glancing. A word that changes nothing visible is not allowed.
- **Plans can fail.** Jelly may be holding the plum. Code decides, and the next scene has to live with it.
- The model offers three scenes, and code picks the one **least like recent ones**.
- **Calm is protected.** At most one scene every three minutes or so (guess). Some things only happen while you quietly
  watch.

Tag, hugs, arguments, giving and leap-over are built from verbs that two creatures share. The dust-ball tussle stays a
special piece.

**What stays behind**

```mermaid
flowchart LR
  Scene --> Event["Event<br/>a fact, written by code"]
  Event --> Marks["Marks in the place<br/>things moved, made, claimed"]
  Event --> Night["Night: looking back<br/>one model call each"]
  Night --> Memory["Opinions, a project,<br/>a new word or private game"]
  Memory --> Next["The next situation"]
  Marks --> Next
  Next --> Scene
```

- A creature holds about ten **opinions**, each tied to the events behind it. Unused ones fade.
- A scene that worked can become a **private game**: saved, named, and repeated or taught to others.
- **You see the evidence first,** such as a half-built pile or two creatures sulking. "What happened?" is a button.

**Feelings** are joy, energy, curiosity and affection, plus passing emotions that have a cause and wear off. Creatures
miss you and can sulk when you return. Nothing does lasting harm. An open, visible page counts as your attention; naps
are the creature's choice; long sleep is for night and absence.

**Away.** Each away day the server runs the habits quickly and makes up to three model calls, then stops after five days
(guess) and everyone sleeps. A ready egg waits for you, so you never miss a hatching.

## 3. Eggs, and how the drawing code keeps surprising

**How an egg is made**
1. Opus gets the guide, a list of who already lives here ("be unlike these"), and where and when the egg was found.
   Never anything from you.
2. It writes a record. Code checks it, and the studio draws it: standing, turning, walking, asleep, holding, six
   feelings.
3. Opus looks at the pictures, says what does not work, and revises, up to three times.
4. The studio puts the creature through every action. Then the egg is ready.

This work is done in one go, soon after the egg is found. The rest of the day is simply the egg waiting, which is better
for the story and cheaper (see Money).

One finished egg is always kept in reserve, so a bad day never spoils a hatching. Creatures you love or say goodbye to
become examples of your taste.

**How it grows.** The visual test's limit was its fixed list of parts. Three steps widen it, from cheap to costly:

| What grows | Who adds it | Why it matters |
| --- | --- | --- |
| **Drawn parts:** Opus draws an outline as points, with a material and a way to swing | Opus, as checked data | The list stops being a ceiling. Good parts are kept and can turn up again in others |
| **Poses and gestures:** a sleeping pose, a greeting, a victory wiggle, as numbers | Opus, as checked data | Each creature moves in a way of its own |
| **New body plans:** snake, swarm, two heads, many legs | a Claude session, as code | A new plan must work with every verb, so it is real work. One at a time |

**Items use the same engine:** outlines, a material, and simple properties (rolls, floats, glows, makes noise).
Creatures can invent things with no paid images at all.

**Growing up** is small steady changes to the record, chosen by code from how the creature lives. **A transformation**
is rare: Opus gets the old record and the life story, and writes what it becomes, in the same way as an egg.

## 4. Money

| Job | Model | Cost |
| --- | --- | --- |
| A scene (guess: 3,000 tokens in, 600 out) | DeepSeek's small model | about $0.0008, or $0.0016 at peak |
| An hour of watching, 20 scenes | same | 2 to 3 cents |
| A new creature, with three looks | Opus | about $0.35 with caching, $0.50 without (guess). Stopped at $1 |

- DeepSeek charges double from 8 to 11 pm our time, Sunday to Thursday, and again from 1 to 5 am on weekdays. Evenings
  still come to cents. The nightly look back runs after 5 am.
- **Worth knowing:** Claude Haiku's list price is now slightly below DeepSeek's, and your monthly credits would cover
  it. I would include it in the second blind test. Which model does which job is a setting.
- **Three locks on Opus:** the server adds up the worst case before each call and refuses if it does not fit (per
  creature, day and month). This project gets its own workspace in the Claude Console with its own spend limit. And the
  key has its own name, `PETS_CLAUDE_KEY`; without it the server refuses, and never looks for another key.
- Leave auto-reload off in the Console. Then running out of credits stops the calls instead of buying more.

**Prompt caching: where it pays.** Claude can remember the start of a request for five minutes and then charge a
twentieth of the price for it (on Opus). Storing costs a quarter extra. It only works if the start is exactly the same.

| Where | Use it? | Why |
| --- | --- | --- |
| Inside one creature's draw-look-revise loop, and a transformation's | **Yes, the main one** | Every round sends the guide, the earlier pictures and its own thinking again. Cuts the reading cost about in half, and the whole creature by about a quarter |
| Several creatures in a row, as in the first test | **Yes** | The guide is shared: about $0.05 instead of $0.48 for 24 records. The first must have started answering before the rest are sent |
| Everyday scenes | **Yes, for free** | DeepSeek does it by itself. Haiku needs it switched on, and a scene every few minutes keeps it warm. Saves a third or more, of very little |
| Between eggs on different days | No | It is forgotten after five minutes, or an hour at most. Storing it would only cost extra |
| A single question on its own, such as one odd item | No | Nothing comes back to read it |
| What Opus writes | Not possible | Only reading gets cheaper. With caching on, writing is about two thirds of a creature's cost |

What this asks of the design: put what never changes first (rules, verbs), then the creature, then memories, and the
moment itself last. Only ever add to a conversation, never edit it. Keep a creature's rounds within minutes of each
other; if drawing turns out slower than that, use the one-hour setting, which costs more to store. The spending log
records what was read from the cache, so we can see whether it works.

**There is a cheaper lane.** Claude does work that can wait for half price, usually within an hour per round. An egg can
wait, so a creature would cost about $0.24 that way, against $0.35 with caching. I would start with ordinary calls,
because improving the guide needs quick answers, and switch once the results are steady.

## 5. The handheld: does it change anything now? Yes, a little

**Films instead of live frames.** You suggested frames drawn by the server. A live stream fails offline, and drawing on
the chip means keeping a second copy of about 2,200 lines of motion code in step forever. My choice is in between: the
studio draws a few hundred short films with the real drawing code. The handheld stores them and **chooses** what to
play.

![Frames from the visual test at 240 by 240, the size of a small square screen](img/pocket-240.jpg)

- **It looks the same,** light and depth included. The picture shows real frames at handheld size.
- **It should be fast enough.** The chip's maker lists 66 frames a second for unpacking 320×240 pictures. I have not
  tried a real board.
- **It fits.** A hundred everyday films plus a week of small stories is about 550 MB at 30 frames a second. The mini PC
  would draw that in about 13 minutes (from measured speed and size). It needs a memory card.
- **It has a will of its own.** It picks by mood, time, touch and shaking. Online, it can ask for a brand-new scene.
- **The weak point is touch.** A film cannot squash exactly under your finger. If that feels dead, plan B is drawing on
  the chip.

**What this changes now:** drawing must work without a screen, at any size, with a clock we control (the studio needs
that anyway). Actions start and end in a few shared resting poses, so films join up. A creature is in one place at a
time. Event logs from the device hold numbers and fixed choices only.

**Later, in order:** a page that plays the films at 240×240; one board with a memory card, speaker and touch; travel
packs and coming home with memories; then a separate, tiny door to the internet for the device alone. The home page
stays private.

## 6. Risks, and the cheapest test of each

| Risk | Test | Good enough | When, cost |
| --- | --- | --- | --- |
| Opus's creatures are not as good as mine | Opus writes 12 blind and 12 with looking. Mixed with my 12 "untouched" ones, no labels. You sort them | You like Opus's about as often as mine | First. At most $8 |
| The model is no better than dice | 20 pairs of one-minute scenes in the existing corner: same verbs, same checks, one by model, one by dice | You pick the model 15 times or more. Luck alone does that 1 time in 50 | First. Under $1 |
| Creatures start to look alike | 30 more records, shown as black shapes | You can tell them apart | After the first test. At most $4 |
| One creature alone is dull | Ten minutes with one creature, no model | You keep watching | End of round 1. Free |
| It gets repetitive in weeks | A week of life in one night, as text. Count the repeats | Few repeats, and things worth seeing | Round 2. Under $1 |
| Slow or glitchy on your phone | The cleaned-up drawing on your phone | Smooth, no flashes | Round 1. Free |
| The handheld feels dead to touch | The film page on your phone | You want one | Before buying a board. Free |

If a first test fails, we change the plan before building on it. For records that means a better guide, or parts that
are easier to combine. For scenes it means better verbs and situations, not a bigger model.

**The cleanup list, with a head start on two of them**

| Problem | What I know | Where it is fixed |
| --- | --- | --- |
| Flailing parts | **Narrowed down:** some tails never settle, so it is their springs and not the moods. While calm, Marzipan's tail tip swings most of its body height and turns back 16 times a second (measured) | `draw/`, plus a check that a calm creature's parts come to rest |
| Glitches | **One cause found:** when the page lowers its sharpness, it shows an empty picture for one frame (measured). There may be others | `draw/` |
| Slowness | The corner's scenery, light and blur, not the creatures | `draw/`: still scenery is drawn once and reused |
| Shadows | Not looked into yet | `draw/` |
| Sleep | One pose for everyone | `draw/`: a pose for each body plan, then one per creature |
| Walking through each other | Nothing keeps them apart | `world/`: personal space, and stepping around |

Your settings become the defaults: card flip, whole face follows (a record may choose pupils only), speed 0.7.

## 7. Order of work

```mermaid
flowchart TB
  F["Formats<br/>one short session, alone"] --> D[Drawing]
  F --> W[World]
  F --> H[Home page and sound]
  T["Two blind tests<br/>using the visual test"] --> M[Mind]
  T --> S["Studio and eggs"]
  D --> R1{{"You judge: one creature, no model"}}
  W --> R1
  H --> R1
  R1 --> M
  R1 --> S
  M --> R2{{"You judge: it surprises, it remembers, an egg hatches"}}
  S --> R2
  R2 --> L["Life together"]
  R2 --> I["Items, gifts, requests, shop"]
  R2 --> G["Growing and transforming"]
  L --> P["Handheld"]
  I --> P
  G --> P
```

- **Each session owns its folders** and does not edit another's. It works on its own branch, commits as it goes, and
  merges when its part passes its checks.
- **`shared/` changes only in a small commit of its own,** with new examples. Everyone else picks that up first.
- **Nobody waits for anybody.** The page can run from a recorded day, the world from a pretend model that rolls dice.
- **No more than three sessions at once,** so you can keep up with reading.
- Each round ends with something you can watch, not a report.

| Session | First version done when |
| --- | --- |
| Formats | Every format has a checker and examples; the old code is out of the way |
| Drawing | All creatures pass the soak test, the cleanup list is done, and it runs smoothly on your phone |
| World | A simulated week runs in seconds and gives the same result twice |
| Home page and sound | You can watch, pick up, drop and follow, with babble voices |
| Mind | A week in a night reads well and stays within budget |
| Studio and eggs | Opus makes a creature from nothing to hatching, with nobody helping |

**Every game idea has a place**

| Idea | Round | Where |
| --- | --- | --- |
| One creature, fun alone; pick up and move; day and night | 1 | world, home |
| Babble voices, and speech that improves with growth | 1, then 3 | home, mind |
| Eggs: found, bought, hatched | 2, bought in 3 | studio, world |
| Memory, projects, private games, sulking and gladness | 2 | mind |
| Tag, tussle, argument, gift, hug, leap-over | 3 | world, draw |
| Baskets, making things, asking for things, display shelf | 3 | world, mind |
| Shop with a small random stock, sometimes an egg | 3 | world |
| Dirt and grooming, food as comfort | 3 | world, draw |
| Growing up, transformations | 3 | studio, mind |
| Goodbye party, and a record of who left | 3 | world, home |
| Handheld | 4 | studio, pocket |

## 8. What I keep and what I drop

**Keep:** the living drawings (rebuilt so they can be read, not copied); the card flip; the soak test; the dust-ball
tussle; time as something you pass in, so days can be replayed; from the C++ core, its rules for late events and safe
saving, as a pattern for the handheld; from Luna's bot, careful file handling, retries and replays.

**Drop from `main`** (the tag `original-painted-pipeline` keeps it all): the C++ core with its four needs, contract v1,
the simulator and its web build, the painted-parts pipeline and its tools, the painted meadow. The core's hunger,
energy, boredom and closeness are the Tamagotchi you do not want, and a film player does not need them.

## 9. Proposed changes to the project documents

**`CLAUDE.md`**
- Replace the C++ and Python decisions with: TypeScript everywhere, C++ only on the handheld.
- Replace "layered parts on springs" with living drawings, card flip, whole-face eyes, speed 0.7.
- "Code decides, the model writes" becomes "**the model proposes, code decides what happens**".
- Items: drawn by the same engine; no shape catalog, no generated art.
- Add: folder ownership; the rule for changing `shared/`; `PETS_CLAUDE_KEY`; the new test command; unattended model runs
  make checked data, never code.

**`design.md`**
- Rewrite Constraints, Architecture, Animation and look, Home backdrops, Models and budget, and Plan order from this
  plan.
- Care model: replace the four needs with the feelings above. Say that sadness is wanted and lasting harm is not.
- Interactions: verbs and scenes instead of six templates. Items: drawn, not picked from a catalog.
- Link and security: the page stays on the home network and Tailscale; only the handheld gets a door, later.
- Add the rule that watching counts as attention.
- Leave "Core mechanics and what each is for" exactly as it is.

## 10. Questions for you

1. **May the two first tests spend money?** At most $8 on Opus and $1 on scenes. You see every prompt first.
2. **Is TypeScript fine,** or is reading Python worth keeping two copies of the rules?
3. **May Haiku join the scene test** beside DeepSeek?
4. **How much of the $100 a month may the pets use?** I suggest $30.
5. **How many away days** before everyone falls asleep? I suggest five.
6. **How many creatures at once?** I suggest five at home to start.
7. **Films on the handheld:** happy to try that first?
8. **Shop:** sparks or just a small stock? I suggest stock first, and sparks only if you end up buying everything.
9. **May the old code leave `main`?** The tag keeps it.
10. **What do the glitches look like?** A screenshot from your phone would help.
