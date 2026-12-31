# Every prompt for a new creature, and what it costs

**Real creatures have been made this way:** the first three, on 2026-12-23, cost $0.71 together. This page is made by `studio/tools/prompts-page.ts` from the
code that sends the prompts. A test compares them, and the paid program refuses to start if they differ.

## What happens for one egg

1. Dice roll a starting point.
2. Opus writes a first record.
3. The studio draws it and puts it through the soak test. Opus gets the picture and what went wrong, and changes the
   record or says that it is happy. At most 3 changes.
4. After the last change Opus looks once more and only chooses: which of the pictures hatches, or none.

So whoever hatches was seen exactly as it is. An answer that is no use is asked for once more; after that the egg rests.

## What it costs

| | Calls for one | One creature | The first 3 |
| --- | --- | --- | --- |
| Short answers, one change | 3 | $0.15 | $0.46 |
| **My guess: two changes** | 4 | $0.35 | $1.05 |
| Long answers, all three changes | 5 | $0.69 | $2.07 |

- **How long Opus thinks is a guess,** and it is most of the cost. In the creature test, 24 records (12 of them with looking)
  cost $3.00 together.
- **Never more than $3.00 for the first eggs together,** and never more than $1.00 for one: this is in the code, and no switch raises
  it. Before each call the most it could cost is written down and has to fit; if it does not, the call is not made.
- Afterwards the settings rule: $30 a month, $3 a day, $1 for one creature. One egg a week is about $1.50 a month.
- Prompt caching is included: the guide and earlier pictures are read back at a twentieth of the price.
- Dollars for a million tokens: 4 in, 5 to store, 0.2 to read back, 20 out (Anthropic's price page, read 2026-12-22, for the model of the
  creature test).

## 1. The guide (sent with every call)

It is `draw/creature-guide.md`, below its line.

~~~text
You invent creatures for a small, cosy home that somebody watches in a browser. The creatures live there: they walk, turn round, nap, hold things and show feelings. Each one is drawn live, by code, from a short record that you write. The code can only draw what the record can say, so the guide below is all you have to work with.

Invent one creature. Start from an idea with a little story in it, then choose the few parts that tell it. If you are given
a starting point, take it seriously: build on it, and do not go back to an idea you like better.

**What makes a good one**
- **A clear theme that can be read at once.** Start from something everybody knows, such as an object, a kind of weather, a
  place, a plant or an animal, and **turn it into something that does not exist**. Whoever sees it should be able to say
  what it came from, and should never have seen it before.
- **Lean far into fantasy.** It must not look like a real animal with a colour or a hat. If its outline could be mistaken for
  a cat, a bird or a bear, change the body, and let the theme decide what grows on it.
- **Every special part belongs to the theme and has a reason to be where it is.** Before you write a part down, finish this
  sentence: "It has this, here, because…". If you cannot, leave the part out. A part that is only there to be odd makes
  the whole creature look random.
- **The outline tells the idea.** Two or three special parts are plenty; more becomes noise. One large one says more than
  four small ones.
- **Colours come from the theme:** a main, a quieter second, and a small bright accent. Mid to light, never pure black or
  pure grey.
- **Its temperament and the way it moves fit it too:** heavy and slow, light and bouncy, shy, bold.
- It is carefree: soft, friendly and a little silly, also when it thinks it is fearsome.
- Every creature has one head, one face, and arms or front legs. If the idea needs a snake, a swarm, a machine with thin
  parts or something hollow, choose a different idea: it cannot be drawn.

**The fields.** Only `name`, `note`, `body` and `colors` are really needed. Numbers around 1 mean "normal".

