# Story test: do scenes written by a model beat dice?

The second blind test of the architecture plan (section 6). You watch 12 pairs of scenes of about a minute in the visual
test's corner. Both scenes of a pair start from the same moment, with the same creatures, verbs and checks. One is
written by a model (DeepSeek or Claude Haiku, six pairs each), the other is rolled with dice. You pick the better one;
only after the last pair does the page say who wrote what.

**Nothing has been spent.** The paid part waits for the owner's go. Read [PROMPTS.md](PROMPTS.md) first: every prompt,
and what it costs (my guess $0.07; never more than $1).

## Using it

```
cd spikes/story-test
npm ci                      # once: the official Anthropic package, into this folder
npm test                    # free, about a minute
node run.js --practice      # free: the whole run, with dice playing the models
node publish.js --practice  # free: two practice pairs at http://192.168.50.92:8799/story-test/practice/

node run.js --paid          # the real thing, at most $1; puts the page at http://192.168.50.92:8799/story-test/
```

It needs Node 22.15 or newer. A stopped run goes on where it was. Results are in `out/`, which is not in git: it says
who wrote what, and so does `key.json` beside the page. Do not look there before you have finished.

## What the result can and cannot say

Judging takes about 27 minutes. That buys 12 pairs instead of the plan's 20:

| If you would really prefer the model | 12 pairs show it (10 or more) | 20 pairs would (15 or more) |
| --- | --- | --- |
| 9 times out of 10 | 89% of the time | 99% |
| 8 times out of 10 | 56% | 80% |
| 7 times out of 10 | 25% | 42% |

- **10 or more of 12:** the models beat the dice. Luck alone does that 1 time in 52, as strict as the plan's 15 of 20.
- **8 or 9:** leaning, not shown. Luck alone gives 8 or more 1 time in 5. Another 12 pairs would settle it.
- **5 to 7:** no difference shown. **4 or fewer:** the dice did better.
- So a clear yes can be trusted, but a "no" may only mean that the difference is smaller than 12 pairs can show.
- **For one model alone, six pairs say little:** only 6 of 6 is beyond luck (1 in 64). Which of the two models is better
  cannot be answered here.

## What makes the dice a fair opponent

They are not "any verb at any moment". `dice.js` does what good built-in habits would do:

- it goes after what a creature wants, by temperament: bold ones pull, timid ones ask or sneak;
- whoever something is done to usually answers in a way that fits, and feelings follow from that;
- nothing twice in a row, no tricks on a friend who is sad, and quiet beats at the end;
- each dice scene lasts as long as the model's, within 7 seconds.

What they lack is an idea: they never look further than the next beat. Beating them means that the model's idea can be
seen.

## What keeps it honest

- Both sides go through the same `play/check.js` and are written down in the same form.
- A lot decides which model gets which moment, which scene comes first, and the order. Each model is first in half its
  pairs. The first answer that can be played is used; nobody picks the nicest.
- Creatures speak in pictures, not words. Words would tell you at once who wrote them.

## What it cannot tell

- **The words.** Speech written by a model may be half the charm, and it is not tested.
- **The plan's other ideas:** plans that fail, memories, long projects, choosing one of three scenes. Each scene here
  stands alone, and the model is told beforehand who can pull what from whom.
- **Cost in daily use.** Both models may think as long as their makers' standard setting allows. The plan's $0.0008 per
  scene assumed no thinking. The real cost per scene will be in `out/spent.jsonl`.
- **Motion.** I checked film strips and clicked through the page in Firefox without a window. I cannot see motion, and
  have not tried a real phone.

Creatures still walk through each other, and a third one can stand in front of the other two. That is equally so for
both sides.

## What keeps it cheap

- `money.js` writes down the worst case before each call, for both providers together, and refuses if it does not fit
  under $1. A call that broke off stays counted. Nothing retries by itself.
- Only `PETS_CLAUDE_KEY` and `DEEPSEEK_API_KEY` are read, from the main checkout's `.env`, and only by `--paid`.
- `--paid` refuses to start if `PROMPTS.md` differs from what would be sent.

## Files

| File | What it does |
| --- | --- |
| `play/verbs.js` | The 30 verbs, places and feelings: one table for the prompt, the checks, the dice and the stage |
| `play/check.js`, `play/stage.js`, `play/acts.js` | What is possible; playing a scene (in a page, or in Node to measure it); how each verb looks |
| `situations.js`, `cast.js` | The 12 moments; the creatures, from your favourites |
| `dice.js`, `prompts.js` | The two ways to write a scene |
| `settings.js`, `money.js`, `models.js` | Models, prices, cap; the money lock; the two providers and the practice one |
| `write.js`, `run.js`, `publish.js` | The lots, asking and mixing; the command; putting the page online |
| `page/` | The page you judge on, and the counting |
| `tools/film.js` | Film strips of every verb, or of a dice scene, in `out-film/` |

The drawing code is used straight from `spikes/visual-test`, unchanged. Published pages carry their own copy.
