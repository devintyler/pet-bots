# Brief: drawing

You own `draw/`. Read [README.md](README.md) in this folder first.

**Your job:** rebuild the living drawings of `spikes/visual-test/` as clean code, file by file, and work off the cleanup
list. The owner loves how it looks and moves: keep that, and make it readable and robust.

**Done when** all creatures pass the soak test, the cleanup list is done, and it runs smoothly on the owner's phone.

## What to build
1. **First, and merged early: the ink.** Outlines to surfaces, the ink shader, the light. `home/` draws its scenery with
   it and is waiting for this part. Write in `draw/README.md` how to use it.
2. **A `Stage`,** as in `shared/drawing.ts`: creatures, items and eggs that follow acts. The server's times are the truth.
   A creature is at the right spot at `starts`, `arrives` and `ends`, and steps, hops and springs fit in between.
3. **Every verb** in `shared/verbs.ts`, and every word in `ANSWERS`. `spikes/story-test/play/acts.js` shows how each one
   looked when the owner judged them. There the act decided where everybody went; now the path is given.
4. **A page in `draw/look/`** for the owner: the creatures, every verb and feeling as a button, sliders for the feel
   settings.
5. **`creature-guide.md`,** starting from `spikes/creature-test/guide.md` (see below).

Keep the code that works out motion apart from the code that paints: the handheld may need one without the other.

## The owner's feedback: cleanup list
| Problem | What is known | What to do |
| --- | --- | --- |
| **The card flip always spins the same way** | In `present()` of the visual test's `creature.js` the angle is multiplied by `flipFrom`, which is always 1 | The spin follows the way the creature faces: turning left to right is the exact mirror image of right to left. Start with the side of the face coming towards the watcher, and let the owner judge |
| Black shapes for an instant | Dust puffs with an impossible opacity. Fixed in the visual test | Carry the fix over; the soak test looks for impossible pixels |
| Ears, tails, hats flapping | Joints with too little damping. Fixed in the visual test | Carry it over, with the springiness slider (starts at 0.35). Check that a calm creature's parts come to rest |
| A blank picture for one frame | When the page lowers its own sharpness | Redraw at once after the change (together with `home/`: offer what it needs) |
| Shadows | Not looked into | Find out what is wrong, then fix it |
| Sleep | One pose for everyone, "like a slug" | A pose for each body plan |
| Four-legged creatures | Hold things in their mouths, which hides the face | Try something better |
| Slowness | Mostly scenery, light and blur; creatures are cheap | Measure on a phone early. Offer still drawings that are drawn once |

`spikes/visual-test/README.md` lists more weak spots, under "What I could not make good".

## The creature guide: house style, not taste
In the blind vote the owner liked 7 of 12 creatures that Opus had looked at, and 1 of 12 it wrote blind. What they said
goes into the guide as craft rules, for every egg alike:
- **A clear, readable theme.** A recognizable idea, such as an object, an animal or a kind of weather, **turned into
  something that does not exist**.
- **Appendages that make sense.** Every special part belongs to the theme and sits where it has a reason to be. The blind
  ones felt too random.
- **More fantasy** than anything in that test, and **not close to a real animal**.

Pass on nothing else about the owner: not which creatures they liked, no examples from their favourites, nothing they do.
Ideas for eggs come from dice. The guide must list exactly the words of `shared/creature.ts`; write a test for that. Keep
its example an empty form, as it is now: a real creature as the example gets copied.

You cannot try the guide out in this round, because that costs money.

## Until the others are ready
You need nobody. Drive the stage with `shared/examples/recordings/star.json`, and with acts you write yourself.

## Do not
- Copy whole files from the spike. `parts.js` is 2,000 lines, mostly outlines, and should become data.
- Add new parts or body plans now. First what there is, done well.
- Show creatures rolled with dice to the owner. They are welcome in the soak test, where nobody sees them.
