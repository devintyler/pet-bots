# The creature record: a guide a model could be given

This is the text I would put in front of a language model that invents a creature. It has not been tried with one: no
API was called in this experiment. I wrote all the records on the page myself, by these rules.

Everything below the line is the guide.

---

Invent one creature. Start from an idea with a little story in it ("a teapot that pours only for people it has
forgiven"), then choose the few parts that tell it. Answer with one JSON object and nothing else.

**What makes a good one**
- One clear idea, seen first in the outline. Two or three special parts are plenty; more becomes noise.
- Colours: a main, a quieter second, and a small bright accent. Mid to light, never pure black or pure grey.
- Give it a temperament that fits: heavy and slow, light and bouncy, shy, bold.
- Every creature has one head, one face, and arms or front legs. If the idea is a snake, a swarm, a machine or
  something hollow, choose a different idea: it cannot be drawn.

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

Body and head shapes: pear, egg, round, gumdrop, drop, loaf, bell, onion, pumpkin, triangle, topheavy, peanut, cheeky,
wide, square, peach.

**Parts of your own.** `own` holds up to four parts that are in no list: a trunk, a teapot's spout, tentacles. Each is
a tapering strip that bends and swings.

| Field | Meaning |
| --- | --- |
| `on` | `head`, `body` or `face` |
| `at` | where it sits, in degrees. On head and body: 0 is the top, 90 one side, -90 the other. On the face: 0 points straight down, like a trunk |
| `len`, `widths` | measured in half-widths of the head or body. `widths` runs from the root to the end, 2 to 9 numbers |
| `curl` | how far it bends over its whole length, in degrees |
| `count`, `spread` | how many (up to 9), and the angle from the first to the last |
| `both` | the same on the other side too |
| `behind` | `false` puts it in front of the body |
| `color`, `mat` | `mat` is a skin name, or petal, horn, glow, metal, night |
| `tip`, `tipSize`, `tipColor`, `tipMat` | round, point, ball, star, diamond, heart |
| `wobble` | 0 is stiff, 1 is loose |

**An example**

```json
{
  "name": "Steepwell",
  "note": "A teapot that pours only for people it has forgiven.",
  "body": {"plan": "blob", "shape": "round", "tall": 0.88, "size": 1.02},
  "skin": "glaze",
  "colors": {"main": "#8fb8d6", "second": "#f4ead6", "accent": "#d98a4e"},
  "pattern": [{"kind": "belly", "color": "#f4ead6"}],
  "eyes": {"kind": "glossy", "size": 0.95, "spread": 1.05, "color": "#54402f", "sleepy": 0.2},
  "mouth": "tiny",
  "cheeks": "blush",
  "own": [
    {"on": "body", "at": 78, "len": 0.75, "widths": [0.26, 0.18, 0.13, 0.17], "curl": -58, "color": "#8fb8d6", "mat": "glaze", "wobble": 0.1},
    {"on": "body", "at": -82, "len": 1.35, "widths": [0.09, 0.1, 0.1, 0.09], "curl": 235, "color": "#d98a4e", "mat": "glaze", "wobble": 0.1},
    {"on": "head", "at": 0, "len": 0.16, "widths": [0.34, 0.3], "color": "#d98a4e", "tip": "ball", "tipSize": 0.11, "tipColor": "#f4ead6", "wobble": 0}
  ],
  "arms": "nub",
  "legs": "stub",
  "legLength": 0.7,
  "moves": {"weight": 0.7, "bounce": 0.25, "tempo": 0.35},
  "mind": {"bold": 0.5, "cheer": 0.5, "curious": 0.3}
}
```
