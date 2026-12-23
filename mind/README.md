# mind: what the models are asked

Gets a situation from the world and gives back a scene; looks back on the day once a night; remembers; and watches the
money. Built by the **mind** session (2026-12-23). No real model has been asked yet.

**Read this first:** [samples/week.md](samples/week.md), a week of life as text (pretend model), and
[PROMPTS.md](PROMPTS.md), every word a real model would get, with the costs and the first trial.

**Owns:** the prompts, the memory, the exact model behind each short name and its price, the locks on the money, and
the two keys (`PETS_CLAUDE_KEY`, `DEEPSEEK_API_KEY`). No other folder reads a key.

**Must not touch** the other folders. It changes nothing in the world: it answers, and `world/` decides. From `world/` it
uses two small files, `luck.ts` (the dice) and `words.ts` (how speech goes wrong), so that those rules exist once. Only
`tools/` and the pretend model use more.

## How a scene comes about

```
situation -> spark (dice) -> one question, three scenes -> readScene -> the one least like the last ones -> speech -> world
                                                        \-> two bad answers: DeepSeek; still nothing: null, habits go on
```

| File | What it does |
| --- | --- |
| `mind.ts` | **The door for the world:** `scene`, `hear`, `lookBack`, `health`, `head`, `whyOf`. The place to read first |
| `prompts/scene.ts`, `prompts/night.ts` | Every word that is sent. Fixed text first, the moment last, so that the start can be cached |
| `prompts/sparks.ts` | 28 nudges, picked by dice, against always the same story. **The place to add to** |
| `memory.ts` | What is in their heads: opinions, a project, own words, games, a diary. Plain data |
| `day.ts`, `night.ts` | Hundreds of events become about 30 lines; what a model makes of them is kept only if a line supports it |
| `words.ts` | Makes every line short and a little wrong |
| `choose.ts`, `ready.ts` | How alike two scenes are; hands back as they were when the question was asked |
| `models.ts`, `money.ts` | Models and prices; the locks and the spending log |
| `ask/` | The question, the two providers, the keys, and `desk.ts`: who is asked, how often, and when the backup |
| `pretend/` | The pretend model, with 22 little stories written by hand |
| `tools/` | `week.ts` (a week as text), `prompts-file.ts` (writes PROMPTS.md) |

## The rules it keeps

- **Speech stays childlike whichever model writes.** The model writes a plain short thought; code cuts it to seven words,
  takes out grown-up words, and lets it come out wrong by the same rules as the habits. Words a creature made up are said
  right, always.
- **No memory without a reason.** Every opinion holds the numbers of the events behind it. There are at most ten; one that
  nothing speaks for is gone after about six nights. A scene that was broken off leaves nothing.
- **Games cost nothing.** A scene that worked can get a name at night. It then comes back now and then without a model,
  also when the money is used up, and one new player can learn it.
- **Money:** the worst case is written down before each call and must fit under the day and the month (settings). The log
  only grows. If calls are paused or the budget is reached, nobody is asked, the backup included.
- **The studio can use the same locks:** `ledger.reserve({ job: 'creatures', creature: 'egg-1', ... }, most)`, then `settle`
  or `failed`. That also holds the limit for one creature.

## Trying it

```
node mind/tools/week.ts                              free: writes samples/week.md
node mind/tools/week.ts --days 2 --seed 5 --out /tmp/x.md
node mind/tools/prompts-file.ts                      after any change to a prompt
```

`--paid` asks real models. It waits for the owner's go: see the top of PROMPTS.md.

## What has to be wired up in `world/`

`wiring.patch` holds all of it (about 100 lines), made on main at `0ef18e8`. I tried it in a throwaway copy: the world's tests pass,
and the server went through an evening with 13 scenes, a restart and a night. `git apply mind/wiring.patch`, or by hand
if `world/` has moved on:

1. **`main.ts`:** make a `Mind` with the store's database, so that memory and spending are in the nightly copy. New switch
   `--mind none|pretend|real`, `none` if left out. `real` reads the keys from `.env`: only after the owner's go.
2. **`server.ts`, asking:** `life.onScene` calls `mind.scene(situation)` without waiting for it. When a scene comes:
   `tick()`, then `startScene(life, catchUp(scene, asked, situationNow(life)))`, if the owner still watches.
3. **`server.ts`, `save()`:** `mind.hear(events)` with the events just saved. That is how a scene is known to have been played.
4. **`server.ts`, `tick()`:** if `mind.nightIsDue`, call `mind.lookBack(...)` with **everybody, sleepers too** (`situationNow`
   leaves them out) and the events after `mind.lookedUntil(...)`. New in `store.ts`: `after(number)`.
5. **`server.ts`, `health()`:** add `...mind.health()`. The status page already shows these numbers.
6. **`scenes.ts`, `playBeat`:** who should take something but has its hands full sets that down first. Half a minute passes
   while a model thinks, and creatures pick things up.
7. **`acts.ts`, `standBeside`:** stand closer if there is no room. **A fault that exists today, without any model:** whatever lies
   in the hollow or at the end of the jetty can never be picked up again, and on the toadstool sometimes not.

Points 6 and 7 matter for how scenes look: without them about 15 to 19 of 100 written beats are never seen, with them 6 to 9.

**Good later, not needed:** `mind.whyOf(scene)` for "What happened?", because the log only knows the number of a scene;
`mind.head(who)` for a page that shows what is in a head; the new visitors as things in the situation (`fixed`), so that scenes
can be about a butterfly; projects from the night as wishes for the habits.

## What the free week can and cannot say

It shows that memory, nights, games, speech, the backup and the money work together, in the real world with its real
clock. It does **not** show how well Haiku writes three scenes at once, with words and memories: the story test had one
scene, no words and no memory. The costs are counted with the story test's token numbers.
