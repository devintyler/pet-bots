# draw: living drawings

Turns records into creatures, items and eggs that move, and lights them. Built by the **drawing** session
(`docs/briefs/drawing.md`).

**Owns**
- How everything looks and moves: outlines, ink and surfaces, the soft body, walking, turning, sleeping, every verb.
- The light of day and night, dust and hearts.
- `creature-guide.md`: what a model is told about the record. Whoever teaches the drawing a new word updates it here.

**Gives:** a `Stage`, as described in `shared/drawing.ts`, and the ink with which `home/` draws its scenery.

**Must not touch**
- `home/`, `world/`, `mind/`, `studio/`. It never asks the server for anything and never decides what happens: it shows
  the acts it is given.
- No window, page, camera or clock inside the drawing code, so that the studio can run it unseen and at any size. Pages
  for looking at drawings are fine, in `draw/look/`.
- `spikes/`: read it, rebuild from it, do not import it.

## The stage: using it

```ts
const stage = createStage({ renderer }); // the renderer is only for `portrait`
scene.add(stage.group);
stage.place(place); stage.feel(feel); stage.creature(now); // from `welcome`, and so on as the news comes
stage.light(hour, lanterns);
// for every picture, before the scene is drawn:
stage.update(serverNow);
```

- **Tell it acts ahead of time if you can.** An act that is told late is joined in the middle. `thing` has no time of its
  own, so call it at the news' `when`: hands wait for that moment.
- `hatch` takes about `HATCH_SECONDS` (things/hatching.ts) divided by the speed, about 13 seconds at 0.7. An act that
  comes earlier ends the hatching at once.
- It lays the shadows of creatures, things and eggs on the ground itself, as see-through patches.
- A thing that is `in` a basket is not drawn, but `portrait` still knows it.
- `portrait` knows creatures, things and eggs. For a point of the place it answers null: that is scenery.
- `wrap` lets somebody shrink away among leaves while its second egg grows in its place; `hatch` brings it back. `figure` is a picture of a whole
  creature from its record, also of one that is not here.
- `whirl` lets two spin round each other between the times it is given (`things/whirl.ts`); `creature` changes them in the middle of it.
- `gone` is soft for creatures: they walk on, out of the place, and fade. `afresh` takes everybody away at once.
- A step of a path from one area to another leads through a portal: it fades on one side and comes out on the other (`gone` in motion/course.ts).
- What an act was about (`to`), or what it holds, stays on a creature's mind after the act: it looks at it, turns it over, chins its hands (`motion/content.ts`). Acts longer than a few seconds are filled the same way.
- `face` (not part of `shared/drawing.ts`) is a portrait with a given feeling, for dreams.
- `carry` with `over` shows where it would land (`paint/landing.ts`): on any level, and through whatever stands in front.
- `startle` (not part of `shared/drawing.ts`) makes a frog near a spot hop.
- What a finger does to scenery is `uJolt` and `uGust` (`ink/light.ts`): only what can sway takes it.
- `busy` (`acts/busy.ts`) is a long act made of small moments, one kind for each `how`. Stills: `sheet.html?film=busy-build&long=30000`.
- An egg shows by its movement how it is (`eggState`, `things/egg.ts`): waiting for room it is small and asleep, with somebody inside it grows and thumps, ready it pulses and throws light.
- `upset` of a creature (jealous, fallen out, left alone) is shown by `acts/upset.ts`: a face, moves that lie over quiet acts (it tries for your eye, or sulks while the act is `sulk`), and a sign over the head for jealousy (cracked green heart) and a quarrel (knot); none when it was left alone. To watch: `/draw/look/upset.html`.
- Walking: the step follows the ground speed, a planted foot does not slide, and fast ones take longer steps (`motion/walk.ts`).
- A gust (`stage.gust`, `motion/wind.ts`, `acts/blown.ts`; only what is at its height, `shared/wind.ts`): creatures brace, the small and light lift off and land, things hop and skid. The scenery bends with the same wave (`ink/material.ts`).
- `dirt` of a creature is mud in its shader (`uDirt`); it comes and goes softly by itself, but the moment it counts as clean every speck is off at once, under the light that runs over it. In a place that gives `foam` there are bubbles.
- A thing `in` the SHOP is drawn on the counter of the place; `spark` shows one, and `gone` lets it fly up.
- In a patch with `water` a creature sinks in a little; splash, rings and drops come by themselves.
- A thing that the owner lets go of (`release`) falls and bounces by itself, and the news about it do not disturb that.
- Who is carried and let go lies where it fell until the act `land` comes.
- Arms that cross the body (`motion/hands.ts`): with head and body in one there is no room between the far shoulder and the mouth
  once it is turned to the side, so that arm is `tucked`: behind the body, with the hand just past its edge. An arm goes to the
  front or back only while its hand is beside the body.
- What somebody builds or works at on the ground goes to `mover.onGround`, not `toWorld`: a floater's own zero is in the air.