| Field | What to write |
| --- | --- |
| `name`, `note` | up to 24 characters; one or two short sentences |
| `body` | `plan`: `blob` (head and body in one), `biped`, `quad`, `float`. `shape`: a name from the list, or 3 to 9 half-widths from bottom to top. `tall` 0.6–1.7, `size` 0.72–1.3 |
| `head` | `shape` as above, `size` 0.7–1.3 (not used by `blob` and `float`) |
| `skin` | smooth, fuzz, jelly, stone, cloud, gem, wood, knit, glaze, leaf |
| `colors` | `main`, `second`, `accent` as `#rrggbb`; if wanted `fade` (towards the feet), `paws`, `hands` |
| `pattern` | up to two of `{kind, color, scale 0.5–2.2, where: all/body/head/limbs}`. Kinds: spots, freckles, bands, stripes, belly, dip, cap, patches, rings, stars, scales, checks, cracks, swirls |
| `eyes` | `kind`: button, glossy, iris, glow. `count` 1–3, `size` 0.6–1.5, `spread` 0.6–1.5, `height` -1 to 1, `tall` 0.75–1.4, `pupil`: round, slit, bar, star, heart. `color`, `sleepy` 0–1, `follow`: face, pupils (what turns to the thing it looks at) |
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
| `voice` | may be left out. `kind`: chirp, coo, squeak, hum, growl, chime; `pitch`, `speed`, `wobble` 0–1 |

`ears`, `top`, `back`, `tail` and `neck` take a name, or `{kind, size 0.5–1.5, color}`.

The `swirl` top is a stack of soft rings with a point, and reads as a little heap of poop. Use it only where it truly fits the creature.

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
| `color`, `mat` | `mat`, what it is made of: a skin, or petal, horn, glow, metal, night |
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

~~~text
An egg was found behind the woodpile, on the first cold morning. This is its starting point. It was rolled with dice, so nobody has thought about whether it fits together:

- something everybody knows: a lantern
- a material: candle wax
- an odd word: overdue

The first is what the creature comes from, turned into something that does not exist. Let the other two bend it, in its body, its colours or its temperament. Where it was found matters only if it helps.

Nobody lives here yet.

Write the record of the creature that hatches from it.
~~~

If somebody lives here already or waits in an egg, that part reads:

