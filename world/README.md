# world: the server

Decides what happens, where and when, and remembers it. Built by the **world** session (`docs/briefs/world.md`).

**Owns**
- The state of the home: creatures, things, eggs, feelings, the time of day, time away.
- Habits, playing scenes, who is in whose way.
- The saved data: one SQLite file in `data/` (not in git), with events that are only ever added, and its nightly copy.
- The web server: `/news`, `/tell`, `/settings`, `/health`, and the files of the page through `tools/serve.ts`.
- `world/dice/`: the pretend model that writes scenes with dice.

**Uses:** the places in `home/places/`, and later scenes from `mind/` and creature files from `studio/`.

**Must not touch**
- `draw/`, `home/`, `mind/`, `studio/`. It knows nothing about pixels, springs or three.js.
- No model is called from here. Whoever writes scenes is handed in: today the dice, later `mind/`.
- It lets no creature in that does not pass `CreatureFile`: one that nobody has looked at has no place here.
- It listens on the one address it is given, never on all of them.

## How it works

```
  clock, page  ->  server.ts  ->  run.ts: advance(life, until)  ->  news for the page, events for the log
```

Everything under `run.ts` is rules only: no clock, no network, no files. Its dice are part of the saved world, so the same
start and the same touches always give the same week.

| File | What it does |
| --- | --- |
| `state.ts` | Everything the world knows, as plain data, and how a new world begins |
| `life.ts` | The world at work: tells news, notes events, and answers "where is it now?" |
| `run.ts` | Lets time pass: whatever is due next happens next |
| `habits.ts` | A creature's turn: go on with the plan, answer, greet, sleep, or think of something new |
| `ideas.ts` | **What they may take into their heads.** The place to read first, and to add to |
| `visitors.ts` | Butterflies, fireflies, a frog: who comes by, where it flies, when it lands on somebody |
| `words.ts` | What they mutter without a model, and how it is made imperfect |
| `acts.ts` | One step becomes an act: the way there, the times, what changes hands, what the other one does |
| `walk.ts` | Finding the way, around blocks and people |
| `owner.ts` | What your touches mean |
| `scenes.ts` | A situation goes out, a scene comes in and is played, beat by beat |
| `dice/roll.ts` | Writes scenes with dice |
| `tell.ts` | Events as sentences, for "What happened?" |
| `store.ts`, `door.ts`, `server.ts`, `main.ts` | Saving; who may come in; the server; starting it |

**An idea** is a small intention with an end: `study` looks at a thing, sniffs at it, says something and nods. How much a
creature feels like it depends on its mood, its `mind`, its own taste (rolled once and kept), and how long ago it last did
it. After something lively, calm ideas win. One idea at a time is a **running story** that lasts a day or so: collecting
things in one spot, taking a rock for walks, learning to juggle, looking for the best seat, or hiding something.

## Trying it

```
node world/main.ts 8802 192.168.50.92           the server; it prints the owner's link
node world/main.ts 8802 192.168.50.92 --with selvedge --place home/places/corner.json
node world/tools/day.ts                         ten minutes as text
node world/tools/day.ts --with selvedge --minutes 5 --dice
node world/tools/day.ts --days 1 --alone        a day without you
node world/tools/record.ts FILE --about "..."   saves a piece of life for the page
```

A saved world always loads: `begin.ts` fills in what it does not know yet, moves it into the newest version of its place
(home/places/), and lets settings that the owner never touched follow the starting values.

Whoever is in `data/` stays there: `--with` adds somebody once. To begin anew, start with another `--data` folder.

## Good to know
- **The link** with the key makes a browser the owner's. Without it one may look, which counts as no attention.
- **When nobody has the page open,** pauses are twelve times longer. That keeps the log short, and days away are worked
  out in a second or two.
- **The world runs a quarter of a second ahead** of the clock, so an act arrives before it begins.
- **`id:` in `/news`** is the number of the news and the name of the page, such as `1234.page-7-ab12cd`. The browser sends
  it back by itself, so a page that lost its connection for a moment stays the same page.
- **Scenes from a model** come in through `life.onScene` and `startScene`. The answer may take its time: it is read again
  against the moment in which it arrives.
- Two creatures keep out of each other's way at all times. With three, a chase may in rare cases brush past somebody.
