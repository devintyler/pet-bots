# shared: the formats

What the parts say to each other and keep. If two folders need to know it, it is here; if only one does, it is not.

| File | What it holds | Written by → read by |
| --- | --- | --- |
| `check.ts` | The kit the formats are made with: strict `check`, forgiving `mend` | everybody |
| `creature.ts` | The creature record, and `CreatureFile`: a creature that has been looked at | studio → world, draw |
| `item.ts` | The item record | mind → world, draw |
| `place.ts` | Where one can walk, and the points with a name | home → world, draw |
| `visitor.ts` | Butterflies and other small visitors, and where they are at a moment | world → home, draw |
| `verbs.ts` | The verbs, feelings and marks; how long a walk takes | everybody |
| `scene.ts` | The situation a scene starts from, the scene, and `readScene`: which beats are possible | world → mind → world |
| `event.ts` | What happened: numbers, ids and fixed words | world → mind, home |
| `messages.ts` | News from the server, words from the page, and a `Recording` of news (format 31: `room` of a thing, what you gave a creature kept in its room in the old tree; 32: `mind` news, what one at nine hearts has on its mind; 35: a rhythm to tap back at heart 8, `beats` of a hop, `rhythm` of a creature and the word `rhythm`) | world ↔ home |
| `mind.ts` | What a creature at nine hearts is really about: the kind of thought, its picture, and whom it is cross with besides. Made by code from the game's state; the owner's pages only | world → home |
| `talk.ts` | Talking at nine hearts: the last lines of this visit (its own may be marked made up), what it keeps about you from talking (twelve at most), thinking, and tired of words for today. The owner's pages only | world ↔ home |
| `together.ts` | How everybody stands with each other: hearts (and `HeartsNow`, the test home's "Set hearts" panel; with the owner nine earned and a golden tenth; a pair has one number of five), wishes, and what is new for the owner | world → home |
| `questions.ts` | A question a creature asks you with two or three pictures to tap (on its act, format 28), the word `answer`, and what it knows about you (`knows` of `together`) | world ↔ home |
| `tree.ts` | The homes in the old tree: each creature's room (being built, at heart 3 `ready` for you to open, then built, its colours, whether it is in it), how many of your gifts stand on its shelf, and where the rooms, cushions, fire and door stand | world → home |
| `grown.ts` | What can be told of how somebody has grown: the difference between two records | world, home |
| `ceremony.ts` | The opening of a room in the old tree: its steps and their times, who stands where, the colours it tries (`CeremonyNow`) | world → home |
| `moments.ts` | Kept moments to watch again: their cards, and one to play | world ↔ home |
| `todo.ts` | The "To do" page: the two lists of `docs/`, and what the owner sends back about them | world ↔ home |
| `forms.ts` | Wardrobes: the forms a creature has earned, and which one it wears. Ceremonies: what nobody should miss | world → home |
| `settings.ts` | What the owner can adjust, with limits and texts for the admin panel | home → world, mind |
| `shop.ts` | What is for sale and for how many sparks, and where on the counter it lies | world → home, draw |
| `own-voice.ts` | How far the owner may change one creature's voice, and the sums for it | home, world |
| `wind.ts` | The height of a swipe's wind, and whom it reaches | home ↔ world, draw |
| `season.ts` | Which season it is outside | home, world |
| `drawing.ts` | What a stage of living drawings can do (types only) | draw → home, studio |

## How a format is used

```ts
import { must } from '../shared/check.ts';
import { CreatureFile } from '../shared/creature.ts';

const creature = must(CreatureFile, JSON.parse(text), 'steepwell.json'); // stops with a clear message if it is wrong
```

- **`check`** refuses anything wrong: messages, settings, saved files. **`must`** is the same, for our own files.
- **`mend`** repairs what a model wrote and lists every repair: `mendCreature`, `readScene`.
- All of them fill in what was left out. So files can stay short, and code that gets a checked value can rely on it.
- The type comes from the format: `type Act = Typed<typeof Act>`. Nothing is written down twice.

## Which model does a job

`settings.models` has one entry per job, with `use` and `backup`. Everyday scenes start with DeepSeek and fall back to
Haiku when an answer does not come or cannot be played, and for an hour after a bad spell. The exact rule stands above
`role` in `settings.ts`. When the budget is reached, nobody is asked, the backup included.

## Examples

`examples/` has files for every format; `formats.test.ts` checks them all. `recordings/star.json` is half a minute of
news, planned by hand, `told.json` shows a scene with its line and a dream, and `touched.json` a touched bush, a gust, a name, a line to all and somebody upset; `jealous.json`, `to-one.json`,
`to-all.json`, `wind.json` and `growing.json` were saved with `world/tools/record.ts --moment`; `steepwell-alone.json` (ten minutes) and `two-together.json` (five) are real ones, saved with
`world/tools/record.ts`. The creatures are four that the owner liked in the creature test; the items come from the visual
test.

## Changing something here

A small commit of its own: the format, an example that uses it, and a test if there is a new rule. Merge it into `main`
right away, before the work that needs it, and tell the owner in your summary. Everyone else merges `main` first.
- A new field that may be left out harms nobody. Renaming or removing one breaks saved files: do not, or say how old
  files are read.
- If an old page could no longer follow, raise `FORMAT` in `messages.ts`.

## Not here yet

Each comes with the session that needs it: outlines drawn as points and a creature's own poses (studio),
sending events home from the handheld (round 4).