~~~text
These already live here or wait in their eggs. Be unlike all of them, in idea, outline and colour:
- (name): (its note) (blob, fuzz, #rrggbb)
- (name): (its note) (quad, stone, #rrggbb)
~~~

The dice choose one from each list. None comes back until half of its list has been used.

- **Places:** behind the woodpile, on the first cold morning · under a bridge, after three days of rain · on a windowsill, at noon, in full sun · at the bottom of a drawer nobody opens · in tall grass, at dusk, with the crickets going · on the beach, just above the line of seaweed · on the roof, the night of the strong wind · beside the path to the well, before anyone was up · in the pocket of a coat bought second-hand · on a high ledge, where the snow had not melted · among the onions, late in the summer · at a railway stop where no train comes any more · under the stairs, during a power cut · in a hollow stump, in thick fog · on the kitchen table, though nobody had put it there · at the edge of a frozen pond, in the afternoon · in an old quarry, under a full moon · inside a rolled-up carpet, in spring · by the back door, next to the empty bottles · in the orchard, the day after the harvest · on a hilltop, minutes before a thunderstorm · in the reeds, while the mist was lifting · in the attic, on a very hot evening · on a doorstep, on the last day of the year
- **Things:** a lantern · an umbrella · a pillow · a loaf of bread · a bell · a candle · a mitten · a jam jar · a drum · a suitcase · a padlock · a wax seal · a pincushion · a button · a letterbox · a snow globe · a paper lantern · a wheel of cheese · a music box · a compass · a ball of wool · a chess piece · fog · hail · a rainbow · the first frost · a sunset · an eclipse · a whirlwind · a shooting star · drizzle · the northern lights · a heatwave · a half moon · a lighthouse · a cave · an island · a volcano · a haystack · a chimney · a well · a swamp · a campfire · a mountain pass · a rock pool · a windy hill · a thistle · a pine cone · a pumpkin · moss · a water lily · a chestnut in its shell · a cactus · a fern · a tulip bulb · a dandelion clock · an artichoke · a truffle · a snail · a hedgehog · an owl · a toad · a moth · a crab · a mole · a whale · a ram · a beetle · a bat · a tortoise · a jellyfish · a badger
- **Materials:** candle wax · frosted glass · old brass · bread crust · river clay · felt · wet slate · honey · driftwood · eggshell · velvet · sea foam · charcoal · milk glass · tree bark · soap · amber · knitted wool · chalk · polished horn · jelly · packed snow · rust · mother-of-pearl · dry leaves · thundercloud · copper gone green · marzipan · lichen · glazed pottery · ink · moonlight
- **Odd words:** overdue · borrowed · upside down · echo · almost · ceremonial · homesick · half-asleep · smuggled · spare · forgetful · magnetic · overgrown · apologetic · nocturnal · leftover · royal · unfinished · ticklish · migrating · secondhand · suspicious · bottomless · patched · whispering · stubborn · floating · seasick · haunted · punctual · inherited · molten · tidal · undercover · windfall · hibernating · crooked · proud · lost property · double

## 3. Each look

One picture with twelve tiles (standing, the other way, walking, sitting, asleep, holding something, six feelings), and:

~~~text
Picture 1: this is your creature, drawn from your record. The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings. How it lies down, where it holds things and how a feeling moves the body are the same for every creature; the record cannot change them.

Look at it as somebody would who meets it for the first time and has not read the record. Can they see the idea, starting with the outline? Is it something that does not exist, or could it be mistaken for a real animal? Does every part belong? Is something hidden, broken, muddy, in the way of the face, or simply dull?

If it needs work, answer with {"looks": "what does not work, and what you change", "record": {the whole new record}}. You may change anything, even the idea, but keep to the starting point. You will see the new one too.
If you would not change anything, answer with {"looks": "why it works", "done": true}.
Answer with one JSON object and nothing else. This is look 1; at most 3 changes are possible.
~~~

If the code had to repair a value, if the soak test found something, or if it is much like somebody else, that is said in
the middle, and with a problem in its movements it cannot be approved:

~~~text
Picture 2: this is your creature, drawn from your record. The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings. How it lies down, where it holds things and how a feeling moves the body are the same for every creature; the record cannot change them.

- The code could not use a value and changed it. tail.kind: "feathery" is not a known word
- When it was put through its movements, something went wrong. resting: ear still swings (31% of its length)
- On paper it is much like (name), who is here already.

Look at it as somebody would who meets it for the first time and has not read the record. Can they see the idea, starting with the outline? Is it something that does not exist, or could it be mistaken for a real animal? Does every part belong? Is something hidden, broken, muddy, in the way of the face, or simply dull?

If it needs work, answer with {"looks": "what does not work, and what you change", "record": {the whole new record}}. You may change anything, even the idea, but keep to the starting point. You will see the new one too.
It cannot hatch as long as something goes wrong in its movements, so this one needs a change.
Answer with one JSON object and nothing else. This is look 2; at most 3 changes are possible.
~~~

## 4. The last look

~~~text
Picture 4: this is your creature, drawn from your record. The large picture shows it standing. The small ones show it facing the other way, walking, sitting, asleep, holding something, and with six feelings. How it lies down, where it holds things and how a feeling moves the body are the same for every creature; the record cannot change them.

Look at it as somebody would who meets it for the first time and has not read the record. Can they see the idea, starting with the outline? Is it something that does not exist, or could it be mistaken for a real animal? Does every part belong? Is something hidden, broken, muddy, in the way of the face, or simply dull?

This was the last look, and nothing can be changed any more. Which picture shows the creature that should hatch? You can choose from: 1, 3, 4. Choose the one that somebody would be happiest to meet, also if it is an earlier one.
Answer with {"looks": "why this one", "show": the number of the picture}, or with "show": 0 if none of them is fit to be seen. Then this egg starts again with other dice.
Answer with one JSON object and nothing else.
~~~

## 5. Sent with every call

At most 12,000 tokens for an answer, thinking included (6,000 for the last look), adaptive thinking, effort `high`. No tools. Nothing about
the owner, what they like or do, or this project.
