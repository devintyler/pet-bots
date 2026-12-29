# tree-look

## Why
The owner wants homes inside the old tree (decisions.md, "homes in the big tree" and after). Step 1 is a page of its own,
`home/tree/`, to judge the look before anything goes into the game. The first mock-up was flat 2D and looked cheap. In
round 1 three new looks were made beside it. The owner chose **Deep**, built like the glade, and rounds 2 and 3 worked
on Deep only. Round 4 is on branch `worktree-bridge-cse_01SC1RTFGaQcsLntc7nHFn65` (round 3's branch
`worktree-bridge-cse_01SC1RTEzBwA1XCRC5LQMHUZ` with main merged in), not merged. Port 8816 (units pets-tree,
pets-tree-away) now serve this worktree, so work in progress shows: leave the units alone.

## Learned
- Why the first try looked cheap: flat fills without the game's ink, surface texture, rim light, lens blur and glow; walls
  like see-through cups; light that fell on nothing; bare dark bark; tiny names; an outside like clip art.
- **Deep is made of the game's own parts:** the three.js scene and the `Lens` (home/lens.ts), the shared `LIGHT`,
  `useLook` and `bakeLamps` (draw/ink/light.ts), drawings made with `sketch` in the game's ink, borrowed scenery
  (landmarks.ts: lantern, vine, bracket, oldTree, hollow; plants kit; grounds `floorOf`), and the living stage
  (draw/stage.ts) with the made-up creatures. Files:
  - `hollow/inside.ts`: the scene, the camera fit, rooms, creatures coming and going, taps, the hand's view.
  - `hollow/surfaces.ts`: shaders for the trunk, the floor's growth rings, the cut edge, room floor, wall, cap, flames.
  - `hollow/pieces.ts`: ink drawings (stones, logs, pillow, chest, shelf, tools, doorway, knothole...).
  - `hollow/outside.ts`: the glade side, used for every look.
  - `tree.ts`: the page (door, gestures, dock, scheduler for comings and goings). `sound.ts`: all sound.
  - The other looks are `book.ts` and `paper.ts` on `flat.ts`; `paint.ts` is the first try.
- Layout: rooms stand against the trunk at `spreadFor(n)`; the trunk is `trunkFor(n)` and grows with them. A room's wall
  height at each point is `rimHeight` (ring.ts): the outer side in the ring, the far side when close. Everything lies back
  by Z0 = -1, because the baked lamp light covers a fixed box in light.ts. The stage group is scaled by FOLK = 0.58 and
  every creature position is divided by it.
- The page offers `?look=deep&start=ring&rooms=N`, `&room=K` (close), `&hour=`, `&flames=`, and `&still` (nobody comes
  or goes). `window.tree` is a handle for scripts: `roomAtPoint`, `open`, `out`, `back`, `rooms()`, `deep`, `sound`.

## Decisions
- Round 1: four looks on one page (Deep, Storybook, Lanterns, First try). Storybook and Lanterns cache each room's still
  parts (`Kept`) because pen drawing was too slow.
- Round 2 (owner): one small fire in a ring of stones; door hold 0.6 s, swing 0.3, walk 0.45, and going out is the way in
  backwards; zoom and pan as in the glade; rooms about 1.6 times larger, spread against a trunk that grows; a tapped room
  fills the screen and everything else fades to black, neighbours fading in place instead of walking off; no lamps; no
  "Fires" sheet in Deep.
