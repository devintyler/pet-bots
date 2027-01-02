# mind: what the models are asked

Gets a situation from the world and gives back a scene; looks back on the day once a night; remembers; and watches the
money. Built by the **mind** session (2026-12-23). The running game has asked real models since that day.

**Read this first:** [samples/week.md](samples/week.md), a week of life as text (pretend model), and
[PROMPTS.md](PROMPTS.md), every word a real model gets, with the costs: the guess, and what the running game has seen.

**Owns:** the prompts, the memory, the exact model behind each short name and its price, the locks on the money, and
the two keys (`PETS_CLAUDE_KEY`, `DEEPSEEK_API_KEY`). No other folder reads a key.

**Must not touch** the other folders. It changes nothing in the world: it answers, and `world/` decides. From `world/` it
uses two small files, `luck.ts` (the dice) and `words.ts` (how speech goes wrong), so that those rules exist once. Only
`tools/` and the pretend model use more.

## How a scene comes about

```
situation -> spark (dice) -> one question, one scene -> readScene -> speech -> world
                                                     \-> two bad answers: the backup; still nothing: null, habits go on
```

| File | What it does |
| --- | --- |
| `mind.ts` | **The door for the world:** `scene`, `happening`, `hear`, `lookBack`, `health`, `head`, `whyOf`. The place to read first |
| `prompts/scene.ts`, `prompts/night.ts` | Every word that is sent. Fixed text first, the moment last, so that the start can be cached |
| `prompts/away.ts` | The same for what happens while nobody watches: what is different then, and its 13 nudges |
| `prompts/approved.ts` | **New words that wait for the owner.** While a switch is off, what is sent is as it was |
| `prompts/wish.ts` | A thing that somebody may wish for, and how it is drawn. Only with `--paid wishes` |
| `prompts/room.ts`, `room.ts` | Why a creature takes the colour of its room in the old tree: one Haiku call for each, ahead, through the money lock. Only with `--paid rooms`; `pretend/room.ts` in a test home; `tools/trial-room.ts` shows what is sent |
| `prompts/talk.ts`, `talk.ts` | Talking at nine hearts: the prompt, and one Haiku call per line through the money lock (thinking off, no backup). Only with `--paid talk`; `pretend/talk.ts` answers in a test home |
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
- **While nobody watches** at most five calls in any 24 hours, second tries and the backup included, counted in the spending log.
  A story that leaves nothing lying about counts as a bad answer.
- **Somebody who has left** can still be thought of: opinions stay and fade, and for five nights new ones are possible.
- **Money:** the worst case is written down before each call and must fit under the day and the month (settings). The log
  only grows. If calls are paused or the budget is reached, nobody is asked, the backup included.
- **One budget, two logs:** scenes and nights are written down in `data/spending.sqlite`, beside the saved world and not in it, so that a copy
  of the world that is put back forgets no money. New creatures are written down by `studio/money.ts` in `data/studio/`. Each lock counts what the other
  log holds (`elsewhere`), so the limits for the day and the month hold for everything together.

## Trying it

```
node mind/tools/week.ts                              free: writes samples/week.md
node mind/tools/week.ts --days 2 --seed 5 --out /tmp/x.md
node mind/tools/prompts-file.ts                      after any change to a prompt
node mind/tools/trial-line.ts                        trial 1: the line, and scenes from where they are. Free: writes what would be sent
node mind/tools/trial-word.ts                        trial 2: names, and a line that was said. Free: writes what would be sent
```

`--paid` asks real models. It waits for the owner's go: see the top of PROMPTS.md.

## How the world uses it

`world/models.ts` makes the `Mind`, `world/server.ts` asks it: `askMind` for a scene, `lookBack` once a night, `hear` with every
save. The world never waits for an answer. Without `--paid scenes` the pretend model writes, with a memory and play money that
are gone at the next start, so nothing of it stays in anybody's head.

**Good later:** `mind.whyOf(scene)` for "What happened?", because the log only knows the number of a scene;
`mind.head(who)` for a page that shows what is in a head; projects from the night as wishes for the habits.

## What the free week can and cannot say

It shows that memory, nights, games, speech, the backup and the money work together, in the real world with its real
clock. It does **not** show how well a real model writes: for that, read what the running game has played (the table
`scenes` in a copy of `data/world.sqlite` holds every scene that was played, with its spark and its model). `SCENES` in
`prompts/scene.ts` is how many scenes one question asks for: 1 now. With more, `choose.ts` takes the one least like the last ones.
