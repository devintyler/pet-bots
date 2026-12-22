# Visual test: living drawings

A throwaway experiment for `docs/reviews/visual-test-brief.md`. Creatures are drawn live by code from a short record.
There are no images of them, no paid calls and no hand fixes. Everything is in this folder.

## How to view it

```
cd spikes/visual-test
python3 -m http.server 8080
```

Open `http://localhost:8080` (from a phone: the same port on this machine's address). Stop it with Ctrl+C.

| Tab | What is there |
| --- | --- |
| **Eggs** | A batch hatches. "Hatch more eggs" goes on through four batches and then forever. Tap a creature to see its record, change it and hatch it again. |
| **Compare** | The painted jelly beside the drawn one, my own creature (Hush), and three side-by-side tests: ways to turn, eyes that follow, softness. |
| **Corner** | The small stage. They live by themselves. Pick them up, drop them, throw the plum, hatch the egg, change the time of day and the blur. |

![Twelve creatures, shown as they came out](shots/twelve-untouched.jpg)
![The corner](shots/corner.jpg)

## The approach, and why

**Each creature is a living drawing.** A record of 550 to 900 characters names a body, parts, colours and a
temperament. Code turns that into closed outlines, gives them a soft rounded surface, and draws them with one
"ink and wash" shader. The outline is drawn again every frame, so it keeps its thickness however much the body squashes.

- **New creatures cost nothing to draw.** Whatever can be described can walk, nap, feel and hold things at once,
  because every creature shares the same body and the same actions.
- **Squash and stretch is real.** The body is a few weights on springs that keep its volume. Ears, tails and hats are
  chains that swing behind. No squash is a picture being scaled.
- **It sits in the light.** Creatures take the lamp, the sun, the shade and the blur of the world around them, which
  is what gives the HD-2D feel.
- **The model has the idea and code keeps it charming.** `src/record.js` repairs mistakes and pulls colours into one
  family. The record card says which words it had to replace.

**Turning.** The thin card flip is the default: you tried both and chose it. My alternative is still there as "Face
rolls round". The card has one weak moment: edge-on, the creature is a line and then nothing, just when you are looking
at its face. In the other turn the eyes go first, the face rolls round the head, and the drawing mirrors while it looks
straight at you. Something on one side only, like a single patch, then changes sides. Compare → "Three ways to turn"
shows all of them together.

**The page opens with your settings:** card flip, whole face follows, speed 0.7.

## Fixed since the first version (2026-12-22)

- **Black shapes that flashed for an instant** were dust puffs. On its last frame a puff could step past the end of its
  life, which gave it an impossible opacity, and it was drawn black. Fixed in `src/fx.js`.
- **Ears, tails and hats that never stopped flapping.** Their joints were so loose that each one exaggerated the one
  before it. A single glance kept a long ear swinging for seconds, and by then the next glance had started. The joints
  are firmer now: after a hop they typically settle in 0.7 seconds instead of 5.3 (measured at speed 1). The
  **Springiness of ears and tails** slider goes from firm to as loose as before; it starts at 35%.
- `tools/soak.html` now checks for both. Add `?spring=1` to see it catch the loose joints.

## How honest is the batch?

- **Twelve written blind:** I wrote these records before anything was drawn and never changed them. (Git can only show
  that they are unchanged since the first commit, which came after a first round of tuning.) I did tune the
  drawing code while looking at them, so they flatter it.
- **Twelve more, untouched:** the fair test. I froze the drawing code (commit `d34f735`), wrote all twelve in one go,
  and show them as they came out. After that I changed only speed, a one-frame flicker when a shell opens, how the
  corner behaves, the layout of the code, and the two faults under "Fixed since the first version".
- **I played the model.** I knew the vocabulary, so a real model given `RECORD.md` may do worse. This is the biggest
  open question.
- **Rolled with dice:** the endless batches are random parts, not ideas. A model should do better than these.
- The jelly and Hush were tuned by hand, as the brief allowed.

## Where it breaks

![Four that do not work](shots/four-that-do-not-work.jpg)

The page has a batch for this, "Four that do not work":

- **Every creature gets one head, one face and limbs.** A snake becomes a little dragon with legs, a two-headed dog
  has a lump behind its ear, and a crowd of bees is one spotted body.
- **Nothing hard, thin or hollow.** The bicycle is a red animal with a slab.
- **The list of parts is a ceiling.** Records can describe simple parts of their own (a spout, a trunk, tentacles), but
  after a few hundred creatures you would start to recognise the ears.

In the untouched batch, the weak ones are Low Tide (its crown looks like a hat that slipped), Odd Sock (not a sock),
Bishop Crumb (his cape shows as red lumps), Grandmother Loom (spider legs that look like tentacles) and Pocket Gale
(hard to read).

## What I could not make good

- **The painted jelly is still richer inside.** Its marbling and watery edges have a hand in them that mine lacks.
- **Sleep.** The painted jelly curls up. Mine lies forward like a slug.
- **Glowing eyes** say less than the others, so Sootsprocket and The Lamplighter are harder to read.
- **Four-legged creatures** hold things in their mouths, which hides the face.
- **Fur edges** look slightly cut from paper up close.
- **They pass through each other** when they walk past at the same depth. They only step aside once
  they have stopped.

## Please judge these by eye

I checked stills and film strips. I cannot see motion, so none of this is proven:

1. **Weight:** hop, and dropping one in the corner. Does it land, or just stop?
2. **Springiness of ears and tails:** 35% is my guess. Do they still feel soft on a hop, and calm when nothing happens?
3. **Idle:** watch one creature for a minute. Alive, or fidgety?
4. **Eyes that follow:** charming or unsettling? "Whole face" is the default.
5. **Walking:** do the feet slip?
6. **Hatching:** is the pause before the shell opens too long?
7. **Sad, shy and scared:** can you tell them apart without the button?
8. **Softness:** 1.0 is my guess at squishy without being rubbery.

## Speed

Measured on this machine in a browser without a window, 1440×900:

| View | Frames per second |
| --- | --- |
| Eggs (twelve creatures) and Compare | 60 at full sharpness |
| Corner | 36 at full sharpness; about 47 after the page lowered it to 0.8 |

The page lowers its own sharpness when it runs slowly. You have run the corner on your phone and it ran well; I have
only checked phone width for layout, and have no phone measurements.

## What I would do differently

- Ask a real model for fifty records first, and build the vocabulary from what it reaches for.
- Try it on a phone in the first hour. The corner with three creatures is slower than the egg page with twelve,
  so the light, plants and blur are where the time goes.
- Give each body plan its own sleeping pose.
- Write smaller files. `parts.js` is 2,000 lines, mostly outlines, and should be data.

## What it would take to use it for real

1. **A real model writing records** from `RECORD.md`, with a check that rejects dull or repeated ideas. This decides
   whether the approach holds, and it needs your go because it costs money.
2. **The world server sends actions, not pictures.** "Give the plum to Miso" already exists as a function in
   `src/moments.js`; the small stand-in in `src/app/view-corner.js` would be replaced by messages.
3. **A way to grow the parts list,** so creatures keep surprising: more outlines, and better parts of their own.
4. **The pocket device cannot run this.** It would need small pictures of each creature, made once by the browser.
5. **Tests.** The soak page is a start. The code was written fast for one look, so I would rebuild it file by file
   rather than copy it.

## Finding your way in the code

| File | What it does |
| --- | --- |
| `src/records.js`, `src/record.js` | The records themselves; repairs and house colours |
| `src/parts.js`, `src/drawing.js`, `src/shader.js` | Outlines of parts; outlines to surfaces; light, ink and faces |
| `src/rig.js`, `src/creature.js`, `src/moods.js` | Soft body; walking, turning, resting; feelings |
| `src/items.js`, `src/moments.js` | Things and eggs; holding, playing, giving, hatching |
| `src/world.js`, `src/post.js` | The corner, times of day and shadows; blur, glow and colour |
| `src/app/` | The page: one file per tab, plus the panel |
| `tools/` | Check pages. `soak.html` makes every creature do everything and reports what goes wrong; `strip.html`, `moods.html`, `moments.html`, `sheet.html` and `world.html` show film strips and stills |

The last soak run covered 90 creatures and 2,800 actions, including the four that do not work, with no problems. That
means nothing blew up or got stuck, not that it looked good.

`vendor/` holds three.js, Delaunator, robust-predicates and two fonts, each with its licence. The painted jelly
pictures in `ref/` are cut from `art/concepts/round2/`.
