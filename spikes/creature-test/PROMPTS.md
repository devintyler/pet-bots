# Every prompt of the creature test, and what it costs

Nothing here has been sent. This file is made by `prompts-file.js` from the same code that sends the prompts, and the
paid run refuses to start if the two differ.

## What happens

24 eggs, one after the other, with `claude-opus-5-6` (effort `high`).

- **12 blind:** one question, one record. The record is used as it comes.
- **12 with looking:** the same question, then up to 3 times: our code draws the creature, Opus sees the picture, and
  changes the record or says it is happy.
- Blind and looking take turns, so neither has the easier half of the list.
- An answer that cannot be used (broken, or cut off) is asked for once more.

Opus is **not** told about your taste, the visual test's creatures, or that this is a test. The guide's old example was
one of the twelve creatures it is compared with (Steepwell), so it is replaced by an empty form.

## What it costs

| | Calls | Cost |
| --- | --- | --- |
| Short answers, two looks each | 48 | $2.51 |
| **My guess: three looks each** | **60** | **$4.99** |
| Long answers, three looks each | 60 | $7.32 |

- **How long Opus thinks is a guess** (3,500 tokens for a first record and 3,000 for a look). It is most of the cost.
- **Never more than $8.00.** Before each call the program adds the most that call could cost (about $0.26 for a first record)
  to what is already spent, and refuses if it does not fit. The total is kept in a file, so it also holds when the run
  is started again. If money gets short, looks are skipped first, so that every egg still gets a record.
- Prompt caching is included. It saves about $1.18 on the middle row: the guide is stored once and read by every call, and each
  creature's earlier pictures are read back during its looks. The last look is not stored, because nothing reads it.
