# Brief: home page and sound

You own `home/`. Read [README.md](README.md) in this folder first.

**Your job:** the page the owner opens on PC and phone: a cozy place full of life, a camera that is pleasant to use, touch,
voices, and the first admin panel.

**Done when** the owner can watch, pick up, drop and follow, with babble voices, and the admin panel has its first
settings.

## What to build
1. **The connection:** `/news` and `/tell` as in `shared/messages.ts`, and a player for a `Recording` that looks the same
   to the rest of the page. When the server is away, the page carries on calmly and comes back by itself; no error is ever
   shown in the world.
2. **The place.** Cozy and rich in detail, with small things that move: leaves, lanterns, water, motes. About three screens
   wide, with somewhere to hide, sleep, play, a nest, and a height or two. Draw it in code with the ink from `draw/`. The
   corner of `spikes/visual-test/` is the look the owner likes. Write where one can walk in `home/places/<id>.json`; the
   checker for `Place` finds points that nobody can reach. Leave room for later: shop, display shelf, gifts, portal,
   farewell.
   - What the owner learned from the painted meadow still holds: hide where things meet the ground with something in front
     (grass, stones); no shadows that float under things; creatures may be a little hard to find.
3. **The camera:** the wheel zooms, drag pans, pinch works on touch. Follow keeps a creature in the middle and zooms in to
   a pleasant size when the view is far out.
4. **Touch:** pick up, carry, drop, pet, poke, throw a thing. The page reacts at once; the server says what it means.
5. **Bubbles:** the picture of `about` with its `mark`, and the `words` in small letters. The server has already made the
   words imperfect: show them as they are, and always as plain text, never as HTML.
6. **Voices:** babble made from the words with WebAudio, in the manner of Animal Crossing: one small sound per syllable,
   pitch and colour from `voice` in the record, melody from the punctuation and the feeling. Cute and invented, not
   recorded. Phones only allow sound after a first tap.
7. **Small noises** from the stage's `onSound`. Quiet ones.
8. **The admin panel,** a page of its own, built from `shared/settings.ts`: limits and texts are in the format. Show who is
   asked first and who is the backup in plain words. A **status page** from `/health`.
9. **Blur, glow and the hour of the day** over the whole picture. The owner has not decided how strong the blur should be:
   give it the slider.

## Rules that are easy to miss
- **No creature is shown that was not looked at first.** The page shows only whom the server or a recording sends. For your
  own tries use the examples; never roll one up to fill the screen.
- **The spin of the card flip follows the way a creature faces.** The stage does it. If you make a stand-in, or anything
  else that turns, keep to the same rule.
- **Smooth on the phone.** In the visual test the scenery, light and blur were slow, not the creatures. Draw still scenery
  once and reuse it. When you lower the sharpness to keep up, draw again in the same moment, or one frame is blank.
- `may: 'look'` hides everything one could do, and still looks complete.
- "What happened?" is a button. First the owner sees the evidence, then they may ask.
- Creatures' names and notes will come from a model: plain text everywhere.

## Until the others are ready
- **Drawings:** a stand-in for `Stage` (`shared/drawing.ts`): a soft egg shape in the creature's colours that follows its
  acts. Keep it in one file, so that it can go. Start with the connection, camera, touch, sound and the panel; begin the
  scenery when the drawing session has merged its ink, which is its first task.
- **Server:** `shared/examples/recordings/star.json`, half a minute of life. The world session will add a longer one.
