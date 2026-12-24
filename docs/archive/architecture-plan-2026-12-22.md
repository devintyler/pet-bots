# Architecture plan

Agreed with the owner's changes, 2026-12-22 (their answers are in `docs/decisions.md`). Follows
`docs/reviews/architecture-brief.md`. Nothing here is built, and nothing was spent. "Measured" means I ran it on the
mini PC with the existing visual test; "guess" means a starting number to tune.

## The plan in short
- **One language, TypeScript,** for the server, the page and the formats they share. C++ only on the handheld, later.
- **The server decides what happens, where and when. The page decides how it looks.** Every screen shows the same world.
- **Small stories, not single actions.** A model writes short scenes from about 30 verbs. Code checks them, plays them
  and lets them fail. Every scene may leave a mark: a moved thing, an opinion, a habit.
- **A "studio" on the server draws creatures without a screen.** Opus uses it to see what it made, the tests use it to
  find faults, and it can make films for the handheld if we go that way.
- **Three creatures to start, one new egg a day.** What you may want to adjust is in an admin panel.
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
  Studio -. "films, if the test goes well" .-> Pocket
  Pocket -. "what happened, as numbers" .-> World
```

**An example.** The server says: "Hush walks to the pond, sneaky, from 14:03:20 to 14:03:26." The page makes the steps,
springs, ears and glances. If you pick Hush up, the page reacts at once and tells the server, which decides what it
means and remembers it.

| Folder | What it holds |
| --- | --- |
| `shared/` | The formats: creature record, item, scene, event, place, messages. With a checker and example files for each |
| `draw/` | Creatures, items, eggs, light. Rebuilt from the visual test, file by file |
| `home/` | The page: the place, camera, touch, sound, shop and baskets, the admin panel |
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

**Away.** Each away day the server runs the habits quickly and makes up to three model calls, then stops after three
days (adjustable) and everyone sleeps. A ready egg waits for you, so you never miss a hatching.

## 3. Eggs, and how the drawing code keeps surprising

**How an egg is made**
1. Code rolls dice for a starting point, such as a place, a material and an odd word. Asked the same question every
   time, a model drifts to its favourites; the dice keep eggs truly random.
2. Opus gets the guide, the dice, where the egg was found, and a list of who lives here, so that no egg is a repeat.
   Nothing you like, dislike or do is passed on.
3. It writes a record. Code checks it, and the studio draws it: standing, turning, walking, asleep, holding, six
   feelings.
4. Opus looks at the pictures, says what does not work, and revises, up to three times.
5. The studio puts the creature through every action. Then the egg is ready.

This is done in one go, soon after the egg is found. The rest of the time the egg simply waits, which is better for the
story and cheaper (see Money). If you do not like who comes out, you say goodbye. That is your only say in it.

**The first three days.** One egg is waiting when you first open the page, and hatches that day. A second egg is found
the next day and a third the day after. All three are made before you start, so none can be late. If you skip a day, the
egg waits for you, and the next one comes the day after it hatches. The first creature therefore has a day alone with
you, as the design wants.

**After that,** one finished egg is always kept in reserve, so a bad day at the model's end never spoils a hatching. The
home holds three creatures at first (adjustable). When it is full, a found or bought egg rests in the nest until you
raise the number or someone leaves. It never spoils, and nothing nags.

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
  it. It joins the second blind test. Which model does which job is a setting.
- **Three locks on Opus:** the server adds up the worst case before each call and refuses if it does not fit (per
  creature, day and month). The month starts at $30. This project gets its own workspace in the Claude Console with its
  own spend limit, set a little higher as the outer lock. And the key has its own name, `PETS_CLAUDE_KEY`; without it
  the server refuses, and never looks for another key.
- $30 pays for about 80 new creatures at my guess, so the first three cost about $1. DeepSeek is paid separately.
- Leave auto-reload off in the Console. Then running out of credits stops the calls instead of buying more.

**Prompt caching.** Claude can remember the start of a request for five minutes and charge a twentieth for rereading it.
Storing costs a quarter extra, and the start must be exactly the same.
- **Helps most inside one creature's draw-look-revise loop,** and a transformation's. Every round resends the guide, the
  earlier pictures and its own thinking. It halves the reading cost and saves about a quarter overall.
- **Helps when several creatures are made in a row,** as in the first test. The guide costs about $0.05 instead of $0.48
  over 24 records, if the first has begun answering before the rest are sent.
- **Helps a little in everyday scenes.** DeepSeek does it by itself; Haiku needs it switched on.
- **Does not help** between eggs on different days, for single questions, or for what Opus writes, which is about two
  thirds of a creature's cost.
- **So:** fixed rules come first, then the creature, then memories, and the moment last. Conversations are only added
  to, never edited. A creature's rounds stay within minutes of each other. The spending log shows what the cache saved.

**A cheaper lane:** Claude does work that can wait for half price, usually within an hour per round. A creature would
cost about $0.24 that way. I would switch to it once the guide is settled; until then quick answers matter more.

**The admin panel** is a page of its own, on the home network and Tailscale only. Every change is logged and takes
effect at once. The settings are plain data, so asking Claude to change one works too.

| Group | What you can adjust | Starts at (my guesses, except what you set) |
| --- | --- | --- |
| Money | Monthly budget; the stop per creature and per day; spent so far; **pause all model calls** | $30, $1, $3 |
| Models | Which model does which job | DeepSeek, Opus for creatures |
| World | Creatures at home; away days; hours of night; days between found eggs | 3; 3; 11 pm to 7 am; about 7 |
| Pace | How often scenes happen; how much calm between them; how much they talk | one per 3 minutes |
| Feel | Speed; turning; eyes that follow; softness; blur; sound volume | 0.7; card flip; whole face; 1.0 |
| Health | Last backup, model errors, eggs in reserve | |

Kept out on purpose: the keys, and the limits that protect the drawing and the saved data. A budget above the Console's
limit does nothing until you raise that by hand.

## 5. The handheld: an idea to test, not a decision

It has to be efficient and just as nice, with its own will, and work offline for days. Three ways to draw on it:

| Way | Good | Weak |
| --- | --- | --- |
| **A. Films made ahead** by the studio, chosen on the device | Looks exactly the same. Should be easy on the chip. Works offline | **Could feel canned:** the same clips come back. Cannot squash exactly under your finger |
| **B. Drawn on the chip** | Never repeats, answers your finger | A second copy of about 2,200 lines of motion code to keep in step. The look must be simplified. Not tried |
| **C. Live frames from the server** | The same, and never repeats | Nothing without a connection. Uses the radio all the time |

They can be mixed: films or chip drawing offline, live frames when connected.

![Frames from the visual test at 240 by 240, the size of a small square screen](../img/pocket-240.jpg)

**What I know about films.** The picture shows real frames at handheld size, and they keep their charm. The chip's maker
lists 66 frames a second for unpacking 320×240 pictures; I have not tried a real board. A hundred everyday films plus a
week of small stories is about 550 MB at 30 frames a second, so it needs a memory card. The mini PC would draw that in
about 13 minutes (from measured speed and size).

**The test, before any board is bought.** Two pages at 240×240 on your phone, with the same creature: one plays films,
the other is drawn live, as B or C would be. Use each for a few days. If films feel canned beside the live one, they
lose. Against sameness, films would be short pieces that join in many orders, with new ones arriving whenever it has
internet. If that is not enough, we try B on one cheap board.

**What changes now, and keeps all three open:** drawing must work without a screen, at any size, with a clock we control
(the studio needs that anyway). The code that works out motion stays separate from the code that paints, so either could
move to the chip. Actions start and end in a few shared resting poses. A creature is in one place at a time. Event logs
from the device hold numbers and fixed choices only.

**Later, in order:** the test; one board with a memory card, speaker and touch; travel and coming home with memories;
then a separate, tiny door to the internet for the device alone. The home page stays private.

## 6. Risks, and the cheapest test of each

| Risk | Test | Good enough | When, cost |
| --- | --- | --- | --- |
| Opus's creatures are not as good as mine | Opus writes 12 blind and 12 with looking. Mixed with my 12 "untouched" ones, no labels. You sort them | You like Opus's about as often as mine | First. At most $8 |
| The model is no better than dice | 20 pairs of one-minute scenes in the existing corner: same verbs, same checks, one by model, one by dice | You pick the model 15 times or more. Luck alone does that 1 time in 50 | First. Under $1 |
| Creatures start to look alike | 30 more records, shown as black shapes | You can tell them apart | After the first test. At most $4 |
| One creature alone is dull | Ten minutes with one creature, no model | You keep watching | End of round 1. Free |
| It gets repetitive in weeks | A week of life in one night, as text. Count the repeats | Few repeats, and things worth seeing | Round 2. Under $1 |
| Slow or glitchy on your phone | The cleaned-up drawing on your phone | Smooth, no flashes | Round 1. Free |
| Handheld films feel canned, or dead to touch | Films and live drawing side by side on your phone, for a few days | You do not miss the live one | Before buying a board. Free |

If a first test fails, we change the plan before building on it: a better guide or easier parts for records, better
verbs and situations for scenes.

**The cleanup list.** I tried fixes for the black shapes and the flapping in a temporary copy, and both worked. The
visual test itself is unchanged.

| Problem | What I know | What to do |
| --- | --- | --- |
| Black shapes for an instant | **Cause found.** They are dust puffs. On its last frame a puff can step past the end of its life, which gives it an impossible opacity, and it is drawn black. The blur and glow do not spread it. In 1,500 busy frames: 98 bad ones on the Eggs page, 22 in the corner. With one line changed: none. This fits what you describe, but only you can say it is the same thing | Fix it in `draw/`, and let the soak test look for impossible pixels |
| A blank picture for one frame | A separate fault: it happens when the page lowers its own sharpness on a slow machine | Redraw at once after the change |
| Ears, tails and hats flapping | **Cause found.** Their joints have too little damping, and each joint exaggerates the one before it, so glances and small head movements ring on for seconds and become flapping. On calm creatures, ear tips typically stray 29 degrees from their middle position and tails 37. With firmer damping: 8 and 10 | Firmer joints, with a slider so you choose how springy. A check that a calm creature's parts come to rest |
| Slowness | The corner's scenery, light and blur, not the creatures | Draw still scenery once and reuse it |
| Shadows | Not looked into yet | `draw/` |
| Sleep | One pose for everyone | A pose for each body plan, then one per creature |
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
  M --> R2{{"You judge: the first three days, three eggs"}}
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
| World | A simulated week runs in seconds and gives the same result twice; two creatures can meet, look, follow and play side by side |
| Home page and sound | You can watch, pick up, drop and follow, with babble voices; the admin panel has its first settings |
| Mind | A week in a night reads well and stays within budget |
| Studio and eggs | Opus makes three creatures from nothing to hatching, with nobody helping |

Three creatures live together by the end of round 2, so simple company belongs in round 1. The big shared moments, such
as hugs and tussles, come in round 3.

**Every game idea has a place**

| Idea | Round | Where |
| --- | --- | --- |
| One creature, fun alone; pick up and move; day and night | 1 | world, home |
| Babble voices, and speech that improves with growth | 1, then 3 | home, mind |
| Eggs: one a day for three days, then found or bought | 2, bought in 3 | studio, world |
| Memory, projects, private games, sulking and gladness | 2 | mind |
| Tag, tussle, argument, gift, hug, leap-over | 3 | world, draw |
| Baskets, making things, asking for things, display shelf | 3 | world, mind |
| Shop with a small random stock, sometimes an egg; no sparks yet | 3 | world |
| Dirt and grooming, food as comfort | 3 | world, draw |
| Growing up, transformations | 3 | studio, mind |
| Goodbye party, and a record of who left | 3 | world, home |
| Handheld | 4, its test can come any time after 1 | studio, pocket |

## 8. What I keep and what I drop

**Keep:** the living drawings (rebuilt so they can be read, not copied), the card flip, the soak test and the dust-ball
tussle. Also time as something you pass in, so days can be replayed; the C++ core's rules for late events and safe
saving, as a pattern; and careful file handling, retries and replays from Luna's bot.

**Drop from `main`** (agreed; the tag `original-painted-pipeline` keeps it all): the C++ core with its four needs,
contract v1, the simulator and its web build, the painted-parts pipeline and its tools, and the painted meadow.

## 9. Proposed changes to the project documents

**`CLAUDE.md`:** TypeScript everywhere, C++ only on the handheld. Living drawings, card flip, whole-face eyes, speed
0.7. "**The model proposes, code decides what happens.**" Items drawn by the same engine, no generated art. Add folder
ownership, the rule for changing `shared/`, `PETS_CLAUDE_KEY`, the new test command, adjustable numbers in the admin
panel, and "unattended model runs make checked data, never code".

**`design.md`:**
- Rewrite Constraints, Architecture, Animation and look, Home backdrops, Models and budget, and Plan order from this
  plan.
- Care model: feelings instead of four needs. Sadness is wanted, lasting harm is not, watching counts as attention.
- Interactions: verbs and scenes instead of six templates. Items: drawn, not picked from a catalog.
- Starting alone and Roster: three eggs on the first three days, three creatures at home to start.
- Link and security: the page stays on the home network and Tailscale. Handheld: three ways to draw, to be tested.
- "Core mechanics and what each is for" stays as it is, except that eggs come one a day at first.

## 10. Decided, and still open

**Decided:** TypeScript; old code leaves `main`; Haiku joins the scene test; a shop with limited stock and no sparks
yet; $30 a month; three away days; three creatures to start, one a day; eggs are random.

**Still open**
1. **May the two first tests run?** At most $8 on Opus and $1 on scenes. This needs your clear yes, after you have seen
   every prompt.
2. **When the home is full,** may an egg rest in the nest until you make room or raise the number? That is my
   suggestion.
3. **How should the handheld draw?** The test on your phone answers this.