- Prices per million tokens: $4.00 in, $5.00 to store, $0.20 to read back, $20.00 out (Anthropic's price page, 2026-12-22).

## 1. The guide (sent with every call)

~~~text
You invent creatures for a small, cosy home that somebody watches in a browser. The creatures live there: they walk, turn round, nap, hold things and show feelings. Each one is drawn live, by code, from a short record that you write. The code can only draw what the record can say, so the guide below is all you have to work with.

Invent one creature. Start from an idea with a little story in it, then choose the few parts that tell it.

**What makes a good one**
- One clear idea, seen first in the outline. Two or three special parts are plenty; more becomes noise.
- Colours: a main, a quieter second, and a small bright accent. Mid to light, never pure black or pure grey.
- Give it a temperament that fits: heavy and slow, light and bouncy, shy, bold.
- Every creature has one head, one face, and arms or front legs. If the idea is a snake, a swarm, a machine or something hollow, choose a different idea: it cannot be drawn.

**The fields.** Only `name`, `note`, `body` and `colors` are really needed. Numbers around 1 mean "normal".

| Field | What to write |
| --- | --- |
| `name`, `note` | up to 24 characters; one or two short sentences |
| `body` | `plan`: `blob` (head and body in one), `biped`, `quad`, `float`. `shape`: a name from the list, or 3 to 9 half-widths from bottom to top. `tall` 0.6–1.7, `size` 0.72–1.3 |
| `head` | `shape` as above, `size` 0.7–1.3 (not used by `blob`) |
| `skin` | smooth, fuzz, jelly, stone, cloud, gem, wood, knit, glaze, leaf |
| `colors` | `main`, `second`, `accent` as `#rrggbb`; if wanted `fade` (towards the feet), `paws`, `hands` |
| `pattern` | up to two of `{kind, color, scale 0.5–2.2, where: all/body/head/limbs}`. Kinds: spots, freckles, bands, stripes, belly, dip, cap, patches, rings, stars, scales, checks, cracks, swirls |
| `eyes` | `kind`: button, glossy, iris, glow. `count` 1–3, `size` 0.6–1.5, `spread` 0.6–1.5, `height` -1 to 1, `tall` 0.75–1.4, `pupil`: round, slit, bar, star, heart. `color`, `sleepy` 0–1 |
| `mouth` | smile, cat, beak, tiny, wide, wavy, fang, buck |
| `nose`, `muzzle`, `cheeks` | none, dot, button, heart; true or false; none, blush, dash, swirl, dots |
| `ears` | round, cat, bunny, floppy, leaf, fin, feather, blanket, petal |
| `top` | sprout, flower, mushroom, horns, nubs, antlers, unicorn, crystals, flame, antenna, lure, swirl, acorn, tuft, halo, cloudlet, crown |
| `back` | shell, wings, batwings, leafwings, spikes, mushrooms, bud |
| `tail` | puff, long, curl, leaf, fish, lizard, fox, flame, star, ribbon |
| `neck` | mane, scarf, leaves, bow |
| `arms`, `armLength` | nub, mitten, paw, claw, leaf, fin, noodle, wing; 0.7–1.7 |
| `legs`, `legLength` | stub, paw, boot, hoof, bird, root; 0.6–1.8 |
| `heart` | a light in the chest: `{kind, color, size 0.5–1.4}`. Kinds: orb, star, heart, moon, gem, leaf, keyhole |
| `moves` | `weight`, `bounce`, `tempo` 0–1; `gait`: step, hop, slide (`float` bodies always float) |
| `mind` | `bold`, `cheer`, `curious` 0–1 |

`ears`, `top`, `back`, `tail` and `neck` take a name, or `{kind, size 0.5–1.5, color}`.

Body and head shapes: pear, egg, round, gumdrop, drop, loaf, bell, onion, pumpkin, triangle, topheavy, peanut, cheeky, wide, square, peach.

**Parts of your own.** `own` holds up to four parts that are in no list. Each is a tapering strip that bends and swings.

| Field | Meaning |
| --- | --- |
| `on` | `head`, `body` or `face` |
| `at` | where it sits, in degrees. On head and body: 0 is the top, 90 one side, -90 the other. On the face: 0 points straight down |
| `len`, `widths` | measured in half-widths of the head or body. `widths` runs from the root to the end, 2 to 9 numbers |
| `curl` | how far it bends over its whole length, in degrees |
| `count`, `spread` | how many (up to 9), and the angle from the first to the last |
| `both` | the same on the other side too |
| `behind` | `false` puts it in front of the body |
| `color`, `mat` | `mat` is a skin name, or petal, horn, glow, metal, night |
| `tip`, `tipSize`, `tipColor`, `tipMat` | round, point, ball, star, diamond, heart |
| `wobble` | 0 is stiff, 1 is loose |

**How a record is written.** This shows only the form. The words in capitals stand for your own choices, and the numbers are plain middle values, not advice.

```json
{
  "name": "NAME",
  "note": "NOTE",
  "body": {"plan": "PLAN", "shape": "SHAPE", "tall": 1, "size": 1},
  "head": {"shape": "SHAPE", "size": 1},
  "skin": "SKIN",
  "colors": {"main": "#RRGGBB", "second": "#RRGGBB", "accent": "#RRGGBB"},
  "pattern": [{"kind": "KIND", "color": "#RRGGBB", "scale": 1, "where": "WHERE"}],
  "eyes": {"kind": "KIND", "size": 1, "spread": 1, "height": 0, "color": "#RRGGBB"},
  "mouth": "MOUTH",
  "ears": {"kind": "KIND", "size": 1, "color": "#RRGGBB"},
  "own": [{"on": "body", "at": 90, "len": 1, "widths": [0.2, 0.2, 0.2], "curl": 0, "color": "#RRGGBB", "mat": "MAT", "wobble": 0.5}],
  "arms": "ARMS",
  "legs": "LEGS",
  "moves": {"weight": 0.5, "bounce": 0.5, "tempo": 0.5, "gait": "GAIT"},
  "mind": {"bold": 0.5, "cheer": 0.5, "curious": 0.5}
}
```

Leave out any field the creature does not need. Answer with one JSON object and nothing else.
~~~

## 2. The question for each egg

The first egg:

~~~text
An egg was found behind the woodpile, on the first cold morning. Let that matter only if it helps the idea.

Nobody lives here yet.

Write the record of the creature that hatches from it.
~~~

Later eggs also get the list of creatures Opus itself has written so far. With two (these are stand-ins):

~~~text
An egg was found on a windowsill, at noon, in full sun. Let that matter only if it helps the idea.

These already live here. Be unlike all of them, in idea, outline and colour:
- (first name): (its note) (blob, fuzz, #rrggbb)
- (second name): (its note) (quad, stone, #rrggbb)

Write the record of the creature that hatches from it.
~~~

The places, one for each egg in this order. They are only there to make the eggs differ:

1. behind the woodpile, on the first cold morning
2. under a bridge, after three days of rain
3. on a windowsill, at noon, in full sun
4. at the bottom of a drawer nobody opens
5. in tall grass, at dusk, with the crickets going
6. on the beach, just above the line of seaweed
7. on the roof, the night of the strong wind
8. beside the path to the well, before anyone was up
9. in the pocket of a coat bought second-hand
10. on a high ledge, where the snow had not melted
11. among the onions, late in the summer
12. at a railway stop where no train comes any more
13. under the stairs, during a power cut
14. in a hollow stump, in thick fog
15. on the kitchen table, though nobody had put it there
16. at the edge of a frozen pond, in the afternoon
17. in an old quarry, under a full moon
18. inside a rolled-up carpet, in spring
19. by the back door, next to the empty bottles
20. in the orchard, the day after the harvest
21. on a hilltop, minutes before a thunderstorm
22. in the reeds, while the mist was lifting
23. in the attic, on a very hot evening
24. on a doorstep, on the last day of the year

## 3. Each look (only the 12 with looking)

A picture like this one (this creature is rolled with dice), and then the text below it:

![An example of the picture Opus gets](sample/sheet.jpg)

~~~text
This is your creature, drawn from your record. The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings. How it lies down, where it holds things and how a feeling moves the body are the same for every creature; the record cannot change them.

Look at it as somebody would who meets it for the first time and has not read the record. Can they see the idea, starting with the outline? Is something hidden, broken, muddy, in the way of the face, or simply dull?

If it needs work, answer with {"looks": "what does not work, and what you change", "record": {the whole new record}}. You may change anything, even the idea.
If you would not change anything, answer with {"looks": "why it works", "done": true}.
Answer with one JSON object and nothing else. This is look 1 of 3.
~~~

If the code had to repair something, that is listed in the middle, for example:

~~~text
This is your creature, drawn from your record. The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings. How it lies down, where it holds things and how a feeling moves the body are the same for every creature; the record cannot change them.

- The code did not know a word and replaced it. tail: "feathery" is not known, used "none"
- When it was put through its movements: walking: a part stretched far away from the body

Look at it as somebody would who meets it for the first time and has not read the record. Can they see the idea, starting with the outline? Is something hidden, broken, muddy, in the way of the face, or simply dull?

If it needs work, answer with {"looks": "what does not work, and what you change", "record": {the whole new record}}. You may change anything, even the idea.
If you would not change anything, answer with {"looks": "why it works", "done": true}.
Answer with one JSON object and nothing else. This is look 2 of 3.
~~~

The last look ends differently:

~~~text
Answer with one JSON object and nothing else. This is look 3 of 3, so a new record is shown as it comes out, without another look.
~~~

## 4. Settings sent with every call

`model: claude-opus-5-6`, `max_tokens: 12000` (thinking included), `thinking: adaptive`, `effort: high`. No tools, no
other text, and nothing about you or the project.