- Round 3 (owner): the rumble barely there, crackles clearly audible (−57 dB against peaks of about −18 to −23 dB); the
  door's sounds light; the game's music inside and out, and creature sounds with a small wooden echo inside; comings and
  goings through the door every 9 to 17 s; the fire widens with the room count; flames stay in place and only grow and
  shrink, redder, in four styles (calm, lively, embers, licking); taps count only what is drawn (raycast against the
  real meshes and the creatures' bodies); panning without a second smoothing, with the limits of eye.ts; a smooth window,
  round rugs; a pillow in a colour the creature picks (`PILLOWS` in look.ts), with a chest in the left corner.
- Round 4 (owner): the door's hold 0.45 s. A glide after a drag moves as the drag did (`fling(x, y, atOnce)`), so a mouse
  release no longer jumps. In an opened room every tap inside the room's outline on the screen (`onOpenRoom`, a convex
  shape round its floor, wall tops and name, 16 points larger) keeps it open. The fire is a cartoon flame drawn in a shader
  (`flames` in surfaces.ts): five tongues on a round foot, dark ink outline, red to orange to a yellow heart with its own
  outline; one big flame in front and two smaller behind at the sides; each tongue's height changes a lot in its own time;
  upright planes stretched by 1/cos(slant); taller with more rooms (a small trunk's room stands just behind the fire).
  Logs behind and in front, no glowing oval. A plump cushion under each creature (round, square or cloud: the "… pillow"
  button in an opened room, `?pillow=`), whose top is the stage's ground there, so the creature stands or sleeps on it.
  The fire's sound after the owner's recording, the thump found and gone inside (below).
- Round 5 (owner, after trying round 4): leaving went twice (fade at the door, then the same creature back at full
  strength, walking slowly left and fading again): `stage.gone` walks off a creature that is still shown, and the tree
  faded it only in its shader; now hidden first. The fire 8 dB quieter on a phone (touch or iPhone), 3 dB on a PC. The
  round cushion deeper, with eight creases running to a sunk button. A soft whoosh as a room opens and closes
  (`turn`: bandpass air rising or falling, passing from ear to ear). Four fires to choose with the "Fire: …" button
  (`FLAMES` in surfaces.ts: picture, round, tall, licking): round foot sitting up on the logs, side flames tucked behind,
  smaller inner flames with a thinner orange-red outline, licks running up the edges. The name layer is drawn only when
  it changes (`namesShown`).
  After the design session's check: black speckles on the left side flame were the back logs at its very depth (moved
  back to z −0.2); the big flame's foot read flat because the tongues reached below the foot's middle (now they start
  there, so the bottom is the round foot alone), and it sits a little higher on the logs.

## Sounds inside the tree, and what makes each
**Round 4: the thump was found.** `sounds-log.ts` logged every oscillator and buffer the page started for 3 minutes, with
the line that started it, and the output's level below 200 Hz every 25 ms. The loudest low moments (−31 to −35 dB below
200 Hz, −14 to −16 dB overall, against the music's −40 and −27) all followed `home/move-sounds.ts:87`: the `tap` movement,
"a foot on the floor", a sine from 170 to 75 Hz at 0.45, which idle creatures play by themselves. Inside the tree `tap`,
`stomp`, `thud`, `flop` and `bump` now play as the soft pad of a step (`THUMPS` in sound.ts); the glade keeps them.
The fire's sound (kind 0, the one Deep uses) was remade after 10 s of the owner's recording (from 60 s in, measured with
ffmpeg, never copied): about 10 to 14 crackles a second, each under 5 to 15 ms, their loudness spread over 30 dB; a flat
airy noise above 400 Hz that flutters; and a deep roar 15 dB over the air, which was left nearly out (the owner wanted it
quieter). Now: a crackle stream (`#crackle0`), wide air at 850 Hz with a random flutter, a little hiss, and the rumble at
about the level of the air. `fire-record.ts` records the page's fire for comparing; band levels (RMS, dB) recording /
mine: <150 Hz −33.7 / −58.7, 150–400 −39.0 / −61.9, 400–1500 −48.7 / −60.5, 1.5–5k −50.3 / −56.6, >5k −49.8 / −55.4;
crackles a second at 10/15/20/25 dB over the floor 14.4/10.2/6.2/4.0 against 9.9/7.9/6.3/4.7. The recording and the
picture stay out of the repository (copies in /tmp/tree-look/reference/ on this machine only).