## Looking and testing

| What | How |
| --- | --- |
| The page for the owner | `node tools/serve.ts 8801 192.168.50.92`, then `/draw/look/` |
| Short soak test | part of `npm test` |
| Long soak test, some minutes | `node draw/soak/run.ts 40` |
| Any things side by side | `draw/look/things.html#...`, see `world/tools/goods-page.ts` |
| Every pixel | `node draw/look/firefox.ts "/draw/soak/pixels.html?dice=60"` |
| Where the hands go, each way it faces | `node draw/look/firefox.ts "/draw/look/arms.html?hands=mouth,cross" out.png` |
| Stills and film strips without a screen | `node draw/look/firefox.ts "/draw/look/sheet.html?film=turn&who=beware" out.png` |

## Finding your way

| Folder | What it does |
| --- | --- |
| `body/` | A record becomes ribbons (`bones.ts`) and shapes that hang on them. `parts/` is the catalogue, as data |
| `motion/` | Works out everything that moves, as numbers. No three.js and nothing that draws, so the handheld could use it. `content.ts`: somebody who stays with something keeps attending to it |
| `acts/` | How each verb and answer looks, as little scripts |
| `things/` | Items, eggs, and small visitors such as butterflies |
| `paint/` | The numbers become uniforms, signs, shadows, portraits |
| `ink/` | Outline, ink, light: for the creatures and for `home/` |
| `stage.ts` | Follows the news and keeps the time |

## The ink: drawing scenery with it

Everything is imported from `draw/ink/index.ts`. A complete small example is `draw/look/meadow.ts`, shown by `ink.ts`
(`node tools/serve.ts 8801`, then `/draw/look/ink.html?hour=20`): copy from it freely.

**1. Outline → drawing.** An outline is a list of points. `closedCurve` draws a smooth one through a few corners (a third
number, `[x, y, 1]`, makes a corner sharp). `strip` (a leaf, a stem), `oval` and `star` are ready-made, and `roughen` gives
an edge `tufts`, `billows` or `facets`. `sketch` turns a list of them, back to front, into one inked drawing:

```ts
const bush = sketch([{ outline: roughen(oval(0, 0.3, 0.42, 0.34), 'billows', 0.06, 4), color: colourOf('#6f9a4e'), surface: 'leaf', big: true }]);
```

**2. Many drawings → one mesh.** `Still` copies drawings to their spots and makes one mesh of them. It sways by itself where
`loose` is above 0. One mesh for everything near the creatures and one with `{ far: true }` behind them is a good start: far
ones skip shadows and lamps, which is where the time goes.

**3. Drawn once.** `DrawnOnce` makes a flat picture of what is far away or right in front, and shows that on a card. Call
`changed()` when the light has changed.

With `THRIFT.on` (`ink/thrift.ts`, a phone) `mesh()` leaves the `Still` empty, and a `DrawnOnce` has its smoothing only while
it draws. `release()` on a `DrawnOnce` or a `SceneryShadow` gives its picture back until it is next needed.

**4. The light.** `lightHour(19.5)` sets sun, sky and mist for everything, and returns the colours for a sky (`skyTop`,
`skyLow`, `skyGlow`, `stars`) and for the whole picture (`warmth`, `exposure`). On a page with a `Stage`, call `stage.light`
instead: it does this too, and puts the glow of creatures and eggs among the lamps. Then use `hourLook(hour)` for the sky.
There is one light for the whole page. `LIGHT.uTime.value` (seconds) moves water and leaves: the stage sets it, and without
a stage you do. `LIGHT.uWind.value` is yours.

Lamps that never move go into `bakeLamps`, once: as many as you like, and `LIGHT.uGlow` says how bright they are now. The six of
`lightLamps` are for what moves.

**5. A shader of your own** (ground, water) takes the same light: put `...LIGHT` in its uniforms and `LIGHT_CODE` in its
text, and call `shadowAt`, `lampLight` and `misty`.

**6. Shadows.** `SceneryShadow.update(renderer, meshes)` before the scene is drawn. It draws the shadow map again only when
the sun has moved or you call `changed()`. Do not put creatures in it: the stage lays soft shadows under them itself.

**7. To the screen.** All colours come out as light values, which go above 1 where something shines. So draw the scene into
a `HalfFloatType` target, add blur and glow, and end with `onScreen` from `TONE_CODE`. `Finish` is the shortest way.

**See-through:** an ink material has a twin (`throughTwin`, `through.ts`) that leaves out dots inside the windows of `THROUGH`.
`home/through.ts` says where those are.

**8. Too slow?** `Sharpness` says when to use fewer pixels. Changing the size empties the canvas: **resize and draw in the
same go**, or one frame is blank. The top of `sharpness.ts` shows how.

Sizes: 1 is about as tall as a middling creature. Things are cards that face the watcher, standing on y = 0.
