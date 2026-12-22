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