Everything that can sound inside, as round 3 left it:
1. Fire rumble (sound.ts `#bed`): looped brown noise, lowpass about 220 Hz, very low level, always on. Not a thump.
2. Crackles (`#pop` → `#click`): bursts of 2 to 6 clicks of 3 to 8 ms at 2.5 to 6.5 kHz, every 1.5 to 5 s. Seldom
   (6 %) a `#snap`: a click plus a 1250→900 Hz triangle tone of 50 ms.
3. Snoring (in `#step`) while somebody sleeps: bandpass noise at about 500 Hz, every 5 to 9 s.
4. Door (`knock`, `creak`, `thud`, `#wood`, `#bow`): only on knocking, opening and closing. Bandpass wood noise at
   340 Hz and up, and a saw tone through a 520 Hz filter for the hinge. `thud` plays when the door shuts outside.
5. The game's music (`Music` from home/tunes.ts): piano and flute, quiet. Its low piano notes are a possible soft "bump".
6. **Creature movement** (`noise` → `playMove` from home/move-sounds.ts, fired by `stage.onSound`). This is the most
   likely thump now: `stomp` (120→55 Hz), `thud` (95→60 Hz), `tap` (170→75 Hz), `sit`, `flop` and `bump` are low sine
   thumps. Idle creatures make them by themselves (the stage's mover listens to its own moves), and so does walking in
   and out. `step` / `land` / `hop` / `turn` are soft puffs at 300 to 1700 Hz.
7. Voices: `say` with the game's babble when somebody comes home.
8. The hollow's echo (`#hollowEcho`, 0.55 s) on the fire, crackles, voices and moves, inside only.
Removed already: the log that settled (a 120→60 Hz sine every 4 to 11 s, round 2's thump), the low wood creak, hammer taps.
The glade plays the same thumps (and its mouse release has the same jump as the tree had: home/eye.ts `fling` snaps
`is` to `wants`); whether to change them there too is the owner's to say.

## How things were checked (scripts in `docs/notes/tree-look-tools/`)
Run them from the checkout with `node docs/notes/tree-look-tools/X.ts OUT`. Each serves the page itself on a free port
and steers headless Firefox (home/tools/browser.ts). Close everything you start.
- `shots.ts OUT phone|pc|both name=query ...`: stills (`DPR=2` for two pixels to a point, `WAIT=ms`).
  `home/tree/stills.ts` makes the full set.
- `motion.ts OUT pc|phone`: frames of entering, the fire, a room close, and leaving. `flames.ts OUT`: frames of the
  four flame styles, with the fire's screen position saved for cropping. `come.ts OUT`: one goes out, one comes home.
- `hand.ts OUT pc|phone`: zoom with the wheel or a pinch, a drag, then leaving.
- `hits.ts OUT pc|phone`: asks `roomAtPoint` over a grid at 4, 6, 9 and 12 rooms; `sheet.py` puts frames side by side
  (Python with PIL; no numpy on this machine). The coloured overlay of tap areas was drawn inline from the saved JSON.
- `pan.ts OUT pc|phone`: the camera's position every frame through a drag and its release.
- `opened.ts OUT pc|phone`: a grid of "would a tap keep the room open", and real taps; `fire.ts` + `fire-sheet.py`: the fire
  close in motion, beside a picture; `pillows.ts`: an opened room with each cushion, awake and asleep.
- `sounds-log.ts OUT seconds`: every sound started, with its line of code, and the loud low moments.
  `fire-record.ts OUT`: ten seconds of the fire as a wav, for the ffmpeg measurements above.
- `listen.ts`: reads the sound off an analyser on the fire's output for 10 s: median RMS (the rumble) against the
  largest sample (the crackles). `flow.ts`: holds the door, checks that sound runs, opens a room.
- Game stills to compare with: a test server on its own port and `--data`, no `--paid`, stopped after.

## Traps
- My shader uniforms named `uSky` and `uLamp` clashed with the game's `LIGHT` uniforms, and spreading them overwrote the
  light. Keep names apart.
- Colours from look.ts are screen colours; the light is linear. `lin()` in surfaces.ts converts them, or walls wash out.
- `half` is a reserved word in GLSL (a flame shader silently failed). Watch the console in scripts.
- A `//` comment pasted onto a shader line swallowed the code after it.
- The floor shaders first used world positions without Z0: the rings sat off centre.
- Leaving first drew the old flat outside picture for a moment (the owner's "half a door").
- Two smoothings in a row (the hand's ease plus a camera lerp) made panning lag, then snap.
- The stage resets each creature's `uFade` every update, so fade after `stage.update`. A glowing heart does not fade,
  so hide the body at the end. The stage's sign meshes (zz) are children 3 and 4 of `stage.group`.
- The stage groups of creatures are found by comparing `stage.group.children` before and after `creature()`.
  Take only `THREE.Group`s; shadow meshes are added too.
- `bakeLamps` keeps its last 8 results (about 3 MB each) on the graphics card.

## Rejected
- A third place like the cave: holding a second place costs about 270 MB on a phone.
- Rooms shoulder to shoulder: the owner asked for them spread out against the trunk.
- Opening a close room into a bigger room: growing it in place with black round it keeps one scene, and nothing is cut.
- Lamps and lamp colours in rooms: the owner said they look like outdoor lamps.
- A bed in a corner: a pillow on the rug, slept on.
- Flames that move sideways; the four fire kinds of the first mock-up for Deep.
- Turning the flames up to the eye (tilting them by the slant): their tops went back behind the logs, which then covered
  them. They stand upright and are stretched instead.
- A long pillow lying behind the creature (rounds 3): it looked like a tube.

## Where the phone's time goes (round 5, `perf.ts`, headless Firefox at phone size, software drawing)
Between frames 26 ms, the page's own work 11.8 ms. Of the 3D view's ~7 ms a frame: drawing ~3.8 (scene and lens), the
stage's creatures ~1.7, the tree's own bookkeeping ~1.5. Switching parts off: room walls and floors −16 ms between
frames, ink drawings −12, trunk wall −2, flames none. The room surfaces' cost is mostly the game's shared light code
(`lampLight`, a loop over lamps for every pixel), not the tree's. Taken: the name layer (clearing and writing twelve names
each frame, ~2 ms) drawn only when it changes: own work 11.8 → 9.6 ms. Not taken, as they change the look a little: fewer
pixels on a phone (it draws at two to a point; 1.5 would be 44 % fewer), or simpler room surfaces.

## Where it stands
Done to the owner's fourth round on PC; the phone is checked only in headless Firefox. **Weak or unchecked:**
- Round 4: the new fire sound and the missing thump measured, never heard. The crackle stream makes about 13 small
  sounds a second (4 nodes each): not tried on a phone. Only the fire kind 0 was remade; kinds 1 to 3 (the other looks'
  "Fires" sheet) are as they were.
- The fire's styles (calm, lively, embers, licking) now only change speed and how much the heights vary; seen in frames
  150 ms apart, not as a film.
- Nothing tried on a real phone (memory, speed, touch, whether crackles are heard on its speaker).
- Sounds measured, never heard.
- Motion seen in frames 0.15 to 0.5 s apart.
- Rooms moving when the count changes, and "Change its look" changing the pillow, not watched.
- Building rooms answer taps in the gaps of their frame.
- Fire colour still leans orange after the lens.
- Name tags of neighbours can come near each other.
- The Storybook and Lanterns looks were not touched after round 1.

Next: the owner hears it on a PC and a phone; then a choice of cushion. Bringing Deep into the game would make it an
area like the cave in home/scenery/scenery.ts, with the game's stage, so acts and touches work inside.
